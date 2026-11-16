// 采集结果统计：对每个模块集合做来源分布 + 质量校验 + 样例呈现
// 只读，不改数据。用法：node report.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(__dirname, '..');
const DATA = path.join(REPO, 'public', 'data');

const MODULES = [
  { key: 'hotspots', label: 'AI 热点' },
  { key: 'ideas', label: 'AI 灵感' },
  { key: 'resources', label: '资料库' },
];

function isBadUrl(u) {
  if (!u) return true;
  return /undefined|null|\bNaN\b/.test(u);
}

for (const m of MODULES) {
  const file = path.join(DATA, `${m.key}.json`);
  let arr = [];
  try { arr = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { /* empty */ }
  const bySource = {};
  for (const e of arr) bySource[e.sourceName || '未知'] = (bySource[e.sourceName || '未知'] || 0) + 1;

  const noId = arr.filter((e) => !e.id).length;
  const dupIds = arr.length - new Set(arr.map((e) => e.id)).size;
  const badUrl = arr.filter((e) => isBadUrl(e.sourceUrl)).length;
  const nonDraft = arr.filter((e) => e.status !== 'draft').length;
  const nonAuto = arr.filter((e) => e.source !== 'auto').length;
  const emptyWhy = arr.filter((e) => !e.why || !String(e.why).trim()).length;
  const heatDist = arr.reduce((m, e) => { const h = e.heat ?? 'na'; m[h] = (m[h] || 0) + 1; return m; }, {});

  console.log(`\n========== ${m.key} (${m.label}) — 共 ${arr.length} 条 ==========`);
  console.log('来源分布:');
  for (const [k, v] of Object.entries(bySource).sort((a, b) => b[1] - a[1])) {
    console.log(`  ${String(v).padStart(4)}  ${k}`);
  }
  console.log(`质量校验: 缺id=${noId} 重复id=${dupIds} 坏链=${badUrl} 非draft=${nonDraft} 非auto=${nonAuto} why空=${emptyWhy}`);
  console.log(`热度分布: ${JSON.stringify(heatDist)}`);
  console.log('样例(前4):');
  for (const e of arr.slice(0, 4)) {
    console.log(`  · [${e.sourceName}] ${String(e.title).slice(0, 48)}`);
    console.log(`     why: ${String(e.why).slice(0, 70)}`);
  }
}
