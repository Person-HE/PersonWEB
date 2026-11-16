/**
 * 第七轮：Skills / MCP 源定稿实测
 * - 锚点仓库 trees 解析：SKILL.md / README / manifest 数量与样本路径
 * - 候选注册表可达性：skills.sh、LobeHub GitHub、awesome-mcp-servers
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const UA = { 'User-Agent': 'Mozilla/5.0 personweb-probe' };

async function tree(repo) {
  const r = await fetch(`https://api.github.com/repos/${repo}/git/trees/HEAD?recursive=1`, { headers: UA });
  if (!r.ok) return { status: r.status };
  const j = await r.json();
  const paths = (j.tree || []).map(x => x.path);
  const skillMd = paths.filter(p => /SKILL\.md$/i.test(p));
  const readme = paths.filter(p => /README\.md$/i.test(p));
  const manifest = paths.filter(p => /(skill\.json|manifest\.json|\.mcp\.json|package\.json)$/i.test(p));
  return { status: r.status, entries: paths.length, skillMd: skillMd.length, readme: readme.length, manifest: manifest.length, sampleSkillMd: skillMd.slice(0, 8), sampleReadme: readme.slice(0, 8) };
}

const ANCHORS = [
  'anthropics/skills',
  'ComposioHQ/awesome-claude-skills',
  'alirezarezvani/claude-skills',
  'travisvn/awesome-claude-skills',
  'punkpeye/awesome-mcp-servers',
];

const out = { fetchedAt: new Date().toISOString(), repos: {}, registries: {} };
for (const repo of ANCHORS) out.repos[repo] = await tree(repo);

async function head(url) {
  const c = new AbortController(); const t = setTimeout(() => c.abort(), 10000);
  try { const r = await fetch(url, { headers: UA, signal: c.signal, redirect: 'follow' }); const t2 = await r.text(); return { status: r.status, bytes: t2.length, ct: r.headers.get('content-type') || '', hasData: /SKILL|skill|mcp|manifest/i.test(t2) }; }
  catch (e) { return { error: String(e.message || e) } }
  finally { clearTimeout(t); }
}
for (const [k, u] of Object.entries({
  'skills.sh': 'https://skills.sh/',
  'LobeHub skills github': 'https://github.com/lobehub/lobe-chat-agents',
  'LobeHub skills api': 'https://lobehub.com/api/skills',
})) out.registries[k] = await head(u);

mkdirSync(__dirname, { recursive: true });
writeFileSync(join(__dirname, 'probe7-result.json'), JSON.stringify(out, null, 2), 'utf8');

for (const [repo, v] of Object.entries(out.repos)) {
  console.log(`=== ${repo} [${v.status}] 条目=${v.entries} SKILL.md=${v.skillMd} README=${v.readme} manifest=${v.manifest}`);
  (v.sampleSkillMd || []).forEach(p => console.log('   SKILL:', p));
}
console.log('\n=== 注册表 ===');
for (const [k, v] of Object.entries(out.registries)) console.log(k, JSON.stringify(v));
