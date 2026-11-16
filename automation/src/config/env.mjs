// 环境变量 / .env 加载（零依赖）
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ENV_PATH = path.resolve(__dirname, '..', '..', '.env');

function loadDotEnv() {
  const out = {};
  try {
    const txt = fs.readFileSync(ENV_PATH, 'utf8');
    for (const line of txt.split('\n')) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (!m) continue;
      let v = m[2].trim();
      if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
        v = v.slice(1, -1);
      }
      out[m[1]] = v;
    }
  } catch {
    /* 没有 .env 就用 process.env */
  }
  return out;
}

const dot = loadDotEnv();
const get = (k) => (process.env[k] !== undefined ? process.env[k] : dot[k]);
const bool = (k, d = true) => {
  const v = get(k);
  if (v === undefined || v === '') return d;
  return ['1', 'true', 'yes', 'on'].includes(String(v).toLowerCase());
};
const num = (k, d) => {
  const v = get(k);
  return v === undefined || v === '' ? d : Number(v);
};

export const env = {
  SITE_URL: get('SITE_URL') || '',
  INGEST_TOKEN: get('INGEST_TOKEN') || '',
  LLM_BASE_URL: get('LLM_BASE_URL') || '',
  LLM_API_KEY: get('LLM_API_KEY') || '',
  LLM_MODEL: get('LLM_MODEL') || '',
  GH_TOKEN: get('GH_TOKEN') || '',
  DATAXAPI_KEY: get('DATAXAPI_KEY') || '', // 抖音 AI 内容（DataXAPI douyin.videos.search / index.trends.list）

  freshDays: {
    hotspots: num('HOTSPOTS_FRESH_DAYS', 7),
    ideas: num('IDEAS_FRESH_DAYS', 14),
    resources: num('RESOURCES_FRESH_DAYS', 60),
  },

  src: {
    arxiv: bool('SRC_ARXIV'),
    openaiRss: bool('SRC_OPENAI_RSS'),
    deepmindRss: bool('SRC_DEEPMIND_RSS'),
    hn: bool('SRC_HN'),
    bilibili: bool('SRC_BILIBILI'),
    douyin: bool('SRC_DOUYIN'),
    hfSpaces: bool('SRC_HF_SPACES'),
    reddit: bool('SRC_REDDIT'),
    showHn: bool('SRC_SHOW_HN'),
    ghTrending: bool('SRC_GH_TRENDING'),
    ghSearch: bool('SRC_GH_SEARCH'),
    anthropicSkills: bool('SRC_ANTHROPIC_SKILLS'),
    skillsmp: bool('SRC_SKILLSMP'),
  },
};

// 配置加载日志一次，便于调试
if (!process.env.AUTOMATION_NO_ENV_LOG) {
  const on = Object.entries(env.src).filter(([, v]) => v).map(([k]) => k);
  // 静默，避免刷屏；--probe 时再打
}
