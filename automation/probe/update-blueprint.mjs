/**
 * 把 V2-BLUEPRINT.md 中与 2026-11-14 实测冲突的口径同步，并挂上数据源重构入口。
 * 运行：node automation/probe/update-blueprint.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const p = join(here, '..', '..', 'docs', 'V2-BLUEPRINT.md');
let md = readFileSync(p, 'utf8');

const REPL = [
  [
    '- 不新增未在四份材料中出现的功能、数据源、指标或实测结果。',
    '- 不新增未在四份材料中出现的功能与指标；**数据源已按 2026-11-14 真实 probe 重构**，逐源字段、实测状态与覆盖度对账见 `docs/DATA-SOURCES-V2.md`（数据源事实源），本文 §6.10 只做口径衔接。'
  ],
  [
    '> 热点按 8 层组织（官方 / 社区 / 英文媒体 / 中文媒体 / 通讯 / 博主 / 论文 / 产品上新），约 20 个端点；灵感按 §11 定稿的 Tier1–4（讲解全文 / 爆火作品与参数 / 官方示范库 / 工作流模板）；资料是 GitHub Search + trees + 清单仓；矩阵是博客 RSS / GitHub / B站开放平台 / 公众号桥 / 抖音可选桥。完整清单、实测状态与缺口见 §6.2.2、§6.3.2、§6.4、§6.5.2 与附录 A。',
    '> 热点是 22 个 RSS/Atom 源 + 3 个结构化源（HN / GitHub / arXiv），其中 10 个给正文全文、5 个给封面；灵感以 n8n 模板、GitHub 模板仓与 `SKILL.md` 为主；资料是 GitHub Search + trees + raw 正文；矩阵是博客 RSS / GitHub / B站单视频接口。**逐源真实字段、实测状态与缺口以 `docs/DATA-SOURCES-V2.md` 为准**，本轮实测摘要见 §6.10。'
  ],
  [
    '> | 灵感详情：分步做法 / 完整提示词 / 效果量化 | **部分**：`full` 级源能给讲解正文，LLM 抽成草稿 | **必须本人跑通验证**，`effect` 留空等实测；`hint` 级不入库 |',
    '> | 灵感详情：分步做法 / 完整提示词 / 效果量化 | **骨架可自动**：n8n 只给节点类型清单（实测 `parameters=0`、`prompt=0`），GitHub 能给 `SKILL.md` 正文 | 完整步骤、提示词全文与参数值需人工；**必须本人跑通验证**才有 `effect`；`hint` 级不入库 |'
  ],
  [
    '> | 内容矩阵：B站 | 授权后**能**（封面 + 播放点赞）；未授权只能低频网页兜底 | 是否申请开放平台权限待定 |',
    '> | 内容矩阵：B站 | **部分**：已知 BV/aid 时 `x/web-interface/view` 给封面 + 播放 + 点赞 + 评论；投稿列表实测 `code:-352 风控校验失败`，不能自动发现新稿 | 人工维护作品 ID 清单，或申请开放平台授权 |'
  ],
  [
    '> **本地失败 ≠ 源不可用**：GitHub Actions 出口网络与本机不同，部署后必须逐源复测并回写调研文档 §11.7 与样本区。',
    [
      '**2026-11-14 补测追加（本轮新可用源）**：中文侧 爱范儿 / 雷锋网 / IT之家 / 阮一峰周刊 / 宝玉 AI；官方与工程侧 Microsoft Research / NVIDIA Developer Blog / AWS ML Blog / Cloudflare Blog / BAIR / Lilian Weng / Eugene Yan / Andrej Karpathy / Sebastian Raschka；Newsletter 侧 The Rundown AI / Interconnects / One Useful Thing / TLDR AI（`tldr.tech/rss/ai`）/ Import AI（`importai.net/feed`）/ Ben\'s Bites（`bensbites.com/feed`）。逐源真实字段见 `DATA-SOURCES-V2.md` §2。',
      '',
      '> **本地失败 ≠ 源不可用**：GitHub Actions 出口网络与本机不同，部署后必须逐源复测并回写调研文档 §11.7 与样本区。本轮 `huggingface.co` 全域、Reddit `.json`、RSSHub 公共实例 8 条路由在两条出口均不通，同样按「待部署复测」处理。'
    ].join('\n')
  ]
  ,[
    "**Tier4 · 工作流模板**：n8n Templates API `api.n8n.io/templates/search`（✓ JSON 99KB，`totalWorkflows 9843`，AI 分类过滤）+ 工作流 JSON 全量 → LLM 抽步骤与提示词；Coze 模板广场（✓ JS 壳，数据走 XHR，浏览器采集）；OpenArt / ComfyWorkflows（✗ 本机不通，部署复测）。",
    "**Tier4 · 工作流模板**：n8n Templates API `api.n8n.io/templates/search`（✓ 实测 `totalWorkflows / workflows[]`，单条给 `id / name / description / totalViews / price / user / createdAt / nodes[]`）。**2026-11-14 深挖结论**：`nodes` 是节点类型目录，17 个节点里 `parameters=0`、含 prompt 文本 0 个，模板详情 `/api/templates/{id}` 与 `/workflow` 均 404 —— 只能自动产出步骤骨架，**拿不到工作流 JSON 全量、提示词与参数值**；Coze 模板广场（✓ JS 壳，数据走 XHR，浏览器采集）；OpenArt / ComfyWorkflows（✗ 本机不通，部署复测）。详见 `DATA-SOURCES-V2.md` §3。"
  ],
  [
    "> **诚实边界**：只有 HN 提供真实互动量，其余源排序主要靠时效 + 分层权重，**不可对外宣称「全网热度」**；中文侧无点赞/评论/收藏数，热度结论必须人工复核。",
    "> **诚实边界**：真实数字来自多源但口径不统一 —— HN 的分数 / 评论数、部分 RSS 的 `slash:comments` / `thr:total` 评论数、GitHub `stargazers_count`、n8n `totalViews`（本轮补测见 §6.10）。**不可跨源混算成一个「全网热度」**，只能在同源内归一化；中文侧仍无点赞 / 收藏数，热度结论必须人工复核。"
  ],
  [
    "> | 热点热度 1–4 级 | **部分**：只有 HN 有真实 points/comments，其余靠时效 + 分层权重 | 后台人工改 heat；**不能宣称「全网热度」** |",
    "> | 热点热度 1–4 级 | **部分**：HN 有 points/comments，部分 RSS 有评论数、GitHub 有 star、n8n 有浏览数，但口径不统一 | 同源内归一化 + 后台人工改 heat；**不能宣称「全网热度」** |"
  ],
  [
    "| 8 | 热度算法 | 〔架构〕§8.5 写「规则估算」；〔调研〕§8.4 给出完整公式 | **采用〔调研〕§8.4 公式**（0.6 互动 + 0.4 时效 + 分层加权），且明确「除 HN 外无真实互动量，不可宣称全网热度」 | 〔调研〕§8.4 |",
    "| 8 | 热度算法 | 〔架构〕§8.5 写「规则估算」；〔调研〕§8.4 给出完整公式 | **采用〔调研〕§8.4 公式**（0.6 互动 + 0.4 时效 + 分层加权）；真实互动量口径不统一，不可宣称全网热度。**2026-11-14 补测新增评论数 / star / 浏览数等数字源，见 §6.10** | 〔调研〕§8.4、本轮实采 |"
  ],
  [
    "| 8 | 热度模型可信度 | 除 HN 外无真实互动量；中文侧靠时效 + 分层权重 | 后台保留人工改 heat；对外表述不得夸大 |",
    "| 8 | 热度模型可信度 | 真实数字来自多源但口径不统一（HN 分数/评论、RSS 评论数、GitHub star、n8n 浏览数）；中文侧仍靠时效 + 分层权重 | 同源内归一化；后台保留人工改 heat；对外表述不得夸大 |"
  ]
];

for (const [o, n] of REPL) {
  if (md.includes(o)) md = md.replace(o, n);
  else if (!md.includes(n)) throw new Error('未匹配且已是新文案: ' + o.slice(0, 46));
}

const SEC610 = [
  '',
  '### 6.10 数据源实测重构（2026-11-14）',
  '',
  '按「页面要展示什么字段」重新选源并逐个真跑核验。**§6.2–§6.5 保留产品口径与字段需求；逐源真实字段、实测状态与覆盖度对账以 `docs/DATA-SOURCES-V2.md` 为准**（该文件为数据源事实源）。',
  '',
  '| 项 | 实测结果 |',
  '|---|---|',
  '| 端点探测 | 63 个首轮 + 19 个修正地址复测；另有 3 组嵌套字段深挖（n8n `nodes` / GitHub `SKILL.md` / B站 `stat`） |',
  '| 可用情况 | 37 个端点 HTTP 200 且解析出内容；其中 31 个可直进管道，6 个只有站点级 meta 或业务码报错 |',
  '| 热点源 | 22 个 RSS/Atom 可用，单次合计 763 条；10 个源给 `content:encoded` 正文，5 个给 `enclosure` 封面 |',
  '| 真实数字 | HN `points`/`num_comments`、RSS `slash:comments`/`thr:total`、GitHub `stargazers_count`、n8n `totalViews` —— **口径不统一，不可混算成「全网热度」** |',
  '| 灵感硬结论 | n8n `nodes` 是节点类型清单（实测 `parameters=0`、`prompt=0`），模板详情两路径 404 —— 只能出步骤骨架，不产出提示词与参数值 |',
  '| 矩阵硬结论 | B站 `x/web-interface/view` 给封面 / 播放 / 点赞 / 评论 / 时长全套；`wbi/arc/search` 实测 `code:-352 风控校验失败`，不能自动发现新稿 |',
  '| 不可达 | `huggingface.co` 全域、Reddit `.json`、RSSHub 公共实例 8 条路由、工具目录站 403 等；本机与另一条出口均不通，**部署后必须复测** |',
  '',
  '证据：`automation/probe/sources-v2-result.json`、`sources-v2b-result.json`、`sources-v2c-result.json`；`probe-sources-v2*.mjs` 可重跑。原型「数据源矩阵」屏已同步为 60 条源。',
  '',
  '> 本轮**没有改动采集脚本、后端接口或站点代码**；适配器实现、自建 RSSHub、B站开放平台授权均需确认后再进入实施。',
  ''
].join('\n');

const ANCHOR = '\n---\n\n## 7 · 里程碑与验收〔方案〕§13';
if (!md.includes('### 6.10 数据源实测重构')) {
  if (!md.includes(ANCHOR)) throw new Error('§7 锚点未找到');
  md = md.replace(ANCHOR, SEC610 + ANCHOR);
}

writeFileSync(p, md, 'utf8');
console.log(`OK 已写入 ${p}`);
console.log(`替换段落 ${REPL.length} 处；新增 §6.10；文件 ${md.length} 字符`);
