/**
 * 第三轮：一手信息源可达性 + 时效/热度抽取
 * 一手分层：官方实验室/公司博客、社区热度（HN/Reddit/Lobsters/GitHub/PH）、研究（arXiv/HF）、中文媒体
 * 运行：node automation/probe/probe3.mjs
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const now = Date.now();
const H = 3600_000;
const UA = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) personweb-probe' };

async function getText(url, ms = 12000) {
  const c = new AbortController(); const t = setTimeout(() => c.abort(), ms);
  try { const r = await fetch(url, { headers: UA, signal: c.signal, redirect: 'follow' }); if (!r.ok) throw new Error(`HTTP ${r.status}`); return await r.text(); }
  finally { clearTimeout(t); }
}
const dec = s => (s || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();
const when = ts => { if (!ts) return '无日期'; const d = (now - ts) / H; return d < 24 ? `${Math.max(1, Math.round(d))}h前` : `${Math.round(d / 24)}d前`; };

function parseFeed(xml) {
  const blocks = [...xml.matchAll(/<(?:item|entry)[\s\S]*?<\/(?:item|entry)>/gi)].map(m => m[0]);
  return blocks.map(b => {
    const href = b.match(/<link[^>]*rel="alternate"[^>]*href="([^"]+)"/i)?.[1]
      || b.match(/<link[^>]*href="([^"]+)"/i)?.[1]
      || b.match(/<id>([\s\S]*?)<\/id>/i)?.[1] || '';
    return {
      title: dec(b.match(/<title>([\s\S]*?)<\/title>/i)?.[1]),
      url: href,
      date: dec(b.match(/<(?:pubDate|published|updated|date)>([\s\S]*?)<\/(?:pubDate|published|updated|date)>/i)?.[1]),
      summary: dec(b.match(/<(?:description|summary|content)[^>]*>([\s\S]*?)<\/(?:description|summary|content)>/i)?.[1]),
    };
  }).filter(x => x.title);
}

// tier: official 一手官方 / community 社区热度 / research 研究 / media 媒体
const SOURCES = [
  { tier: 'official', name: 'OpenAI Blog', url: 'https://openai.com/blog/rss.xml' },
  { tier: 'official', name: 'Anthropic News', url: 'https://www.anthropic.com/news/rss.xml' },
  { tier: 'official', name: 'Google DeepMind', url: 'https://deepmind.google/blog/rss.xml' },
  { tier: 'official', name: 'Mistral AI', url: 'https://mistral.ai/news/feed.xml' },
  { tier: 'official', name: 'Hugging Face Blog', url: 'https://huggingface.co/blog/feed.xml' },
  { tier: 'community', name: 'Reddit LocalLLaMA', url: 'https://www.reddit.com/r/LocalLLaMA/.rss' },
  { tier: 'community', name: 'Reddit artificial', url: 'https://www.reddit.com/r/artificial/.rss' },
  { tier: 'community', name: 'Lobsters', url: 'https://lobste.rs/rss' },
  { tier: 'research', name: 'arXiv cs.AI/CL', url: 'http://export.arxiv.org/api/query?search_query=cat:cs.AI+OR+cat:cs.CL&sortBy=submittedDate&sortOrder=descending&max_results=15' },
  { tier: 'media', name: '量子位', url: 'https://www.qbitai.com/feed' },
];

const report = { fetchedAt: new Date().toISOString(), sources: {} };

for (const s of SOURCES) {
  try {
    const xml = await getText(s.url);
    const items = parseFeed(xml).map(x => ({ ...x, ts: Date.parse(x.date) || 0 }));
    items.sort((a, b) => b.ts - a.ts);
    const in48 = items.filter(x => now - x.ts < 48 * H).length;
    report.sources[s.name] = {
      tier: s.tier, url: s.url, ok: true, total: items.length, in48h: in48,
      latest: items[0] ? `${items[0].date} (${when(items[0].ts)})` : '无日期',
      top: items.slice(0, 5).map(x => ({ title: x.title, when: when(x.ts), url: x.url.slice(0, 90) })),
    };
  } catch (e) {
    report.sources[s.name] = { tier: s.tier, url: s.url, ok: false, error: String(e.message || e) };
  }
}

mkdirSync(__dirname, { recursive: true });
writeFileSync(join(__dirname, 'probe3-result.json'), JSON.stringify(report, null, 2), 'utf8');

for (const [k, v] of Object.entries(report.sources)) {
  if (!v.ok) { console.log(`✗ [${v.tier}] ${k}: ${v.error}`); continue; }
  console.log(`✓ [${v.tier}] ${k}: ${v.total} 条 / 48h内 ${v.in48h} / 最新 ${v.latest}`);
  v.top?.slice(0, 3).forEach(x => console.log(`    - [${x.when}] ${x.title}`));
}
console.log('\n完整: automation/probe/probe3-result.json');
