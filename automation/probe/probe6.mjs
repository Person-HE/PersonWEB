/**
 * 第六轮：GitHub 总榜头部项目 + 平台 HTML 内嵌数据形态检查
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const UA = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0 Safari/537.36', 'Accept-Language': 'zh-CN,zh;q=0.9' };
const out = { fetchedAt: new Date().toISOString(), github: {}, platformState: {} };

async function gh(q) {
  const r = await fetch(`https://api.github.com/search/repositories?q=${encodeURIComponent(q)}&sort=stars&order=desc&per_page=10`, { headers: UA });
  const j = await r.json();
  if (!j.items) return { status: r.status, message: j.message };
  return { status: r.status, total: j.total_count, items: j.items.map(x => ({ full_name: x.full_name, stars: x.stargazers_count, language: x.language, pushed_at: x.pushed_at, archived: x.archived, fork: x.fork, description: (x.description || '').slice(0, 90), url: x.html_url })) };
}

for (const q of ['topic:llm stars:>5000', 'topic:ai-agent stars:>2000', 'topic:mcp-server stars:>1000']) {
  out.github[q] = await gh(q);
}

const PAGES = {
  bili: 'https://search.bilibili.com/all?keyword=AI%E7%BB%98%E7%94%BB',
  douyin: 'https://www.douyin.com/search/AI%E7%BB%98%E7%94%BB',
  xhs: 'https://www.xiaohongshu.com/search_result?keyword=AI%E7%BB%98%E7%94%BB',
  sogou: 'https://weixin.sogou.com/weixin?type=2&query=AI%E7%BB%98%E7%94%BB',
};
for (const [k, url] of Object.entries(PAGES)) {
  try {
    const r = await fetch(url, { headers: UA, redirect: 'follow' });
    const t = await r.text();
    out.platformState[k] = {
      status: r.status, bytes: t.length,
      hasBiliState: /__INITIAL_STATE__|window\.__pinia/i.test(t),
      hasDouyinState: /_ROUTER_DATA|RENDER_DATA/i.test(t),
      hasXhsState: /__INITIAL_STATE__|__NEXT_DATA__/i.test(t),
      titleHits: (t.match(/AI|绘画|提示词|教程/gi) || []).length,
      loginWall: /登录|扫码|验证码|captcha|verify/i.test(t),
    };
  } catch (e) { out.platformState[k] = { error: String(e.message || e) }; }
}

mkdirSync(__dirname, { recursive: true });
writeFileSync(join(__dirname, 'probe6-result.json'), JSON.stringify(out, null, 2), 'utf8');

for (const [q, v] of Object.entries(out.github)) {
  console.log(`=== ${q} [${v.status}] total=${v.total ?? '-'} ===`);
  (v.items || []).forEach((x, i) => console.log(`${i + 1}. ${x.full_name} ★${x.stars} [${x.language || '-'}] ${x.pushed_at.slice(0, 10)}${x.archived ? ' [ARCHIVED]' : ''} — ${x.description}`));
}
console.log('\n=== 平台内嵌形态 ===');
for (const [k, v] of Object.entries(out.platformState)) console.log(k, JSON.stringify(v));
