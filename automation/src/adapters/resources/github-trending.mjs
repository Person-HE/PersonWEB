import { httpGetJson } from '../../core/http.mjs';
import { log } from '../../core/logger.mjs';
import { defineAdapter } from '../types.mjs';

// GitHub Trending：jsdelivr 归档（稳定可达）为主，lessx.xyz 为备
// 产出「近期爆火」开源项目，currentPeriodStars / increased = 日增星信号
export default defineAdapter('gh-trending', async () => {
  const sources = [
    {
      name: 'jsdelivr',
      url: 'https://cdn.jsdelivr.net/gh/Hyraze/trending-collection@main/api/daily/all.json',
    },
    { name: 'lessx', url: 'https://githubtrending.lessx.xyz/trending?since=daily' },
  ];
  for (const s of sources) {
    try {
      const data = await httpGetJson(s.url, { timeout: 15000 });
      const list = Array.isArray(data) ? data : data?.data || [];
      if (!list.length) continue;
      return list.map((r) => {
        const rawName = (r.name || r.repository || '').toString();
        // 兼容两种 schema：name 可能是 "owner/repo"（lessx）或纯 repo 名（jsdelivr）
        const canonical = rawName.includes('/')
          ? rawName
          : r.author
            ? `${r.author}/${rawName}`
            : rawName;
        const url = r.url || (canonical ? `https://github.com/${canonical}` : '');
        return {
          externalId: `ghtrending:${canonical}`,
          title: canonical || rawName,
          url,
          publishedAt: undefined,
          excerpt: r.description || '',
          extra: {
            stars: toNum(r.stars),
            todayStars: toNum(r.currentPeriodStars ?? r.increased),
            language: r.language || null,
            forks: toNum(r.forks),
            sourceName: 'GitHub Trending',
            trendSrc: s.name,
          },
        };
      });
    } catch (e) {
      log.warn('gh-trending', `${s.name} 失败: ${e.message}`);
    }
  }
  return [];
});

// 把 "408 stars today" / "11,152" / 11152 统一成数字或 null
function toNum(v) {
  if (v == null) return null;
  if (typeof v === 'number') return v;
  const n = parseInt(String(v).replace(/[^\d]/g, ''), 10);
  return Number.isNaN(n) ? null : n;
}
