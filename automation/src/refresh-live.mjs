// 本地刷新 live 数据：GitHub 仓库快照 + 博客文章目录，直写 Pages KV
//
// 为什么不用 /cron：Cloudflare 出口 IP 访问 api.github.com 被限流返回 403，
// 而本机直连 api.github.com 正常。所以这里在本机取数、按 functions/_live.ts
// 完全相同的口径归一化，再用 Cloudflare API 写入同名 KV 键，前端读取方式不变。
//
// 依赖环境变量（run-collect.ps1 负责注入）：
//   CF_API_TOKEN        有 Workers KV Storage:Edit 的 token
//   CF_ACCOUNT_ID
//   CF_KV_NAMESPACE_ID  Pages 项目绑定的 KV namespace id
//   GH_USER / BLOG_REPO / BLOG_BASE  可选，默认同 functions/_live.ts
//   GH_TOKEN            可选，提高 GitHub API 额度
//
// 只跑这一支：node src/refresh-live.mjs

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ENV_PATH = path.resolve(__dirname, '..', '.env');

const KV_GITHUB = 'live:github';
const KV_BLOG = 'live:blog';

const GH_USER_DEFAULT = 'Person-HE';
const BLOG_REPO_DEFAULT = 'Person-HE/Person-HE.github.io';
const BLOG_BASE_DEFAULT = 'https://person-he.github.io/';

function loadDotEnv() {
  const out = {};
  try {
    const txt = fs.readFileSync(ENV_PATH, 'utf8');
    for (const line of txt.split('\n')) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (!m) continue;
      let v = m[2].trim();
      if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
        v = v.slice(1, -1);
      }
      out[m[1]] = v;
    }
  } catch {
    /* 没有 .env 就只认 process.env */
  }
  return out;
}

const dot = loadDotEnv();
const get = (k) => (process.env[k] !== undefined && process.env[k] !== '' ? process.env[k] : dot[k] || '');

const CF_API_TOKEN = get('CF_API_TOKEN');
const CF_ACCOUNT_ID = get('CF_ACCOUNT_ID');
const CF_KV_NAMESPACE_ID = get('CF_KV_NAMESPACE_ID');
const GH_TOKEN = get('GH_TOKEN');

const GH_USER = get('GH_USER') || GH_USER_DEFAULT;
const BLOG_REPO = get('BLOG_REPO') || BLOG_REPO_DEFAULT;
const BLOG_BASE = get('BLOG_BASE') || BLOG_BASE_DEFAULT;

const log = (...a) => console.log('[live]', ...a);

function ghHeaders() {
  const h = { Accept: 'application/vnd.github+json', 'User-Agent': 'personweb-local-refresh' };
  if (GH_TOKEN) h.Authorization = `Bearer ${GH_TOKEN}`;
  return h;
}

async function ghJson(url) {
  // GitHub API 偶发 5xx 或连接重置，重试 3 次
  const delays = [1500, 4000, 9000];
  let last;
  for (let i = 0; i <= delays.length; i++) {
    try {
      const resp = await fetch(url, { headers: ghHeaders(), signal: AbortSignal.timeout(30000) });
      if (resp.status >= 500 || resp.status === 429) {
        last = new Error(`GitHub API ${resp.status}: ${url}`);
        if (i < delays.length) { await new Promise((r) => setTimeout(r, delays[i])); continue; }
        throw last;
      }
      if (!resp.ok) throw new Error(`GitHub API ${resp.status}: ${url}`);
      return resp.json();
    } catch (e) {
      last = e;
      const retriable = !/GitHub API (4\d\d)/.test(e.message);
      if (!retriable || i >= delays.length) throw e;
      await new Promise((r) => setTimeout(r, delays[i]));
    }
  }
  throw last;
}

// ---------- 与 functions/_live.ts 逐字对齐的口径 ----------

async function buildGithubSnapshot() {
  const [profile, repos] = await Promise.all([
    ghJson(`https://api.github.com/users/${GH_USER}`),
    ghJson(`https://api.github.com/users/${GH_USER}/repos?sort=pushed&per_page=100`),
  ]);

  const list = repos
    .filter((r) => !r.fork)
    .map((r) => ({
      name: r.name,
      description: r.description || '',
      language: r.language,
      pushedAt: r.pushed_at,
      htmlUrl: r.html_url,
      topics: r.topics || [],
    }));

  const latest = list.reduce((max, r) => Math.max(max, Date.parse(r.pushedAt) || 0), 0);

  return {
    fetchedAt: new Date().toISOString(),
    user: { login: profile.login, publicRepos: profile.public_repos ?? list.length },
    repos: list,
    lastPushDays: latest ? Math.floor((Date.now() - latest) / 86400000) : null,
  };
}

async function buildBlogFeed() {
  const tree = await ghJson(
    `https://api.github.com/repos/${BLOG_REPO}/git/trees/main?recursive=1`,
  );

  const postRe = /^(\d{4})\/(\d{2})\/(\d{2})\/([^/]+)\/index\.html$/;
  const posts = [];
  for (const entry of tree.tree || []) {
    if (entry.type !== 'blob') continue;
    const m = postRe.exec(entry.path);
    if (!m) continue;
    const [, y, mo, d, slug] = m;
    posts.push({
      title: decodeURIComponent(slug),
      url: `${BLOG_BASE}${y}/${mo}/${d}/${encodeURIComponent(slug)}/`,
      date: `${y}-${mo}-${d}`,
      summary: '',
    });
  }
  posts.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.title.localeCompare(b.title)));

  return { fetchedAt: new Date().toISOString(), posts: posts.slice(0, 50) };
}

// ---------- 写 KV ----------

async function putKv(key, value) {
  const url = `https://api.cloudflare.com/client/v4/accounts/${CF_ACCOUNT_ID}/storage/kv/namespaces/${CF_KV_NAMESPACE_ID}/values/${encodeURIComponent(key)}`;
  const resp = await fetch(url, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${CF_API_TOKEN}`,
      'Content-Type': 'text/plain',
    },
    body: typeof value === 'string' ? value : JSON.stringify(value),
    signal: AbortSignal.timeout(30000),
  });
  const body = await resp.json().catch(() => ({}));
  if (!resp.ok || body.success === false) {
    throw new Error(`KV 写入失败 ${resp.status}: ${JSON.stringify(body.errors || body)}`);
  }
}

// ---------- main ----------

const missing = [
  ['CF_API_TOKEN', CF_API_TOKEN],
  ['CF_ACCOUNT_ID', CF_ACCOUNT_ID],
  ['CF_KV_NAMESPACE_ID', CF_KV_NAMESPACE_ID],
].filter(([, v]) => !v).map(([k]) => k);

if (missing.length) {
  log(`缺少配置：${missing.join(', ')}，跳过 live 刷新`);
  process.exit(2);
}

let failed = 0;

try {
  const snap = await buildGithubSnapshot();
  await putKv(KV_GITHUB, snap);
  log(`GitHub 快照已写入 KV：${snap.repos.length} 个仓库，最近推送 ${snap.lastPushDays} 天前`);
} catch (e) {
  failed++;
  log(`GitHub 快照失败：${e.message}`);
}

try {
  const feed = await buildBlogFeed();
  await putKv(KV_BLOG, feed);
  log(`博客目录已写入 KV：${feed.posts.length} 篇${feed.posts[0] ? `，最新 ${feed.posts[0].date}` : ''}`);
} catch (e) {
  failed++;
  log(`博客目录失败：${e.message}`);
}

process.exit(failed ? 1 : 0);
