// CLI 入口：node src/index.mjs [--pipeline=hotspots|ideas|resources|all] [--dry] [--probe]
//
// 流程：collect(各源) → freshness 过滤 → map → (可选) LLM 加工 → submit(去重写入)
// 写入：有 SITE_URL+INGEST_TOKEN 走 /api/ingest；否则本地兜底写 public/data/{collection}.json

import { env } from './config/env.mjs';
import { PIPELINES, enabledSources } from './config/sources.mjs';
import * as hotspots from './pipelines/hotspots.mjs';
import * as ideas from './pipelines/ideas.mjs';
import * as resources from './pipelines/resources.mjs';
import { submit } from './core/ingest.mjs';
import { enrichBatch } from './core/llm.mjs';
import { isFresh } from './util.mjs';
import { log } from './core/logger.mjs';

const PIPE_MOD = { hotspots, ideas, resources };

/**
 * 拉取后台「数据源矩阵」保存的停用清单（GET /api/srcs → sys:srcs:disabled）。
 * 网络失败或未配置 SITE_URL 时返回空集，不影响采集主链路。
 */
async function fetchRemoteDisabled() {
  if (!env.SITE_URL) return new Set();
  try {
    const res = await fetch(`${env.SITE_URL.replace(/\/$/, '')}/api/srcs`, { signal: AbortSignal.timeout(10000) });
    if (!res.ok) return new Set();
    const data = await res.json();
    return new Set(Array.isArray(data.disabled) ? data.disabled : []);
  } catch {
    return new Set();
  }
}

function parseArgs(argv) {
  const a = { pipeline: 'all', dry: false, probe: false };
  for (const arg of argv) {
    if (arg === '--dry') a.dry = true;
    else if (arg === '--probe') a.probe = true;
    else if (arg.startsWith('--pipeline=')) a.pipeline = arg.split('=')[1];
  }
  return a;
}

async function runPipeline(name, { dry, probe }) {
  const def = PIPELINES[name];
  const mod = PIPE_MOD[name];
  const remoteDisabled = await fetchRemoteDisabled();
  let sources = enabledSources(name);
  if (remoteDisabled.size) {
    const skipped = sources.filter((s) => remoteDisabled.has(s.adapter.id));
    sources = sources.filter((s) => !remoteDisabled.has(s.adapter.id));
    for (const s of skipped) log.warn(name, `源 ${s.adapter.id} 被后台数据源矩阵停用，跳过`);
  }
  log.info(name, `管道启动：集合=${def.collection}，启用源=${sources.length}`);

  let rawAll = [];
  const perSource = [];
  for (const s of sources) {
    try {
      const ctx = { env, cfg: s.cfg || {} };
      const raw = await s.adapter.collect(ctx);
      perSource.push({ id: s.adapter.id, count: raw.length, ok: true });
      rawAll = rawAll.concat(raw);
    } catch (e) {
      perSource.push({ id: s.adapter.id, count: 0, ok: false, error: e.message });
      log.warn(name, `源 ${s.adapter.id} 失败: ${e.message}`);
    }
  }
  log.info(name, `原始采集合计 ${rawAll.length} 条`);
  // 每源产出逐条呈现（probe 与真实采集都打印，便于核对每个源的真实结果）
  for (const ps of perSource) {
    log.info(name, `  源 ${ps.id}: ${ps.ok ? ps.count + ' 条' : '失败(' + ps.error + ')'}`);
  }

  if (probe) {
    return { pipeline: name, raw: rawAll.length };
  }

  // 新鲜度过滤（按管道配置的采集窗口）
  const days = env.freshDays[mod.meta.freshKey] ?? 30;
  const fresh = rawAll.filter((r) => isFresh(r.publishedAt, days));
  log.info(name, `新鲜度过滤(${days}天): ${rawAll.length} → ${fresh.length}`);

  // 映射为集合条目
  let entries = fresh.map((r) => mod.mapEntry(r));

  // 可选 LLM 加工（无 Key 自动跳过，用摘要截断+信号热度兜底）
  const enriched = await enrichBatch(def.module, entries);
  if (enriched) {
    entries = entries.map((e, i) => {
      const r = enriched[i];
      if (!r) return e;
      return {
        ...e,
        summary: r.summary || e.summary,
        why: r.why || e.why,
        tags: r.tags || [],
        heat: r.heat || e.heat,
        llmEnriched: true,
      };
    });
  }

  // 运行内去重（mapEntry 已靠 externalId 保证 id 唯一）
  const seen = new Set();
  entries = entries.filter((e) => {
    if (seen.has(e.id)) return false;
    seen.add(e.id);
    return true;
  });
  log.info(name, `映射后待提交 ${entries.length} 条`);

  const res = await submit(name, def.collection, entries, { dry });
  return { pipeline: name, ...res };
}

const args = parseArgs(process.argv.slice(2));
const names = args.pipeline === 'all' ? Object.keys(PIPELINES) : [args.pipeline];
if (!names.every((n) => PIPELINES[n])) {
  log.error('cli', `未知管道: ${args.pipeline}`);
  process.exit(1);
}

log.info('cli', `模式: ${args.probe ? 'probe' : args.dry ? 'dry-run' : 'collect'}`);
log.info(
  'cli',
  env.SITE_URL && env.INGEST_TOKEN
    ? `写入目标: 远程 ${env.SITE_URL}/api/ingest`
    : '写入目标: 本地 public/data/*.json（未配置 SITE_URL/INGEST_TOKEN）',
);

const results = [];
for (const n of names) results.push(await runPipeline(n, args));

console.log('\n==== 采集汇总 ====');
for (const r of results) {
  if (args.probe) console.log(`· ${r.pipeline}: 原始 ${r.raw} 条`);
  else {
    const extra = r.queued ? `（${r.queued} 条已入待补传队列，下轮重试）` : '';
    console.log(`· ${r.pipeline}: +${r.added} / 跳过${r.skipped} / 失败${r.failed}${extra}`);
  }
}
