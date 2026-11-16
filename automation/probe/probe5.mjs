/**
 * 第五轮：GitHub 总榜/飙升入口 + 灵感四平台 HTTP 可达性摸底
 * 运行：node automation/probe/probe5.mjs
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const UA = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36', 'Accept-Language': 'zh-CN,zh;q=0.9' };

async function probe(url, label, kind) {
  const c = new AbortController(); const t = setTimeout(() => c.abort(), 10000);
  try {
    const r = await fetch(url, { headers: UA, signal: c.signal, redirect: 'follow' });
    const text = await r.text();
    const ct = r.headers.get('content-type') || '';
    let hint = '';
    try { if (ct.includes('json')) { const j = JSON.parse(text); hint = `JSON keys=${Object.keys(j).slice(0, 8).join(',')} total=${j.total_count ?? j.code ?? '-'}`; } } catch { hint = 'JSON 解析失败'; }
    if (!hint) hint = text.length > 0 ? `HTML ${text.length}B; 含登录/验证关键词=${/login|登录|扫码|验证码|captcha|verify|a_bogus|x-s|signed/i.test(text)}` : '空正文';
    return { label, kind, url, ok: true, status: r.status, ct, bytes: text.length, hint };
  } catch (e) {
    return { label, kind, url, ok: false, error: String(e.message || e) };
  } finally { clearTimeout(t); }
}

const TARGETS = [
  // GitHub 总榜（按 stars）
  ['GitHub 总榜 ai-agent', 'https://api.github.com/search/repositories?q=topic:ai-agent+stars:>2000&sort=stars&order=desc&per_page=10', 'github-api'],
  ['GitHub 总榜 llm', 'https://api.github.com/search/repositories?q=topic:llm+stars:>5000&sort=stars&order=desc&per_page=10', 'github-api'],
  ['GitHub Trending daily', 'https://github.com/trending?since=daily', 'github-html'],
  // B站
  ['B站搜索 API', 'https://api.bilibili.com/x/web-interface/search/type?search_type=video&keyword=AI%E7%BB%98%E7%94%BB', 'bili-api'],
  ['B站搜索页', 'https://search.bilibili.com/all?keyword=AI%E7%BB%98%E7%94%BB', 'bili-html'],
  // 抖音
  ['抖音搜索页', 'https://www.douyin.com/search/AI%E7%BB%98%E7%94%BB', 'douyin-html'],
  // 小红书
  ['小红书搜索页', 'https://www.xiaohongshu.com/search_result?keyword=AI%E7%BB%98%E7%94%BB', 'xhs-html'],
  // 公众号（搜狗微信）
  ['搜狗微信文章', 'https://weixin.sogou.com/weixin?type=2&query=AI%E7%BB%98%E7%94%BB', 'wechat-html'],
];

const report = { fetchedAt: new Date().toISOString(), results: [] };
for (const [label, url, kind] of TARGETS) report.results.push(await probe(url, label, kind));

mkdirSync(__dirname, { recursive: true });
writeFileSync(join(__dirname, 'probe5-result.json'), JSON.stringify(report, null, 2), 'utf8');
for (const r of report.results) {
  if (!r.ok) { console.log(`✗ ${r.label}: ${r.error}`); continue; }
  console.log(`✓ ${r.label} [${r.status}] ${r.bytes}B ${r.ct}\n    ${r.hint}`);
}
console.log('\n完整: automation/probe/probe5-result.json');
