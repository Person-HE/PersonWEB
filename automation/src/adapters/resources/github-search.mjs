import { httpGetJson, pace } from '../../core/http.mjs';
import { log } from '../../core/logger.mjs';
import { defineAdapter } from '../types.mjs';

// GitHub Search：精准捞 Skills / 提示词 / 近期爆火 agent 项目
// 不同 query 命中不同 type 子类（skill / prompt / opensource）
export default defineAdapter('gh-search', async (ctx) => {
  const queries =
    ctx.cfg?.queries || [
      { q: 'topic:claude-skills stars:>1000', type: 'skill' },
      { q: 'topic:prompt-engineering stars:>1000', type: 'prompt' },
      { q: 'topic:ai-agents created:>2026-10-01', type: 'opensource' },
      { q: 'AI agents pushed:>2026-10-01 stars:>500', type: 'opensource' },
    ];
  const headers = {};
  if (ctx.env?.GH_TOKEN) headers.Authorization = `Bearer ${ctx.env.GH_TOKEN}`;
  const out = [];
  for (const { q, type } of queries) {
    try {
      const url = `https://api.github.com/search/repositories?q=${encodeURIComponent(
        q,
      )}&sort=stars&order=desc&per_page=20`;
      const data = await httpGetJson(url, { timeout: 15000, headers });
      for (const r of data?.items || []) {
        out.push({
          externalId: `ghsearch:${r.full_name}`,
          title: r.full_name,
          url: r.html_url,
          publishedAt: r.pushed_at ? r.pushed_at.slice(0, 10) : undefined,
          excerpt: r.description || '',
          extra: {
            stars: r.stargazers_count,
            language: r.language,
            topics: r.topics,
            type,
            owner: r.owner?.login,
            sourceName: 'GitHub Search',
          },
        });
      }
      await pace(1200); // 未授权 10/min，留余量
    } catch (e) {
      log.warn('gh-search', `query「${q}」失败: ${e.message}`);
    }
  }
  return out;
});
