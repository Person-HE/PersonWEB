import { httpGetText } from '../../core/http.mjs';
import { parseFeed } from '../../core/parse.mjs';
import { defineAdapter } from '../types.mjs';

// 通用 RSS 适配器工厂：用于 OpenAI / DeepMind 等官方一手发布源
export function rssAdapter(id, url, sourceName) {
  return defineAdapter(id, async () => {
    const xml = await httpGetText(url, { timeout: 20000 });
    const items = parseFeed(xml);
    return items.map((it) => ({
      externalId: `rss:${sourceName}:${it.guid || it.link}`,
      title: it.title,
      url: it.link,
      publishedAt: it.pubDate ? new Date(it.pubDate).toISOString().slice(0, 10) : undefined,
      excerpt: (it.description || '').slice(0, 400),
      extra: { sourceName },
    }));
  });
}

export const openaiRss = rssAdapter('openai-rss', 'https://openai.com/news/rss.xml', 'OpenAI 官方');
export const deepmindRss = rssAdapter(
  'deepmind-rss',
  'https://deepmind.google/blog/rss.xml',
  'Google DeepMind',
);
