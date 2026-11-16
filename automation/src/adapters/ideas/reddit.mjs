import { httpGetJson } from '../../core/http.mjs';
import { defineAdapter } from '../types.mjs';

// Reddit 创作 sub（r/aivideo / r/StableDiffusion / r/comfyui / r/aiArt 等）真实 showcase
// 同样常被出口屏蔽，屏蔽时优雅降级为 0 条
export default defineAdapter('reddit', async () => {
  const subs = ['r/LocalLLaMA', 'r/StableDiffusion', 'r/comfyui', 'r/aivideo', 'r/aiArt'];
  const out = [];
  const UA = 'Mozilla/5.0 (compatible; PersonWebBot/1.0)';
  for (const sub of subs) {
    try {
      const url = `https://www.reddit.com/${sub}/new.json?limit=25`;
      const data = await httpGetJson(url, { timeout: 15000, ua: UA });
      const children = data?.data?.children || [];
      for (const c of children) {
        const p = c.data;
        out.push({
          externalId: `reddit:${p.id}`,
          title: p.title,
          url: p.url_overridden_by_dest || `https://www.reddit.com${p.permalink}`,
          publishedAt: p.created_utc
            ? new Date(p.created_utc * 1000).toISOString().slice(0, 10)
            : undefined,
          excerpt: `r/${p.subreddit} score:${p.score} comments:${p.num_comments}`,
          extra: {
            score: p.score,
            comments: p.num_comments,
            author: p.author,
            sourceName: `Reddit ${sub}`,
          },
        });
      }
    } catch (e) {
      // 单 sub 失败不影响其他
    }
  }
  return out;
});
