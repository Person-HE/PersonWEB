import { httpGetText } from '../../core/http.mjs';
import { parseFeed } from '../../core/parse.mjs';
import { defineAdapter } from '../types.mjs';

// arXiv 一手论文/研究事件（cs.AI / CL / LG / CV），按提交时间倒序
export default defineAdapter('arxiv', async () => {
  const url =
    'https://export.arxiv.org/api/query?search_query=' +
    'cat:cs.AI+OR+cat:cs.CL+OR+cat:cs.LG+OR+cat:cs.CV' +
    '&sortBy=submittedDate&sortOrder=descending&max_results=40';
  const xml = await httpGetText(url, { timeout: 20000 });
  const items = parseFeed(xml);
  return items
    .map((it) => {
      const idMatch = (it.id || it.guid || it.link || '').match(/abs\/([\d.]+)/);
      const extId = idMatch ? idMatch[1] : it.id || it.guid || it.link;
      return {
        externalId: `arxiv:${extId}`,
        title: it.title,
        url: it.link || it.id,
        publishedAt: it.pubDate ? new Date(it.pubDate).toISOString().slice(0, 10) : undefined,
        excerpt: (it.description || '').slice(0, 400),
        extra: { kind: 'paper', sourceName: 'arXiv' },
      };
    })
    .filter((x) => x.title && x.externalId);
});
