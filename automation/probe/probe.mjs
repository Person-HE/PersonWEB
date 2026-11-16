/**
 * 一次性真实采集探测脚本（不进生产管道）
 * 目的：检验各热点源是否「最新、最火、无遗漏」，GitHub 开源 / Skills-MCP 字段是否达标。
 * 运行：node automation/probe/probe.mjs
 * 输出：控制台汇总 + probe-result.json
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const now = Date.now();
const H = 3600_000;
const AI_RE = /(大模型|智能体|Agent|GPT|Claude|DeepSeek|Gemini|通义|文心|MCP|多模态|AI|人工智能|LLM|提示词|Skill|机器人|算力|神经网络|开源模型|RAG|工作流)/i;

const UA = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) personweb-probe' };

async function getText(url, timeoutMs = 15000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch(url, { headers: UA, signal: ctrl.signal });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.text();
  } finally {
    clearTimeout(t);
  }
}
async function getJson(url, timeoutMs = 15000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch(url, { headers: UA, signal: ctrl.signal });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.json();
  } finally {
    clearTimeout(t);
  }
}

function decode(s = '') {
  return s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();
}
function pick(block, tags) {
  for (const tag of tags) {
    const m = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, 'i'));
    if (m) return decode(m[1]);
  }
  return '';
}
function parseFeed(xml) {
  const items = [...xml.matchAll(/<(?:item|entry)[\s\S]*?<\/(?:item|entry)>/gi)].map(m => m[0]);
  return items.map(block => ({
    title: pick(block, ['title']),
    url: pick(block, ['link', 'id', 'guid']) || (block.match(/<link[^>]*href="([^"]+)"/i)?.[1] || ''),
    date: pick(block, ['pubDate', 'published', 'updated', 'date']),
    summary: pick(block, ['description', 'summary', 'content']),
  })).filter(x => x.title);
}
function parseDate(s) {
  if (!s) return 0;
  const t = Date.parse(s);
  return Number.isNaN(t) ? 0 : t;
}
function recency(ts) {
  if (!ts) return '无日期';
  const d = (now - ts) / H;
  if (d < 24) return `${Math.max(1, Math.round(d))}h前`;
  return `${Math.round(d / 24)}d前`;
}

const report = { fetchedAt: new Date().toISOString(), hot: {}, github: {} };

/* ---------- 热点：RSS / Atom ---------- */
async function feedSource(name, url, opts = {}) {
  const t0 = Date.now();
  try {
    const xml = await getText(url);
    let items = parseFeed(xml).map(x => ({ ...x, ts: parseDate(x.date) }));
    const total = items.length;
    if (opts.aiOnly) items = items.filter(x => AI_RE.test(x.title + ' ' + x.summary));
    items.sort((a, b) => b.ts - a.ts);
    const in24 = items.filter(x => now - x.ts < 24 * H).length;
    const in48 = items.filter(x => now - x.ts < 48 * H).length;
    const in7d = items.filter(x => now - x.ts < 7 * 24 * H).length;
    report.hot[name] = {
      url, ok: true, total, matchedAI: opts.aiOnly ? items.length : total,
      in24h: in24, in48h: in48, in7d,
      latest: items[0]?.date ? `${items[0].date} (${recency(items[0].ts)})` : '无日期',
      top: items.slice(0, 6).map(x => ({ title: x.title, when: recency(x.ts), url: x.url })),
      elapsedMs: Date.now() - t0,
    };
  } catch (e) {
    report.hot[name] = { url, ok: false, error: String(e.message || e) };
  }
}

/* ---------- 热点：HN Algolia ---------- */
async function hnSource() {
  const t0 = Date.now();
  const ts48 = Math.floor((now - 48 * H) / 1000);
  try {
    const [byDate, byPoints, showHn] = await Promise.all([
      getJson(`https://hn.algolia.com/api/v1/search_by_date?query=AI&tags=story&numericFilters=created_at_i>${ts48}&hitsPerPage=30`),
      getJson(`https://hn.algolia.com/api/v1/search?query=AI&tags=story&numericFilters=created_at_i>${ts48}&hitsPerPage=30`),
      getJson(`https://hn.algolia.com/api/v1/search_by_date?tags=show_hn&numericFilters=created_at_i>${ts48}&hitsPerPage=20`),
    ]);
    const norm = (h) => ({
      title: h.title, url: h.url || `https://news.ycombinator.com/item?id=${h.objectID}`,
      points: h.points ?? 0, comments: h.num_comments ?? 0,
      ts: h.created_at_i * 1000, when: recency(h.created_at_i * 1000),
    });
    const fresh = byDate.hits.map(norm);
    const hot = byPoints.hits.map(norm).sort((a, b) => (b.points + b.comments * 2) - (a.points + a.comments * 2));
    const show = showHn.hits.map(norm);
    report.hot['HackerNews(Algolia)'] = {
      ok: true, fresh48h: fresh.length, topHot: hot.slice(0, 6), showHn: show.slice(0, 5),
      latest: fresh[0]?.when ?? '无', elapsedMs: Date.now() - t0,
    };
  } catch (e) {
    report.hot['HackerNews(Algolia)'] = { ok: false, error: String(e.message || e) };
  }
}

/* ---------- GitHub：开源 / Skills / MCP ---------- */
async function ghQuery(label, query, sort = 'stars', per = 15) {
  const t0 = Date.now();
  try {
    const j = await getJson(`https://api.github.com/search/repositories?q=${encodeURIComponent(query)}&sort=${sort}&order=desc&per_page=${per}`);
    const items = (j.items || []).map(r => ({
      name: r.full_name, desc: r.description || '', lang: r.language || '',
      stars: r.stargazers_count, pushedAt: r.pushed_at, archived: r.archived,
      topics: r.topics || [], url: r.html_url,
    }));
    report.github[label] = {
      ok: true, totalCount: j.total_count, sort,
      rateRemaining: j.rate_limit?.remaining ?? null,
      top: items.slice(0, 10), elapsedMs: Date.now() - t0,
    };
  } catch (e) {
    report.github[label] = { ok: false, error: String(e.message || e) };
  }
}

await Promise.all([
  feedSource('量子位RSS', 'https://www.qbitai.com/feed'),
  feedSource('IT之家RSS', 'https://www.ithome.com/rss/', { aiOnly: true }),
  feedSource('ProductHuntAtom', 'https://www.producthunt.com/feed'),
  hnSource(),
]);

try {
  const hf = await getJson('https://huggingface.co/api/daily_papers?limit=15', 12000);
  report.hot['HuggingFacePapers'] = {
    ok: true, count: hf.length,
    top: hf.slice(0, 6).map(p => ({ title: p.paper?.title || p.title, upvotes: p.paper?.upvotes ?? p.upvotes, url: `https://huggingface.co/papers/${p.id || p.paper?.id}` })),
  };
} catch (e) {
  report.hot['HuggingFacePapers'] = { ok: false, error: String(e.message || e) };
}

await Promise.all([
  ghQuery('开源·AI Agent(topic:ai-agent, stars)', 'topic:ai-agent', 'stars'),
  ghQuery('开源·LLM(topic:llm, stars)', 'topic:llm', 'stars'),
  ghQuery('开源·近7天活跃更新', 'topic:ai-agent pushed:>2026-11-06', 'updated'),
  ghQuery('Skills·Claude/Agent Skill', 'claude skill OR agent-skill in:name,description', 'stars'),
  ghQuery('MCP Server(topic:mcp-server)', 'topic:mcp-server', 'stars'),
]);

mkdirSync(__dirname, { recursive: true });
writeFileSync(join(__dirname, 'probe-result.json'), JSON.stringify(report, null, 2), 'utf8');

/* 控制台简报 */
console.log('===== 热点源 =====');
for (const [k, v] of Object.entries(report.hot)) {
  if (!v.ok) { console.log(`✗ ${k}: ${v.error}`); continue; }
  if (v.in24h != null) console.log(`✓ ${k}: 总 ${v.total} / AI相关 ${v.matchedAI} / 24h ${v.in24} / 48h ${v.in48} / 7d ${v.in7d} 最新=${v.latest}`);
  else console.log(`✓ ${k}: 最新=${v.latest ?? '-'} fresh48h=${v.fresh48h ?? '-'}`);
}
console.log('\n===== GitHub =====');
for (const [k, v] of Object.entries(report.github)) {
  if (!v.ok) { console.log(`✗ ${k}: ${v.error}`); continue; }
  console.log(`✓ ${k}: 命中 ${v.totalCount}，取前 ${v.top.length}（剩余额度 ${v.rateRemaining}）`);
}
console.log('\n完整结果: automation/probe/probe-result.json');
