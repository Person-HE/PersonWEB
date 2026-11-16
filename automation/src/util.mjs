import { createHash } from 'node:crypto';

// 由 externalId 生成稳定短 id（用于集合条目 id）
export function entryId(prefix, externalId) {
  const h = createHash('sha1').update(String(externalId)).digest('hex').slice(0, 10);
  return `${prefix}-${h}`;
}

export function nowISO() {
  return new Date().toISOString();
}

// 按发布日期过滤采集窗口；无日期默认保留（趋势/官方 skills 等不依赖日期）
export function isFresh(publishedAt, days) {
  if (!publishedAt) return true;
  const d = new Date(publishedAt);
  if (isNaN(d.getTime())) return true;
  const ageDays = (Date.now() - d.getTime()) / 86400000;
  return ageDays <= days;
}

// 信号启发式热度（1-4），绝不动用 LLM 编造；无 Key 时作为 heat 兜底
export function heuristicHeat(raw) {
  const e = raw.extra || {};
  const scores = [];
  if (e.stars != null) scores.push(e.stars > 20000 ? 4 : e.stars > 5000 ? 3 : e.stars > 1000 ? 2 : 1);
  if (e.todayStars != null)
    scores.push(e.todayStars > 1000 ? 4 : e.todayStars > 300 ? 3 : e.todayStars > 100 ? 2 : 1);
  if (e.points != null) scores.push(e.points > 500 ? 4 : e.points > 200 ? 3 : e.points > 50 ? 2 : 1);
  if (e.play != null) scores.push(e.play > 500000 ? 4 : e.play > 50000 ? 3 : e.play > 5000 ? 2 : 1);
  if (e.likes != null) scores.push(e.likes > 5000 ? 4 : e.likes > 1000 ? 3 : e.likes > 100 ? 2 : 1);
  if (e.score != null) scores.push(e.score > 500 ? 4 : e.score > 200 ? 3 : e.score > 50 ? 2 : 1);
  return scores.length ? Math.max(...scores) : 2;
}
