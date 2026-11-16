import { entryId, nowISO, heuristicHeat } from '../util.mjs';

export const meta = { collection: 'ideas', module: 'ideas', freshKey: 'ideas' };

function platformOf(sourceName = '') {
  if (sourceName.includes('B站')) return 'bilibili';
  if (sourceName.includes('抖音')) return 'douyin';
  if (sourceName.includes('Show HN')) return 'show-hn';
  if (sourceName.includes('Hugging') || sourceName.includes('HF')) return 'huggingface';
  if (sourceName.includes('Reddit')) return 'reddit';
  return 'other';
}

// 由真实采集信号派生「为什么值得做」——绝不编造，全部来自已抓字段
function deriveWhy(raw) {
  const e = raw.extra || {};
  const sn = e.sourceName || '';
  if (sn.includes('抖音AI')) {
    if (sn.includes('热点')) {
      return `抖音巨量算数 AI/科技热点「${raw.title}」（热度 ${e.heat ?? 0}）——平台认证的 AI 相关热点，可切入选题。`;
    }
    return `抖音 AI 创作内容「${raw.title}」（赞${e.likes ?? 0}/评${e.comments ?? 0}/转${e.shares ?? 0}，关键词「${e.keyword || 'AI'}」）——真实受众验证的 AI 内容方向。`;
  }
  if (sn.includes('B站')) {
    const sig = [
      e.play != null ? `${e.play}播放` : '',
      e.like != null ? `${e.like}赞` : '',
      e.keyword ? `关键词「${e.keyword}」命中` : '',
    ].filter(Boolean).join(' / ');
    return `B站真实创作 demo「${raw.title}」（${sig}），说明该 AI 创作方向已有受众验证。`;
  }
  if (sn.includes('Reddit')) {
    return `Reddit 社区热度：${raw.title}（${e.score ?? 0}赞 / ${e.comments ?? 0}评论），海外开发者已验证该方向讨论度。`;
  }
  if (sn.includes('Hugging')) {
    return `Hugging Face 高赞可运行 demo「${raw.title}」（${e.likes ?? 0} likes，${e.sdk || '未知'} SDK），开箱即用的 AI 能力参考。`;
  }
  if (sn.includes('Show HN')) {
    return `Show HN 新发布「${raw.title}」（${e.points ?? 0}分 / ${e.comments ?? 0}评论），AI 一手实践案例。`;
  }
  return `来自 ${sn} 的候选：${raw.title}`;
}

// RawItem → ideas 集合条目（真实 AI 创作 demo）
export function mapEntry(raw) {
  const e = raw.extra || {};
  return {
    id: entryId('idea', raw.externalId),
    externalId: raw.externalId,
    title: raw.title,
    summary: (raw.excerpt || '').slice(0, 200),
    why: deriveWhy(raw),
    heat: heuristicHeat(raw),
    type: 'demo',
    sourceName: e.sourceName || '未知',
    sourceUrl: raw.url || '',
    platform: platformOf(e.sourceName),
    publishedAt: raw.publishedAt || '',
    source: 'auto',
    status: 'draft',
    metrics: {
      play: e.play ?? e.views ?? null,
      like: e.like ?? e.likes ?? null,
      points: e.points ?? e.heat ?? null,
      comments: e.comments ?? null,
      stars: e.likes ?? null,
      shares: e.shares ?? null,
      followers: e.followers ?? null,
    },
    tags: [],
    collectedAt: nowISO(),
  };
}
