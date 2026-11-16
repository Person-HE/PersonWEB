// 数据源注册表：管道 → 适配器列表（含开关 flag 与每源配置）
// 改需求=改这里，不动适配器与管道逻辑
import { env } from './env.mjs';

import arxiv from '../adapters/hotspots/arxiv.mjs';
import { openaiRss, deepmindRss } from '../adapters/hotspots/rss-generic.mjs';
import hnAlgolia from '../adapters/hotspots/hn-algolia.mjs';

import bilibili from '../adapters/ideas/bilibili-search.mjs';
import douyin from '../adapters/ideas/douyin-hotsearch.mjs';
import hfSpaces from '../adapters/ideas/hf-spaces.mjs';
import reddit from '../adapters/ideas/reddit.mjs';
import showHn from '../adapters/ideas/show-hn.mjs';

import ghTrending from '../adapters/resources/github-trending.mjs';
import ghSearch from '../adapters/resources/github-search.mjs';
import anthropicSkills from '../adapters/resources/anthropic-skills.mjs';
import skillsmp from '../adapters/resources/skillsmp.mjs';

export const PIPELINES = {
  hotspots: {
    collection: 'hotspots',
    targetModule: 'hotspots',
    sources: [
      { adapter: arxiv, flag: 'arxiv' },
      { adapter: openaiRss, flag: 'openaiRss' },
      { adapter: deepmindRss, flag: 'deepmindRss' },
      { adapter: hnAlgolia, flag: 'hn', cfg: { query: 'AI', tags: 'story' } },
    ],
  },
  ideas: {
    collection: 'ideas',
    targetModule: 'ideas',
    sources: [
      { adapter: bilibili, flag: 'bilibili' },
      { adapter: douyin, flag: 'douyin' },
      { adapter: showHn, flag: 'showHn', cfg: { query: 'AI' } },
      { adapter: hfSpaces, flag: 'hfSpaces' },
      { adapter: reddit, flag: 'reddit' },
    ],
  },
  resources: {
    collection: 'resources',
    targetModule: 'resources',
    sources: [
      { adapter: ghTrending, flag: 'ghTrending' },
      { adapter: ghSearch, flag: 'ghSearch' },
      { adapter: anthropicSkills, flag: 'anthropicSkills' },
      { adapter: skillsmp, flag: 'skillsmp' },
    ],
  },
};

// 取出某管道下「已开启」的源
export function enabledSources(pipelineName) {
  const p = PIPELINES[pipelineName];
  if (!p) return [];
  return p.sources.filter((s) => env.src[s.flag] !== false);
}
