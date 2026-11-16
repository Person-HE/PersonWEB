# 「阿维 AI 实验室」个人 IP 站 · 网站设计与实现方案（校准版 v3.1）

> 本文基于已确认的高保真原型 `docs/prototype.html` 与当前真实代码库校准，是落地实施的工程依据。
> 配套文档：`DESIGN.md`（产品/页面/字段规范）、`ARCHITECTURE.md`（分层规则与自动化子系统细则）、`prototype.html`（视觉与交互基准）。
> 覆盖四台子系统：**UI 前端 · Functions API（后台接口） · 后台管理系统 · 数据采集自动化脚本**。
> 校准日期：2026-11-12。

---

## 0. 本次校准的两处原型改动（先于一切实现确认）

| # | 原型现状 | 校准后 | 落点 |
|---|---|---|---|
| 1 | 旧版「领《AI 上手手册》」口令领取位（GIFT-01 大礼包区） | **废除手册口令机制**，全站引流钩子统一为「**免费答疑 + 私域双群**」：一张答疑卡（权益勾选清单 + 加微信，备注场景 `qa`）+ 两张群卡（前沿资料分享群 `group-res` / AI 交流群 `group-chat`）。资料包不再靠口令领取，改为「进群领取」 | `components/lead/LeadCommunity.tsx`、`QaCard.tsx`、`GroupCard.tsx`；`profile.qa` + `profile.groups`；删除 `profile.handbook`、`claimRequired/claimCode` 等手册字段 |
| 2 | 导航右上角主按钮「免费咨询」 | 文案改为「**咨询**」，点击仍打开加微弹窗，默认场景 `qa`（免费答疑） | `components/layout/Navbar.tsx`；`site.config.ts` 按钮文案 |

> 说明：当前 `prototype.html` 正文已无「手册」字样（手册机制仅残留在旧 `REDESIGN.md` 描述中），实现时以本表为准：**不重建任何口令/领取码/手册模态**。

### 0.1 引流场景与备注文案（`qa / group-res / group-chat`）

| 场景 key | 触发位置 | 弹窗默认备注 | 对应群/动作 |
|---|---|---|---|
| `qa` | 右上角「咨询」、首页答疑卡、各详情页尾部答疑位、服务页答疑卡 | 「答疑 · 有个问题想问」 | 加个人微信，免费答疑 |
| `group-res` | 资料卡「进群领取」、资料群卡、矩阵页进群卡 | 「来自网站 · 想进『前沿资料分享群』」 | 加微信拉资料群 |
| `group-chat` | 交流群卡、服务页「先进群问问」 | 「来自网站 · 想进『AI 交流群』」 | 加微信拉交流群 |

弹窗 `WeChatModal` 内提供 3 个场景 chips，点击切换备注文案；微信号、二维码、群名称/权益全部来自 `site.config.ts` 与 `profile.groups`，不在组件里硬编码。

---

## 1. 产品定位与范围

### 1.1 一句话定位
教普通人把 AI 真正用起来：**产品能直接玩、灵感能抄作业、资料免费领、热点每周盘、服务明码标价**。人设原则：只发亲测有效的、资料全部免费领、拒绝画饼和套壳。

### 1.2 前台模块（与原型页面一一对应）

| 模块 | 原型页面 | 核心内容 | 数据来源（人工 / 自动） |
|---|---|---|---|
| 首页 | `p-home` | Hero、口号滚动条、热点速递、痛点导航、精选产品、灵感墙、资料精选、公众号最新、服务条、答疑+双群大引流区 | 聚合各集合 |
| 产品看板 / 详情 | `p-products` / `p-product-detail` | 自研产品、开源项目、小工具、在线 Demo；详情含截图画廊、功能清单、实测数据、MD 富文本正文、领取区、相关场景 | **人工为主**（作品集/产品为亲测成果）；GitHub 仓库动态可自动补元信息 |
| AI 热点 | `p-hot` / `p-hot-detail` | news（新闻速递）+ ops（热门玩法）；按周分组；详情含 why 黄框、MD 正文、最小实验提示词、相关资源 | **自动采集为主**（RSS/HN → 草稿），人工审核改写口吻、补 why、定热度；ops 半自动 |
| 灵感库 | `p-ideas` / `p-idea-detail` | 人群 × 任务双维筛选；痛点引言、步骤清单、提示词 CopyBlock、工具关联 | **半自动**：LLM 补场景草稿，**必须人工跑通验证后才发布**；人工可随时增改 |
| 资料库 | `p-resources` / `p-resource-detail` | 提示词 / Skills / 智能体 / 工具网站 / 开源项目；直达 / 复制 / 进群领取 | **混合**：开源项目、工具官网可自动采集草稿；提示词包、Skill 等亲测资料**人工**录入 |
| 内容矩阵 | `p-media` / `p-bridge` | 顶部平台主页卡区（公众号/抖音/小红书/快手/B站/GitHub/博客 + 双群卡）+ 混合流（文章桥页卡 + 视频卡）搜索筛选 | **自有源自动直发**（博客 RSS、B站投稿、GitHub 动态）；公众号/抖音/小红书/快手可选桥接半自动，失败回退人工 |
| 服务 | `p-services` / `p-service-detail` | 工具配置 / 成品代做 / 自动化工作流 / 企业落地 / 定制开发；定价三档、流程、交付保障、FAQ、微信直达 | **人工**（报价与交付承诺不可自动生成） |
| 关于 | `p-about` | 画像、做什么、为什么可信、时间线、全平台、答疑+双群 | **人工**（单文档 profile） |

### 1.3 明确不在本期范围
- 访客注册/登录、站内评论、在线支付（服务转化统一走微信私聊）。
- 自动爬取需登录强风控平台（小红书/抖音私信、评论区）；仅在 RSSHub/桥可用时做只读收录。
- 第三方账号绑定、消息推送触达。

---

## 2. 技术选型（对齐当前代码库）

| 层 | 选型 | 现状与说明 |
|---|---|---|
| 前端框架 | React 18 + TypeScript + Vite 6 | 现有 `src/` 已采用；路由懒加载 |
| 样式 | Tailwind CSS 3 + 设计 token | `index.css` 内 `:root` 纸感/手账色板；组件类 `.card/.btn/.badge/.copy-block/.md/.masonry` |
| 路由 | react-router-dom 7 | `/` 前台与 `/admin/*` 后台同包隔离 |
| 状态 | zustand 5 | `useDataStore`（数据仓库）、`useAuthStore`（JWT）、`useUiStore`（弹窗/回顶） |
| 动效 | GSAP 3 | 保留现有 `useGsap` hooks（入场/滚动显现） |
| 图标 | lucide-react | 全站线性图标 |
| 托管 + 接口 | Cloudflare Pages + Pages Functions | 静态 SPA 托管；`functions/` 边缘函数提供 `/api/*` |
| 存储 | Workers KV | 集合式 JSON；`public/data/*.json` 为构建期静态快照（SEO + 故障兜底 + 首屏加速） |
| 采集调度 | GitHub Actions cron + 独立 `automation/` 子工程 | 定时抓外部源 → 清洗去重 → LLM 加工 → 仅经 `/api/ingest` 写草稿 |
| 鉴权 | PBKDF2-SHA256 密码哈希 + JWT（HMAC-SHA256，Web Crypto） | 复用 `functions/_helper.ts`；ingest 用独立 `INGEST_TOKEN`，与 admin JWT 分离 |

> 待清理残留（迁移完成后删除）：`three / @react-three/*`、`express / cors / helmet / morgan / express-rate-limit`、`playwright / bcryptjs / jsonwebtoken`；旧活数据机制 `functions/_live.ts`、`api/github|blog|quote|portfolio|tools|resources`、`src/store/useLiveStore.ts`、`src/lib/resourceLink.ts` 由新集合 + ingest 机制替代。

---

## 3. 系统总体架构图

```mermaid
graph TB
    subgraph USER["使用者"]
        V["访客 / 读者"]
        SE["搜索引擎爬虫"]
        ADM["管理员（阿维本人）"]
    end

    subgraph CF["Cloudflare 边缘"]
        SPA["Pages 静态托管<br/>React SPA（前台 + /admin 同一包）"]
        API["Pages Functions<br/>/api/* 聚合路由"]
        KV[("Workers KV<br/>内容集合 + users/logs/sys")]
    end

    subgraph AUTO["GitHub Actions（定时器）"]
        CRON["cron 触发器<br/>6h / 每日 / 每周一"]
        RUNNER["automation 子工程<br/>adapters → pipelines → ingest"]
        SNAP["sync-static 快照任务<br/>每日落盘 public/data"]
    end

    subgraph SRC["外部数据源"]
        RSS["RSS：机器之心 / 量子位 / 36氪 / IT之家"]
        HN["Hacker News Algolia API"]
        GH["GitHub API：trending / 用户仓库"]
        BILI["B站开放 API（投稿列表）"]
        BLOG["博客 RSS（person-he.github.io）"]
        RSHUB["RSSHub / RSS 桥（抖音/小红书/快手/公众号，可选）"]
        LLM["LLM API（OpenAI 兼容）"]
    end

    V -->|浏览/搜索/筛选| SPA
    SE -->|收录 静态兜底 + 桥页| SPA
    ADM -->|内容管理 / 草稿审核| SPA
    SPA -->|fetch GET /api/*（公开只读）| API
    SPA -->|JWT 调 POST/PUT/DELETE| API
    API -->|KV 读写| KV

    CRON --> RUNNER
    RUNNER --> RSS
    RUNNER --> HN
    RUNNER --> GH
    RUNNER --> BILI
    RUNNER --> BLOG
    RUNNER --> RSHUB
    RUNNER -->|摘要/why/打标/热度| LLM
    RUNNER -->|"POST /api/ingest（INGEST_TOKEN）"| API
    SNAP -->|"GET 已发布数据 → 写 public/data/*.json → commit"| SPA
```

**关键约束**
- 一套代码两个入口：`/` 面向访客，`/admin/*` 面向管理员；同一 SPA 包，路由隔离 + JWT 鉴权。
- **KV 是唯一真源**；`public/data/*.json` 只是构建期快照（SEO 兜底、KV 故障兜底、首屏加速）。
- **自动化只进不出**：脚本只能经 `/api/ingest` 写草稿，永不直接改线上已发布内容；人工条目 `source=manual` 永不被脚本覆盖。

---

## 4. 数据流：双通道写入 + 审核发布 + 读路径

```mermaid
graph LR
    subgraph W1["写通道 A：人工（随时）"]
        M1["后台 CRUD"] -->|"JWT · status=published"| KVDB[("KV 集合")]
    end

    subgraph W2["写通道 B：自动化（定时）"]
        S["外部源抓取"] --> P["解析 + 清洗"]
        P --> D{"指纹判重<br/>sys:seen:{collection}"}
        D -->|新条目| E["LLM 加工<br/>摘要/why/标签/热度"]
        D -->|重复| SKIP["跳过"]
        E -->|"POST /api/ingest"| I["ingest 校验<br/>manual 条目永不覆盖"]
        I -->|"status=draft（外部源）"| KVDB
        I -->|"status=published（自有源：<br/>博客/B站/GitHub）"| KVDB
    end

    KVDB --> RV["后台 ReviewPage<br/>草稿审核队列"]
    RV -->|"编辑 → 发布 / 删除"| KVDB

    subgraph R["读路径（前台）"]
        FE["useDataStore"] -->|"1 内存缓存"| FE
        FE -->|"2 GET /api/{collection}"| KVDB
        FE -->|"3 失败 → /data/*.json 静态兜底"| SNAPSHOT[("构建期快照")]
        FE -->|"4 仍无 → 空态 / 隐藏"| FE
    end

    KVDB -.->|"sync-static（每日）<br/>已发布数据落盘"| SNAPSHOT
```

**规则**
1. **draft 永不出现在前台**：所有读接口默认只返回 `status=published`；带管理员 JWT 时返回全部（含草稿）。
2. **ingest 幂等**：指纹 `sha1(source + externalId)`，已见过直接跳过；同 slug 且 `source=manual` 的条目绝不被脚本覆盖。
3. **快照回流闭环**：采集发布 → 次日快照落盘 → 触发 Pages 重建 → 静态兜底/SEO 内容接近实时。

---

## 5. 数据分级：哪些自动化获取，哪些人工维护

> 原则：自动化是「内容采集员」不是「编辑」。外部源一律落草稿，阿维在后台过目、改写口吻、补亲测内容后再发布；自有内容低风险可直发。**后台人工 CRUD 全程保留**，自动化只是往草稿箱放料。

| 集合（目标模块） | 自动化等级 | 数据源与方式 | 频率 | 发布策略 | 人工职责 |
|---|---|---|---|---|---|
| `hotspots` · news 热点速递 | 全自动采集 | RSS（机器之心/量子位/36氪/IT之家）+ HN Algolia（关键词 AI） | 每 6h | `draft` → 人工审核（改标题口吻、补 why、定 heat） | 选稿、改写、定级热度、挂相关资源 |
| `hotspots` · ops 热门玩法 | 半自动 | 由当期 news 素材经 LLM 生成教程骨架 | 每周 | `draft`（AI 生成标记） | 人工跑通验证、补完整步骤与截图后发布 |
| `ideas` 灵感场景 | 半自动 | 定稿三层（调研文档 §11）：① 讲解全文自动源（B站字幕 / 少数派 RSS / 公众号 wewe-rss 全文 / Reddit RSS / YouTube 字幕稿）；② 爆火作品+参数（抖音热点宝+抖音 / Civitai / 即梦 / 可灵 / LiblibAI / X）；③ 官方示范与工作流模板（Cookbook / awesome-prompts / Anthropic / n8n / Coze）；④ LLM 人群×任务矩阵补场景；⑤ 群内高频问题（手动导出素材） | 每周 / 按需 | `draft`（条目带 `contentLevel: full/link/hint`；`aiGenerated:false` 采集稿，生成型 `aiGenerated:true`） | **必须人工跑通验证**，补痛点/步骤/提示词与实测效果后发布；可手动新增 |
| `resources` · 开源项目/工具网站 | 全自动采集 | GitHub trending / AI topic 高星库 / awesome 增量；热点里发现的新工具（LLM） | 每日 | `draft`（可选自有白名单直发） | 核验可用性、访问性、定价、补亲测理由 |
| `resources` · 提示词包 / Skill / 智能体配置 | **人工** | ——（亲测原则，不自动生成承诺类内容） | — | `manual` | 人工录入、维护模板与文件清单 |
| `articles` · 博客文章 | 全自动 | 博客 RSS / git trees 枚举 | 每日 | `published` 直进 | 校对导读摘要 |
| `articles` · 公众号文章 | 半自动（可选） | RSS 桥（feeddd/wechat2rss 等） | 每日 | `draft`；桥不可用 → 人工录入（必填仅标题/链接/摘要） | 写桥页导读、挂站内互链 |
| `videos` · B站投稿 | 全自动 | B站开放 API 投稿列表 | 每日 | `published` 直进 | 补封面/标签（可选） |
| `videos` · GitHub 动态 | 全自动 | GitHub 用户 events API | 每日 | `published` 直进 | —— |
| `videos` · 抖音/小红书/快手 | 可选半自动 | RSSHub 路由（需 cookie，不稳） | 每日 | `draft`；失败静默 → 人工录入 | 手动补作品卡 |
| `products` 自研产品 | **人工** | 作品集/产品为亲测成果；仅 GitHub 仓库名用于匹配自动补 star/最近推送等元信息 | — | `manual` | 人工维护定位、问题、方案、决策、实测指标、截图画廊 |
| `services` 服务 | **人工** | 报价、交付承诺、保障、案例不可自动生成 | — | `manual` | 人工维护档位价格、流程、FAQ、案例 |
| `profile` 画像 / 双群 / 答疑卡 | **人工** | 单文档 | — | `manual` | 后台维护身份、时间线、价值观、平台矩阵、微信群与答疑配置 |
| `quotes` 需求工单 | **访客提交** | 前台报价表单公开 POST；后台改状态/删除 | 实时 | 访客写入 `待处理` | 后台跟进、回标状态 |

**降级矩阵（任何一层坏掉都不影响主站）**

| 故障 | 影响 | 兜底 |
|---|---|---|
| 某数据源挂/被封 | 该源无新草稿 | 其余源照常；该模块手动录入 |
| RSSHub / 公众号桥失效 | 对应平台不更新 | 手动录入（后台必填仅 3 字段） |
| LLM Key 失效 | 草稿缺摘要/why | excerpt 截断兜底，heat=2，审核时人工补 |
| GitHub Actions 停跑 | 无新自动内容 | 站点照常展示存量数据 |
| KV 故障 | API 读取失败 | 前台自动切 `/data/*.json` 静态兜底 |
| 全站断更 | —— | sync-static 快照保证静态数据 ≤24h 新鲜度 |

---

## 6. 完整代码文件架构（具体到每一个文件）

> 标注约定：★ 本次新建/重写；☆ 现有保留复用；— 普通存在。`[auto]` 自动化子系统相关。
> 根目录为 `D:\projects\PersonIP\PersonWEB`。

### 6.1 根目录（工程配置层）

```
├─ package.json               ★ 依赖清理（移除 three/express/playwright 等）；scripts: dev / build(tsc -b && vite build) / lint / check / preview
├─ tsconfig.json              ☆ TS 配置（app）
├─ tsconfig.node.json         ☆ TS 配置（vite/node）
├─ vite.config.ts              ☆ 构建配置（react 插件 + @ 路径别名）
├─ tailwind.config.js          ★ 设计 token 映射（paper/lab/flare/note/line…）
├─ postcss.config.js          ☆ tailwind 管道
├─ index.html                 ★ SPA 壳：Noto Sans SC + JetBrains Mono 字体、全局 meta、OG 默认值
├─ wrangler.jsonc             ★ Pages/KV 绑定 + vars（JWT_SECRET、INGEST_TOKEN 占位）
├─ .env / .env.production     ☆ 本地/生产环境变量（VITE_API_BASE 等）
├─ .env.example               ★ 本地开发变量样例（补齐新增项）
├─ .gitignore                 ☆
├─ eslint.config.js             ☆ 代码规范（可补分层边界规则）
└─ README.md                  ★ 本地起跑 / 部署 / 采集使用说明
```

### 6.2 `public/`（静态层）

```
├─ favicon.svg                ★ 新 logo（烧杯/手账贴纸风）
├─ robots.txt                 ★ 全站允许 + sitemap 指向
├─ sitemap.xml                ★ 全部列表路由 + 详情路由占位
├─ qrcode-wechat.jpg          ☆ 个人微信二维码（复用现有）
├─ qrcode-official.jpg        ☆ 公众号二维码（复用现有）
├─ qrcode-douyin.jpg          ☆ 抖音二维码（复用现有）
├─ showcase-real/              ☆ 现有产品/案例真实截图（按产品 id 分目录引用）
└─ data/                      [auto] 静态兜底 + 首次种子
   ├─ profile.json            ★ 站点画像（含 qa / groups）
   ├─ products.json           ★ 种子 2-4 条
   ├─ hotspots.json           ★ 种子 3-4 条
   ├─ ideas.json              ★ 种子 3-4 条
   ├─ resources.json          ★ 种子 4-5 条
   ├─ articles.json           ★ 种子 3 条
   ├─ videos.json             ★ 种子 3-4 条
   └─ services.json           ★ 种子 5 条（五类服务）
```

### 6.3 `docs/`（文档层）

```
├─ prototype.html             ☆ 已确认高保真原型（v3.1：咨询按钮 + 免费答疑双群）
├─ DESIGN.md                  ☆ 产品/页面/字段规范（唯一产品侧依据）
├─ ARCHITECTURE.md            ☆ 分层规则、文件树、自动化细则（唯一工程侧依据）
├─ IMPLEMENTATION-PLAN.md     ★ 本文（校准后的落地路线 + 数据分级 + 改动清单）
├─ REDESIGN.md                ☆ 早期策略调研（历史参考，手册相关描述以 v3.0 为准）
└─ refactor-plan.md           ☆ 旧重构记录（历史归档）
```

### 6.4 `functions/`（子系统②：后端 API）

> 现状：`_helper.ts` 提供 KV 集合读写 / JWT / PBKDF2 / `createCrudHandlers` 工厂 / 日志；各集合已有 `api/<collection>/[[path]].ts` 路由。目标：新增单入口聚合分发与 ingest/stats 处理器，集合处理器保持复用工厂。

```
├─ _helper.ts                 ☆ KV 读写 / JWT(HMAC) / PBKDF2 / createCrudHandlers / 日志 —— 基础设施原样保留
├─ _routes.json               ★ Functions 路由白名单：仅 /api/* 走 Functions，其余回退静态资源
├─ cron.ts                    ☆→★ 活数据定时端点（旧 github/blog 同步迁移到 automation 管道；保留 ?key= 防刷）
└─ api/
   ├─ [[path]].ts             ★ 单入口聚合路由：解析 method+path → 鉴权（admin JWT / ingest token）→ 分发 handler → 统一错误响应
   ├─ health.ts               ☆ 存活检查（KV 连通）
   ├─ logs.ts                 ☆ 操作/采集日志查询（分页）
   ├─ seed.ts                 ☆ 首次种子灌入（admin 触发）
   ├─ profile.ts              ☆ 画像单文档 GET/PUT
   ├─ auth/
   │  ├─ login.ts            ☆ 登录（PBKDF2 校验 → 签发 JWT）
   │  ├─ logout.ts           ☆ 退出
   │  ├─ me.ts               ☆ 当前登录态
   │  └─ change-password.ts   ☆ 修改密码
   └─ <collection>/[[path]].ts ★ 8 集合 CRUD（products/hotspots/ideas/resources/articles/videos/services/portfolio）
                              —— 复用 createCrudHandlers；列表公开仅返回 published，admin 带 JWT 返回全部含 draft
```

```
functions/handlers/           （由 [[path]].ts 引用；纯函数，便于测试）
├─ auth.ts                    ★ login / logout / me / change-password
├─ collections.ts             ★ 集合注册表：products/hotspots/ideas/resources/articles/videos/services/profile；
│                               每集合复用 createCrudHandlers；列表默认过滤 status=published
├─ ingest.ts                  ★ [auto] 自动化写入端：校验 INGEST_TOKEN → 指纹判重（sys:seen:{collection}）
│                               → manual 条目保护 → upsert（外部源=draft，自有源=published）→ 写 logs
├─ stats.ts                   ★ [auto] Dashboard 统计：各集合计数 + draft 队列数 + 最近管道运行状态
└─ seed.ts                    ★ 首次种子灌入逻辑
```

### 6.5 `src/`（子系统①：UI 前端）

#### 6.5.1 入口与全局

```
├─ main.tsx                   ★ React 挂载 + BrowserRouter + Providers（弹窗/数据）
├─ App.tsx                    ★ 路由表（懒加载页面）+ Layout 组装 + NotFound 兜底
├─ index.css                  ★ 设计系统：@tailwind 三层 + :root token + 组件类（.card/.btn/.badge/.copy-block/.md/.masonry…）
└─ vite-env.d.ts              ☆
```

#### 6.5.2 `config / constants / types`（纯配置与契约层，零依赖）

```
├─ config/
│  └─ site.config.ts          ★ 品牌（阿维/阿维AI实验室）、导航项、微信号、二维码路径、
│                               wechatScenes（qa/group-res/group-chat/service-*）、
│                               平台主页矩阵（名称/图标/账号/homeUrl/qrUrl）、导航右上「咨询」按钮文案
├─ constants/
│  ├─ routes.ts               ★ 全部路由路径常量（导航/面包屑共用，杜绝魔法字符串）
│  ├─ collections.ts           ★ 集合名 + 通用字段枚举（status/source）
│  ├─ enums.ts                ★ 业务枚举：产品分类/状态、热点类型、人群×任务、资料五分类、服务五类、视频平台
│  ├─ filters.ts              ★ [看板] 各模块筛选维度配置（chips 定义 → BoardPage 消费）
│  └─ index.ts                ☆ re-export
└─ types/
   ├─ content.ts              ★ Product/Hotspot/Idea/Resource（字段与 DESIGN.md §3 对应）
   ├─ media.ts                ★ Article（platform: official|blog）/ Video
   ├─ business.ts             ★ Service/Profile（含 qa、groups）
   ├─ api.ts                  ★ 请求/响应包装、ListResult、IngestPayload
   └─ index.ts                ☆ re-export（现有 types/index.ts 按此拆分迁移）
```

#### 6.5.3 `lib/`（基础工具层，零 UI 依赖）

```
├─ endpoints.ts               ★ 全部 API URL 常量（唯一出口，杜绝散落 fetch 路径）
├─ api.ts                     ☆ fetch 封装：超时/JSON 解析/错误归一；自动携带 JWT；401 跳登录（现有 lib/api.ts 迁移）
├─ kv-fallback.ts             ★ 静态兜底加载器：/data/{collection}.json（含内存缓存）
├─ markdown.ts                ★ 轻量 md → 安全 HTML 转换（MdView 依赖；白名单标签，XSS 安全）
├─ seo.ts                     ★ title/description/JSON-LD 生成器（Person/Article/FAQPage/BreadcrumbList/WebSite）
├─ format.ts                  ★ 日期（11-09）、编号（PRO-001）、相对时间（更新于 N 天前）
├─ clipboard.ts               ★ 复制 + toast
├─ urlState.ts                ★ ?q=&t= 与组件状态双向同步（看板链接可分享）
└─ utils.ts                   ☆ cn() 等
```

#### 6.5.4 `store/` 与 `hooks/`（状态层）

```
├─ store/
│  ├─ useDataStore.ts         ★ 8 集合数据仓库：API 优先 → 静态兜底 → 空数组；load()/reload()；后台保存后刷新
│  ├─ useAuthStore.ts         ☆ admin JWT 持久化（localStorage）
│  ├─ useUiStore.ts           ★ WeChatModal 全局开合 + scene 上下文；BackToTop 显隐
│  └─ index.ts                 ★ re-export
├─ hooks/
│  ├─ useCollection.ts        ★ 按集合取数（含 loading/error）
│  ├─ useBoardFilter.ts       ★ [看板] 搜索词 + chips → 过滤 + 计数（纯函数钩子）
│  ├─ useDebounce.ts          ★ 输入防抖
│  ├─ useGsap.ts              ☆ useElasticEnter / useScrollReveal（保留）
│  ├─ useLockBody.ts          ★ 弹窗锁滚动
│  └─ index.ts                ★ re-export
```

#### 6.5.5 `components/`（组件层，三层 + 引流 + SEO）

**a. `layout/`（页面骨架）**

```
├─ Layout.tsx                 ★ Navbar + Outlet + Footer + BackToTop 组装
├─ Navbar.tsx                 ★ logo / 导航 / 右上「咨询」按钮（open add+qa）/ 滚动阴影 / 移动端汉堡入口
├─ MobileNav.tsx              ★ 汉堡全屏抽屉（导航 + CTA + 平台图标）
├─ Footer.tsx                 ☆ 四列：品牌 / 站内 / 全平台 / 答疑进群卡
└─ BackToTop.tsx              ☆
```

**b. `ui/`（原子组件，零业务依赖）**

```
├─ Badge.tsx                  ★ 编号/状态/热度徽章（lab/hot/new/ghost/warm 变体）
├─ Button.tsx                 ★ primary/line/ghost/sm
├─ SectionTitle.tsx           ☆ mono 编号 + 大标 + 副文 + 右侧链接
├─ CopyBlock.tsx              ★ 终端提示词块（●标题 + 复制按钮 → 已复制 ✓）
├─ MdView.tsx                 ★ Markdown 富文本渲染（详情正文，lib/markdown 驱动）
├─ Modal.tsx                  ★ 通用弹窗外壳（遮罩/ESC/锁滚动/聚焦）
├─ SearchBar.tsx              ★ [看板] 终端搜索条（mono、聚焦绿框、计数、清空）
├─ FilterChips.tsx            ★ [看板] chips 行（受控 + 单选可取消 + URL 同步）
├─ Masonry.tsx                ★ [看板] CSS columns 瀑布流容器（响应式 3/2/1 列）
├─ EmptyState.tsx            ☆ 虚线空态卡（编号 + 一句话 + 清除筛选 CTA）
├─ StatCard.tsx               ★ 数字卡（橙色大数字）
├─ Skeleton.tsx               ★ 加载占位
├─ SmartMedia.tsx            ☆ 图片懒加载 / 视频外跳卡（保留逻辑）
├─ MarqueeStrip.tsx           ☆ 口号滚动条
└─ index.ts                   ★ re-export
```

**c. `board/`（实验看板骨架，集合无关 ← 低耦合关键件）**

```
├─ BoardPage.tsx              ★ 通用看板页骨架：SectionTitle + SearchBar + FilterChips + Masonry
│                               （props 注入：items、filterConfig、renderCard、页尾引导、空态文案）
├─ BoardCard.tsx              ★ 通用卡壳：微旋转/转正 hover/编号+徽章头/底部滑入操作条
├─ cardVariants.ts            ★ featured（试玩台/提示词预览）/ 普通 / 窄卡 变体规则
└─ index.ts                   ★ re-export
```

**d. `cards/`（业务卡片，只管展示，不取数）**

```
├─ ProductCard.tsx            ☆ 含 featured 试玩台大卡
├─ HotspotCard.tsx            ★ news（🔥+why+来源）/ ops（难度+N步）两形态 + 周分组标签
├─ IdeaCard.tsx               ★ 含 featured 提示词预览卡（内嵌 MiniCopyBlock）
├─ ResourceCard.tsx           ☆ 五分类形态（直达/复制/进群领取）
├─ ArticleCard.tsx           ★ 公众号桥页卡（日期+摘要+先看导读）
├─ VideoCard.tsx             ★ 封面 + 平台角标 + 外跳
├─ ServiceCard.tsx           ☆ 价格橙字 + 痛点引文
├─ PlatformCard.tsx          ★ 平台主页卡（图标+账号+二维码+去主页+收录 N 条）
└─ index.ts                   ★ re-export
```

**e. `lead/`（引流组件群：免费答疑 + 双群）**

```
├─ LeadCommunity.tsx          ★ 统一收口组件：答疑卡（QA）+ 双群卡，四种密度（hero 大区/页底/紧凑行/侧栏）
├─ QaCard.tsx                 ★ 免费答疑卡（权益勾选清单 + 加微信按钮 scene=qa）
├─ GroupCard.tsx             ★ 单群卡（名称/desc/权益/memberCount/加微信 scene）
├─ WeChatModal.tsx           ☆ add（二维码+微信号复制+场景 chips 自动备注）/ follow 两模式
├─ PlatformCards.tsx         ★ 平台主页卡区（Media 顶部 + About + Footer 复用）
└─ index.ts                   ★ re-export
```

**f. `seo/`**

```
├─ Seo.tsx                    ☆ 每页 title/description/canonical/OG
└─ JsonLd.tsx                 ★ JSON-LD 注入（结构化数据）
```

#### 6.5.6 `pages/`（页面层：组装组件 + 取数，不写 UI 细节）

```
├─ HomePage.tsx               ★ 10 区块：Hero / Marquee / 热点速递 / 痛点导航 / 精选产品 / 灵感墙 / 资料精选 / 公众号最新 / 服务条 / 大引流区（答疑+双群）
├─ ProductsPage.tsx           ★ [看板] 注入 product 筛选配置 + ProductCard；顶部试玩台 featured
├─ ProductDetailPage.tsx      ★ Hero/画廊/功能/数据条/故事/MD 富文本正文/领取区/相关场景
├─ HotPage.tsx               ★ [看板] 类型+热度 chips；news/ops 双形态卡；按周分组
├─ HotDetailPage.tsx         ★ why 黄框/MD 正文/tryIt+CopyBlock/相关资源/关注订阅区
├─ IdeasPage.tsx             ★ [看板] 人群×任务双维 chips；featured 提示词预览卡
├─ IdeaDetailPage.tsx        ★ 痛点引言/步骤清单/prompt CopyBlock/工具卡/延伸阅读
├─ ResourcesPage.tsx          ★ [看板] 五分类+定价+访问性 chips；卡面直出快捷操作
├─ ResourceDetailPage.tsx    ★ why/主体动作区/MD 用法/示例/相关灵感/进群领取
├─ MediaPage.tsx             ★ 平台主页卡区 + 混合流（文章桥页卡 + 视频卡）搜索筛选
├─ ArticleBridgePage.tsx     ★ 桥页：摘要正文 + 渐隐遮罩 + 去公众号 CTA + 站内互链（platform=official 专用）
├─ ServicesPage.tsx           ☆ 五服务卡 + 信任条 + 免费答疑卡
├─ ServiceDetailPage.tsx      ☆ 定价三档/流程/交付保障/FAQ/微信直达 CTA
├─ AboutPage.tsx              ☆ 画像/我在做什么/为什么可信/时间线/全平台/答疑进群
└─ NotFoundPage.tsx          ★ 兜底页
```

### 6.6 `src/admin/`（子系统③：后台管理，与前台完全隔离）

> 鉴权：Guard 校验 `useAuthStore` 的 JWT；未登录 → `/admin/login`。后台只共享 `ui/lib/types`，不引用前台业务页面。

```
├─ AdminApp.tsx               ★ /admin/* 子路由挂载点（独立于前台 Layout）
├─ Guard.tsx                 ★ 鉴权守卫
├─ api.ts                    ☆ admin 专用 fetch（自动带 JWT、401 跳登录）
├─ AdminLayout.tsx            ☆ 侧栏（仪表盘/内容管理×8/采集审核/画像/日志/密码/退出）+ 顶栏
├─ config/                    ← 配置驱动 CRUD 的核心（改字段=改这里）
│  ├─ schema.ts              ★ FieldDef 类型：text/textarea/md/number/select/boolean/url/tags/image/arrayOfObjects
│  ├─ fieldTypes.tsx         ★ 各 FieldDef 表单控件渲染器（含 MdEditor 包装）
│  ├─ collections/           ★ 8 集合字段配置（字段名/类型/必填/列显示）
│  │  ├─ products.tsx  hotspots.tsx  ideas.tsx  resources.tsx
│  │  ├─ articles.tsx  videos.tsx    services.tsx  profile.tsx
│  └─ index.ts               ★ 注册表：collection → {label, fields, titleKey, group}
├─ components/
│  ├─ DataTable.tsx          ☆ 列表表（published 状态开关/排序/行操作）
│  ├─ FormField.tsx          ★ 单字段渲染分发
│  ├─ MdEditor.tsx           ★ md 源文 textarea + 格式速查（可升级预览）
│  ├─ ArrayOfObjectsField.tsx★ 对象数组行编辑器（metrics/skus/faqs/steps/groups…）
│  ├─ TagsField.tsx          ★ 标签输入
│  └─ ImageField.tsx         ★ 图片 URL + 预览
└─ pages/
   ├─ LoginPage.tsx          ☆ 登录
   ├─ DashboardPage.tsx      ☆ 统计卡 + 待审核草稿数 + 采集健康卡 + 最近日志
   ├─ CollectionPage.tsx     ☆ 通用 CRUD 页（schema 驱动，8 集合复用）
   ├─ ReviewPage.tsx         ★ [auto] 草稿审核队列：按集合/来源筛选；编辑→发布/直接发布/删除；AI 生成高亮提醒
   ├─ ProfilePage.tsx        ☆ 画像分区表单（基础/stats/values/focus/timeline/socials/微信/qa/groups）
   ├─ LogsPage.tsx           ☆ 日志表（人工操作 + 采集运行记录）
   └─ PasswordPage.tsx      ☆ 修改密码
```

### 6.7 `automation/`（子系统④：数据采集自动化，独立子工程）

> 独立 `package.json`（只装抓取/解析/LLM 小依赖），运行环境：GitHub Actions 的 Node 20。依赖不污染主站构建。

```
automation/
├─ package.json               ★ 独立依赖：tsx / fast-xml-parser / yaml / openai 兼容客户端 / undici
├─ tsconfig.json              ★
├─ .env.example               ★ SITE_URL / INGEST_TOKEN / LLM_* / 源开关样例
└─ src/
   ├─ index.ts                ★ CLI 入口：npm run collect -- --pipeline=hotspots [--dry]（--dry 只打印不提交）
   ├─ config/
   │  ├─ sources.ts           ★ [auto] 数据源注册表：{id, url, enabled, 频率, 解析器, 目标集合, autoPublish}
   │  ├─ pipelines.ts         ★ [auto] 管道定义：源组合、每批上限、LLM 开关、发布策略
   │  └─ env.ts               ★ 环境变量读取与校验（缺失即 fail-fast）
   ├─ core/                   ← 与具体源无关的公共能力（高内聚）
   │  ├─ http.ts              ★ 抓取封装：超时/重试/限速/UA/ETag
   │  ├─ parse.ts             ★ RSS/Atom/HTML/JSON 提取工具
   │  ├─ fingerprint.ts       ★ sha1 指纹生成与比对
   │  ├─ llm.ts               ★ LLM 客户端 + 任务库（摘要/why/打标/热度评分/场景生成）+ 无 Key 降级
   │  ├─ ingest.ts            ★ 提交器：组装 IngestPayload → POST /api/ingest → 汇总结果
   │  └─ logger.ts            ★ 运行日志（本地 stdout + 可选上报 logs 集合）
   ├─ adapters/               ← 每个数据源一个文件（可插拔，互不影响）
   │  ├─ types.ts             ★ SourceAdapter / RawItem 接口定义
   │  ├─ hotspots/
   │  │  ├─ rss-generic.ts    ★ RSS 通用适配器（配置驱动 feed 列表：机器之心/量子位/36氪/IT之家…）
   │  │  ├─ hackernews.ts     ★ HN Algolia（关键词 AI 检索）
   │  │  └─ ops-miner.ts      ★ [LLM] 从 news 素材生成「热门玩法」教程骨架（半自动）
   │  ├─ ideas/
   │  │  ├─ social-browser.ts  ★ [浏览器 GUI] 智能体内置浏览器采集 B站/小红书/抖音/公众号选题苗头 → ideas 草稿（登录/验证码人工接管）
   │  │  ├─ scene-miner.ts    ★ [LLM] 人群×任务矩阵缺位补场景（草稿，待人工跑通验证）
   │  │  └─ community-miner.ts★ [LLM] 群内高频问题 → 灵感草稿（素材=手动导出群聊/问卷）
   │  ├─ resources/
   │  │  ├─ github-trending.ts★ GitHub API：AI topic 高星仓库 → opensource/tool 条目
   │  │  ├─ awesome-diff.ts   ★ awesome-lists 增量 → 新条目草稿
   │  │  └─ tool-from-news.ts ★ [LLM] 从热点发现的新工具 → tool 条目草稿
   │  └─ media/
   │     ├─ blog-rss.ts       ★ 博客 RSS → articles（blog，自动发布）
   │     ├─ github-user.ts    ★ GitHub 用户仓库/动态 → 条目（自动发布）
   │     ├─ bilibili.ts       ★ B站 API → videos（自动发布）
   │     ├─ wechat-feed.ts    ★ 公众号 RSS 桥（feeddd/wechat2rss，可选）→ articles 草稿
   │     └─ rsshub-generic.ts ★ RSSHub 通用适配（抖音/小红书/快手，可选，失败静默）
   ├─ pipelines/              ← 编排：adapters → 去重 → LLM → 映射 → 提交
   │  ├─ hotspots.ts          ★
   │  ├─ ideas.ts             ★
   │  ├─ resources.ts         ★
   │  └─ media.ts             ★
   └─ adapters/README.md      ★ 如何 3 步新增一个数据源（教学文件）
```

### 6.8 `.github/workflows/` 与 `scripts/`

```
.github/workflows/
├─ collect.yml                ★ [auto] 定时采集：cron『0 */6 * * *』hotspots+media；『0 3 * * *』resources；
│                               『0 4 * * 1』ideas；支持 workflow_dispatch 手动跑；secrets：SITE_URL/INGEST_TOKEN/LLM_*
├─ sync-static.yml            ★ [auto] 每日快照：GET 已发布数据 → 写 public/data/*.json → commit → 触发 Pages 重建
└─ refresh.yml                ☆ 旧 hourly-refresh（迁移到 collect.yml 后归档/删除）

scripts/                      （本地运维一次性脚本，不参与构建）
├─ seed.mjs                   ★ 首次把 public/data/*.json 灌入 KV（走 ingest token 或 wrangler）
└─ backup.mjs                 ★ KV 全量导出到 backups/YYYY-MM-DD.json（防手滑）
```

---

## 7. 分层依赖规则（高内聚、低耦合如何落地）

```mermaid
graph LR
    P["pages/ 页面层<br/>+ admin/pages"] --> B["board/ 看板骨架"]
    P --> C["cards/ 业务卡片"]
    P --> L["lead/ 引流组件"]
    P --> LA["layout/ 页面骨架"]
    B --> UI["ui/ 原子组件"]
    C --> UI
    L --> UI
    LA --> UI
    UI --> H["hooks/"]
    UI --> LIB["lib/ 工具"]
    B --> H
    C --> CFG["config / constants / types<br/>（纯数据，谁都能引用）"]
    P --> ST["store/ 状态"]
    B --> ST
```

| 规则 | 说明 |
|---|---|
| ✅ pages → board/cards/lead/ui | 页面组装一切 |
| ✅ board/cards/lead → ui | 组件复用原子件 |
| ✅ 任何层 → config/constants/types | 配置全局可见 |
| ❌ ui/ 反向 import cards/board/pages | 原子件零业务依赖（否则无法复用） |
| ❌ 组件内直接 fetch | 取数只走 store/hooks（`lib/api.ts` 唯一出口） |
| ❌ lib/store import 任何组件 | 基础层保持纯净 |
| ❌ admin 引用 pages/ 前台页面 | 后台只共享 ui/lib/types，业务页面完全隔离 |
| ❌ automation 触碰 functions/ 内部或 KV | 只走 `/api/ingest` HTTP 契约 |

**内聚/耦合要点**
- **集合无关骨架**：`BoardPage` 把搜索/筛选/瀑布流/空态只写一次，每个模块只注入「数据 + 筛选配置 + 卡片渲染函数」，新增模块零改动骨架。
- **配置驱动**：导航/外链/微信群/平台矩阵 → `site.config.ts`；后台表单 → `admin/config/collections/*`；看板筛选 → `constants/filters.ts`；数据源 → `automation/config/sources.ts`。改需求 = 改配置，不动逻辑。
- **唯一出口**：API URL 只在 `lib/endpoints.ts`；品牌/微信/平台信息只在 `config/site.config.ts`；枚举只在 `constants/`。
- **唯一写路径**：入库只有后台 CRUD（admin JWT）与自动化 ingest（脚本专用 Token）两条；automation 不直接摸 KV。
- **子工程隔离**：`automation/` 独立依赖与 tsconfig，主站构建不受采集脚本影响。

---

## 8. Functions API 设计

### 8.1 路由表（`api/[[path]].ts` 内部分发）

| 方法 + 路径 | 鉴权 | 说明 |
|---|---|---|
| `POST /api/auth/login` · `/logout` · `/me` · `/change-password` | —/JWT | 登录态（PBKDF2 + JWT，复用 `_helper`） |
| `GET/POST/PUT/DELETE /api/{collection}[/id]` | 读=公开（仅 published）；写=JWT | collection ∈ products/hotspots/ideas/resources/articles/videos/services/profile |
| `POST /api/ingest` | INGEST_TOKEN | [auto] 自动化写入（见 8.2） |
| `GET /api/logs` · `GET /api/stats` | JWT | 日志 / Dashboard 统计 |
| `POST /api/seed` | JWT | 首次种子灌入 |
| `GET /api/health` | — | 存活检查（KV 连通） |

### 8.2 ingest 契约（自动化唯一写入口）

```jsonc
// POST /api/ingest    Headers: Authorization: Bearer ${INGEST_TOKEN}
{
  "runId": "hotspots-20261112T0600Z",        // 幂等键：同 runId 重放安全
  "pipeline": "hotspots-news-rss",            // 来源管道标识（写 logs 供 Dashboard 健康卡）
  "collection": "hotspots",
  "items": [                                  // 单批 ≤ 50 条
    { "id": "gpt6-astra-computer-use",       // slug（脚本按标题生成）
      "title": "…", "summary": "…", "why": "…", "heat": 3,
      "type": "news", "sourceName": "机器之心", "sourceUrl": "https://…",
      "publishedAt": "2026-11-12",
      "source": "auto", "status": "draft" }
  ]
}
// 200 → { added: 12, skipped: 30, failed: 0 }；写 logs：{ type:"ingest", pipeline, runId, added, skipped }
```

服务端规则：① token 常量时间比对；② `sys:seen:{collection}` 指纹判重；③ 目标 id 已存在且 `source=manual` → 跳过（人工数据神圣不可覆盖）；④ 外部源强制 `status=draft`（脚本声称 published 也压回，除自有白名单源）；⑤ 每次调用写 logs。

---

## 9. 数据模型要点（对齐 DESIGN.md v3.0）

- **通用字段**：`status: "draft" | "published"`、`source: "manual" | "auto"`；前台只渲染 `published`。
- **已删除字段**：`profile.handbook`、`product.claimRequired/claimCode`、`resource.claimRequired/claimCode`（手册口令机制整体移除）。
- **新增字段**：`profile.qa`（答疑卡配置：权益清单/按钮文案/备注场景）；`profile.groups[]`（双群：名称/desc/perks/qrUrl/scene）；`article.platform`（`official` 公众号 / `blog` 博客）。
- **Product/Resource** 无 `downloadUrl` 时，资料按钮 = 「进群领取」（add 模态 `scene=group-res`，文件清单在弹窗展示）。
- 各集合完整字段（Product/Hotspot/Idea/Resource/Article/Video/Service/Profile/Quote）以 `DESIGN.md` Part 3 与 `src/types/` 为准。

---

## 10. KV 键空间与环境变量

### 10.1 KV 键空间

| Key | 内容 | 写入者 |
|---|---|---|
| `products / hotspots / ideas / resources / articles / videos / services` | 集合数组（JSON） | 后台 CRUD、ingest |
| `profile` | 单例对象（含 qa/groups） | 后台 |
| `users` | 管理员账号（PBKDF2） | 后台 |
| `logs` | 操作/采集日志数组（尾部追加，上限 500） | 全部写端 |
| `sys:seen:{collection}` | 指纹集合（判重） | ingest |
| `sys:pipeline:{name}:lastRun` | 管道最近运行摘要（Dashboard 用） | ingest |

### 10.2 环境变量

| 位置 | 变量 | 用途 |
|---|---|---|
| Cloudflare（wrangler vars） | `JWT_SECRET` | admin JWT 签名 |
| Cloudflare | `INGEST_TOKEN` | 自动化写入凭据 |
| GitHub Secrets | `SITE_URL` / `INGEST_TOKEN` / `LLM_BASE_URL` / `LLM_API_KEY` / `LLM_MODEL` | 采集管道 |
| GitHub Secrets（可选） | `RSSHUB_COOKIE` | 抖音/小红书/快手桥接 |
| automation/.env（本地调试） | 同上 + 源开关 | 单管道 dry-run |
| 前端构建 | `VITE_API_BASE` | 后端地址（默认同源） |

---

## 11. 构建与部署流

```mermaid
graph LR
    DEV["本地开发<br/>npm run dev"] --> GIT["git push"]
    GIT --> CFP["Cloudflare Pages<br/>自动构建 npm run build"]
    CFP --> OUT["静态 SPA + Functions<br/>绑定 KV"]
    CRON["GitHub Actions cron"] --> RUN["automation collect"]
    RUN -->|"POST /api/ingest"| OUT
    SNAP["sync-static 每日"] -->|"写 public/data → commit"| GIT
    ADMIN["管理员后台<br/>/admin 审核发布"] -->|"JWT 调 API"| OUT
```

- 一次部署同时交付前台 + 后台 + API；自动化不参与构建，只通过 HTTP 与线上交互。
- 验收门槛：`npm run check`（tsc）+ `npm run build` + 路由走查 + 四模块看板/详情页真机点测。

---

## 12. 可扩展性验证（改需求时的最小改动面）

| 场景 | 需要动的文件 |
|---|---|
| 新增内容模块（如「AI 案例」） | 7 个：`types/content.ts` + `constants/collections.ts` + `lib/endpoints.ts` + `functions/handlers/collections.ts`(注册) + `admin/config/collections/cases.ts` + `components/cards/CaseCard.tsx` + `pages/CasesPage.tsx`(注册路由)。**看板骨架/后台框架零改动** |
| 新增一个数据源（如「知乎热榜」） | 3 步：新建 `adapters/xxx.ts` → `config/sources.ts` 注册 →（必要时）pipeline 加一行 |
| 新增自媒体平台（如「视频号」） | 2 处：`site.config.ts` 平台矩阵加一项 +（可选）adapters 加 RSSHub 源；`PlatformCards` 自动渲染 |
| 后台某集合加字段 | 2 处：`types` + `admin/config/collections/{c}.ts` 加一行 FieldDef |
| 引流位调整（加新群/改答疑文案） | `profile.groups` / `profile.qa` 后台配置 → `LeadCommunity` 自动多一张卡；按钮文案在 `site.config.ts` |
| 换品牌/换微信号/换二维码 | 只改 `site.config.ts` + 替换 `public/` 二维码图 |

---

## 13. 落地步骤建议（里程碑）

| 阶段 | 内容 | 验收点 |
|---|---|---|
| M1 前端骨架 | 路由/Layout/设计 token/看板骨架/原子组件/引流组件（答疑+双群） | 原型各页面可本地走通，搜索筛选/弹窗/复制可用 |
| M2 数据与后台 | types + 8 集合 CRUD + 后台 schema 驱动页面 + 鉴权 + 静态兜底 | 后台可增删改查，前台读取 API 失败时切快照 |
| M3 接口与鉴权 | Functions 集合处理器、JWT、日志、stats、seed | 读写鉴权正确，401 跳登录，日志留痕 |
| M4 自动化采集 | automation 子工程 + ingest API + ReviewPage + 两个 workflow | 草稿进队列、审核可发布、自有源直发、判重幂等 |
| M5 内容与 SEO | 种子数据、桥页、JSON-LD、sitemap、真实截图接入 | 四模块有真实内容，SEO 标签结构化，断更有快照兜底 |

> 实施时以 `DESIGN.md` 为产品字段依据、`ARCHITECTURE.md` 为分层细则依据；本文负责校准原型改动、数据分级与落地路线。
