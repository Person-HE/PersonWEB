import { entryId, nowISO, heuristicHeat } from '../util.mjs';

export const meta = { collection: 'resources', module: 'resources', freshKey: 'resources' };

// 由真实采集信号派生「为什么值得收」——绝不编造，全部来自已抓字段
function deriveWhy(raw) {
  const e = raw.extra || {};
  const sn = e.sourceName || '';
  if (sn.includes('GitHub')) {
    const stars = e.stars != null ? `${e.stars} stars` : '';
    const today = e.todayStars != null ? `今日 +${e.todayStars}` : '';
    const lang = e.language ? `（${e.language}）` : '';
    const sig = [stars, today].filter(Boolean).join(' / ');
    return `GitHub 热门仓库「${raw.title}」${lang}${sig ? '｜' + sig : ''}——可复用的工程/工具资源。`;
  }
  if (sn.includes('Skill') || sn.includes('skill')) {
    return `Skills 资源「${raw.title}」来自 ${sn}——可直接借鉴的 Agent/提示词工程实践。`;
  }
  return `来自 ${sn} 的资源：${raw.title}`;
}

// RawItem → resources 集合条目（爆火开源 / Skills / 提示词）
export function mapEntry(raw) {
  const e = raw.extra || {};
  const type =
    e.type || (e.sourceName === 'GitHub Trending' ? 'opensource' : 'opensource');
  return {
    id: entryId('res', raw.externalId),
    externalId: raw.externalId,
    title: raw.title,
    summary: (raw.excerpt || '').slice(0, 200),
    why: deriveWhy(raw),
    heat: heuristicHeat(raw),
    type,
    sourceName: e.sourceName || '未知',
    sourceUrl: raw.url || '',
    publishedAt: raw.publishedAt || '',
    source: 'auto',
    status: 'draft',
    stars: e.stars ?? null,
    todayStars: e.todayStars ?? null,
    language: e.language ?? null,
    topics: e.topics ?? null,
    tags: [],
    collectedAt: nowISO(),
  };
}
