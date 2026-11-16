// 历史数据 why 回填：修复前写入的旧条目 why 为空，按「已落库的真实字段」派生一句话。
// 规则与 pipelines/*/deriveWhy 一致，只用真实信号，不编造。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA = path.resolve(__dirname, '..', 'public', 'data');

function why(e) {
  if (e.why && String(e.why).trim()) return e.why;
  const sn = e.sourceName || '';
  const t = e.title || '';
  const m = e.metrics || {};
  if (sn.includes('抖音')) return `抖音实时热搜「${t}」（热度 ${e.hotValue ?? '—'}）——当下真实流量风口，可作选题切入。`;
  if (sn.includes('B站')) {
    const sig = [m.play != null ? `${m.play}播放` : '', m.like != null ? `${m.like}赞` : ''].filter(Boolean).join(' / ');
    return `B站真实创作 demo「${t}」${sig ? '（' + sig + '）' : ''}，该 AI 创作方向已有受众验证。`;
  }
  if (sn.includes('Reddit')) return `Reddit 社区热度：${t}（${m.points ?? 0}赞 / ${m.comments ?? 0}评论），海外开发者已验证讨论度。`;
  if (sn.includes('Hugging')) return `Hugging Face 高赞可运行 demo「${t}」，开箱即用的 AI 能力参考。`;
  if (sn.includes('Show HN')) return `Show HN 新发布「${t}」（${m.points ?? 0}分 / ${m.comments ?? 0}评论），AI 一手实践案例。`;
  if (sn.includes('DeepMind')) return `Google DeepMind 官方发布：${t}——前沿研究一手动态，值得跟进。`;
  if (sn.includes('OpenAI')) return `OpenAI 官方发布：${t}——业界风向标，影响面广。`;
  if (sn.includes('arXiv')) return `arXiv 新论文：${t}——学术前沿信号，可挖技术点。`;
  if (sn.includes('Hacker') || sn.includes('HN')) return `Hacker News 热议：${t}（${m.points ?? 0}分）——社区已验证关注度。`;
  if (sn.includes('GitHub')) {
    const sig = [e.stars != null ? `${e.stars} stars` : '', e.todayStars != null ? `今日 +${e.todayStars}` : ''].filter(Boolean).join(' / ');
    return `GitHub 热门仓库「${t}」${e.language ? '（' + e.language + '）' : ''}${sig ? '｜' + sig : ''}——可复用的工程/工具资源。`;
  }
  if (sn.includes('Skill') || sn.includes('skill')) return `Skills 资源「${t}」来自 ${sn}——可直接借鉴的 Agent/提示词工程实践。`;
  return `来自 ${sn} 的条目：${t}`;
}

for (const key of ['hotspots', 'ideas', 'resources']) {
  const file = path.join(DATA, `${key}.json`);
  let arr = [];
  try { arr = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { continue; }
  let n = 0;
  for (const e of arr) {
    if (!e.why || !String(e.why).trim()) { e.why = why(e); n++; }
  }
  fs.writeFileSync(file, JSON.stringify(arr, null, 2));
  console.log(`${key}: 回填 ${n} 条 / 共 ${arr.length}`);
}
