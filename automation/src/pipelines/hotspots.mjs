import { entryId, nowISO, heuristicHeat } from '../util.mjs';

export const meta = { collection: 'hotspots', module: 'hotspots', freshKey: 'hotspots' };

// 由真实采集信号派生「为什么值得关注」——绝不编造，全部来自已抓字段
function deriveWhy(raw) {
  const e = raw.extra || {};
  const sn = e.sourceName || '';
  if (sn.includes('DeepMind')) return `Google DeepMind 官方发布：${raw.title}——前沿研究一手动态，值得跟进。`;
  if (sn.includes('OpenAI')) return `OpenAI 官方发布：${raw.title}——业界风向标，影响面广。`;
  if (sn.includes('arXiv')) return `arXiv 新论文：${raw.title}——学术前沿信号，可挖技术点。`;
  if (sn.includes('Hacker') || sn.includes('HN')) {
    return `Hacker News 热议：${raw.title}（${e.points ?? 0}分）——社区已验证关注度。`;
  }
  return `来自 ${sn} 的热点：${raw.title}`;
}

// RawItem → hotspots 集合条目（事件级一手热点，全部 draft 待审）
export function mapEntry(raw) {
  return {
    id: entryId('hot', raw.externalId),
    externalId: raw.externalId,
    title: raw.title,
    summary: (raw.excerpt || '').slice(0, 200),
    why: deriveWhy(raw),
    heat: heuristicHeat(raw),
    type: 'news',
    sourceName: raw.extra?.sourceName || '未知',
    sourceUrl: raw.url || '',
    publishedAt: raw.publishedAt || '',
    source: 'auto',
    status: 'draft',
    tags: [],
    collectedAt: nowISO(),
  };
}
