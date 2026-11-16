import { httpGetJson } from '../../core/http.mjs';
import { defineAdapter } from '../types.mjs';

// Hacker News Algolia：AI 相关 story（社区一手讨论 + 真实互动量）
export default defineAdapter('hn-algolia', async (ctx) => {
  const query = ctx.cfg?.query || 'AI';
  const tags = ctx.cfg?.tags || 'story';
  // search_by_date：按时间倒序，保证「近几天」的事件优先，而非按热度捞老帖
  const url = `https://hn.algolia.com/api/v1/search_by_date?query=${encodeURIComponent(
    query,
  )}&tags=${tags}&hitsPerPage=60`;
  const data = await httpGetJson(url, { timeout: 15000 });
  const hits = data?.hits || [];
  return hits
    .map((h) => ({
      externalId: `hn:${h.objectID}`,
      title: h.title || '',
      url: h.url || `https://news.ycombinator.com/item?id=${h.objectID}`,
      publishedAt: h.created_at ? new Date(h.created_at).toISOString().slice(0, 10) : undefined,
      excerpt: (h.story_text || '').slice(0, 400),
      extra: {
        points: h.points,
        comments: h.num_comments,
        author: h.author,
        sourceName: 'Hacker News',
      },
    }))
    .filter((x) => x.title);
});
