/**
 * GET  /api/srcs —— 读取采集源停用清单（公开，automation 定时任务运行时拉取）
 * PUT  /api/srcs —— 更新停用清单（管理员 JWT 鉴权）
 *
 * 存储：KV key `sys:srcs:disabled` → { disabled: string[], updatedAt }
 * 清单内容为 automation 适配器真实 id（如 hn-algolia / douyin / gh-search）。
 * automation/src/index.mjs 每次管道启动时拉取本端点，命中的源直接跳过。
 */
import { json, parseBody, requireAuth, logAction, getIp } from '../_helper';
import type { APIContext } from '../_helper';

const KEY = 'sys:srcs:disabled';

interface SrcsDoc { disabled: string[]; updatedAt: string | null }

async function readDoc(kv: KVNamespace): Promise<SrcsDoc> {
  const raw = await kv.get(KEY, 'json');
  if (raw && Array.isArray(raw.disabled)) {
    return { disabled: raw.disabled, updatedAt: raw.updatedAt || null };
  }
  return { disabled: [], updatedAt: null };
}

export async function onRequestGet(context: APIContext): Promise<Response> {
  const doc = await readDoc(context.env.KV);
  return json(doc);
}

export async function onRequestPut(context: APIContext): Promise<Response> {
  const user = await requireAuth(context.request, context.env.JWT_SECRET);
  if (!user) return json({ error: '未登录' }, 401);

  const body = await parseBody(context.request);
  if (!body || !Array.isArray(body.disabled) || body.disabled.some((x: any) => typeof x !== 'string')) {
    return json({ error: '需要 disabled 字符串数组' }, 400);
  }

  const now = new Date().toISOString();
  await context.env.KV.put(KEY, JSON.stringify({ disabled: body.disabled, updatedAt: now }));
  await logAction(context.env.KV, {
    action: 'update',
    targetType: 'srcs',
    targetId: 'sys:srcs:disabled',
    detail: { disabled: body.disabled },
    ip: getIp(context.request),
  });

  return json({ ok: true, disabled: body.disabled, updatedAt: now });
}
