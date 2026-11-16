/**
 * 第九轮 probe 补测（v2b）
 * 1) 修正 URL 复测：把 v2 里返回 HTML/404/403 的源，换正确地址再试一次
 * 2) 深挖嵌套字段：n8n 模板详情 / B站视频 data.stat / GitHub trees
 * 铁律：只记录真实返回，失败即记失败。
 * 运行：node automation/probe/probe-sources-v2b.mjs
 */
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const UA = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 personweb-probe/2.1',
  'Accept': 'application/json, application/rss+xml, application/atom+xml, application/xml, text/xml, text/html;q=0.9, */*;q=0.8',
};
const TIMEOUT = 15000;

async function get(url, ms = TIMEOUT) {
  const c = new AbortController(); const t = setTimeout(() => c.abort(), ms);
  try {
    const r = await fetch(url, { headers: UA, signal: c.signal, redirect: 'follow' });
    const text = await r.text();
    return { ok: r.ok, status: r.status, ct: (r.headers.get('content-type') || '').split(';')[0], bytes: text.length, text };
  } catch (e) { return { ok: false, status: null, error: String(e.message || e), text: '' }; }
  finally { clearTimeout(t); }
}

const dec = s => (s || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

// ---- A. 修正 URL 复测 ----
const RETRY = [
  ['机器之心', 'https://www.jiqizhixin.com/rss.xml', 'rss'],
  ['机器之心', 'https://www.jiqizhixin.com/feed', 'rss'],
  ['36氪', 'https://36kr.com/feed-newsflash', 'rss'],
  ['36氪', 'https://36kr.com/feed-newsflash.xml', 'rss'],
  ['TLDR AI', 'https://tldr.tech/rss/ai', 'rss'],
  ['TLDR AI', 'https://tldr.tech/ai/rss.xml', 'rss'],
  ['LangChain Blog', 'https://blog.langchain.com/rss/', 'rss'],
  ['LangChain Changelog', 'https://changelog.langchain.com/rss', 'rss'],
  ['Import AI', 'https://importai.net/feed', 'rss'],
  ['Import AI', 'https://importai.substack.com/feed/', 'rss'],
  ["Ben's Bites", 'https://bensbites.com/feed', 'rss'],
  ['The Neuron', 'https://www.theneurondaily.com/rss', 'rss'],
  ['AlphaSignal', 'https://alphasignal.ai/feed', 'rss'],
  ['Hugging Face Blog', 'https://huggingface.co/blog/rss.xml', 'rss'],
  ['AIBase', 'https://www.aibase.com/rss', 'rss'],
  ['AIBase', 'https://www.aibase.com/zh/feed', 'rss'],
  ['Google Research', 'https://research.google/blog/rss.xml', 'rss'],
  ['MCP servers README', 'https://raw.githubusercontent.com/modelcontextprotocol/servers/main/README.md', 'raw'],
  ['anthropics/skills README', 'https://raw.githubusercontent.com/anthropics/skills/main/README.md', 'raw'],
];

const out = { fetchedAt: new Date().toISOString(), retry: [], deep: {} };

for (const [name, url, kind] of RETRY) {
  const r = await get(url, kind === 'raw' ? 20000 : TIMEOUT);
  const row = { name, url, kind, ok: r.ok, status: r.status, ct: r.ct, bytes: r.bytes, error: r.error || null, itemCount: null, fields: [], sample: null };
  if (r.ok && r.text && kind === 'rss') {
    const blocks = [...r.text.matchAll(/<(?:item|entry)[\s\S]*?<\/(?:item|entry)>/gi)].map(m => m[0]);
    row.itemCount = blocks.length;
    const b = blocks[0] || '';
    row.fields = [...new Set([...b.matchAll(/<([A-Za-z][\w:.-]*)[^>]*>/g)].map(m => m[1].toLowerCase()))].sort();
    row.sample = {
      title: dec(b.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '').slice(0, 100),
      link: dec(b.match(/<link[^>]*href=["']([^"']+)["']/i)?.[1] || b.match(/<link[^>]*>([\s\S]*?)<\/link>/i)?.[1] || '').slice(0, 100),
      date: dec(b.match(/<(?:pubDate|published|updated|date)>([\s\S]*?)<\/(?:pubDate|published|updated|date)>/i)?.[1] || ''),
    };
    if (!blocks.length) row.error = '未解析到 item/entry（可能返回 HTML）';
  } else if (r.ok && kind === 'raw') {
    row.sample = { head: r.text.slice(0, 160) };
    row.itemCount = (r.text.match(/^#{1,3} /gm) || []).length;
  }
  out.retry.push(row);
  console.log(`${row.ok && !row.error ? 'OK ' : 'ERR'} ${name.padEnd(22)} ${url} ${row.error || `items=${row.itemCount}`}`);
}

// ---- B. 深挖嵌套字段 ----
async function deepJson(label, url) {
  const r = await get(url, 20000);
  const row = { url, ok: r.ok, status: r.status, error: r.error || null, topKeys: [], sub: {}, sample: null };
  if (r.ok && r.text) {
    try {
      const j = JSON.parse(r.text);
      row.topKeys = Object.keys(j);
      row.sample = JSON.stringify(j).slice(0, 300);
      for (const [k, v] of Object.entries(j)) {
        if (v && typeof v === 'object' && !Array.isArray(v)) row.sub[k] = Object.keys(v);
        if (Array.isArray(v)) row.sub[k] = `[array ${v.length}] firstKeys=${v[0] && typeof v[0] === 'object' ? Object.keys(v[0]).slice(0, 12).join(',') : typeof v[0]}`;
      }
      // 再下一层：data.stat / workflow.nodes 等常见容器
      for (const p of ['data', 'workflow', 'template', 'result']) {
        const v = j[p];
        if (v && typeof v === 'object' && !Array.isArray(v)) {
          for (const [k2, v2] of Object.entries(v)) {
            if (v2 && typeof v2 === 'object') row.sub[`${p}.${k2}`] = Array.isArray(v2) ? `[array ${v2.length}]` : Object.keys(v2);
          }
        }
      }
    } catch (e) { row.error = 'JSON parse fail: ' + e.message; }
  }
  out.deep[label] = row;
  console.log(`\n=== ${label} [${row.status}] keys=${row.topKeys.join(',')}`);
  console.log(JSON.stringify(row.sub, null, 1).slice(0, 2000));
}

await deepJson('n8n-template-detail-11807', 'https://api.n8n.io/api/templates/11807');
await deepJson('n8n-template-workflow-11807', 'https://api.n8n.io/api/templates/11807/workflow');
await deepJson('bilibili-view-aid170001', 'https://api.bilibili.com/x/web-interface/view?aid=170001');
await deepJson('bilibili-stat-vmid2', 'https://api.bilibili.com/x/relation/stat?vmid=2');
await deepJson('github-trees-anthropics-skills', 'https://api.github.com/repos/anthropics/skills/git/trees/main?recursive=1');

writeFileSync(join(__dirname, 'sources-v2b-result.json'), JSON.stringify(out, null, 2), 'utf8');
console.log('\nDONE');
