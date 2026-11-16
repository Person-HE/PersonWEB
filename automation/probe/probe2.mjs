/**
 * 第二轮探测：修正 PH 链接/描述、收紧 AI 过滤、校准 Skills 检索词、补测候选源
 * 运行：node automation/probe/probe2.mjs
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const now = Date.now();
const H = 3600_000;
const UA = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) personweb-probe' };
// 收紧：避免 "AI" 子串误伤；要求明确 AI 语义词
const AI_STRICT = /(大模型|智能体|Agent|GPT|Claude|DeepSeek|Gemini|通义|文心|MCP|多模态|人工智能|LLM|提示词|Skill|神经网络|RAG|AIGC|生成式|Copilot|Cursor|智能助手|模型|AI)\b/i;

async function getText(url, ms = 12000) {
  const c = new AbortController(); const t = setTimeout(() => c.abort(), ms);
  try { const r = await fetch(url, { headers: UA, signal: c.signal }); if (!r.ok) throw new Error(`HTTP ${r.status}`); return await r.text(); }
  finally { clearTimeout(t); }
}
async function getJson(url, ms = 12000) {
  const c = new AbortController(); const t = setTimeout(() => c.abort(), ms);
  try { const r = await fetch(url, { headers: UA, signal: c.signal }); if (!r.ok) throw new Error(`HTTP ${r.status}`); return await r.json(); }
  finally { clearTimeout(t); }
}
const dec = s => (s || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();
const when = ts => { if (!ts) return '无日期'; const d = (now - ts) / H; return d < 24 ? `${Math.max(1, Math.round(d))}h前` : `${Math.round(d / 24)}d前`; };

const report = { fetchedAt: new Date().toISOString(), ph: {}, skills: {}, extra: {} };

/* ---- PH：从 link[rel=alternate] href 取真实链接，content 取描述 ---- */
try {
  const xml = await getText('https://www.producthunt.com/feed');
  const entries = [...xml.matchAll(/<entry>[\s\S]*?<\/entry>/gi)].map(m => m[0]);
  const items = entries.map(b => {
    const href = b.match(/<link[^>]*rel="alternate"[^>]*href="([^"]+)"/i)?.[1] || b.match(/<link[^>]*href="([^"]+)"/i)?.[1] || '';
    const title = dec(b.match(/<title>([\s\S]*?)<\/title>/i)?.[1]);
    const content = dec(b.match(/<content[^>]*>([\s\S]*?)<\/content>/i)?.[1]);
    const pub = b.match(/<published>([\s\S]*?)<\/published>/i)?.[1] || '';
    return { title, url: href, summary: content, when: when(Date.parse(pub)), ai: AI_STRICT.test(title + ' ' + content) };
  });
  const ai = items.filter(x => x.ai);
  report.ph = { total: items.length, aiMatched: ai.length, sample: ai.slice(0, 8) };
} catch (e) { report.ph = { ok: false, error: String(e.message || e) }; }

/* ---- Skills：对比不同检索词的命中量与相关性 ---- */
async function gh(label, q, sort = 'stars') {
  try {
    const j = await getJson(`https://api.github.com/search/repositories?q=${encodeURIComponent(q)}&sort=${sort}&order=desc&per_page=10`);
    report.skills[label] = {
      query: q, totalCount: j.total_count,
      top: (j.items || []).map(r => ({ name: r.full_name, stars: r.stargazers_count, desc: (r.description || '').slice(0, 90), topics: r.topics || [] })),
    };
  } catch (e) { report.skills[label] = { query: q, error: String(e.message || e) }; }
}
await Promise.all([
  gh('A·topic:agent-skills', 'topic:agent-skills'),
  gh('B·topic:claude-skills', 'topic:claude-skills'),
  gh('C·agent-skill in:name', 'agent-skill in:name,description'),
  gh('D·SKILL.md in:readme', 'SKILL.md in:readme'),
  gh('E·skills claude in:name', 'skills claude in:name'),
]);

/* ---- 补测候选中文/研究源可达性 ---- */
async function probe(name, url, kind = 'feed') {
  try {
    const txt = await getText(url, 10000);
    const isXml = /<(rss|feed|entry|item|arxiv)/i.test(txt.slice(0, 500));
    report.extra[name] = { url, ok: true, kind: isXml ? 'xml' : 'html', len: txt.length, sampleHead: dec(txt.slice(0, 120)) };
  } catch (e) { report.extra[name] = { url, ok: false, error: String(e.message || e) }; }
}
await Promise.all([
  probe('arXiv cs.AI 最新', 'http://export.arxiv.org/api/query?search_query=cat:cs.AI&sortBy=submittedDate&sortOrder=descending&max_results=10'),
  probe('机器之心 RSSHub', 'https://rsshub.app/jiqizhixin/news'),
  probe('36氪快讯 RSSHub', 'https://rsshub.app/36kr/newsflashes'),
  probe('36氪 AI 频道页', 'https://36kr.com/information/AI/'),
  probe('AIBase 资讯', 'https://www.aibase.com/zh/news'),
]);

mkdirSync(__dirname, { recursive: true });
writeFileSync(join(__dirname, 'probe2-result.json'), JSON.stringify(report, null, 2), 'utf8');

console.log('===== PH 修正后 =====');
if (report.ph.ok === false) console.log('✗', report.ph.error);
else console.log(`总 ${report.ph.total} / AI 相关 ${report.ph.aiMatched}`);
report.ph.sample?.forEach(x => console.log(` · [${x.when}] ${x.title} → ${x.url}`));
console.log('\n===== Skills 检索词对比 =====');
for (const [k, v] of Object.entries(report.skills)) {
  console.log(`${k}: 命中 ${v.totalCount ?? 'ERR'} ${v.error ?? ''}`);
  v.top?.slice(0, 3).forEach(t => console.log(`    - ${t.name} ★${t.stars} ${t.desc}`));
}
console.log('\n===== 候选源可达性 =====');
for (const [k, v] of Object.entries(report.extra)) console.log(v.ok ? `✓ ${k} [${v.kind}] ${v.len}B` : `✗ ${k}: ${v.error}`);
console.log('\n完整: automation/probe/probe2-result.json');
