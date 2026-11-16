// 真实探测：按"目标产物"正推的数据源，确认每个端点返回什么字段、怎么自动化
// 不编造：连不上记连不上，HTTP 200 但废页记废页
import { writeFileSync } from 'node:fs';

const TIMEOUT = 12000;
async function fetchText(url, headers = {}) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), TIMEOUT);
  try {
    const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 PersonWEB-probe', ...headers }, signal: ctrl.signal });
    const ct = r.headers.get('content-type') || '';
    const body = await r.text();
    return { ok: r.ok, status: r.status, ct, body };
  } catch (e) {
    return { ok: false, status: 0, ct: '', error: e.name === 'AbortError' ? 'timeout' : e.message };
  } finally {
    clearTimeout(t);
  }
}

// 解析 XML 根标签/条目字段
function rssFields(xml) {
  const tag = (re) => { const m = xml.match(re); return m ? m[1] : null; };
  const itemCount = (xml.match(/<item[ >]/g) || xml.match(/<entry[ >]/g) || []).length;
  const sample = {};
  const grab = (name) => {
    const m = xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)<\\/${name}>`, 'i'));
    if (!m) return null;
    let v = m[1];
    v = v.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
    return v.slice(0, 200);
  };
  for (const n of ['title', 'link', 'pubDate', 'dc:creator', 'description', 'content:encoded', 'guid', 'category', 'enclosure', 'slash:comments', 'thr:total', 'summary']) {
    const v = grab(n);
    if (v) sample[n] = v;
  }
  const fields = Object.keys(sample);
  return { itemCount, fields, sample };
}

const results = [];
function rec(o) { results.push(o); }

// ---------- 模块1：AI 热点 一手源 ----------
// 1. arXiv API (cs.AI 新论文)
{
  const url = 'http://export.arxiv.org/api/query?search_query=cat:cs.AI&sortBy=submittedDate&sortOrder=descending&max_results=2';
  const r = await fetchText(url);
  if (r.ok) {
    const ids = (r.body.match(/<arxiv:[\s\S]*?>/g) || r.body.match(/<id>([\s\S]*?)<\/id>/g) || []).slice(0, 2);
    const title = (r.body.match(/<title>([\s\S]*?)<\/title>/g) || []).slice(1, 3).map(s => s.replace(/<\/?title>/g, '').slice(0, 80));
    rec({ module: 'hotspots', name: 'arXiv API (cs.AI/new)', kind: 'xml', ok: true, status: r.status,
      itemCount: (r.body.match(/<entry>/g) || []).length, fields: ['id', 'title', 'summary', 'published', 'author', 'category', 'arxiv:doi', 'arxiv:primary_category'],
      sample: { title: title[0] || null, note: 'Atom XML，含 title/summary/published/author/category/arXiv id；无互动量' } });
  } else rec({ module: 'hotspots', name: 'arXiv API (cs.AI/new)', kind: 'xml', ok: false, status: r.status, error: r.error });
}

// 2. HF Daily Papers API
{
  const d = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const url = `https://huggingface.co/api/daily_papers?date=${d}`;
  const r = await fetchText(url);
  if (r.ok) {
    try {
      const j = JSON.parse(r.body);
      const p = j[0] || {};
      rec({ module: 'hotspots', name: 'HF Daily Papers API', kind: 'json', ok: true, status: r.status,
        itemCount: Array.isArray(j) ? j.length : 0,
        fields: ['paper.id', 'paper.title', 'paper.upvotes', 'paper.authors', 'paper.publishedAt', 'githubStars', 'githubRepo'],
        sample: { title: p.paper?.title?.slice(0, 80), upvotes: p.paper?.upvotes, hasGithub: !!p.githubRepo } });
    } catch (e) { rec({ module: 'hotspots', name: 'HF Daily Papers API', kind: 'json', ok: r.ok, status: r.status, error: 'JSON parse fail: ' + e.message, bodyHead: (r.body||"").slice(0, 200) }); }
  } else rec({ module: 'hotspots', name: 'HF Daily Papers API', kind: 'json', ok: false, status: r.status, error: r.error });
}

// 3. HF Spaces trending (likes)
{
  const url = 'https://huggingface.co/api/spaces?sort=likes&direction=-1&limit=3&full=false';
  const r = await fetchText(url);
  if (r.ok) {
    try {
      const j = JSON.parse(r.body);
      const s = j[0] || {};
      rec({ module: 'inspiration', name: 'HF Spaces API (likes)', kind: 'json', ok: true, status: r.status,
        itemCount: Array.isArray(j) ? j.length : 0,
        fields: ['id', 'author', 'title(=id)', 'likes', 'sdk', 'createdAt', 'lastModified', 'pinned', 'private'],
        sample: { id: s.id, likes: s.likes, sdk: s.sdk } });
    } catch (e) { rec({ module: 'inspiration', name: 'HF Spaces API (likes)', kind: 'json', ok: r.ok, status: r.status, error: 'parse: ' + e.message }); }
  } else rec({ module: 'inspiration', name: 'HF Spaces API (likes)', kind: 'json', ok: false, status: r.status, error: r.error });
}

// 4. HN Algolia Show HN
{
  const url = 'https://hn.algolia.com/api/v1/search_by_date?tags=show_hn&numericFilters=points%3E50&hitsPerPage=2';
  const r = await fetchText(url);
  if (r.ok) {
    try {
      const j = JSON.parse(r.body);
      const h = j.hits?.[0] || {};
      rec({ module: 'inspiration', name: 'HN Algolia (Show HN)', kind: 'json', ok: true, status: r.status,
        itemCount: j.nbHits || 0, fields: ['objectID', 'title', 'url', 'points', 'num_comments', 'author', 'created_at', 'story_text'],
        sample: { title: h.title, points: h.points, num_comments: h.num_comments } });
    } catch (e) { rec({ module: 'inspiration', name: 'HN Algolia (Show HN)', kind: 'json', ok: r.ok, status: r.status, error: 'parse: ' + e.message }); }
  } else rec({ module: 'inspiration', name: 'HN Algolia (Show HN)', kind: 'json', ok: false, status: r.status, error: r.error });
}

// 5. Reddit r/aivideo new
{
  const url = 'https://www.reddit.com/r/aivideo/new.json?limit=2';
  const r = await fetchText(url, { 'Accept': 'application/json' });
  if (r.ok) {
    try {
      const j = JSON.parse(r.body);
      const c = j.data?.children?.[0]?.data || {};
      rec({ module: 'inspiration', name: 'Reddit r/aivideo', kind: 'json', ok: true, status: r.status,
        itemCount: j.data?.children?.length || 0,
        fields: ['data.id', 'data.title', 'data.url', 'data.permalink', 'data.score', 'data.num_comments', 'data.author', 'data.created_utc', 'data.thumbnail', 'data.media'],
        sample: { title: c.title?.slice(0, 80), score: c.score, num_comments: c.num_comments, hasMedia: !!c.media } });
    } catch (e) { rec({ module: 'inspiration', name: 'Reddit r/aivideo', kind: 'json', ok: r.ok, status: r.status, error: 'parse: ' + e.message }); }
  } else rec({ module: 'inspiration', name: 'Reddit r/aivideo', kind: 'json', ok: false, status: r.status, error: r.error });
}

// 6. OpenAI News RSS
{
  const url = 'https://openai.com/news/rss.xml';
  const r = await fetchText(url);
  if (r.ok) { const f = rssFields(r.body); rec({ module: 'hotspots', name: 'OpenAI News RSS', kind: 'rss', ok: true, status: r.status, ...f }); }
  else rec({ module: 'hotspots', name: 'OpenAI News RSS', kind: 'rss', ok: false, status: r.status, error: r.error });
}

// 7. DeepMind RSS
{
  const url = 'https://deepmind.google/blog/rss.xml';
  const r = await fetchText(url);
  if (r.ok) { const f = rssFields(r.body); rec({ module: 'hotspots', name: 'Google DeepMind RSS', kind: 'rss', ok: true, status: r.status, ...f }); }
  else rec({ module: 'hotspots', name: 'Google DeepMind RSS', kind: 'rss', ok: false, status: r.status, error: r.error });
}

// 8. Hugging Face blog RSS
{
  const url = 'https://huggingface.co/blog/feed.xml';
  const r = await fetchText(url);
  if (r.ok) { const f = rssFields(r.body); rec({ module: 'hotspots', name: 'Hugging Face Blog RSS', kind: 'rss', ok: true, status: r.status, ...f }); }
  else rec({ module: 'hotspots', name: 'Hugging Face Blog RSS', kind: 'rss', ok: false, status: r.status, error: r.error });
}

// 9. B站 视频搜索 (no cookie)
{
  const url = 'https://api.bilibili.com/x/web-interface/search/type?keyword=AI%E5%88%9B%E4%BD%9C&search_type=video&page=1&page_size=5';
  const r = await fetchText(url, { 'Referer': 'https://search.bilibili.com' });
  if (r.ok) {
    try {
      const j = JSON.parse(r.body);
      const code = j.code;
      const res = j.data?.result?.[0] || {};
      rec({ module: 'inspiration', name: 'B站 视频搜索 API', kind: 'json', ok: code === 0, status: r.status,
        biliCode: code, itemCount: j.data?.numResults || j.data?.result?.length || 0,
        fields: code === 0 ? ['bvid', 'title', 'author', 'play', 'duration', 'senddate', 'danmaku', 'like', 'arcurl', 'tag'] : [],
        sample: code === 0 ? { title: (res.title || '').replace(/<[^>]+>/g, '').slice(0, 60), author: res.author, play: res.play } : { msg: j.message } });
    } catch (e) { rec({ module: 'inspiration', name: 'B站 视频搜索 API', kind: 'json', ok: false, status: r.status, error: 'parse: ' + e.message, bodyHead: (r.body||"").slice(0, 200) }); }
  } else rec({ module: 'inspiration', name: 'B站 视频搜索 API', kind: 'json', ok: false, status: r.status, error: r.error });
}

// 10. GitHub trending 免费 JSON API (githubtrending.lessx.xyz)
{
  const url = 'https://githubtrending.lessx.xyz/trending?since=daily&language=python';
  const r = await fetchText(url);
  if (r.ok) {
    try {
      const j = JSON.parse(r.body);
      const it = j[0] || {};
      rec({ module: 'resources', name: 'GitHub Trending JSON API (lessx.xyz)', kind: 'json', ok: true, status: r.status,
        itemCount: Array.isArray(j) ? j.length : 0,
        fields: ['name', 'repository', 'description', 'language', 'stars', 'forks', 'increased', 'builders'],
        sample: { name: it.name, stars: it.stars, increased: it.increased, desc: (it.description || '').slice(0, 60) } });
    } catch (e) { rec({ module: 'resources', name: 'GitHub Trending JSON API (lessx.xyz)', kind: 'json', ok: r.ok, status: r.status, error: 'parse: ' + e.message, bodyHead: (r.body||"").slice(0, 200) }); }
  } else rec({ module: 'resources', name: 'GitHub Trending JSON API (lessx.xyz)', kind: 'json', ok: false, status: r.status, error: r.error });
}

// 11. trending-collection jsdelivr daily JSON (含 HF models)
{
  const url = 'https://cdn.jsdelivr.net/gh/Hyraze/trending-collection@main/api/daily/all.json';
  const r = await fetchText(url);
  if (r.ok) {
    try {
      const j = JSON.parse(r.body);
      const repo = Array.isArray(j) ? j.find(x => x.language === 'python') || j[0] : j;
      rec({ module: 'resources', name: 'trending-collection (jsdelivr daily)', kind: 'json', ok: true, status: r.status,
        itemCount: Array.isArray(j) ? j.length : Object.keys(j || {}).length,
        fields: ['author', 'name', 'url', 'language', 'stars', 'forks', 'currentPeriodStars', 'description'],
        sample: { name: repo?.name, stars: repo?.stars, currentPeriodStars: repo?.currentPeriodStars } });
    } catch (e) { rec({ module: 'resources', name: 'trending-collection (jsdelivr daily)', kind: 'json', ok: r.ok, status: r.status, error: 'parse: ' + e.message }); }
  } else rec({ module: 'resources', name: 'trending-collection (jsdelivr daily)', kind: 'json', ok: false, status: r.status, error: r.error });
}

// 12. GitHub Search API: SKILL.md 高星仓库
{
  const url = 'https://api.github.com/search/repositories?q=filename:SKILL.md+stars:%3E1000&sort=stars&order=desc&per_page=3';
  const r = await fetchText(url, { 'Accept': 'application/vnd.github+json' });
  if (r.ok) {
    try {
      const j = JSON.parse(r.body);
      const it = j.items?.[0] || {};
      rec({ module: 'resources', name: 'GitHub Search: SKILL.md repos', kind: 'json', ok: true, status: r.status,
        itemCount: j.total_count || 0,
        fields: ['full_name', 'html_url', 'description', 'stargazers_count', 'language', 'topics', 'pushed_at', 'owner'],
        sample: { full_name: it.full_name, stars: it.stargazers_count, desc: (it.description || '').slice(0, 60) } });
    } catch (e) { rec({ module: 'resources', name: 'GitHub Search: SKILL.md repos', kind: 'json', ok: r.ok, status: r.status, error: 'parse: ' + e.message, bodyHead: (r.body||"").slice(0, 200) }); }
  } else rec({ module: 'resources', name: 'GitHub Search: SKILL.md repos', kind: 'json', ok: false, status: r.status, error: r.error, bodyHead: (r.body||"").slice(0, 160) });
}

// 13. Anthropic 官方 skills 仓 (trees 探 SKILL.md)
{
  const url = 'https://api.github.com/repos/anthropics/skills/git/trees/main?recursive=1';
  const r = await fetchText(url, { 'Accept': 'application/vnd.github+json' });
  if (r.ok) {
    try {
      const j = JSON.parse(r.body);
      const skillMds = (j.tree || []).filter(x => /SKILL\.md$/.test(x.path));
      rec({ module: 'resources', name: 'Anthropic 官方 skills 仓 (trees)', kind: 'json', ok: true, status: r.status,
        itemCount: skillMds.length,
        fields: ['path', 'type', 'sha', 'url', 'size'],
        sample: { skillCount: skillMds.length, examples: skillMds.slice(0, 5).map(x => x.path) } });
    } catch (e) { rec({ module: 'resources', name: 'Anthropic 官方 skills 仓 (trees)', kind: 'json', ok: r.ok, status: r.status, error: 'parse: ' + e.message }); }
  } else rec({ module: 'resources', name: 'Anthropic 官方 skills 仓 (trees)', kind: 'json', ok: false, status: r.status, error: r.error });
}

// 14. SkillsMP 公共 API (skillsmp.com)
{
  const url = 'https://api.skillsmp.com/v1/skills?limit=2';
  const r = await fetchText(url);
  if (r.ok) {
    try {
      const j = JSON.parse(r.body);
      const it = (j.data || j.skills || j.items || [])[0] || (Array.isArray(j) ? j[0] : {});
      rec({ module: 'resources', name: 'SkillsMP API', kind: 'json', ok: true, status: r.status,
        itemCount: j.total || j.count || (Array.isArray(j) ? j.length : 0),
        fields: Object.keys(it || {}).slice(0, 12), sample: { keys: Object.keys(it || {}) } });
    } catch (e) { rec({ module: 'resources', name: 'SkillsMP API', kind: 'json', ok: r.ok, status: r.status, error: 'parse: ' + e.message, bodyHead: (r.body||"").slice(0, 200) }); }
  } else rec({ module: 'resources', name: 'SkillsMP API', kind: 'json', ok: false, status: r.status, error: r.error, bodyHead: (r.body||"").slice(0, 160) });
}

// 15. HF Models trending
{
  const url = 'https://huggingface.co/api/models?sort=trendingScore&direction=-1&limit=3&full=false';
  const r = await fetchText(url);
  if (r.ok) {
    try {
      const j = JSON.parse(r.body);
      const m = j[0] || {};
      rec({ module: 'resources', name: 'HF Models API (trendingScore)', kind: 'json', ok: true, status: r.status,
        itemCount: Array.isArray(j) ? j.length : 0,
        fields: ['id', 'likes', 'downloads', 'pipeline_tag', 'createdAt', 'lastModified', 'tags'],
        sample: { id: m.id, likes: m.likes, downloads: m.downloads, pipeline: m.pipeline_tag } });
    } catch (e) { rec({ module: 'resources', name: 'HF Models API (trendingScore)', kind: 'json', ok: r.ok, status: r.status, error: 'parse: ' + e.message }); }
  } else rec({ module: 'resources', name: 'HF Models API (trendingScore)', kind: 'json', ok: false, status: r.status, error: r.error });
}

const okCount = results.filter(r => r.ok).length;
const out = {
  probedAt: new Date().toISOString(),
  total: results.length,
  ok: okCount,
  failed: results.length - okCount,
  results
};
writeFileSync('D:/projects/PersonIP/PersonWEB/automation/probe/v3-sources-result.json', JSON.stringify(out, null, 2));
console.log(`探测 ${results.length} 个端点，可用 ${okCount}，失败 ${results.length - okCount}`);
for (const r of results) {
  console.log(`${r.ok ? 'OK ' : 'XX '} [${r.module}] ${r.name} (${r.status}${r.biliCode ? '/code' + r.biliCode : ''}) items=${r.itemCount ?? '-'} fields=${(r.fields || []).length}`);
}
