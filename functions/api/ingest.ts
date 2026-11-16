/**
 * POST /api/ingest —— 自动化采集唯一写入口（INGEST_TOKEN 鉴权）
 *
 * 契约（见 docs/ARCHITECTURE.md §7.2）：
 *   请求体 { runId, pipeline, collection, items: RawEntry[] }
 *   每条 item 至少含 { id, title, externalId?, sourceName, source, status? }
 * 服务端规则：
 *   1) token 常量时间比对（timingSafeEqual）
 *   2) sys:seen:{collection} 指纹判重（sha1(sourceName::externalId)）
 *   3) 人工条目（source=manual）永不覆盖
 *   4) 外部源（source!=manual）强制 status=draft
 *   5) 每次调用写 logs + sys:pipeline:{name}:lastRun
 */
import {
  getCollection,
  setCollection,
  logAction,
  json,
  parseBody,
} from '../_helper';
import type { APIContext, Env } from '../_helper';

const ALLOWED = new Set([
  'hotspots', 'ideas', 'resources', 'articles', 'videos',
  'products', 'services', 'profile',
]);

const enc = new TextEncoder();

async function fp(source: string, externalId: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-1', enc.encode(`${source}::${externalId}`));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function timingSafeEqual(a: string, b: string): Promise<boolean> {
  const ab = enc.encode(a);
  const bb = enc.encode(b);
  if (ab.length !== bb.length) return false;
  let diff = 0;
  for (let i = 0; i < ab.length; i++) diff |= ab[i] ^ bb[i];
  return diff === 0;
}

export async function onRequestPost(context: APIContext): Promise<Response> {
  const { request, env } = context;

  // 1) 鉴权：INGEST_TOKEN 常量时间比对
  const auth = request.headers.get('authorization') || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  const expected = (env as Env & { INGEST_TOKEN?: string }).INGEST_TOKEN || '';
  if (!expected || !(await timingSafeEqual(token, expected))) {
    return json({ error: 'unauthorized' }, 401);
  }

  const body = (await parseBody(request)) as any;
  if (!body || !Array.isArray(body.items)) {
    return json({ error: 'invalid body: items[] required' }, 400);
  }
  const { runId, pipeline, collection, items } = body;
  if (!collection || !ALLOWED.has(collection)) {
    return json({ error: `bad collection: ${collection}` }, 400);
  }

  const rows = await getCollection(env.KV, collection);
  const existingIds = new Set(rows.map((r) => String(r.data.id)));
  const manualIds = new Set(
    rows.filter((r) => r.data.source === 'manual').map((r) => String(r.data.id)),
  );

  const seenRaw = await env.KV.get(`sys:seen:${collection}`, 'json');
  const seen: Set<string> = new Set(Array.isArray(seenRaw) ? (seenRaw as string[]) : []);

  let added = 0;
  let skipped = 0;
  let failed = 0;
  const newRows = [...rows];
  let order = rows.reduce((m, r) => Math.max(m, r._order || 0), 0);

  for (const it of items as any[]) {
    try {
      const externalId = it.externalId || it.id;
      const f = await fp(it.sourceName || pipeline || 'auto', String(externalId));
      if (seen.has(f)) {
        skipped++;
        continue;
      }
      // 人工条目保护
      if (manualIds.has(String(it.id))) {
        skipped++;
        continue;
      }
      // 外部源强制 draft，manual 才保留其声明状态
      const status = it.source === 'manual' ? it.status || 'published' : 'draft';
      order += 1;
      newRows.push({
        _order: order,
        data: {
          ...it,
          id: String(it.id),
          source: it.source || 'auto',
          status,
          ingestedAt: new Date().toISOString(),
        },
      });
      seen.add(f);
      added++;
    } catch {
      failed++;
    }
  }

  await setCollection(env.KV, collection, newRows);
  await env.KV.put(`sys:seen:${collection}`, JSON.stringify([...seen]));
  await env.KV.put(
    `sys:pipeline:${pipeline}:lastRun`,
    JSON.stringify({ runId, at: new Date().toISOString(), added, skipped, failed }),
  );
  await logAction(env.KV, {
    action: 'ingest',
    targetType: collection,
    detail: { pipeline, runId, added, skipped, failed },
  });

  return json({ added, skipped, failed });
}
