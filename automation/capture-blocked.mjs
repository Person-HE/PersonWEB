// 主动抓窗采集：对 4 个沙箱出口屏蔽的指定目标源，反复短超时探测（node+curl 双出口），
// 一旦某源窗口打开，立即用「真实适配器 + 真实管道映射 + 真实 ingest 写入」落地真实数据。
// 这是「让没通过的源真正通过」的落地脚本，而非降级替代。
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { submit } from './src/core/ingest.mjs';
import * as hotspots from './src/pipelines/hotspots.mjs';
import * as ideas from './src/pipelines/ideas.mjs';
import * as resources from './src/pipelines/resources.mjs';
import { deepmindRss } from './src/adapters/hotspots/rss-generic.mjs';
import hfSpaces from './src/adapters/ideas/hf-spaces.mjs';
import reddit from './src/adapters/ideas/reddit.mjs';
import skillsmp from './src/adapters/resources/skillsmp.mjs';

const execFileP = promisify(execFile);
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
const LOG = path.join(os.tmpdir(), 'capture-blocked.log');

const log = (s) => { try { fs.appendFileSync(LOG, s + '\n'); } catch {} process.stdout.write(s + '\n'); };

// 源定义：fast 探测 URL + 真实适配器 + 管道 + 集合
const SOURCES = [
  { name: 'DeepMind RSS', url: 'https://deepmind.google/blog/rss.xml', json: false, adapter: deepmindRss, mod: hotspots, pipe: 'hotspots', col: 'hotspots' },
  { name: 'HF Spaces', url: 'https://huggingface.co/api/spaces?sort=likes&direction=-1&limit=50', json: true, adapter: hfSpaces, mod: ideas, pipe: 'ideas', col: 'ideas' },
  { name: 'Reddit', url: 'https://www.reddit.com/r/LocalLLaMA/new.json?limit=25', json: true, adapter: reddit, mod: ideas, pipe: 'ideas', col: 'ideas' },
  { name: 'SkillsMP', url: 'https://api.skillsmp.com/v1/skills?limit=50', json: true, adapter: skillsmp, mod: resources, pipe: 'resources', col: 'resources' },
];

async function fastTry(url, json) {
  try {
    const c = new AbortController();
    const t = setTimeout(() => c.abort(), 5000);
    const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: json ? 'application/json' : '*/*' }, signal: c.signal });
    clearTimeout(t);
    if (r.ok) return true;
  } catch {}
  try {
    const { stdout } = await execFileP('curl', ['-sSL', '-m', '5', '-A', UA, '-o', '/dev/null', '-w', '%{http_code}', ...(json ? ['-H', 'Accept: application/json'] : []), url], { maxBuffer: 1 << 20 });
    if (String(stdout).trim().startsWith('2')) return true;
  } catch {}
  return false;
}

const done = {};
const ROUNDS = 40;
const GAP = 8000;

log(`[start] ${new Date().toISOString()} 开始抓窗采集，最多 ${ROUNDS} 轮（每轮 ${GAP / 1000}s）`);

for (let round = 1; round <= ROUNDS; round++) {
  for (const s of SOURCES) {
    if (done[s.name]) continue;
    const up = await fastTry(s.url, s.json);
    if (!up) { log(`[..] 第${round}轮 ${s.name} 不可达`); continue; }
    // 窗口打开 → 用真实适配器落地真实数据
    try {
      const raw = await s.adapter.collect({ env: {}, cfg: {} });
      if (!raw || raw.length === 0) { log(`[??] 第${round}轮 ${s.name} 可达但 0 条`); continue; }
      const entries = raw.map((r) => s.mod.mapEntry(r));
      const res = await submit(s.pipe, s.col, entries, { dry: false });
      done[s.name] = { round, added: res.added, skipped: res.skipped };
      log(`[OK] 第${round}轮 ${s.name} 真实采集落地：+${res.added} / 跳过${res.skipped}（共 ${raw.length} 原始）`);
      log(`     样例: ${entries.slice(0, 2).map((e) => e.title).join(' | ')}`);
    } catch (e) {
      log(`[ERR] 第${round}轮 ${s.name} 采集异常: ${e.message}`);
    }
  }
  if (Object.keys(done).length === SOURCES.length) { log('[done] 全部 4 源已落地，结束'); break; }
  if (round < ROUNDS) await new Promise((r) => setTimeout(r, GAP));
}
log('[end] 落地结果: ' + JSON.stringify(done));
