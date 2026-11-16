/**
 * v2-prototype.html 完整性校验（改动后必跑）
 * 运行：node automation/probe/verify-prototype.mjs
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const p = join(here, '..', '..', 'docs', 'v2-prototype.html');
const html = readFileSync(p, 'utf8');
const script = (html.match(/<script>([\s\S]*?)<\/script>/) || [])[1];
if (!script) throw new Error('script 标签未找到');

// 万能 DOM mock：任何属性/调用都安全返回
const any = new Proxy(function () {}, {
  get(t, k) {
    if (k === 'length') return 0;
    if (k === Symbol.iterator) return [][Symbol.iterator].bind([]);
    if (k === 'toString') return () => '';
    return any;
  },
  set() { return true; }, apply() { return any; }, has() { return true; },
});
const noop = () => 0;
const exported = '\nreturn { SCREENS, SOURCES, CARDS, STEPS, DRAFTS, getRender, state };';
const fn = new Function('document', 'window', 'setInterval', 'setTimeout', 'clearInterval',
  'navigator', 'location', 'localStorage', 'console', script + exported);
const api = fn(any, any, noop, noop, noop, any, any, any, console);

let fails = 0;
console.log('=== 1. 逐屏渲染');
for (const k of Object.keys(api.SCREENS)) {
  try {
    api.state.q = ''; api.state.chip = '全部'; api.state.srcFilter = '全部';
    api.state.draftFilter = '全部'; api.state.bpTab = 'features';
    api.state.detail = null; api.state.runStep = -1; api.state.runLogs = [];
    const h = api.getRender(k);
    if (typeof h !== 'string' || h.length < 200) throw new Error('输出异常 ' + h?.length);
  } catch (e) { fails++; console.log('FAIL', k, e.message); }
}
console.log(`screens: ${Object.keys(api.SCREENS).length} | render failures: ${fails}`);

console.log('=== 2. SOURCES 结构');
const allowedSt = new Set(['ok', 'warn', 'fail', 'off', 'auto']);
const mods = {};
let bad = 0;
api.SOURCES.forEach((s, i) => {
  for (const f of ['m', 'tier', 'name', 'ep', 'level', 'freq', 'st', 'give', 'gap', 'pub', 'note']) {
    if (!(f in s)) { console.log('MISSING', i, f); bad++; }
  }
  if (!allowedSt.has(s.st)) { console.log('BAD st', i, s.st); bad++; }
  mods[s.m] = (mods[s.m] || 0) + 1;
});
console.log(`sources: ${api.SOURCES.length} | 结构问题: ${bad}`);
console.log('by module:', JSON.stringify(mods));

console.log('=== 3. data-act 分支覆盖');
const acts = [...new Set([...script.matchAll(/data-act="([a-zA-Z]+)"/g)].map(m => m[1]))];
const handled = new Set([...script.matchAll(/a\s*===\s*"([a-zA-Z]+)"/g)].map(m => m[1]));
const unhandled = acts.filter(a => !handled.has(a));
console.log(`data-act: ${acts.length} | handler 字面量: ${handled.size} | unhandled: ${unhandled.length ? unhandled.join(', ') : 'none'}`);

console.log('=== 4. 残留错误文案');
const stale = [
  ['工作流 JSON 全量', 'n8n 旧宣称'],
  ['冲突裁决口径', '旧口径说明'],
  ['683', 'HN 评论数旧值'],
  ['完整工作流 JSON', 'n8n 旧宣称'],
];
stale.forEach(([txt, label]) => { if (html.includes(txt)) console.log('STALE', label, txt); });
console.log('checked', stale.length, 'items');

console.log('=== 5. 实采证据文件');
for (const f of ['sources-v2-result.json', 'sources-v2b-result.json', 'sources-v2c-result.json', 'DATA-SOURCES-V2.md']) {
  const fp = f.endsWith('.md') ? join(here, '..', '..', 'docs', f) : join(here, f);
  try { const s = readFileSync(fp, 'utf8'); console.log('OK', f, s.length, 'bytes'); }
  catch (e) { console.log('MISSING', f); fails++; }
}

if (fails || bad || unhandled.length) { console.log('\nRESULT: FAIL'); process.exit(1); }
console.log('\nRESULT: PASS');
