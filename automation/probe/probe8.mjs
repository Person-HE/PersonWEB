/**
 * 第八轮：Skills 全站宽发现 + 质量门槛实测
 * 目标：不靠固定清单仓，验证哪些检索条件能在全站范围内筛出「离散 Skill 包」
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const UA = { 'User-Agent': 'Mozilla/5.0 personweb-probe', Accept: 'application/vnd.github+json' };

const QUERIES = [
  ['topic:agent-skills', 'topic:agent-skills'],
  ['topic:claude-skills', 'topic:claude-skills'],
  ['topic:skills', 'topic:skills'],
  ['agent skill in:name,description stars:>30', 'agent skill in:name,description stars:>30'],
  ['claude skill in:name,description stars:>30', 'claude skill in:name,description stars:>30'],
  ['awesome claude skills in:name,description', 'awesome claude skills in:name,description'],
  ['skill in:name stars:>100', 'skill in:name stars:>100'],
];

async function search(q) {
  const r = await fetch(`https://api.github.com/search/repositories?q=${encodeURIComponent(q)}&sort=stars&order=desc&per_page=8`, { headers: UA });
  if (r.status !== 200) return { status: r.status, message: (await r.json()).message };
  const j = await r.json();
  return {
    status: 200, total: j.total_count,
    items: (j.items || []).map(x => ({ full_name: x.full_name, stars: x.stargazers_count, pushed: x.pushed_at?.slice(0, 10), archived: x.archived, fork: x.fork, topics: x.topics?.slice(0, 6), desc: (x.description || '').slice(0, 80) })),
  };
}

// 代码搜索：filename:SKILL.md（需鉴权，测一下未认证是否可用）
async function codeSearch() {
  const r = await fetch('https://api.github.com/search/code?q=filename:SKILL.md&per_page=5', { headers: UA });
  const j = await r.json().catch(() => ({}));
  return { status: r.status, message: j.message, total: j.total_count, items: (j.items || []).slice(0, 5).map(x => x.repository?.full_name) };
}

const out = { fetchedAt: new Date().toISOString(), queries: {}, codeSearch: {} };
for (const [label, q] of QUERIES) out.queries[label] = await search(q);
out.codeSearch = await codeSearch();

mkdirSync(__dirname, { recursive: true });
writeFileSync(join(__dirname, 'probe8-result.json'), JSON.stringify(out, null, 2), 'utf8');

for (const [label, v] of Object.entries(out.queries)) {
  console.log(`=== ${label} [${v.status}] total=${v.total ?? v.message}`);
  (v.items || []).forEach(x => console.log(`   ${x.full_name} ★${x.stars} ${x.pushed}${x.archived ? ' [ARCH]' : ''} — ${x.desc}`));
}
console.log('\n代码搜索 filename:SKILL.md', JSON.stringify(out.codeSearch));
