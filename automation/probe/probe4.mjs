/**
 * 第四轮：一手源批量可达性复测（修正 feed 地址）
 * 分层：official 公司官方 / media 行业媒体 / newsletter 通讯 / blogger 博主 / research 论文 / product 产品
 * 运行：node automation/probe/probe4.mjs
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const now = Date.now();
const H = 3600_000;
const UA = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) personweb-probe' };

async function getText(url, ms = 10000) {
  const c = new AbortController(); const t = setTimeout(() => c.abort(), ms);
  try { const r = await fetch(url, { headers: UA, signal: c.signal, redirect: 'follow' }); if (!r.ok) throw new Error(`HTTP ${r.status}`); return await r.text(); }
  finally { clearTimeout(t); }
}
const dec = s => (s || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();
const when = ts => { if (!ts) return '无日期'; const d = (now - ts) / H; return d < 24 ? `${Math.max(1, Math.round(d))}h前` : `${Math.round(d / 24)}d前`; };

function parseFeed(xml) {
  const blocks = [...xml.matchAll(/<(?:item|entry)[\s\S]*?<\/(?:item|entry)>/gi)].map(m => m[0]);
  return blocks.map(b => {
    const href = b.match(/<link[^>]*rel="alternate"[^>]*href="([^"]+)"/i)?.[1] || b.match(/<link[^>]*href="([^"]+)"/i)?.[1] || '';
    return { title: dec(b.match(/<title>([\s\S]*?)<\/title>/i)?.[1]), url: href, date: dec(b.match(/<(?:pubDate|published|updated|date)>([\s\S]*?)<\/(?:pubDate|published|updated|date)>/i)?.[1]) };
  }).filter(x => x.title);
}

const SOURCES = [
  { tier: 'official', name: 'OpenAI', url: 'https://openai.com/news/rss.xml' },
  { tier: 'official', name: 'Anthropic', url: 'https://www.anthropic.com/feed.xml' },
  { tier: 'official', name: 'Google AI Blog', url: 'https://blog.google/technology/ai/rss/' },
  { tier: 'official', name: 'DeepMind', url: 'https://deepmind.google/blog/feed/basic/' },
  { tier: 'official', name: 'Microsoft AI', url: 'https://blogs.microsoft.com/ai/feed/' },
  { tier: 'official', name: 'Meta AI', url: 'https://ai.meta.com/blog/rss/' },
  { tier: 'official', name: 'Mistral AI', url: 'https://mistral.ai/rss.xml' },
  { tier: 'media', name: 'VentureBeat AI', url: 'https://venturebeat.com/category/ai/feed/' },
  { tier: 'media', name: 'TechCrunch AI', url: 'https://techcrunch.com/category/artificial-intelligence/feed/' },
  { tier: 'media', name: 'The Verge AI', url: 'https://www.theverge.com/ai-artificial-intelligence/rss/index.xml' },
  { tier: 'newsletter', name: 'Latent Space', url: 'https://www.latent.space/feed' },
  { tier: 'newsletter', name: 'The Batch', url: 'https://www.deeplearning.ai/the-batch/feed/' },
  { tier: 'blogger', name: 'Simon Willison', url: 'https://simonwillison.net/atom/everything/' },
  { tier: 'research', name: 'arXiv cs.AI', url: 'http://export.arxiv.org/rss/cs.AI' },
];

const report = { fetchedAt: new Date().toISOString(), sources: {} };

for (const s of SOURCES) {
  try {
    const xml = await getText(s.url);
    const items = parseFeed(xml).map(x => ({ ...x, ts: Date.parse(x.date) || 0 }));
    items.sort((a, b) => b.ts - a.ts);
    report.sources[s.name] = {
      tier: s.tier, url: s.url, ok: true, total: items.length,
      in48h: items.filter(x => now - x.ts < 48 * H).length,
      latest: items[0] ? `${items[0].date} (${when(items[0].ts)})` : '无日期',
      top: items.slice(0, 3).map(x => ({ title: x.title, when: when(x.ts) })),
    };
  } catch (e) {
    report.sources[s.name] = { tier: s.tier, url: s.url, ok: false, error: String(e.message || e) };
  }
}

mkdirSync(__dirname, { recursive: true });
writeFileSync(join(__dirname, 'probe4-result.json'), JSON.stringify(report, null, 2), 'utf8');
for (const [k, v] of Object.entries(report.sources)) {
  if (!v.ok) { console.log(`✗ [${v.tier}] ${k}: ${v.error}`); continue; }
  console.log(`✓ [${v.tier}] ${k}: ${v.total} 条 / 48h ${v.in48h} / 最新 ${v.latest}`);
}
console.log('\n完整: automation/probe/probe4-result.json');
