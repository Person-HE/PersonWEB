import { httpGetJson } from '../../core/http.mjs';
import { defineAdapter } from '../types.mjs';

// Show HN：大量「我用 AI 做了 X」首发地 → 归类为灵感 demo
export default defineAdapter('show-hn', async (ctx) => {
  const query = ctx.cfg?.query || 'AI';
  // search_by_date：按时间倒序，保证捞到近期「我用 AI 做了 X」的 demo
  const url = `https://hn.algolia.com/api/v1/search_by_date?tags=show_hn&query=${encodeURIComponent(
    query,
  )}&hitsPerPage=60`;
  const data = await httpGetJson(url, { timeout: 15000 });
  const hits = data?.hits || [];
  return hits
    .map((h) => ({
      externalId: `showhn:${h.objectID}`,
      title: h.title || '',
      url: h.url || `https://news.ycombinator.com/item?id=${h.objectID}`,
      publishedAt: h.created_at ? new Date(h.created_at).toISOString().slice(0, 10) : undefined,
      excerpt: (h.story_text || '').slice(0, 400),
      extra: {
        points: h.points,
        comments: h.num_comments,
        author: h.author,
        sourceName: 'Show HN',
      },
    }))
    .filter((x) => x.title);
});
