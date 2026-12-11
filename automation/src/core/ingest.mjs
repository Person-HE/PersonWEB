// 写入层：远程 POST /api/ingest 或 本地兜底写 public/data/{collection}.json
// 双写都做跨运行去重（fingerprint 落 seen 缓存，对应线上 sys:seen:{collection}）

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { env } from '../config/env.mjs';
import { log } from './logger.mjs';
import { fingerprint } from './fingerprint.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..', '..', '..'); // automation/src/core -> repo
const CACHE_DIR = path.resolve(REPO_ROOT, 'automation', '.cache');
const DATA_DIR = path.resolve(REPO_ROOT, 'public', 'data');
const SPOOL_DIR = path.join(CACHE_DIR, 'spool');

// 网络重试策略：Cloudflare 边缘在本机偶发 TLS/连接握手超时（undici 默认 10s 连接超时，
// 实测会出现 fetch failed 且 cause=UND_ERR_CONNECT_TIMEOUT），单发一次会整批丢失。
const RETRY_DELAYS = [2000, 5000, 12000, 25000];
const REQUEST_TIMEOUT = 45000;

function spoolFile(collection) {
  return path.join(SPOOL_DIR, `${collection}.json`);
}

function loadSpool(collection) {
  try {
    const arr = JSON.parse(fs.readFileSync(spoolFile(collection), 'utf8'));
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

function saveSpool(collection, entries) {
  try {
    if (!entries.length) {
      fs.rmSync(spoolFile(collection), { force: true });
      return 0;
    }
    fs.mkdirSync(SPOOL_DIR, { recursive: true });
    fs.writeFileSync(spoolFile(collection), JSON.stringify(entries));
    return entries.length;
  } catch (e) {
    log.error('ingest', `待补传队列写入失败：${e.message}`);
    return 0;
  }
}

function errText(e) {
  const code = e?.cause?.code || e?.cause?.errno || '';
  const detail = e?.cause?.message && e.cause.message !== e.message ? ` / ${e.cause.message}` : '';
  return `${e?.name || 'Error'}: ${e?.message || e}${code ? ` (${code})` : ''}${detail}`;
}

/** 带重试的 fetch：网络异常/5xx/429 重试，4xx（除 429）直接失败 */
async function fetchRetry(url, options, label) {
  let lastErr;
  for (let i = 0; i <= RETRY_DELAYS.length; i++) {
    const t0 = Date.now();
    try {
      const resp = await fetch(url, { ...options, signal: AbortSignal.timeout(REQUEST_TIMEOUT) });
      if (resp.status === 429 || resp.status >= 500) {
        lastErr = new Error(`HTTP ${resp.status}`);
        log.warn('ingest', `${label} 第${i + 1}次 HTTP ${resp.status}，重试中`);
        if (i < RETRY_DELAYS.length) {
          await new Promise((r) => setTimeout(r, RETRY_DELAYS[i]));
          continue;
        }
        return resp;
      }
      if (i > 0) log.info('ingest', `${label} 第${i + 1}次重试成功（${Date.now() - t0}ms）`);
      return resp;
    } catch (e) {
      lastErr = e;
      log.warn('ingest', `${label} 第${i + 1}次连接失败：${errText(e)}`);
      if (i < RETRY_DELAYS.length) await new Promise((r) => setTimeout(r, RETRY_DELAYS[i]));
    }
  }
  throw lastErr;
}

function seenFile(collection) {
  return path.join(CACHE_DIR, `seen-${collection}.json`);
}
function loadSeen(collection) {
  try {
    const arr = JSON.parse(fs.readFileSync(seenFile(collection), 'utf8'));
    return new Set(arr);
  } catch {
    return new Set();
  }
}
function saveSeen(collection, set) {
  fs.mkdirSync(CACHE_DIR, { recursive: true });
  fs.writeFileSync(seenFile(collection), JSON.stringify([...set]));
}

/**
 * @param {string} pipeline 管道名
 * @param {string} collection 目标集合
 * @param {Array<object>} entries 已映射好的集合条目（需含 externalId / sourceName / id）
 * @param {{dry?:boolean, runId?:string}} opts
 */
export async function submit(pipeline, collection, entries, opts = {}) {
  const { dry = false, runId = `${pipeline}-${Date.now()}` } = opts;

  // 先把上一轮没写成功的补传队列捞出来，一起重试
  const spooled = loadSpool(collection);
  if (spooled.length) log.info('ingest', `发现上轮待补传 ${spooled.length} 条（${collection}），本轮一并重试`);
  const merged = [...spooled, ...entries];
  const byId = new Map();
  for (const e of merged) {
    const key = e.id || e.externalId;
    if (!key || byId.has(key)) continue;
    byId.set(key, e);
  }

  const seen = loadSeen(collection);
  const fresh = [];
  let skipped = 0;
  for (const e of byId.values()) {
    const fp = e.fingerprint || fingerprint(e.sourceName || pipeline, e.externalId || e.id);
    if (seen.has(fp)) {
      skipped++;
      continue;
    }
    fresh.push({ ...e, fingerprint: fp });
  }

  if (dry) {
    log.info('ingest', `[dry] ${pipeline}: 本次新 ${fresh.length}，已见 ${skipped}，共 ${entries.length}`);
    for (const e of fresh.slice(0, 8)) {
      log.info('ingest', `   · ${e.title?.slice(0, 60)}  (${e.sourceName})`);
    }
    return { added: 0, skipped, failed: 0, preview: fresh.slice(0, 5) };
  }

  // 远程：POST /api/ingest（带重试；最终失败则排队到 .cache/spool 等下一轮补传）
  if (env.SITE_URL && env.INGEST_TOKEN) {
    try {
      const resp = await fetchRetry(
        `${env.SITE_URL.replace(/\/$/, '')}/api/ingest`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${env.INGEST_TOKEN}`,
          },
          body: JSON.stringify({ runId, pipeline, collection, items: fresh }),
        },
        `POST /api/ingest(${collection})`,
      );
      const body = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        log.error('ingest', `远程写入失败 ${resp.status}: ${JSON.stringify(body)}`);
        const queued = saveSpool(collection, fresh);
        if (queued) log.warn('ingest', `${queued} 条已入待补传队列，下轮自动重试`);
        return { added: 0, skipped, failed: fresh.length, queued };
      }
      log.info('ingest', `远程写入成功: +${body.added} / 跳过${body.skipped} / 失败${body.failed}`);
      // 即便远程处理过判重，本地也记一笔，避免下次重复 POST
      const s2 = loadSeen(collection);
      fresh.forEach((e) => s2.add(e.fingerprint));
      saveSeen(collection, s2);
      saveSpool(collection, []); // 成功即清空补传队列
      return body;
    } catch (e) {
      log.error('ingest', `远程写入异常（已重试 ${RETRY_DELAYS.length + 1} 次）: ${errText(e)}`);
      const queued = saveSpool(collection, fresh);
      if (queued) log.warn('ingest', `${queued} 条已入待补传队列，下轮自动重试`);
      return { added: 0, skipped, failed: fresh.length, queued };
    }
  }

  // 本地兜底：合并写 public/data/{collection}.json
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const file = path.join(DATA_DIR, `${collection}.json`);
  let arr = [];
  try {
    arr = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (!Array.isArray(arr)) arr = [];
  } catch {
    arr = [];
  }
  const existingIds = new Set(arr.map((x) => x.id));
  let added = 0;
  for (const e of fresh) {
    if (!existingIds.has(e.id)) {
      arr.push(e);
      added++;
      existingIds.add(e.id);
    }
  }
  fs.writeFileSync(file, JSON.stringify(arr, null, 2));
  const s2 = loadSeen(collection);
  fresh.forEach((e) => s2.add(e.fingerprint));
  saveSeen(collection, s2);
  saveSpool(collection, []);
  log.info('ingest', `本地写入 ${file}: +${added}（集合现 ${arr.length} 条，已见 ${skipped}）`);
  return { added, skipped, failed: 0 };
}
