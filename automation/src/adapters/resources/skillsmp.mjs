import { httpGetJson } from '../../core/http.mjs';
import { defineAdapter } from '../types.mjs';

// SkillsMP 市场公共 API：体量最大的 Skills 分发渠道之一
// 常被出口屏蔽，屏蔽时优雅降级为 0 条
export default defineAdapter('skillsmp', async () => {
  const url = 'https://api.skillsmp.com/v1/skills?limit=50';
  const data = await httpGetJson(url, { timeout: 15000 });
  const list = data?.data || data?.skills || data || [];
  return (Array.isArray(list) ? list : []).map((s) => ({
    externalId: `skillsmp:${s.id || s.slug || s.name}`,
    title: s.name || s.title,
    url: s.url || s.html_url || '',
    publishedAt: s.createdAt ? String(s.createdAt).slice(0, 10) : undefined,
    excerpt: s.description || '',
    extra: { sourceName: 'SkillsMP' },
  }));
});
