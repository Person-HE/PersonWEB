/**
 * GET /api/admin/queue —— 后台「采集审核」专用的合并队列
 *
 * 为什么单独做：审页原本要并行打 5 个 /api/{collection}，每个都把整条记录（含正文、
 * 长摘要）吐回来，合起来 400KB+。本机到 Cloudflare 的链路又经常抽风，
 * 5 个请求并行时其中一个卡住，整页就停在「加载中」。
 * 这里一次请求、只回审核真正需要的字段，体积降到几十 KB。
 *
 * 需要登录。返回：
 *   { fetchedAt, cols: { hotspots: [ ... ], ideas: [...], ... } }
 * 每行字段：id / title / src / status / ct / ai / why / hasBody / note
 * 发布时再做一次 GET /api/{col}/{id} 拿完整记录，避免用精简行覆盖掉正文。
 */
import { getCollection, json, requireAuth } from '../../_helper';
import type { APIContext } from '../../_helper';

const COLS = ['hotspots', 'ideas', 'resources', 'articles', 'videos'] as const;

function toRow(col: string, it: Record<string, any>) {
  if (!it || !it.id || !it.title) return null;
  const src = String(it.sourceName || it.source || '');
  return {
    id: String(it.id),
    title: String(it.title).slice(0, 160),
    src,
    status: it.status === 'published' ? 'published' : 'draft',
    ct: it.contentLevel || 'full',
    ai: it.aiGenerated === true || /miner/i.test(src),
    why: it.why ? String(it.why).slice(0, 200) : '',
    hasBody: !!(it.contentMd || it.body),
    note: it.excerpt ? String(it.excerpt).slice(0, 60) : '',
  };
}

export async function onRequestGet(ctx: APIContext): Promise<Response> {
  const user = await requireAuth(ctx.request, ctx.env.JWT_SECRET);
  if (!user) return json({ error: '未登录' }, 401);

  const cols: Record<string, unknown[]> = {};
  await Promise.all(
    COLS.map(async (c) => {
      try {
        const items = await getCollection(ctx.env.KV, c);
        cols[c] = items
          .sort((a, b) => (a._order || 0) - (b._order || 0))
          .map((w) => toRow(c, w.data))
          .filter(Boolean);
      } catch {
        cols[c] = [];
      }
    }),
  );

  return json({ fetchedAt: new Date().toISOString(), cols });
}
