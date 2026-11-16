/**
 * 第九轮 probe 深挖（v2c）
 * 目标：确认「灵感/资料」页要的 步骤、提示词、参数、SKILL.md 到底能不能自动拿到
 * 只记录真实返回，不做推测。
 * 运行：node automation/probe/probe-sources-v2c.mjs
 */
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const UA = { 'User-Agent': 'Mozilla/5.0 personweb-probe/2.2', Accept: 'application/json, text/plain, */*' };
async function get(url) {
  const c = new AbortController(); const t = setTimeout(() => c.abort(), 20000);
  try { const r = await fetch(url, { headers: UA, signal: c.signal }); return { ok: r.ok, status: r.status, text: await r.text() }; }
  catch (e) { return { ok: false, status: null, error: String(e.message || e), text: '' }; }
  finally { clearTimeout(t); }
}
const out = { fetchedAt: new Date().toISOString() };

// 1) n8n 模板列表：nodes 内部到底有什么
{
  const r = await get('https://api.n8n.io/api/templates/search?page=1&rows=3');
  const o = { url: r.url, status: r.status, ok: r.ok, error: r.error || null };
  if (r.ok) {
    const j = JSON.parse(r.text);
    o.rootKeys = Object.keys(j);
    const arrKey = Object.keys(j).find(k => Array.isArray(j[k]) && j[k].length && typeof j[k][0] === 'object');
    o.arrayKey = arrKey;
    o.count = arrKey ? j[arrKey].length : null;
    const t = j[arrKey]?.[0];
    o.templateKeys = t ? Object.keys(t) : [];
    o.templateSample = t ? { id: t.id, name: t.name, totalViews: t.totalViews, price: t.price, createdAt: t.createdAt, descriptionHead: String(t.description || '').slice(0, 200) } : null;
    o.nodesType = Array.isArray(t?.nodes) ? 'array' : typeof t?.nodes;
    o.nodesCount = Array.isArray(t?.nodes) ? t.nodes.length : null;
    const n0 = Array.isArray(t?.nodes) ? t.nodes[0] : null;
    o.nodeKeys = n0 && typeof n0 === 'object' ? Object.keys(n0) : [];
    o.nodeSample = n0 ? JSON.stringify(n0).slice(0, 600) : null;
    // 扫全部 nodes：是否存在 parameters / prompt / credentials / type
    const all = Array.isArray(t?.nodes) ? t.nodes : [];
    o.nodesWithParameters = all.filter(n => n && 'parameters' in n).length;
    o.nodesWithPromptText = all.filter(n => n && JSON.stringify(n).toLowerCase().includes('prompt')).length;
    o.nodeTypeList = all.map(n => n?.type || n?.name || '').slice(0, 20);
    o.workflowKeys = t?.workflow && typeof t.workflow === 'object' ? Object.keys(t.workflow) : null;
  }
  out.n8n = o;
  console.log('=== n8n 模板列表'); console.log(JSON.stringify(o, null, 1).slice(0, 2600));
}

// 2) GitHub trees 找 SKILL.md，再 raw 拉一份看真实内容结构
{
  const r = await get('https://api.github.com/repos/anthropics/skills/git/trees/main?recursive=1');
  const o = { status: r.status, ok: r.ok };
  if (r.ok) {
    const j = JSON.parse(r.text);
    o.treeTotal = j.tree?.length;
    o.truncated = j.truncated;
    o.skillMdPaths = (j.tree || []).filter(x => x.path.endsWith('SKILL.md')).map(x => x.path).slice(0, 6);
    o.skillMdCount = (j.tree || []).filter(x => x.path.endsWith('SKILL.md')).length;
    if (o.skillMdPaths[0]) {
      const rr = await get('https://raw.githubusercontent.com/anthropics/skills/main/' + o.skillMdPaths[0]);
      o.rawStatus = rr.status; o.rawBytes = rr.text.length;
      o.rawHead = rr.text.slice(0, 400);
      o.hasYamlFrontmatter = /^---[\s\S]*?---/.test(rr.text);
      o.frontmatterKeys = [...rr.text.slice(0, 600).matchAll(/^([a-zA-Z-]+):/gm)].map(m => m[1]);
      o.markdownHeadings = [...rr.text.matchAll(/^#{1,3} (.+)$/gm)].map(m => m[1]).slice(0, 10);
    }
  }
  out.githubSkills = o;
  console.log('=== GitHub SKILL.md'); console.log(JSON.stringify(o, null, 1).slice(0, 2200));
}

// 3) B站 view：打印 stat / owner 的真实数值样本
{
  const r = await get('https://api.bilibili.com/x/web-interface/view?aid=170001');
  const o = { status: r.status, ok: r.ok };
  if (r.ok) {
    const j = JSON.parse(r.text);
    o.code = j.code;
    o.data = j.data ? {
      bvid: j.data.bvid, title: j.data.title, pic: j.data.pic, pubdate: j.data.pubdate,
      duration: j.data.duration, desc: String(j.data.desc || '').slice(0, 80),
      owner: j.data.owner, stat: j.data.stat,
    } : null;
  }
  out.bilibili = o;
  console.log('=== B站 view'); console.log(JSON.stringify(o, null, 1).slice(0, 1600));
}

writeFileSync(join(__dirname, 'sources-v2c-result.json'), JSON.stringify(out, null, 2), 'utf8');
console.log('\nDONE');
