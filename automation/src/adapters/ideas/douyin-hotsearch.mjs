import { httpGetJson } from '../../core/http.mjs';
import { defineAdapter } from '../types.mjs';
import { log } from '../../core/logger.mjs';
import { env } from '../../config/env.mjs';

// 抖音「AI 相关热点内容」适配器
// ─────────────────────────────────────────────────────────────
// 需求：抖音站内 AI 相关的真实热点内容（含播放/点赞等真实信号），
//       不是全网泛热搜榜（BLG夺冠、体育新闻之类——那不是 AI 内容）。
// 事实（2026-11-16 实测）：
//   - 免登录公开端点 iesdouyin .../hotsearch/billboard/word 只有泛热搜，
//     当前 49 条中 0 条 AI 相关，且无法按关键词筛选 → 已废弃，不再采集。
//   - 抖音站内搜索 /aweme/v1/web/general/search/single 返回
//     status_code=2483「请先登录，再继续搜索吧」→ 必须授权。
//   - 可行路径：DataXAPI 的 douyin.videos.search（AI 关键词搜视频，带
//     metrics.likes/comments/shares、作者、文案）+ douyin.index.trends.list
//     （巨量算数热点，带 category 可筛科技/AI）。需 DATAXAPI_KEY（免费试用 333 次）。
// 原则：无 Key 时返回 0 并明确告警，绝不用泛热搜冒充 AI 热点（不做错误降级）。
// ─────────────────────────────────────────────────────────────

const BASE = 'https://api.dataxapi.com/v1';
// AI 相关关键词（覆盖 AI 视频/绘画/数字人/智能体/大模型等真实创作方向）
const AI_QUERIES = [
  'AI视频', 'AI绘画', 'AI生成', 'AI数字人', 'AI特效',
  '人工智能', '大模型', 'AI智能体', 'AIGC', 'AI创作',
];
// 兜底关键词筛选：命中这些词之一才算 AI 内容（对返回文案做二次校验，防串味）
const AI_HINT = /AI|AIGC|人工智能|大模型|智能体|数字人|GPT|ChatGPT|Sora|Midjourney|Stable\s?Diffusion|ComfyUI|生成式|文生图|文生视频|图生视频/i;

function authHeaders() {
  return {
    Authorization: `Bearer ${env.DATAXAPI_KEY}`,
    'X-Max-Price': '0.0200',
  };
}

// 主路径：按 AI 关键词搜抖音真实视频
async function searchAiVideos() {
  const out = new Map();
  for (const q of AI_QUERIES) {
    const url = `${BASE}/douyin/videos/search?query=${encodeURIComponent(q)}&sort=popular&published_within=week&view=standard`;
    try {
      const data = await httpGetJson(url, {
        timeout: 20000,
        headers: authHeaders(),
        curlFallback: false, // 第三方 API 走 node 即可，避免 curl 兜底导致重复扣费风险
      });
      const items = data?.data?.items || [];
      for (const it of items) {
        const text = it.text || it.title || '';
        const tags = Array.isArray(it.hashtags) ? it.hashtags.join(' ') : '';
        // 二次校验：文案/标题/话题必须真的含 AI 相关信号
        if (!AI_HINT.test(`${text} ${tags}`)) continue;
        const id = it.id || it.url;
        if (!id || out.has(id)) continue;
        const metrics = it.metrics || {};
        out.set(id, {
          externalId: `douyin-ai:${id}`,
          title: String(text || it.title || id).slice(0, 120),
          url: it.url || `https://www.douyin.com/video/${id}`,
          publishedAt: it.published_at ? String(it.published_at).slice(0, 10) : undefined,
          excerpt: `抖音AI创作｜${it.author?.name || ''}｜赞${metrics.likes ?? 0}/评${metrics.comments ?? 0}/转${metrics.shares ?? 0}`,
          extra: {
            likes: metrics.likes,
            comments: metrics.comments,
            shares: metrics.shares,
            favorites: metrics.favorites,
            author: it.author?.name,
            followers: it.author?.followers,
            hashtags: it.hashtags,
            keyword: q,
            sourceName: '抖音AI内容',
          },
        });
      }
    } catch (e) {
      log.warn('douyin-ai', `关键词「${q}」搜索失败: ${e.message}`);
    }
  }
  return [...out.values()];
}

// 辅路径：巨量算数热点榜，筛出 AI/科技分类的真实热点（带分类字段）
async function aiTrendsFromIndex() {
  const url = `${BASE}/douyin/index/trends/list?board=topics`;
  try {
    const data = await httpGetJson(url, {
      timeout: 20000,
      headers: authHeaders(),
      curlFallback: false,
    });
    const items = data?.data?.items || [];
    const aiCat = /AI|AIGC|人工智能|科技|互联网|数码|大模型|智能/i;
    const out = [];
    for (const it of items) {
      const cat = Array.isArray(it.category) ? it.category.join(' ') : (it.category || '');
      const name = it.title || it.word || it.name || '';
      if (!aiCat.test(`${cat} ${name}`)) continue;
      out.push({
        externalId: `douyin-ai-trend:${it.id || it.topic_id || name}`,
        title: name,
        url: it.url || `https://www.douyin.com/search/${encodeURIComponent(name)}`,
        publishedAt: data?.meta?.fetched_at ? String(data.meta.fetched_at).slice(0, 10) : undefined,
        excerpt: `抖音巨量算数AI/科技热点｜热度${it.heat ?? it.hot_value ?? 0}｜分类${cat || 'AI'}`,
        extra: {
          heat: it.heat ?? it.hot_value,
          views: it.views,
          category: it.category,
          sourceName: '抖音AI热点',
        },
      });
    }
    return out;
  } catch (e) {
    log.warn('douyin-ai', `巨量算数热点失败: ${e.message}`);
    return [];
  }
}

export default defineAdapter('douyin', async () => {
  if (!env.DATAXAPI_KEY) {
    log.warn('douyin-ai', '未配置 DATAXAPI_KEY：抖音 AI 内容需要授权 Key（免费试用333次），本期跳过。绝不用泛热搜冒充 AI 热点。');
    return [];
  }
  const [videos, trends] = await Promise.all([searchAiVideos(), aiTrendsFromIndex()]);
  const merged = new Map();
  for (const x of [...videos, ...trends]) if (!merged.has(x.externalId)) merged.set(x.externalId, x);
  log.info('douyin-ai', `AI 相关内容：视频 ${videos.length} + 热点 ${trends.length} = ${merged.size} 条`);
  return [...merged.values()];
});
