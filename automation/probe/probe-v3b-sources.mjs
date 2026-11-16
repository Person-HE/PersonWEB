// 补测：能达的 GitHub 检索（修正 SKILL.md 查询词 + skills/prompts 主题）
import { writeFileSync } from 'node:fs';
const TIMEOUT = 12000;
async function jget(url) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), TIMEOUT);
  try {
    const r = await fetch(url, { headers: { 'User-Agent': 'PersonWEB-probe', 'Accept': 'application/vnd.github+json' }, signal: ctrl.signal });
    const body = await r.text();
    let j = null; try { j = JSON.parse(body); } catch {}
    return { ok: r.ok, status: r.status, j, raw: body.slice(0, 160) };
  } catch (e) { return { ok: false, status: 0, error: e.message }; }
  finally { clearTimeout(t); }
}
const out = [];
// 修正：SKILL.md in:path
{
  const r = await jget('https://api.github.com/search/repositories?q=SKILL.md+in:path+stars:%3E500&sort=stars&order=desc&per_page=3');
  const items = r.j?.items || [];
  out.push({ q: 'SKILL.md in:path stars>500', ok: r.ok, total: r.j?.total_count, n: items.length,
    sample: items.slice(0,3).map(i => ({ full_name: i.full_name, stars: i.stargazers_count, desc: (i.description||'').slice(0,50) })) });
}
// topic:claude-skills
{
  const r = await jget('https://api.github.com/search/repositories?q=topic:claude-skills+stars:%3E1000&sort=stars&order=desc&per_page=3');
  const items = r.j?.items || [];
  out.push({ q: 'topic:claude-skills stars>1000', ok: r.ok, total: r.j?.total_count, n: items.length,
    sample: items.slice(0,3).map(i => ({ full_name: i.full_name, stars: i.stargazers_count, desc: (i.description||'').slice(0,50) })) });
}
// topic:prompt-engineering / prompts
{
  const r = await jget('https://api.github.com/search/repositories?q=topic:prompt-engineering+stars:%3E1000&sort=stars&order=desc&per_page=3');
  const items = r.j?.items || [];
  out.push({ q: 'topic:prompt-engineering stars>1000', ok: r.ok, total: r.j?.total_count, n: items.length,
    sample: items.slice(0,3).map(i => ({ full_name: i.full_name, stars: i.stargazers_count, desc: (i.description||'').slice(0,50) })) });
}
// topic:ai-agents 爆火项目
{
  const r = await jget('https://api.github.com/search/repositories?q=topic:ai-agents+created:%3E2026-10-01&sort=stars&order=desc&per_page=3');
  const items = r.j?.items || [];
  out.push({ q: 'topic:ai-agents created>2026-10-01', ok: r.ok, total: r.j?.total_count, n: items.length,
    sample: items.slice(0,3).map(i => ({ full_name: i.full_name, stars: i.stargazers_count, desc: (i.description||'').slice(0,50) })) });
}
// awesome-claude-skills README 直读（确认是策展索引）
{
  const r = await jget('https://api.github.com/repos/iskandaryv/awesome-claude-skills/contents/README.md');
  let names = [];
  if (r.j?.content) {
    const txt = Buffer.from(r.j.content, 'base64').toString('utf8');
    names = (txt.match(/github\.com\/[\w.-]+\/[\w.-]+/g) || []).slice(0, 8);
  }
  out.push({ q: 'awesome-claude-skills README', ok: r.ok, repoLinksFound: names.length, sample: names });
}
// anthropics/skills 单 SKILL.md 内容结构（拿 frontmatter 字段名）
{
  const r = await jget('https://raw.githubusercontent.com/anthropics/skills/main/skills/algorithmic-art/SKILL.md');
  let fm = {};
  if (r.raw) {
    const m = r.raw.match(/^---\n([\s\S]*?)\n---/);
    if (m) m[1].split('\n').forEach(l => { const i = l.indexOf(':'); if (i>0) fm[l.slice(0,i).trim()] = l.slice(i+1).trim().slice(0,40); });
  }
  out.push({ q: 'anthropics/skills SKILL.md frontmatter', ok: r.ok, fields: Object.keys(fm), sample: fm });
}
writeFileSync('D:/projects/PersonIP/PersonWEB/automation/probe/v3b-sources-result.json', JSON.stringify(out, null, 2));
console.log('补测完成：');
for (const o of out) console.log(JSON.stringify(o).slice(0, 400));
