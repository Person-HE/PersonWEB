/**
 * GET /api/admin/overview —— 仪表盘专用的极小聚合（几百字节）
 *
 * 为什么单独做：仪表盘原来直接打 8 个 /api/{collection}，每个 100~250KB，
 * 本机到 Cloudflare 的链路一抽风就全部超时，页面显示成「0 条 / 端点异常」，
 * 把「读失败」误报成「没有数据」。这里只回计数，小包在这条链路上几乎必通。
 *
 * 需要登录。返回：
 *   { fetchedAt, cols: { hotspots: { total, draft, published, latestAt }, ... } }
 */
import { getCollection, json, requireAuth } from '../../_helper';
import type { APIContext } from '../../_helper';

const COLS = ['hotspots', 'ideas', 'resources', 'articles', 'videos', 'products'] as const;

export async function onRequestGet(ctx: APIContext): Promise<Response> {
  const user = await requireAuth(ctx.request, ctx.env.JWT_SECRET);
  if (!user) return json({ error: '未登录' }, 401);

  const cols: Record<string, { total: number; draft: number; published: number; latestAt: string }> = {};
  await Promise.all(
    COLS.map(async (c) => {
      try {
        const items = await getCollection(ctx.env.KV, c);
        let draft = 0;
        let published = 0;
        let latest = '';
        for (const w of items) {
          const it = (w as any).data || {};
          if (it.status === 'published') published += 1;
          else draft += 1;
          const t = String(it.publishedAt || it.createdAt || it.updatedAt || it.date || '');
          if (t > latest) latest = t;
        }
        cols[c] = { total: items.length, draft, published, latestAt: latest };
      } catch {
        cols[c] = { total: -1, draft: -1, published: -1, latestAt: '' };
      }
    }),
  );

  return json({ fetchedAt: new Date().toISOString(), cols });
}
