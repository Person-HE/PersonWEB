/**
 * 热点模块真实采集合并器（第一轮端到端实采）
 * 分层一手源 → AI 过滤 → 归一化 → 去重 → 热度+时效排序 → JSON + Markdown 摘要
 * 运行：node automation/probe/collect-hotspots.mjs
 * 说明：本机网络不通的源会被静默跳过并在报告里标注；部署到 Cloudflare 出口后需复测。
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const now = Date.now();
const H = 3600_000;
const UA = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) personweb-probe' };

const AI_RE = /(AI|LLM|GPT|Claude|Agent|RAG|DeepSeek|Gemini|Llama|Transformer|Diffusion|RLHF|MCP|Anthropic|OpenAI|Machine Learning|Deep Learning|Neural|Foundation Model|Fine-?tun|Embedding|Copilot|Midjourney|Stable Diffusion|ChatGPT|Mistral|Qwen|vLLM|LoRA|NLP|GenAI|Generative|大模型|智能体|人工智能|生图|多模态|推理|模型|Agent)/i;

async function getText(url, ms = 10000) {
  const c = new AbortController(); const t = setTimeout(() => c.abort(), ms);
  try { const r = await fetch(url, { headers: UA, signal: c.signal, redirect: 'follow' }); if (!r.ok) throw new Error(`HTTP ${r.status}`); return await r.text(); }
  finally { clearTimeout(t); }
}
const dec = s => (s || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&#8217;/g, "'").replace(/&#8216;/g, "'").replace(/\s+/g, ' ').trim();
const age = ts => ts ? Math.round((now - ts) / H) : null;
const ageLabel = h => h == null ? '无日期' : h < 24 ? `${h}h前` : `${Math.round(h / 24)}d前`;

function parseFeed(xml) {
  const blocks = [...xml.matchAll(/<(?:item|entry)[\s\S]*?<\/(?:item|entry)>/gi)].map(m => m[0]);
  return blocks.map(b => {
    const href = b.match(/<link[^>]*href=["']([^"']+)["']/i)?.[1]
      || b.match(/<link>([^<]+)<\/link>/i)?.[1]
      || b.match(/<id>([\s\S]*?)<\/id>/i)?.[1] || '';
    return { title: dec(b.match(/<title>([\s\S]*?)<\/title>/i)?.[1]), url: href, date: dec(b.match(/<(?:pubDate|published|updated|date)>([\s\S]*?)<\/(?:pubDate|published|updated|date)>/i)?.[1]), summary: dec(b.match(/<(?:description|summary|content)[^>]*>([\s\S]*?)<\/(?:description|summary|content)>/i)?.[1]) };
  }).filter(x => x.title);
}

// 源注册表：tier 决定默认是否强过滤与权重
const RSS_SOURCES = [
  { tier: 'official', name: 'OpenAI', url: 'https://openai.com/news/rss.xml', strict: false },
  { tier: 'official', name: 'Google AI', url: 'https://blog.google/technology/ai/rss/', strict: false },
  { tier: 'official', name: 'DeepMind', url: 'https://deepmind.google/blog/feed/basic/', strict: false },
  { tier: 'media', name: 'TechCrunch AI', url: 'https://techcrunch.com/category/artificial-intelligence/feed/', strict: true },
  { tier: 'media', name: 'The Verge', url: 'https://www.theverge.com/rss/index.xml', strict: true },
  { tier: 'community', name: 'Lobsters', url: 'https://lobste.rs/rss', strict: true },
  { tier: 'newsletter', name: 'Latent Space', url: 'https://www.latent.space/feed', strict: false },
  { tier: 'blogger', name: 'Simon Willison', url: 'https://simonwillison.net/atom/everything/', strict: true },
  { tier: 'media-cn', name: '量子位', url: 'https://www.qbitai.com/feed', strict: false },
  { tier: 'product', name: 'Product Hunt', url: 'https://www.producthunt.com/feed', strict: true },
];

const TIER_BOOST = { official: 0.5, community: 0.4, media: 0.3, 'media-cn': 0.3, product: 0.3, newsletter: 0.3, blogger: 0.2, research: 0.2 };
const items = [];
const failures = [];

// 1) RSS / Atom 源
for (const s of RSS_SOURCES) {
  try {
    const xml = await getText(s.url);
    const parsed = parseFeed(xml).map(x => ({ ...x, ts: Date.parse(x.date) || 0 }));
    let kept = 0;
    for (const x of parsed) {
      const text = `${x.title} ${x.summary || ''}`;
      if (s.strict && !AI_RE.test(text)) continue;
      const ts = Date.parse(x.date) || 0;
      if (ts > 0 && now - ts > 168 * H) continue; // 7 天时间窗，排除历史回溯
      items.push({ source: s.name, tier: s.tier, title: x.title, url: x.url, publishedAt: ts ? new Date(ts).toISOString() : '', ageHours: age(ts), summary: (x.summary || '').slice(0, 160), engagement: null });
      kept++;
    }
    console.log(`✓ ${s.name} [${s.tier}] ${parsed.length} → 保留 ${kept}`);
  } catch (e) {
    failures.push({ source: s.name, tier: s.tier, url: s.url, error: String(e.message || e) });
    console.log(`✗ ${s.name}: ${e.message || e}`);
  }
}

// 2) HN Algolia（唯一带真实热度：points + comments；限定最近 7 天）
try {
  const cutoff = Math.floor((now - 7 * 24 * H) / 1000);
  const r = await getText(`https://hn.algolia.com/api/v1/search?query=AI&tags=story&hitsPerPage=30&numericFilters=created_at_i>${cutoff}`);
  const j = JSON.parse(r);
  for (const h of j.hits || []) {
    const text = `${h.title || ''}`;
    if (!AI_RE.test(text)) continue;
    const ts = h.created_at_i * 1000;
    items.push({ source: 'Hacker News', tier: 'community', title: h.title, url: h.url || `https://news.ycombinator.com/item?id=${h.objectID}`, publishedAt: new Date(ts).toISOString(), ageHours: age(ts), summary: '', engagement: { points: h.points || 0, comments: h.num_comments || 0 } });
  }
  console.log(`✓ Hacker News: ${(j.hits || []).length} 条（带热度）`);
} catch (e) { failures.push({ source: 'Hacker News', tier: 'community', error: String(e.message || e) }); console.log(`✗ HN: ${e.message || e}`); }

// 3) arXiv Atom（研究向，无热度）
try {
  const xml = await getText('http://export.arxiv.org/api/query?search_query=cat:cs.AI+OR+cat:cs.CL&sortBy=submittedDate&sortOrder=descending&max_results=15');
  const entries = [...xml.matchAll(/<entry>[\s\S]*?<\/entry>/gi)].map(m => m[0]);
  for (const e of entries) {
    const title = dec(e.match(/<title>([\s\S]*?)<\/title>/i)?.[1]);
    const url = e.match(/<id>([\s\S]*?)<\/id>/i)?.[1] || '';
    const date = dec(e.match(/<published>([\s\S]*?)<\/published>/i)?.[1]);
    const summary = dec(e.match(/<summary>([\s\S]*?)<\/summary>/i)?.[1]);
    const ts = Date.parse(date) || 0;
    items.push({ source: 'arXiv', tier: 'research', title, url, publishedAt: date, ageHours: age(ts), summary: summary.slice(0, 160), engagement: null });
  }
  console.log(`✓ arXiv: ${entries.length} 条`);
} catch (e) { failures.push({ source: 'arXiv', tier: 'research', error: String(e.message || e) }); console.log(`✗ arXiv: ${e.message || e}`); }

// 4) Anthropic sitemap（无 RSS，解析 /news 条目；日期取 lastmod）
try {
  const xml = await getText('https://www.anthropic.com/sitemap.xml');
  const locs = [...xml.matchAll(/<url>\s*<loc>([^<]*\/news\/[^<]*)<\/loc>([\s\S]*?)<\/url>/gi)];
  let kept = 0;
  for (const m of locs.slice(0, 15)) {
    const url = m[1]; const date = dec(m[2].match(/<lastmod>([\s\S]*?)<\/lastmod>/)?.[1]);
    const slug = url.split('/').pop().replace(/[-_]/g, ' ');
    const ts = Date.parse(date) || 0;
    items.push({ source: 'Anthropic', tier: 'official', title: dec(slug), url, publishedAt: date, ageHours: age(ts), summary: '', engagement: null });
    kept++;
  }
  console.log(`✓ Anthropic sitemap: ${kept} 条（无 RSS，标题来自 URL slug）`);
} catch (e) { failures.push({ source: 'Anthropic', tier: 'official', error: String(e.message || e) }); console.log(`✗ Anthropic: ${e.message || e}`); }

// 去重：URL 归一 + 标题归一
const normUrl = u => (u || '').replace(/^https?:\/\//, '').replace(/[?#].*$/, '').replace(/\/$/, '').toLowerCase();
const normTitle = t => (t || '').toLowerCase().replace(/[^a-z0-9\u4e00-\u9fa5]/g, '');
const seen = new Set(); const dedup = [];
for (const it of items) {
  const k = normUrl(it.url) || normTitle(it.title);
  if (!k || seen.has(k)) continue;
  seen.add(k); dedup.push(it);
}

// 热度评分
function heat(it) {
  const eng = it.engagement ? Math.min(it.engagement.points / 50, 3) + Math.min(it.engagement.comments / 30, 2) : 0;
  const rec = it.ageHours == null ? 1 : Math.max(0, 5 - it.ageHours / 24);
  return +(eng * 0.6 + rec * 0.4 + (TIER_BOOST[it.tier] || 0)).toFixed(2);
}
for (const it of dedup) it.heat = heat(it);
dedup.sort((a, b) => b.heat - a.heat || (a.ageHours ?? 9999) - (b.ageHours ?? 9999));

// 输出
mkdirSync(__dirname, { recursive: true });
const report = { fetchedAt: new Date().toISOString(), total: dedup.length, failures, items: dedup };
writeFileSync(join(__dirname, 'hotspot-digest.json'), JSON.stringify(report, null, 2), 'utf8');

// Markdown 摘要：按层分组
const byTier = {};
for (const it of dedup) (byTier[it.tier] ||= []).push(it);
const tierLabel = { official: '官方实验室/公司', community: '社区热度', media: '英文媒体', 'media-cn': '中文媒体', product: '产品上新', newsletter: '行业通讯', blogger: '技术博主', research: '论文研究' };
let md = `# AI 热点采集摘要（实采 ${new Date().toLocaleString('zh-CN')}）\n\n`;
md += `共 ${dedup.length} 条（去重后）；采集失败 ${failures.length} 个源。热度分 = 互动量×0.6 + 时效×0.4 + 分层权重；无互动量的源仅按时效与分层排序。\n\n`;
for (const tier of Object.keys(byTier)) {
  md += `## ${tierLabel[tier] || tier}\n\n`;
  for (const it of byTier[tier].slice(0, 12)) {
    const eng = it.engagement ? `｜▲${it.engagement.points} 分 💬${it.engagement.comments}` : '';
    md += `- **${it.title}**（${it.source}｜${ageLabel(it.ageHours)}｜热度 ${it.heat}${eng}）\n  ${it.url}\n`;
  }
  md += `\n`;
}
md += `## 采集失败 / 待部署复测\n\n`;
for (const f of failures) md += `- ${f.source}（${f.tier}）：${f.error}\n`;
writeFileSync(join(__dirname, 'hotspot-digest.md'), md, 'utf8');

console.log(`\n去重后 ${dedup.length} 条；失败 ${failures.length}`);
console.log('产物: automation/probe/hotspot-digest.json / .md');
