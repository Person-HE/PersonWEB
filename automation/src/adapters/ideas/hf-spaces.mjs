import { httpGetJson } from '../../core/http.mjs';
import { defineAdapter } from '../types.mjs';

// Hugging Face Spaces：可运行的「AI 能做什么」demo 集中地（按 likes 排序）
// 注意：本机出口常屏蔽，部署到 Cloudflare 出口后复测；屏蔽时优雅降级为 0 条
export default defineAdapter('hf-spaces', async () => {
  const url = 'https://huggingface.co/api/spaces?sort=likes&direction=-1&limit=50';
  const data = await httpGetJson(url, { timeout: 15000 });
  const list = Array.isArray(data) ? data : data?.items || [];
  return list.map((s) => ({
    externalId: `hfspaces:${s.id}`,
    title: s.id,
    url: `https://huggingface.co/spaces/${s.id}`,
    publishedAt: s.lastModified ? new Date(s.lastModified).toISOString().slice(0, 10) : undefined,
    excerpt: `likes:${s.likes} sdk:${s.sdk}`,
    extra: { likes: s.likes, sdk: s.sdk, sourceName: 'Hugging Face Spaces' },
  }));
});
