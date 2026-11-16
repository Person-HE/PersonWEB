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
  const seen = loadSeen(collection);
  const fresh = [];
  let skipped = 0;
  for (const e of entries) {
    const fp = fingerprint(e.sourceName || pipeline, e.externalId || e.id);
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

  // 远程：POST /api/ingest
  if (env.SITE_URL && env.INGEST_TOKEN) {
    try {
      const resp = await fetch(`${env.SITE_URL.replace(/\/$/, '')}/api/ingest`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${env.INGEST_TOKEN}`,
        },
        body: JSON.stringify({ runId, pipeline, collection, items: fresh }),
      });
      const body = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        log.error('ingest', `远程写入失败 ${resp.status}: ${JSON.stringify(body)}`);
        return { added: 0, skipped, failed: fresh.length };
      }
      log.info('ingest', `远程写入成功: +${body.added} / 跳过${body.skipped} / 失败${body.failed}`);
      // 即便远程处理过判重，本地也记一笔，避免下次重复 POST
      const s2 = loadSeen(collection);
      fresh.forEach((e) => s2.add(e.fingerprint));
      saveSeen(collection, s2);
      return body;
    } catch (e) {
      log.error('ingest', `远程写入异常: ${e.message}`);
      return { added: 0, skipped, failed: fresh.length };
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
  log.info('ingest', `本地写入 ${file}: +${added}（集合现 ${arr.length} 条，已见 ${skipped}）`);
  return { added, skipped, failed: 0 };
}
