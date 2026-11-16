# 「阿维 AI 实验室」重写版 · 蓝图总纲 v2.0

> **这份文档回答四件事**：① 新版原型图长什么样（屏幕地图 + 交互流）② 功能清单有哪些 ③ 架构怎么分层 ④ **每一个模块里哪些数据要自动化采集、怎么采、采到什么字段、缺口谁补、能不能自动发布**（全文重点，见 §6）。
> **配套交互原型**：`docs/v2-prototype.html`（单文件，可导航、可点击、可模拟审核与管道运行）。
> **状态**：设计整理稿。新版目前只有 4 份设计材料，代码库尚未按新版落地；本文不改动任何源文件，也不宣称任何功能已实现。
> **整理日期**：2026-11-14。

---

## 0 · 本文定位与事实边界

### 0.1 依据文件（新版设计的全部输入）

| 简称 | 文件 | 版本 / 日期 | 在本文中的角色 |
|---|---|---|---|
| 〔调研〕 | `docs/DATA-SOURCES-RESEARCH.md` | v2，含 §11 定稿（2026-11-14） | **数据源事实源**：字段驱动评估、实测状态、灵感源定稿、热度模型、合规红线 |
| 〔样本〕 | `docs/sample-collection/README.md` | 2026-11-14 | 真实样本收集区的命名规范与首批待收集清单 |
| 〔方案〕 | `docs/IMPLEMENTATION-PLAN.md` | 校准版 v3.1（2026-11-12） | 产品范围、数据分级、里程碑、原型两处校准 |
| 〔架构〕 | `docs/ARCHITECTURE.md` | 工程架构书 v1.0（唯一权威） | 四大子系统、文件树、分层规则、ingest 契约、调度与降级 |

参考（非新版设计输入，仅作字段与视觉基准）：`docs/DESIGN.md` v3.0（逐字段定义、设计 token、页面逐区块）、`docs/prototype.html` v2.1（已确认的高保真视觉基准）、`docs/REDESIGN.md` / `docs/refactor-plan.md`（历史归档）。

### 0.2 事实源优先级（冲突时按此裁决）

```
〔调研〕实测结论  >  〔方案〕校准版  >  〔架构〕工程架构书  >  〔设计〕/〔旧原型〕
```

理由：〔调研〕的结论来自本机真实请求与实跑脚本（`automation/probe/*.mjs` + 联网核实），是四份里唯一带一手证据的；〔架构〕与〔方案〕存在几处沿用了调研前口径的描述（见 §1）。

### 0.3 当前工程真实现状（设计已定，实现未动）

本次整理前实际查看的目录结果，用于避免把设计写成已完成：

| 观察点 | 真实状态 | 与新版设计的差距 |
|---|---|---|
| `automation/` | 只有 `probe/`：`probe.mjs`～`probe8.mjs`、`*-result.json`、`hotspot-digest.json/md` | 尚无 `src/` 子工程（adapters / pipelines / core / config）、无 `package.json`、无 ingest 提交器 |
| `functions/` | 旧接口仍在：`api/github`、`api/blog`、`api/quote`、`api/portfolio`、`api/resources`、`api/services`、`api/tools`、`_live.ts`、`cron.ts`、`_helper.ts` | 尚无 `api/[[path]].ts` 聚合入口、`handlers/ingest.ts`、`handlers/stats.ts`，ingest 端点未实现 |
| `docs/sample-collection/` | 只有 `README.md` | 〔样本〕要求的第一批真实样本**一份都还没收**；这是适配器开发的前置依赖 |
| `src/` | 已有 `admin / components / config / constants / hooks / lib / pages / store / types` 等目录 | 属旧实现；新版文件树尚未按〔架构〕§5 重建 |

> 结论：**这一步只做设计整理**——产出「一份干净完整的文档 + 一个可点击原型」，不动线上代码、不写采集脚本、不灌种子数据。

### 0.4 本文不做的事

- 不重复抄录四份文档的全文（本文做结构化索引 + 冲突裁决 + 采集细节展开，细节仍回原文查）。
- 不新增未在四份材料中出现的功能与指标；**数据源已按 2026-11-14 真实 probe 重构**，逐源字段、实测状态与覆盖度对账见 `docs/DATA-SOURCES-V2.md`（数据源事实源），本文 §6.10 只做口径衔接。
- 不把「本机实测不通」写成「源不可用」，也不把「设计」写成「已实现」。

---

## 1 · 口径冲突裁决（先统一，再展开）

四份材料并非同一时刻写成，存在若干处互相矛盾或前后细化的描述。下表是**新版统一口径**，实现时以本表为准。

| # | 冲突点 | 各文档说法 | **统一口径** | 依据 |
|---|---|---|---|---|
| 1 | 热点中文源 | 〔架构〕§8.2 /〔方案〕§5 写「机器之心 / 量子位 / 36氪 / IT之家 RSS」；〔调研〕§1.2 实测机器之心、36氪 `/feed` 返回 HTML，**无标准 RSS** | 主源采用〔调研〕§8.2 实采注册表（分层 20+ 源）；机器之心 / 36氪 / AIBase **降级为 HTML 解析候选**，不作定时主源；IT之家必须收紧 AI 词表 | 〔调研〕§1.2、§7.2、§8.2 |
| 2 | 管道步数 | 〔架构〕§8.3 五步 `collect→clean→dedupe→enrich→submit`；〔调研〕§8.3 六步 `拉取→过滤→归一化→去重→排序入库→人工闸口` | **统一为六步**（拉取 / 过滤 / 归一化 / 去重 / 排序打分 / 提交 + 人工闸口），五步是六步的早期简写 | 〔调研〕§8.3 |
| 3 | 灵感源结论 | 〔调研〕§2 结论「外部源只给苗头、详情 100% 人工」；§11 按「成品演示 + 讲解正文」双条件重筛后新收一批全文源 | **以 §11 定稿为准**：§2 保留作历史结论；灵感分 `full/link/hint` 三级，`full` 级可自动拿讲解正文 | 〔调研〕§11 开篇说明 |
| 4 | 灵感 adapters 清单 | 〔方案〕§6.7 只有 3 个 ideas 适配器；〔架构〕§5.7 有 6 个（含 `transcript-miner` / `prompt-library` / `media-gallery`） | **以〔架构〕§5.7 为准**（6 个），对应〔调研〕§11.6 的新增适配器要求 | 〔架构〕§5.7、〔调研〕§11.6 |
| 5 | `contentLevel` 字段 | 〔调研〕§11.6 要求 `RawItem`/Idea 新增；〔方案〕§5 表格提及；〔架构〕§8.4 的 `RawItem` 接口未含 | **纳入统一契约**：`contentLevel: "full" \| "link" \| "hint"`，`hint` 级不进 `ideas` 集合 | 〔调研〕§11.6、§11.1 |
| 6 | 集合清单 | 〔架构〕8 集合（含 profile）；〔方案〕§6.4 写「8 集合 CRUD … portfolio」，§5 又出现 `quotes` 需求工单 | 本期定 **8 集合**：`products / hotspots / ideas / resources / articles / videos / services / profile`；`quotes` 与 `portfolio` **列为待确认项**（§8），字段与路由未定义前不进本期 | 〔架构〕§7.1、§10.1、〔方案〕§5 |
| 7 | Functions 结构 | 〔架构〕§5.4 全新建 `handlers/`；〔方案〕§6.4 说保留现有 `api/<collection>/[[path]].ts` 并复用 `_helper.ts` | **保留 `_helper.ts` 基础设施 + 新建单入口 `api/[[path]].ts` + `handlers/` 纯函数层**；旧集合路由文件迁移后清理 | 〔方案〕§6.4、〔架构〕§5.4 |
| 8 | 热度算法 | 〔架构〕§8.5 写「规则估算」；〔调研〕§8.4 给出完整公式 | **采用〔调研〕§8.4 公式**（0.6 互动 + 0.4 时效 + 分层加权）；真实互动量口径不统一，不可宣称全网热度。**2026-11-14 补测新增评论数 / star / 浏览数等数字源，见 §6.10** | 〔调研〕§8.4、本轮实采 |
| 9 | 导航 CTA 文案 | 〔设计〕「免费咨询」；〔方案〕§0 校准为「咨询」 | **「咨询」**，点击仍开加微弹窗，默认场景 `qa` | 〔方案〕§0 |
| 10 | 手册口令机制 | 〔设计〕旧版残留 `handbook` / `claimCode`；〔方案〕§0 明确废除 | **全站不重建任何口令 / 领取码 / 手册模态**；资料包统一「进群领取」 | 〔方案〕§0、§9 |
| 11 | 自有源发布策略 | 〔方案〕§5 博客/B站/GitHub `published` 直进；〔调研〕§4.2 B站需开放平台授权 | 保留「自有源可直发」原则，但**B站以授权签名为稳定方案**，网页接口仅低频兜底；未授权前不宣称全自动直发 | 〔方案〕§5、〔调研〕§4.2 |
| 12 | 样本区 | 〔样本〕给了命名与首批清单，未给样本文件 | 样本区**当前为空**，是 P0 前置任务（§6.7.5），不得当作已有解析基准 | 目录实查 |
| 13 | HN 头条评论数 | 〔调研〕§7.5 写「661 分 / 683 评」，§8.5 写「661 分 / 685 评」 | **以实采产物为准：`automation/probe/hotspot-digest.json` 中 `engagement={points:661, comments:685}`**；文档/原型统一写 685 | 实采 JSON 复核 |

---

## 2 · 产品定位与范围

### 2.1 一句话定位

教普通人把 AI 真正用起来：**产品能直接玩、灵感能抄作业、资料免费领、热点每周盘、服务明码标价**。人设红线：只发亲测有效的、资料全部免费领、拒绝画饼和套壳。〔方案〕§1.1

### 2.2 模块与数据分级速览

| 模块 | 面向 | 数据主力 | 自动化等级 |
|---|---|---|---|
| 首页 | 访客 | 聚合 7 个集合 | 无独立采集（消费各集合已发布数据） |
| 产品 / 作品 | 访客 | **人工** | 不自动（GitHub 仓库仅可选补 star / 推送元信息） |
| AI 热点 | 访客 | **自动采集为主** | news 全自动采集 / ops 半自动生成 |
| AI 灵感 | 访客 | **半自动 + 人工沉淀** | `full/link` 自动取讲解正文，`hint` 不入库；详情硬闸口人工跑通 |
| 资料库 | 访客 | **混合** | 开源项目 / Skills·MCP 自动采集；提示词包 / 工具网站人工 |
| 内容矩阵 | 访客 | **自有源自动直发 + 人工补卡** | 博客 / GitHub 全自动；B站授权后全自动；公众号 / 抖音半自动；小红书 / 快手人工 |
| 服务 / 关于 / 画像 | 访客 | **人工** | 不自动（报价、承诺、身份不可自动生成） |

### 2.3 明确不在本期范围〔方案〕§1.3

- 访客注册 / 登录、站内评论、在线支付（服务转化统一走微信私聊）。
- 自动爬取需登录强风控平台的私信 / 评论区；只在桥可用时做只读收录。
- 第三方账号绑定、消息推送触达。
- 不承诺「全网最全 / 全网热度」——中文社媒无开放 feed，属结构性遗漏〔调研〕§7.2、§8.6。

---

## 3 · 原型图

### 3.1 屏幕地图

原型 HTML 共 **3 个模式、23 屏**：访客站 14 屏、管理后台 8 屏、蓝图速览 1 屏。

| 模式 | 屏 id | 对应路由 / 用途 | 主要区块 | 数据来源 |
|---|---|---|---|---|
| 访客站 | `p-home` | `/` | Hero / 口号条 / 热点速递 / 痛点导航 / 精选产品 / 灵感墙 / 资料精选 / 公众号最新 / 服务条 / 答疑+双群大引流区 | 聚合 7 集合 |
| 访客站 | `p-products` · `p-product-detail` | `/products` · `/products/:slug` | 看板（搜索+chips+瀑布流+试玩台）/ 详情（画廊 / 功能 / 数据条 / 故事 / MD 正文 / 领取区） | `products` 人工 |
| 访客站 | `p-hot` · `p-hot-detail` | `/hot/:type` · `/hot/:type/:slug` | news 周分组 + ops 卡 / 详情（why 黄框 / MD 正文 / TRY IT CopyBlock / 相关资源） | `hotspots` 采集草稿审核后发布 |
| 访客站 | `p-ideas` · `p-idea-detail` | `/ideas` · `/ideas/:slug` | 人群 × 任务双维 chips + featured 提示词预览 / 详情（指标卡 / 痛点 / 5 步 / 完整提示词 / 关联工具） | `ideas` 半自动 + 人工验证 |
| 访客站 | `p-resources` · `p-resource-detail` | `/resources` · `/resources/:slug` | 五分类 + 定价 + 访问性 chips / 详情（why / 主体动作 / MD 用法 / 示例 / 进群领取） | `resources` 混合 |
| 访客站 | `p-media` · `p-bridge` | `/media` · `/media/a/:slug` | 平台主页卡区 + 混合流 / 桥页（渐隐正文 + 去公众号 CTA + 站内互链） | `articles` + `videos` |
| 访客站 | `p-services` · `p-service-detail` | `/services` · `/services/:id` | 五服务卡 + 信任条 / 定价三档 + 流程 + 交付 + FAQ | `services` 人工 |
| 访客站 | `p-about` | `/about` | 画像 / 我在做什么 / 为什么可信 / 时间线 / 全平台 / 答疑进群 | `profile` 人工 |
| 管理后台 | `a-login` | `/admin/login` | 用户名 + 密码 → JWT | `users` |
| 管理后台 | `a-dashboard` | `/admin` | 集合计数 / 待审核草稿数 / **采集健康卡** / **系统拓扑** / 最近日志 | `stats` + `logs` |
| 管理后台 | `a-review` | `/admin/review` | **草稿审核队列**：按集合 / 来源 / 内容级别筛选，字段缺口清单，预览 → 编辑 → 发布 / 删除 | `?status=draft` |
| 管理后台 | `a-sources` | `/admin/sources` | **数据源矩阵**：逐模块源清单、自动化等级、频率、实测状态、字段缺口、启用开关 | `automation/config/sources.ts` 的后台镜像 |
| 管理后台 | `a-pipeline` | `/admin/pipeline` | **管道运行台**：六步流程可视化、runId、实时日志、added/skipped/failed、手动触发 | `sys:pipeline:*` + `logs` |
| 管理后台 | `a-crud` | `/admin/collections/:name` | schema 驱动通用 CRUD（8 集合复用） | 各集合 API |
| 管理后台 | `a-profile` | `/admin/profile` | 画像分区表单（含 qa / groups） | `profile` |
| 管理后台 | `a-logs` | `/admin/logs` | 人工操作 + 采集运行日志（分页） | `logs` |
| 蓝图速览 | `b-blueprint` | 原型附带的规格视图 | 功能清单矩阵 / 架构拓扑 / 采集总表（图形化，非报告排版） | 本文章节映射 |

> 前台 14 屏与〔旧原型〕`prototype.html` 的 `p-*` 命名一一对应，视觉沿用设计 token。管理后台 8 屏中，6 屏对应〔架构〕§5.6 已有页面（登录 / 仪表盘 / 审核 / CRUD / 画像 / 日志）；**`a-sources` 数据源矩阵与 `a-pipeline` 管道运行台是本次为讲清自动化采集而推导的原型屏，四份设计中未定义为独立页面，需在实施前确认**（§8 #11）。蓝图速览屏是原型附带的规格视图，不是产品页面。

### 3.2 关键交互流

1. **访客主路径**：首页痛点导航 → 模块看板（搜索 + chips 过滤，URL 同步 `?q=&t=`）→ 卡片点进详情 → 复制提示词 / 直达 / 进群领取 → 页尾答疑+双群引流。
2. **引流弹窗**：右上「咨询」、答疑卡、群卡、资料领取 → 打开 `WeChatModal(add)` → 3 个场景 chips（`qa` / `group-res` / `group-chat`）切换备注文案 → 复制微信号。〔方案〕§0.1
3. **采集审核路径（新版核心）**：cron 触发管道 → `/api/ingest` 落 `draft` → 管理员进 `a-review` → 看「字段缺口 / `aiGenerated` / `contentLevel`」提示 → 编辑补齐 → 发布（`published`）→ 前台下次读取可见 → 次日 `sync-static` 落快照。
4. **数据源运维路径**：`a-sources` 看每个源的实测状态与缺口 → 关闭不稳源 → `a-pipeline` 手动触发单管道 dry-run → 看六步日志与结果 → `a-logs` 回溯。
5. **兜底路径**：前台读 API 失败 → 自动切 `/data/*.json` 静态快照 → 仍无则空态 / 隐藏整块。〔架构〕§4

### 3.3 原型使用说明

- 打开 `docs/v2-prototype.html`（纯单文件，无外部依赖），顶部黑色工具条切换「访客站 / 管理后台 / 蓝图速览」，左侧导航切屏。
- 可点击：搜索框实时过滤、chips 单选可取消、卡片进详情、CopyBlock 复制 + toast、微信弹窗、草稿「预览 / 发布 / 删除」、数据源开关、管道「模拟运行」逐步推进、蓝图速览 tab。
- 原型内示例条目**优先取自〔调研〕里真实实测样本**（如 HN 661 分/685 评、量子位 MiniMax 开源、GitHub `NousResearch/hermes-agent`、n8n `totalWorkflows 9843`），并在界面标注「样本数据」；其余为演示占位，不代表线上内容。

---

## 4 · 功能清单

> 状态列统一为「设计」（本次未实现任何代码）。依据列指向四份设计材料，便于回溯。

### 4.1 前台功能（F）

| 编号 | 功能 | 说明 | 依据 |
|---|---|---|---|
| F01 | 全局导航与移动抽屉 | 8 个入口、当前路由高亮、右上「咨询」按钮、移动端全屏抽屉 | 〔方案〕§0、〔设计〕§4.1 |
| F02 | 首页 10 区块聚合 | 任一集合为空则隐藏该区块，不显空卡 | 〔设计〕§4.2、〔方案〕§6.5.6 |
| F03 | 实验看板通用骨架 | 终端搜索条 + chips + Masonry 瀑布流 + 空态 + 页尾引导；4 个模块共用，注入「数据 + 筛选配置 + 卡片渲染」 | 〔设计〕§0.2、〔架构〕§1 原则 5 |
| F04 | 看板筛选与 URL 同步 | `?q=&t=` 双向同步，可分享、可 SEO | 〔架构〕§5.5.3 `urlState.ts` |
| F05 | 产品试玩台与详情 | featured 大卡带截图 + 在线体验；详情含画廊 / 功能 / 指标 / 故事 / MD 正文 | 〔设计〕§4.3 |
| F06 | 热点双形态 | news 卡（热度徽章 + why + 来源、按周分组）/ ops 卡（难度 + N 步）；详情 TRY IT CopyBlock | 〔设计〕§4.4、〔调研〕§0.1 |
| F07 | 灵感双维筛选与提示词预览 | 人群 × 任务 chips；featured 卡内嵌 MiniCopyBlock | 〔设计〕§4.5 |
| F08 | 资料五分类与卡面直出操作 | 直达 / 复制 / 进群领取不进详情也能用；`pricing` / `accessType` 徽章 | 〔设计〕§3.5、§4.6 |
| F09 | 内容矩阵平台主页卡区 | 每卡平台图标 + 账号 + 二维码 + 去主页 + 本站收录 N 条；混合流 Tab 筛选 | 〔设计〕§0.3、〔方案〕§1.2 |
| F10 | 公众号桥页 | 摘要正文 + 渐隐遮罩 + 去公众号 CTA + 站内互链（SEO 落地页） | 〔设计〕§4.7 |
| F11 | 服务定价与 FAQ | 五服务卡 / 三档定价 / 流程 / 交付保障 / 案例 / FAQ 手风琴 | 〔设计〕§4.8 |
| F12 | Markdown 富文本渲染 | 自写轻量安全渲染器，详情正文统一 MD，后台编辑与前台一致 | 〔设计〕§0.1 |
| F13 | CopyBlock 一键复制 | 终端块 + 复制反馈，灵感提示词 / 资料 copyText / TRY IT 复用 | 〔设计〕§2.3 |
| F14 | 引流组件群 | 答疑卡 + 双群卡四种密度；WeChatModal 场景 chips 自动备注；**无手册口令** | 〔方案〕§0、〔设计〕§0.4 |
| F15 | SEO 结构化数据 | title/description/canonical/OG + JSON-LD（Person/Article/FAQPage/BreadcrumbList/WebSite）+ sitemap/robots | 〔设计〕§1.4 |
| F16 | 三级读兜底 | 内存缓存 → API → `/data/*.json` 快照 → 空态/隐藏 | 〔架构〕§4 |

### 4.2 后台功能（A）

| 编号 | 功能 | 说明 | 依据 |
|---|---|---|---|
| A01 | 登录与守卫 | PBKDF2 校验 → JWT（HMAC）→ Guard；401 跳登录 | 〔架构〕§9 |
| A02 | schema 驱动 CRUD | 8 集合各一份 `FieldDef[]` → DataTable + 表单自动生成；新增字段 = 加一行配置 | 〔架构〕§9、§6.6 |
| A03 | 对象数组行编辑器 | metrics / skus / faqs / steps / groups / timeline 统一走 `ArrayOfObjectsField` | 〔方案〕§6.6 |
| A04 | **草稿审核队列** | `?status=draft`，按集合/来源筛选；预览 → 编辑 → 发布 / 直接发布 / 删除 | 〔架构〕§9、§5.6 |
| A05 | **审核缺口提示** | 每条草稿展示「已具备字段 / 待人工补字段」；`aiGenerated:true` 与 `contentLevel` 高亮提醒，未补齐不发布 | 〔调研〕§6 第 5 条、§11.1 |
| A06 | **采集健康卡** | 各管道最近运行时间 / 新增 / 跳过 / 失败；draft 队列数 | 〔架构〕§8.6、§10.1 |
| A07 | **数据源矩阵视图** | 逐模块列出源、等级、频率、实测状态、字段缺口；可启停 | 〔调研〕§8.2、§11.3 的后台承载；**原型新增屏，待确认**（§8 #11） |
| A08 | **管道运行台** | 六步进度、runId、日志流、手动触发与 dry-run 结果 | 〔调研〕§8.3、〔架构〕§8.6；**原型新增屏，待确认**（§8 #11） |
| A09 | 画像分区编辑 | 基础 / stats / values / focus / timeline / socials / 微信 / qa / groups | 〔方案〕§6.6 |
| A10 | 操作与采集日志 | 人工操作 + ingest 运行记录，分页查询，上限 500 | 〔架构〕§10.1 |
| A11 | 统计接口 | 集合计数 + draft 数 + 最近管道状态 | 〔架构〕§7.1 `GET /api/stats` |
| A12 | 修改密码 / 退出 | `change-password` / `logout` | 〔架构〕§7.1 |

### 4.3 自动化采集功能（C）

| 编号 | 功能 | 说明 | 依据 |
|---|---|---|---|
| C01 | 数据源注册表 | `{id, url, enabled, 频率, 解析器, 目标集合, autoPublish}` 配置驱动，新增源 3 步 | 〔架构〕§5.7、§12 |
| C02 | 统一六步管道 | 拉取 → 过滤 → 归一化 → 去重 → 排序打分 → 提交（+ 人工闸口） | 〔调研〕§8.3、§1 裁决 #2 |
| C03 | 适配器可插拔 | 每个源一个文件，只抓与解析、不加工不落库；`RawItem` 固定结构 | 〔架构〕§8.4 |
| C04 | 指纹判重 | `sha1(source + externalId)`，`sys:seen:{collection}`；`runId` 幂等重放 | 〔架构〕§4、§7.2 |
| C05 | LLM 加工层 | 摘要 / why / 标签 / 热度 / 场景骨架；JSON 模式；无 Key 或失败不阻塞，excerpt 兜底 | 〔架构〕§8.5、〔调研〕§9.3 |
| C06 | 热点多源分层采集 | official / community / media / media-cn / newsletter / blogger / research / product 八层 | 〔调研〕§8.2 |
| C07 | 热度打分模型 | 0.6 互动 + 0.4 时效 + 分层加权；后台可人工覆盖 | 〔调研〕§8.4 |
| C08 | 灵感 `contentLevel` 分级 | `full/link/hint`；`hint` 不进 ideas | 〔调研〕§11.1、§11.6 |
| C09 | 讲解正文抽取 | 字幕 / 全文 / 模板 JSON → LLM 抽「痛点 / 步骤 / 提示词」草稿 | 〔调研〕§11.6 |
| C10 | 浏览器人工接管采集 | GUI 采选题苗头；登录 / 验证码 / 滑块一律人工接管，不绕过 | 〔调研〕§10 |
| C11 | Skills 宽发现 + 质量判定 | topic/名称检索 + 清单仓动态扩充 + `SKILL.md` 硬信号 + 质量分 + 类型归类 + 去重 | 〔调研〕§3.2、§7.3 |
| C12 | 自有源直发 | 博客 RSS / GitHub 动态 → `published`；B站授权后同上 | 〔方案〕§5 |
| C13 | 静态快照回流 | `sync-static` 每日把已发布数据写 `public/data/*.json` → commit → Pages 重建 | 〔架构〕§4、§5.8 |
| C14 | 真实样本收集区 | 每个源留一份真实返回样本作为解析基准与回归对照 | 〔样本〕全文 |

### 4.4 平台与非功能（P）

| 编号 | 功能 | 依据 |
|---|---|---|
| P01 | 一套代码两入口：`/` 前台 + `/admin/*` 后台，同包隔离 | 〔架构〕§2 |
| P02 | KV 唯一真源；快照仅作 SEO / 故障 / 首屏兜底 | 〔架构〕§2 |
| P03 | 双写通道：后台 JWT CRUD / 自动化 `INGEST_TOKEN` ingest；`source=manual` 永不被覆盖 | 〔架构〕§4、§7.2 |
| P04 | 外部源强制 `draft`（服务端压回），草稿永不出现在前台 | 〔架构〕§4、§7.2 |
| P05 | 子工程隔离：`automation/` 独立 package.json / tsconfig，不污染主站构建 | 〔架构〕§1 原则 7 |
| P06 | 分层单向依赖 + eslint 边界规则；组件内禁止直接 fetch | 〔架构〕§6 |
| P07 | 全链路日志留痕：`logs` + `sys:pipeline:{name}:lastRun` | 〔架构〕§10.1 |
| P08 | 失败静默降级：任何源 / LLM / Actions / KV 单层故障不影响主站 | 〔架构〕§8.7 |
| P09 | 凭据分离：admin JWT 与 INGEST_TOKEN 独立；ingest 触不到 users / profile 敏感写 | 〔架构〕§9、§10.2 |
| P10 | 扩展性最小改动面：新增模块 7 文件 / 新增源 3 步 / 加字段 2 处 | 〔架构〕§12 |

---

## 5 · 架构设计

### 5.1 技术选型〔方案〕§2

| 层 | 选型 |
|---|---|
| 前端 | React 18 + TypeScript + Vite 6 + Tailwind CSS 3（纸感设计 token）+ react-router-dom 7 + zustand 5 + GSAP 3 + lucide-react |
| 托管 / 接口 | Cloudflare Pages（静态 SPA，含 `/admin`）+ Pages Functions（`/api/*` 单入口聚合路由） |
| 存储 | Workers KV（集合式 JSON）；`public/data/*.json` 为构建期快照 |
| 鉴权 | PBKDF2-SHA256 + JWT（HMAC-SHA256，Web Crypto）；采集用独立 `INGEST_TOKEN` |
| 采集 | GitHub Actions cron + 独立 `automation/` 子工程（Node 20，tsx / fast-xml-parser / yaml / OpenAI 兼容客户端 / undici） |
| 待清理残留 | `three / @react-three/*`、`express / cors / helmet / morgan / express-rate-limit`、`playwright / bcryptjs / jsonwebtoken`、旧 `_live.ts` 与旧 `api/github|blog|quote|portfolio|tools|resources` |

### 5.2 总体架构图

```mermaid
graph TB
    subgraph USER["使用者"]
        V["访客 / 读者"]; SE["搜索引擎爬虫"]; ADM["管理员（阿维本人）"]
    end
    subgraph CF["Cloudflare 边缘"]
        SPA["Pages 静态托管<br/>React SPA（前台 + /admin 同一包）"]
        API["Pages Functions<br/>/api/* 聚合路由"]
        KV[("Workers KV<br/>8 内容集合 + users/logs/sys")]
        SNAP[("public/data/*.json<br/>构建期静态快照")]
    end
    subgraph AUTO["GitHub Actions（定时器）"]
        CRON["cron：6h / 每日 / 每周一 + 手动 dispatch"]
        RUN["automation 子工程<br/>adapters → 六步管道 → ingest"]
        SYNC["sync-static 每日快照"]
    end
    subgraph SRC["外部数据源"]
        R1["热点：RSS / HN / PH / arXiv / 官方博客"]
        R2["灵感：sspai / wewe-rss / 字幕 / n8n / Civitai / 浏览器"]
        R3["资料：GitHub Search / trees / awesome 清单"]
        R4["矩阵：博客 RSS / GitHub / B站开放平台 / 桥"]
        LLM["LLM API（OpenAI 兼容）"]
    end
    V --> SPA; SE --> SPA; ADM --> SPA
    SPA -->|"GET /api/{collection}"| API; ADM -->|"JWT 写"| API
    API --> KV; KV -.->|"每日快照"| SNAP; SPA -.->|"API 失败兜底"| SNAP
    CRON --> RUN; RUN --> R1; RUN --> R2; RUN --> R3; RUN --> R4
    RUN -->|"摘要/why/标签/热度/抽步骤"| LLM
    RUN -->|"POST /api/ingest（INGEST_TOKEN）"| API
    SYNC -->|"写快照 → commit → 触发 Pages 重建"| SPA
```

**三条硬约束**：① 一套代码两入口；② KV 是唯一真源，快照只是兜底；③ **自动化只进不出**——脚本只能经 `/api/ingest` 写草稿，永不直接改线上已发布内容。

### 5.3 四大子系统〔架构〕§3

| 子系统 | 位置 | 职责 | 唯一对外接口 |
|---|---|---|---|
| ① UI 前端 | `src/` | 访客页面、实验看板、引流、SEO | 调 `lib/api.ts` 读 `/api/*` |
| ② Functions API | `functions/` | 鉴权、集合 CRUD、ingest、日志、统计 | HTTP + Bearer（admin JWT / INGEST_TOKEN） |
| ③ 后台管理 | `src/admin/` | 登录、8 集合 CRUD、**采集审核（草稿→发布）**、数据源/管道视图、画像、日志、Dashboard | 同 ②（JWT） |
| ④ 自动化采集 | `automation/` + `.github/workflows/` | 定时抓源 → 六步管道 → 提交草稿 | 只调 `/api/ingest` |

### 5.4 数据流：双通道写入 + 审核发布 + 读路径

```mermaid
graph LR
    subgraph W1["写通道 A：人工"]
        M["后台 CRUD"] -->|"JWT · published"| KVDB[("KV 集合")]
    end
    subgraph W2["写通道 B：自动化"]
        S["外部源拉取"] --> F["过滤 + 归一化"]
        F --> D{"指纹判重<br/>sys:seen:{collection}"}
        D -->|新条目| E["LLM 加工 + 打分排序"]
        D -->|重复| SK["跳过"]
        E -->|"POST /api/ingest"| I["ingest 校验<br/>manual 永不覆盖"]
        I -->|"外部源 = draft"| KVDB
        I -->|"自有白名单 = published"| KVDB
    end
    KVDB --> RV["后台 ReviewPage<br/>草稿审核队列"]
    RV -->|"补齐字段 → 发布 / 删除"| KVDB
    subgraph R["读路径（前台）"]
        FE["useDataStore"] -->|"1 内存缓存"| FE
        FE -->|"2 GET /api/{collection}"| KVDB
        FE -->|"3 失败 → /data/*.json"| SS[("静态快照")]
        FE -->|"4 仍无 → 空态 / 隐藏"| FE
    end
    KVDB -.->|"sync-static 每日"| SS
```

规则：① `draft` 永不出现在前台；② ingest 幂等，`source=manual` 条目绝不被覆盖；③ 快照回流闭环保证静态兜底 ≤24h 新鲜度。〔架构〕§4

### 5.5 文件架构（目录级，文件级见〔架构〕§5）

```
PersonWEB/
├─ package.json / vite.config.ts / tailwind.config.js / index.html / wrangler.jsonc / .env.example
├─ public/           favicon · robots.txt · sitemap.xml · img/（头像+二维码）· data/*.json（快照+种子）
├─ docs/             V2-BLUEPRINT.md（本文）· v2-prototype.html（交互原型）
│                    DATA-SOURCES-RESEARCH.md · sample-collection/ · IMPLEMENTATION-PLAN.md · ARCHITECTURE.md
│                    DESIGN.md · prototype.html · REDESIGN.md · refactor-plan.md（历史/参考）
├─ functions/
│  ├─ _helper.ts              ☆ 保留：KV 读写 / JWT / PBKDF2 / createCrudHandlers / 日志
│  ├─ _routes.json            ★ 仅 /api/* 走 Functions
│  └─ api/[[path]].ts         ★ 单入口聚合分发
│     handlers/               ★ auth · collections · ingest · stats · logs · seed
├─ src/
│  ├─ config/site.config.ts   ★ 品牌 / 导航 / 微信场景 / 平台矩阵（唯一出口）
│  ├─ constants/              routes · collections · enums · filters
│  ├─ types/                  content · media · business · api
│  ├─ lib/                    endpoints（API URL 唯一出口）· api · kv-fallback · markdown · seo · format · clipboard · urlState
│  ├─ store/                  useDataStore · useAuthStore · useUiStore
│  ├─ hooks/                  useCollection · useBoardFilter · useDebounce · useGsap · useLockBody
│  ├─ components/
│  │  ├─ layout/  ui/  board/（集合无关骨架）cards/  lead/  seo/
│  ├─ pages/                  14 个前台页面（§3.1）
│  └─ admin/                  AdminApp · Guard · AdminLayout · config/collections/*（schema 驱动）· pages/*（含 ReviewPage）
├─ automation/               独立 package.json / tsconfig / .env.example
│  └─ src/
│     ├─ index.ts             CLI：--pipeline=hotspots [--dry]
│     ├─ config/              sources.ts（源注册表）· pipelines.ts · env.ts（fail-fast）
│     ├─ core/                http · parse · fingerprint · llm · ingest · logger
│     ├─ adapters/            hotspots(3) · ideas(6) · resources(3) · media(5) · types.ts
│     ├─ pipelines/           hotspots · ideas · resources · media
│     └─ adapters/README.md   3 步新增数据源
└─ .github/workflows/
   ├─ collect.yml            定时采集 + workflow_dispatch
   └─ sync-static.yml        每日快照 → commit → Pages 重建
```

### 5.6 API 契约〔架构〕§7

| 方法 + 路径 | 鉴权 | 说明 |
|---|---|---|
| `POST /api/auth/login` · `logout` · `me` · `change-password` | — / JWT | 登录态 |
| `GET/POST/PUT/DELETE /api/{collection}[/id]` | 读公开（仅 published）/ 写 JWT | 8 集合；admin JWT 返回含 draft |
| `POST /api/ingest` | `INGEST_TOKEN` | 自动化唯一写入口 |
| `GET /api/logs` · `GET /api/stats` | JWT | 日志 / Dashboard 统计 |
| `POST /api/seed` · `GET /api/health` | JWT / — | 种子灌入 / 存活检查 |

`POST /api/ingest` 载荷（服务端 5 条规则见 §6.7.2）：

```jsonc
{
  "runId": "hotspots-20261114T0600Z",     // 幂等键，同 runId 重放安全
  "pipeline": "hotspots-news-rss",        // 写 logs，供采集健康卡
  "collection": "hotspots",
  "items": [                              // 单批 ≤ 50
    { "id": "gpt6-astra-computer-use",
      "title": "...", "summary": "...", "why": "...", "heat": 3,
      "type": "news", "sourceName": "机器之心", "sourceUrl": "https://...",
      "publishedAt": "2026-11-14",
      "source": "auto", "status": "draft" }
  ]
}
// 200 → { added: 12, skipped: 30, failed: 0 }；同时写 logs 与 sys:pipeline:{name}:lastRun
```

### 5.7 分层依赖规则〔架构〕§6

| 允许 | 禁止 |
|---|---|
| pages → board / cards / lead / ui / layout | ui 反向 import cards / board / pages |
| board / cards / lead → ui | 组件内直接 fetch（取数只走 store/hooks）|
| 任何层 → config / constants / types | lib / store import 任何组件 |
| pages / board → store | admin 引用前台 pages；automation 触碰 functions 内部或 KV |

**低耦合关键件**：`BoardPage` 把搜索 / 筛选 / 瀑布流 / 空态只写一次，每个模块只注入「数据 + 筛选配置 + 卡片渲染函数」，新增模块零改动骨架。

### 5.8 数据模型与 KV 键空间

- 通用字段：`status: draft | published`、`source: manual | auto`、`order`、`createdAt` / `updatedAt`；前台只渲染 published。〔设计〕Part 3
- v3.0 增量：删除 `profile.handbook`、`product/resource.claimRequired/claimCode`；新增 `profile.qa`、`profile.groups[]`、`article.platform`。〔方案〕§9
- 新增（本次裁决）：`contentLevel: full | link | hint`（ideas / RawItem），`aiGenerated`（生成型草稿），字段缺口清单。〔调研〕§11.6、§6
- KV 键：`products / hotspots / ideas / resources / articles / videos / services`（集合数组）、`profile`（单例）、`users`、`logs`（上限 500）、`sys:seen:{collection}`（判重指纹）、`sys:pipeline:{name}:lastRun`。〔架构〕§10.1

### 5.9 调度、凭据与部署

| 项 | 方案 |
|---|---|
| cron | `0 */6 * * *` hotspots + media；`0 3 * * *` resources；`0 4 * * 1` ideas；`workflow_dispatch` 手动跑；每日 `sync-static`〔架构〕§8.6 |
| Cloudflare vars | `JWT_SECRET`、`INGEST_TOKEN` |
| GitHub Secrets | `SITE_URL`、`INGEST_TOKEN`、`LLM_BASE_URL` / `LLM_API_KEY` / `LLM_MODEL`；可选 `GH_TOKEN`、`RSSHUB_COOKIE`、`DOUYIN_COOKIE`、平台 cookie |
| 本地 | `automation/.env` 单管道 dry-run；前端 `VITE_API_BASE` |
| 部署 | 一次构建交付前台 + 后台 + API；自动化不参与构建，只经 HTTP 与线上交互；验收 `npm run check` + `npm run build` + 路由走查 |

### 5.10 降级矩阵〔架构〕§8.7

| 故障 | 兜底 |
|---|---|
| 某数据源挂 / 被封 | 其余源照常；该模块手动录入 |
| RSSHub / 公众号桥失效 | 手动录入（后台必填仅 3 字段） |
| LLM Key 失效 | excerpt 截断兜底、heat=2，审核时人工补，不阻塞管道 |
| GitHub Actions 停跑 | 站点照常展示存量数据 |
| KV 故障 | 前台自动切 `/data/*.json` 静态兜底 |
| 全站断更 | sync-static 保证静态数据 ≤24h 新鲜度 |

---

## 6 · 自动化采集详解（本文核心）

> ### 大白话速读 · 采集到底在干什么（先看这段）
>
> **一句话**：自动化是「**线索员**」，不是「编辑」。它只负责把「外面发生了什么、有哪些新东西」搬到草稿箱，**不负责写观点、不负责跑通验证、不负责承诺效果**。所以问「能不能全面覆盖需求」，答案是：**不能，而且设计上就不打算全面覆盖**（原因见下方第 ⑤ 问）。
>
> **① 采了哪些，没采哪些**
> - **采**：AI 热点的选题、AI 灵感的选题与讲解正文、资料库里的开源项目与 Skills/MCP、我自己在博客/GitHub/B站/公众号发过的作品。
> - **不采**：自研产品的故事与实测数据、服务报价与交付承诺、个人画像、提示词包、工具网站、小红书/快手/视频号的作品卡。
> - 判断标准只有一条：**公开、结构化、不承载「我的判断」的东西才自动采**；凡是要写「我亲测过 / 我建议 / 多少钱 / 国内能不能用」的，一律人工。
>
> **② 采到了什么数据（看真实的一条，不是想象）**
>
> `automation/probe/hotspot-digest.json` 是 2026-11-13 真实跑出来的一份，共 **187 条**。其中一条长这样：
>
> ```json
> { "source": "Hacker News", "tier": "community",
>   "title": "United Airlines bans AI agents from booking flights on behalf of travelers",
>   "url": "https://www.cbsnews.com/news/united-airlines-bans-ai-agents-booking-flights/",
>   "publishedAt": "2026-11-11T21:24:35.000Z", "ageHours": 28,
>   "summary": "", "engagement": { "points": 661, "comments": 685 }, "heat": 4.93 }
> ```
>
> 看得出三件事：**字段就这 9 个**（来源、分层、标题、链接、时间、距今小时、摘要、互动量、算出来的分）；**`engagement` 除 HN 外全是 `null`**（中文源压根没有点赞评论数）；**`summary` 常常是空的或夹着 HTML 标签**（如 Google AI 那条是 `<img src=...`、Simon Willison 那条是 `<p><strong>Release:`），所以还得清洗。另外 `heat` 是公式算的分，不是页面上的 1–4 级火苗，需要映射 + 人工复核。
>
> 别的模块采到的字段不一样：GitHub 给 `full_name / description / language / stargazers_count / pushed_at / archived / fork / topics / html_url`；Skills 靠 `git/trees` 里有没有 `SKILL.md` 判定；B站开放平台给封面 URL + 播放/点赞；公众号桥给全文和头图但**永远没有阅读数**。逐模块字段清单见 §6.2–§6.5。
>
> **③ 怎么采（技术链路说人话）**
> GitHub Actions 定时闹钟响 → 独立的 `automation/` 小工程跑 → 每个源一个适配器去取数据 → 统一六步（拉取 / 过滤 / 归一化 / 去重 / 排序打分 / 提交）→ `POST /api/ingest` 带专用 Token 写进 KV，状态一律 `draft` → 我在后台审核页看到「已具备字段 / 待补字段」，补齐观点、步骤、提示词、效果 → 点发布 → 前台才看得见 → 次日快照落盘供 SEO 与故障兜底。
> 抓取方式只有三种：**HTTP 拉 JSON/RSS/Atom**（主力，稳）、**浏览器人工接管**（登录/验证码必须人点，不绕过）、**LLM 生成草稿**（不是外部源，是把已有素材改写成骨架）。入口只有一条 `/api/ingest`，脚本不许直接碰数据库。
>
> **④ 有哪些源**
> 热点是 22 个 RSS/Atom 源 + 3 个结构化源（HN / GitHub / arXiv），其中 10 个给正文全文、5 个给封面；灵感以 n8n 模板、GitHub 模板仓与 `SKILL.md` 为主；资料是 GitHub Search + trees + raw 正文；矩阵是博客 RSS / GitHub / B站单视频接口。**逐源真实字段、实测状态与缺口以 `docs/DATA-SOURCES-V2.md` 为准**，本轮实测摘要见 §6.10。
>
> **⑤ 能全面覆盖对应需求吗？（逐项对账，不吹）**
>
> | 页面要展示的东西 | 自动能给到吗 | 缺的部分谁补 |
> |---|---|---|
> | 热点卡片：标题 / 链接 / 日期 / 摘要 / 来源 | **能**，187 条实采为证 | 摘要质量需清洗与人工润色 |
> | 热点热度 1–4 级 | **部分**：HN 有 points/comments，部分 RSS 有评论数、GitHub 有 star、n8n 有浏览数，但口径不统一 | 同源内归一化 + 后台人工改 heat；**不能宣称「全网热度」** |
> | 热点详情：我的观点 / TRY IT 最小实验 / 可复制指令 | **完全不能** | 人工（人设核心，不可由 LLM 冒充亲测） |
> | 灵感详情：分步做法 / 完整提示词 / 效果量化 | **骨架可自动**：n8n 只给节点类型清单（实测 `parameters=0`、`prompt=0`），GitHub 能给 `SKILL.md` 正文 | 完整步骤、提示词全文与参数值需人工；**必须本人跑通验证**才有 `effect`；`hint` 级不入库 |
> | 资料：项目名 / star / 语言 / 推送时间 / 链接 | **能**（GitHub API 达标） | 国内可用性 / 定价 / 亲测理由人工 |
> | 资料：提示词包 / 工具网站 | **不能**（不达标，不进管道） | 全字段人工录入 |
> | 内容矩阵：博客 / GitHub 作品 | **能**，字段完整且可直发 | 导读校对 |
> | 内容矩阵：B站 | **部分**：已知 BV/aid 时 `x/web-interface/view` 给封面 + 播放 + 点赞 + 评论；投稿列表实测 `code:-352 风控校验失败`，不能自动发现新稿 | 人工维护作品 ID 清单，或申请开放平台授权 |
> | 内容矩阵：公众号 / 抖音 | **部分**（桥 / cookie 不稳） | 桥失效就手录 3 个字段 |
> | 内容矩阵：小红书 / 快手 / 视频号 | **不能**，反爬 + 登录墙，不达标 | 人工补卡 |
> | 中文社媒正在爆的玩法（公众号/即刻/微博/知乎/抖音/小红书） | **结构性覆盖不到**，无开放 feed | 人工选题 + 浏览器按需会话；不做无人值守 |
>
> **结论**：自动化覆盖的是「**不缺选题 + 卡片骨架**」，大约撑得起列表页；**详情页真正值钱的内容（观点、步骤、提示词、实测效果、定价判断）100% 靠人工**。这不是技术不够，是〔调研〕的目标驱动判定口径主动做的取舍：不达标的源根本不进定时管道，避免空跑污染草稿箱。想让详情页也「全自动」，代价就是发布没亲测过的内容，直接违背站点人设。

### 6.0 判定口径与三条铁律

〔调研〕的视角是**目标字段驱动**：不看「技术上能不能爬」，只看「这个源能不能产出站点页面真正要展示的内容」。

| 判定 | 含义 |
|---|---|
| **达标** | 源能给到卡片/详情核心字段，缺口可由加工或人工补齐 |
| **部分达标** | 只给标题/链接/摘要，观点、步骤、提示词、截图、数据必须人工补 |
| **不达标** | 拿不到目标场景需要的主体信息；**不进定时管道**，避免空跑污染草稿箱 |

**三条铁律**：
1. **自动化是内容采集员，不是编辑**：外部源一律落 `draft`，后台过目、改写口吻、补亲测内容后发布；人工 CRUD 全程保留。〔架构〕§8.1
2. **自有内容可直发**：博客 / GitHub /（授权后）B站是本人产出 → `autoPublish=true` 直接 `published`。〔方案〕§5
3. **缺字段不编造**：适配器输出固定 `RawItem`，缺的字段留空；加工层只补可推断字段；必须亲测的字段由人工闸口补，且草稿显式标注「已具备 / 待补」。〔调研〕§6

**发布策略三分法**：`draft → 人工审核`（外部源）/ `published 直进`（自有白名单源）/ `manual`（不自动）。

### 6.1 模块自动化总表

| 模块 · 子类型 | 等级 | 主要方式 | 频率 | 发布策略 | 人工职责 |
|---|---|---|---|---|---|
| 热点 · news | **全自动采集** | 分层 RSS / Atom / JSON API（八层源注册表） | 每 6h | `draft` | 选稿、改写口吻、补 why 定稿、TRY IT 实验、定 heat |
| 热点 · ops | 半自动 | 由当期 news 素材 LLM 生成教程骨架 | 每周 | `draft` + `aiGenerated` | 人工跑通、补完整步骤与截图 |
| 灵感 · `full` | **全自动采集 + LLM 抽取** | 讲解全文 / 字幕稿 / 模板 JSON / 参数 API | 每周 / 按需 | `draft` | **本人跑通验证**，补效果量化 |
| 灵感 · `link` | 半自动（浏览器人工接管） | GUI 采成品演示 + 登录后读正文 | 按需会话 | `draft` | 登录接管、人工补正文与验证 |
| 灵感 · `hint` | **不入库** | 仅标题/封面/互动 | — | 并入热点选题或丢弃 | — |
| 资料 · 开源项目 | **全自动采集** | GitHub Search API（stars / pushed 双排序） | 每日 | `draft` | 核验国内可用性、定价、亲测理由 |
| 资料 · Skills / MCP | **全自动采集（宽发现 + 质量判定）** | topic/名称检索 + 清单仓动态扩充 + `SKILL.md` 硬信号 | 每日 | `draft` | 核验可安装性、平台归属、可用性 |
| 资料 · 提示词包 / 工具网站 | **人工** | 不自动（亲测原则） | — | `manual` | 全字段人工录入 |
| 矩阵 · 博客文章 | **全自动** | 博客 RSS / git trees | 每日 | **`published` 直进** | 校对导读摘要 |
| 矩阵 · GitHub 动态 / 仓库 | **全自动** | 用户 events / repos API | 每日 | **`published` 直进** | — |
| 矩阵 · B站投稿 | 全自动（需授权） | 开放平台稿件列表（签名） | 每日 | **`published` 直进** | 补封面/标签（可选） |
| 矩阵 · 公众号文章 | 半自动（可选） | wewe-rss 自建全文桥 | 每日 | `draft` | 写桥页导读、挂站内互链；桥失效手录 3 字段 |
| 矩阵 · 抖音 | 可选半自动 | RSSHub cookie 路由 / 浏览器辅助 | 每日 / 按需 | `draft`；失败静默 | 手动补作品卡 |
| 矩阵 · 小红书 / 快手 / 视频号 | **人工** | 无公开 API，反爬严格 | — | `manual` | 手动补作品卡 |
| 产品 / 服务 / 关于 / 画像 | **人工** | 作品集、报价、承诺、身份不可自动生成 | — | `manual` | 后台维护 |

### 6.2 AI 热点（hotspots）

#### 6.2.1 页面目标字段（决定源是否达标）〔调研〕§0.1

- 卡片：热度（1–4 级火苗徽章）、类型、标题、一句话摘要、日期 + 来源、原文链接。
- 详情：`why`、MD 正文（更新了什么 / 我的观点）、`TRY IT 最小实验` + 可复制指令、原报道链接、相关资源。
- 定位：说人话的周报式盘点，**不是新闻搬运**。

#### 6.2.2 一手源注册表（分层，状态为 2026-11-13 本机实测）〔调研〕§8.2

| 分层 | 源 / 端点 | 格式 | 热度信号 | 实测 |
|---|---|---|---|---|
| official | OpenAI `openai.com/news/rss.xml`、Google AI Blog、DeepMind feed | RSS/Atom | 无 | ✓ 7d 内 18 / 偶发 abort / 5 条 |
| official | Anthropic `sitemap.xml` | sitemap | 无 | ✓ 15 条，标题取 URL slug，需二次解析正文与日期 |
| official | Microsoft AI / Meta AI / Mistral | — | — | ✗ 410 Gone / abort / abort（弃用或部署出口复测） |
| community | **Hacker News** `hn.algolia.com/api/v1/search?query=AI&tags=story&numericFilters=created_at_i>{7d}` | JSON | **points + comments（唯一真实互动量）** | ✓ |
| community | Lobsters / Reddit LocalLLaMA·artificial | RSS | 点赞待验 | △ 偶发 abort / 本机不通（Actions 复测） |
| media | TechCrunch AI / The Verge / VentureBeat AI | RSS/Atom | 无 | ✓ 18 条 / ✓ 严格过滤后 0 条 AI / ✗ 429 |
| media-cn | **量子位** `qbitai.com/feed` | RSS | 无 | ✓ 10 条，中文垂直，仅暴露最近 10 条 |
| media-cn | IT之家 `ithome.com/rss/` | RSS | 无 | △ 噪声大，**必须收紧 AI 词表** |
| media-cn | 机器之心 / 36氪 / AIBase | HTML | 无 | △ 无标准 feed；公共 RSSHub demo 超时，要稳需自建实例 |
| newsletter | Latent Space / The Batch | RSS | 无 | ✓ 13 条 / ✗ 404 |
| blogger | Simon Willison | Atom | 无 | ✓ 17 条，混入个人非 AI |
| research | arXiv `cs.AI` + `cs.CL` | Atom | 无 | ✓ 15 条，滞后约 2 天 |
| research | HF Daily Papers | JSON | 点赞 | ✗ 本机超时，部署出口复测 |
| product | **Product Hunt** `producthunt.com/feed` | Atom | 无票数 | ✓ 40 条；链接取 `<link rel="alternate">`，描述需剥离外链 |

> 实采校准：7 天窗口去重后 **187 条**；分组 HN 29 / 官方 45 / TechCrunch 18 / Simon Willison 17 / 量子位 10 / PH 40 / Latent Space 13 / arXiv 15。〔调研〕§8.5

#### 6.2.3 字段缺口归属〔调研〕§1.3、§6

| 缺口字段 | 补齐方 |
|---|---|
| 摘要截断、标签、why 初稿、`whyHot` / `techAngle` / `experiment` | LLM 加工层（无 Key 用 excerpt 兜底，不阻塞） |
| 「我的观点」「更新了什么」MD 正文 | **人工**（人设核心，不可由 LLM 冒充亲测） |
| TRY IT 最小实验 + 可复制指令 | **人工**（需本人验证过的动作） |
| 热度 heat | 规则估算（HN 用 points；中文源靠时效 + 分层权重）+ 后台人工可改 |
| 类型 news / ops | LLM 归类；ops 由 news 素材派生，无外部源直接供给 |

#### 6.2.4 六步管道 + 热度模型 + LLM 契约

六步〔调研〕§8.3：
1. **拉取**：注册表并发、单源超时 10s、失败静默记日志，记录 `source / tier / 原始状态码`。
2. **过滤**：strict 源（媒体/社区/产品/博主）用收紧 AI 词表匹配标题+摘要；二次相关性复核滤除 PH 通用 SaaS、博主个人条目、媒体八卦。
3. **归一化**：固定 `externalId / title / url / publishedAt / excerpt / extra{source, tier, engagement}`。
4. **去重**：URL 归一 + 标题归一；跨源同题合并为一条，保留各源原始链接。
5. **排序打分入库**：热度分降序 → `status:draft` + `aiGenerated:true`。
6. **人工闸口**：观点、摘要润色、配图、发布由后台确认；未补齐不发布。

热度模型〔调研〕§8.4：
```
heat = 0.6 × engagementNorm + 0.4 × recencyNorm + tierBoost
engagementNorm = 无互动量源 = 0；HN = min(points/50,1)×0.6 + min(comments/30,1)×0.4
recencyNorm    = max(0, 1 − ageHours / 168)
tierBoost      = official .5 / community .4 / media·media-cn·product·newsletter .3 / blogger·research .2
```
> **诚实边界**：真实数字来自多源但口径不统一 —— HN 的分数 / 评论数、部分 RSS 的 `slash:comments` / `thr:total` 评论数、GitHub `stargazers_count`、n8n `totalViews`（本轮补测见 §6.10）。**不可跨源混算成一个「全网热度」**，只能在同源内归一化；中文侧仍无点赞 / 收藏数，热度结论必须人工复核。

LLM 加工契约〔调研〕§9.3：输入归一草稿，输出 JSON `{summary, whyHot, techAngle, experiment, tags}`；提示词要求模型区分「原文事实 / 推断 / 待核实」三档，**禁止补造发布时间、融资额、跑分等数字**；无 `LLM_API_KEY` 时跳过加工，不阻塞入库。

#### 6.2.5 已知结构性缺口〔调研〕§8.6

中文社媒（公众号、即刻、微博 AI 热搜、知乎、抖音/小红书爆款玩法）无开放 feed → **覆盖不到，不做无人值守脚本**；本机网络受限源需在 Cloudflare Workers / GitHub Actions 出口复测；地址失效源（Microsoft AI 410、The Batch 404、Anthropic 无 RSS）需换址或解析。

---

### 6.3 AI 灵感（ideas）

#### 6.3.1 `contentLevel` 三级判定（新增字段）〔调研〕§11.1

| 级别 | 定义 | 管道处理 |
|---|---|---|
| `full` | 成品演示 + 讲解正文都能从源直接取到（全文 / 字幕稿 / 参数 JSON） | 自动采集 → LLM 抽「痛点/步骤/提示词」草稿 → 人工跑通验证 |
| `link` | 成品演示可见；讲解正文需登录态浏览器人工读取 | 浏览器人工接管采集 → 人工补正文 |
| `hint` | 只有标题/封面/互动数 | **不单独作为灵感源**：并入热点选题或丢弃 |

#### 6.3.2 定稿四层源矩阵（2026-11-14 联网核实）〔调研〕§11.3

**Tier1 · 讲解全文可自动拿（必接）**

| 源 | 端点 / 工具 | 给什么 | 实测 |
|---|---|---|---|
| 少数派 RSS | `sspai.com/feed` | 10 条标题+摘要（excerpt-only）；文章页公开可补全 → `full` | ✓ 200 XML 4.2KB |
| 公众号白名单 | 自建 wewe-rss（★9,619，MIT，`fulltext` 模式） | 指定公众号全文；需扫码订阅 | 需自建；2026-03 后维护放缓，失效走人工 |
| Reddit RSS | `/r/LocalLLaMA`、`/r/StableDiffusion`、`/r/midjourney` `.rss` | 正文 + 热度/评论数 | ✗ 本机不通，Actions 出口可达 |
| YouTube 字幕稿 | yt-dlp `--skip-download --write-auto-subs`（★207,601，Unlicense） | 教程口播全文 → LLM 抽步骤/提示词 | ✗ 本机不通，Actions 可达 |

**Tier2 · 爆火作品 + 完整参数**

| 源 | 给什么 | 实测 / 方式 |
|---|---|---|
| Civitai `/api/v1/images?nsfw=false&withMeta=true` | 每张图完整 prompt/negative/seed/steps/sampler/resources（参数级 `full`） | ✗ 本机 ECONNREFUSED；部署出口跑，配 API Key + NSFW 过滤 |
| 即梦探索 `jimeng.jianying.com/ai-tool/explore` | SSR 696KB 富数据、「查看创作过程」「做同款」 | ✓ 200；部分需登录，浏览器人工接管 |
| 可灵灵感社区 `klingai.com/explore` | 作品 + 生成参数 | ✓ 200 JS 壳（`klingai.kuaishou.com` 已重定向） |
| LiblibAI `liblib.art` 返图区 + 工作流市场 | 返图提示词、工作流文件 | ✓ 200（27KB 客户端渲染壳），登录+滑块人工接管 |
| 抖音热点宝 `douhot.douyin.com` | 热点榜 / 上升榜 / 话题榜 / 同行爆款监控 → 苗头定位 | ✓ 200（9KB 登录壳） |
| X KOL | 玩法分享帖正文 | Nitter 已死；自建 RSSHub + auth_token 或 FxTwitter 单帖，默认浏览器苗头 |

**Tier3 · 官方示范库（低频，灵感 + 资源双料）**：OpenAI Cookbook（✓ raw 200）、awesome-chatgpt-prompts / prompts.chat（✓ 12.7KB）、Anthropic Prompt Library（✗ 区域屏蔽，Actions/代理可达）、WaytoAGI 飞书知识库（低频参考，**GitHub 无官方仓库**，实测 `WaytoAGI/wayto-agi` 404）。**DeepSeek 提示词库已下线**（所有路径回落兜底页，sitemap 70 条无 prompt 页）→ 从源清单摘除。

**Tier4 · 工作流模板**：n8n Templates API `api.n8n.io/templates/search`（✓ 实测 `totalWorkflows / workflows[]`，单条给 `id / name / description / totalViews / price / user / createdAt / nodes[]`）。**2026-11-14 深挖结论**：`nodes` 是节点类型目录，17 个节点里 `parameters=0`、含 prompt 文本 0 个，模板详情 `/api/templates/{id}` 与 `/workflow` 均 404 —— 只能自动产出步骤骨架，**拿不到工作流 JSON 全量、提示词与参数值**；Coze 模板广场（✓ JS 壳，数据走 XHR，浏览器采集）；OpenArt / ComfyWorkflows（✗ 本机不通，部署复测）。详见 `DATA-SOURCES-V2.md` §3。

**明确不接**：HN Show HN / Product Hunt / GitHub 新库降为选题苗头（由热点模块覆盖）；Sora 已下线；Nitter / X 公共免费通道已死；小红书 / 快手仅浏览器苗头。〔调研〕§11.4

#### 6.3.3 三条采集通道

| 通道 | 适配器 | 产物 |
|---|---|---|
| 自动全文 / 参数 | `transcript-miner.ts`（B站字幕、YouTube 字幕、公众号全文）、`prompt-library.ts`（Cookbook / awesome-prompts / n8n JSON）、`media-gallery.ts`（Civitai API） | `full` 级草稿 |
| 浏览器人工接管 | `social-browser.ts`（B站 / 小红书 / 抖音 / 公众号；即梦 / 可灵 / LiblibAI / Coze / 热点宝） | `link` 级草稿 |
| LLM 生成 | `scene-miner.ts`（人群 × 任务矩阵补场景）、`community-miner.ts`（手动导出群聊/问卷高频问题）、`ops-miner.ts`（热点派生玩法骨架） | `draft` + `aiGenerated:true` |

**B站是中文侧唯一能自动拿到「讲解全文」的视频源**〔调研〕§11.2：简介全文（公开 API）+ 置顶评论（MediaCrawler `bili` 模式）+ **AI 字幕**（`/x/player/wbi/v2` 需 wbi 签名 + SESSDATA，匿名实测 `code=0` 但 `subtitle` 为空，登录态才有 `ai-zh` 字幕 JSON）→ 字幕稿 → LLM 抽 steps/prompt/pain 草稿 → 人工跑通验证。

#### 6.3.4 字段映射与人工硬闸口〔调研〕§10.3、§2.4

| Idea 字段 | 来源 | 说明 |
|---|---|---|
| `id` / slug | `sha1(platform + externalId)` | 幂等判重 |
| `title` / `excerpt` / `videoUrl` / `articleUrl` / `cover` | 源直取 | 缺字段留空，不编造 |
| `extra` | `platform / author / engagement{views,likes,collects,comments} / publishedAt` | 源特有信息 |
| `audience` / `taskType` / `pain` / `solution` | LLM 初判草稿 | 人工复核定型 |
| `steps` / `prompt` / `effect` / `difficulty` | **留空** | **人工跑通验证后填，未补齐不发布** |
| 固定标记 | `source=auto`、`status=draft`、`contentLevel`、`aiGenerated`（采集稿 false / 生成稿 true） | 后台据此高亮提醒 |

> **硬闸口**：灵感详情页必须有痛点、分步做法、完整提示词、效果量化。外部源解决「不缺选题」，**跑通验证、完整步骤、真实提示词、效果量化 100% 靠人工沉淀**；没有步骤和提示词的条目在灵感库里就是空卡，不能发布。

#### 6.3.5 浏览器 Skill 边界与风控〔调研〕§10

- 形态：`.agents/skills/idea-browser-collector/SKILL.md` 指令层 + `adapters/ideas/social-browser.ts` 回写层，复用 `core/ingest.ts`。
- 只采选题苗头（标题/作者/互动/封面/链接/话题）；**不逆向、不直打签名 XHR**（`wbi` / `x-s` / `a_bogus`）。
- 低频拟人：单轮每平台 ≤15 条、不并发、随机间隔；登录 / 扫码 / 验证码 / 滑块**暂停并人工接管**；不读取、不保存、不导出凭据，会话隔离。
- 平台顺序：B站（中高）→ 小红书（中）→ 抖音（低）→ 公众号（低，稳定订阅走自建 RSSHub）。
- 回写：`POST {SITE_URL}/api/ingest`，`pipeline="ideas-social-browser"`、`collection="ideas"`、单批 ≤50；未配 token 或接口不可达 → `--dry` 落本地 JSON。
- **运行口径待拍板**：A（默认）= 人工在场的按需智能体会话，不挂无人值守 cron；B = 后续评估定时无头（登录态易失效、风控高，先在 B站验证稳定后再议）。

**合规红线**〔调研〕§11.6：MediaCrawler（★71,096，2026-11-09 活跃）为 **NON-COMMERCIAL**，个人站研究用途，不得商用分发；wewe-rss 上游失效则人工兜底；Civitai 强制 `nsfw=false`；不抓私密内容。

---

### 6.4 资料库（resources）

#### 6.4.1 开源项目 —— 全自动采集

- 目标字段：项目名、描述、语言、star、最近推送、链接、topics；后台核验国内可用性 / 定价 / 是否维护 / 亲测理由。
- 主链路：**GitHub Search API** `api.github.com/search/repositories?q=topic:ai-agent|llm|mcp-server&sort=stars|pushed`，实测字段 `full_name / description / language / stargazers_count / pushed_at / archived / fork / topics / html_url` 完整。〔调研〕§3.1、§7.3
- 补充：GitHub 用户仓库（自有作品匹配）、Trending 页面（本机 fetch failed，部署出口复测或浏览器读）、awesome 清单 diff（Markdown 解析，质量参差）。
- **噪声必须过滤**〔调研〕§7.2、§9.2：topic 被滥用（前端清单、量化交易终端挂 `ai-agent`），近 7 天更新查询混入 0 star 新仓 → star 下限 + 描述/topics 相关性复核 + 排除 fork/archived。
- **「star 飙升」唯一可核验口径**：GitHub Search API 不提供增量字段；定时把候选仓 star 数快照存 KV，计算 `Δstars/24h`、`Δstars/7d`，前后两次快照都留存可回溯。
- 限流：未认证 60/h、搜索 10–30 次/分；配 `GH_TOKEN` 到 5000/h。
- 发布：每日定时 → `draft` → 人工核验可用性后发布。

#### 6.4.2 Skills / MCP —— 宽发现 + 质量判定（全自动）

**A 发现层（多入口滚动捞候选仓，不写死清单）**〔调研〕§3.2、§7.3

| 入口 | 条件 | 说明 |
|---|---|---|
| GitHub topic | `topic:agent-skills`（实测 42514）、`topic:claude-skills`（15704）、`topic:skills`、`topic:mcp-server` | stars 与 pushed 双排序，翻近期新增与高星两档 |
| 名称/描述检索 | `agent skill`、`claude skill`、`awesome skills` in:name,description + star 下限 | 补 topic 覆盖不到的命名 |
| 清单仓动态发现 | 定期检索高星且近期维护的清单仓，**加入可增长的源注册表** | 注册表本身随发现扩充 |
| 代码搜索（需 `GH_TOKEN`） | `filename:SKILL.md` | 最硬的「仓内含 Skill 文件」信号；未认证 401 |

> 宽检索已实证挖出种子仓之外的 Skill：`addyosmani/agent-skills`（25 个 SKILL.md）、`coreyhaines31/marketingskills`（55）、`K-Dense-AI/scientific-agent-skills`（178）等。自由文本检索 `claude skill OR agent-skill` 命中 62 万、多为框架工具，**已证伪，不得作主链路**。

**B 质量/类型判定层**：拉 `git/trees/HEAD?recursive=1` + README → 硬信号（≥1 个 `SKILL.md` / `skills/<name>/` 目录 / manifest）→ 排除 fork / archived / 0 star → 质量分（star、近 30 天推送、SKILL.md 数量、README 完整度、issues 活跃度）→ 类型归类（离散 Skill 包 / 合集仓 / Agent 应用 / 框架 / MCP Server，规则 + LLM 复核）→ 跨仓同名同内容归并。

**C 种子清单仓（高可信起点，非全部）**：`anthropics/skills`（542 条目 / 20 SKILL.md）、`ComposioHQ/awesome-claude-skills`（2048 / 864）、`alirezarezvani/claude-skills`（7364 / 486 + 8 manifest）、`punkpeye/awesome-mcp-servers`（README 1.59MB / 4634 条）。

**D 不纳入主链路**：LobeHub `/api/skills` 实测 404、无公开目录接口；skills.sh 客户端渲染、未发现公开 API，暂列候选待抓 XHR。

**闸口**：多数 Skill 只有 `SKILL.md` 正文无结构化 manifest，安装命令/依赖由 LLM 从 README 抽草稿；人工核验可安装性、平台归属、国内可用性后发布。

#### 6.4.3 提示词包 / 工具网站 —— 人工，不自动〔调研〕§3.3

| 类型 | 为什么自动源不达标 | 人工必填 |
|---|---|---|
| 提示词包 | 外部模板易过时失效；页面要「按行业分好的 N 个变体 + 反例」这类沉淀内容，外部源给不了 | 标题、分类、正文模板、适用场景、标签、文件清单/领取方式 |
| 工具网站（非开源） | 定价、国内是否可用、是否仍免费、亲测效果都需人工确认；商业站点反爬与条款不适合自动抓 | 名称、官网、访问类型、定价、描述、标签、截图 |

> 注意：〔设计〕§0.3 早期口径是「提示词、工具网站人工录入；开源项目、Skills 自动采集」，与〔调研〕§3.4 一致；〔方案〕§5 曾写「开源项目、工具官网可自动采集草稿」，**此处以调研为准：工具网站不自动**。

---

### 6.5 内容矩阵（media）

#### 6.5.1 两类条目字段要求〔调研〕§0.4、§4.1

- 文章卡：编号、平台、标题、导读摘要、日期、原文跳转、头图（桥页）。
- 视频/图文卡：编号、平台、标题、**封面图**、**互动数据（播放/赞/收藏）**、日期、跳转。
- 平台主页卡：平台名、账号、定位、收录条数、二维码/主页链接。
- 定位：**聚合本人各账号作品**，不是别人的爆款。

#### 6.5.2 平台达标表与落地顺序〔调研〕§4.2、§4.3

| 自有平台 | 字段完整度 | 达标度 | 采集方式 | 发布 |
|---|---|---|---|---|
| 个人博客（Hexo） | 标题/链接/日期全有，正文头图可解析 | 达标 | RSS / git trees 枚举 | **`published` 直进** |
| GitHub 动态 / 仓库 | 名称/描述/语言/推送时间/链接，无封面 | 达标（仓库类卡） | 用户 events / repos API | **`published` 直进** |
| B站 | 标题/链接/时间/**封面**/**播放点赞** | 达标（需授权） | **开放平台授权签名**；网页空间接口实测 `code:-799` 频控，仅低频兜底 | 授权后 **`published` 直进** |
| 公众号 | 标题/链接/时间/正文/头图，无阅读在看数 | 部分达标 | wewe-rss 自建桥（扫码订阅）；桥不可用 → 人工录入（必填标题/链接/摘要） | `draft` → 写桥页导读 |
| 抖音 | 需本人 cookie 取作品列表 | 部分达标（可选） | RSSHub 路由需 `DOUYIN_COOKIE`；失败静默 | `draft` / 人工补卡 |
| 小红书 | 需 `xsec_token` + `a1`/`web_session` | 不达标 | 无公开 API，反爬严格 | 人工补作品卡 |
| 快手 / 视频号 | 公开接口薄弱 | 不达标 | — | 人工为主 |

落地顺序：① 第一期博客 + GitHub（字段完整、无鉴权风险）→ ② B站开放平台授权 → ③ 公众号桥 / 抖音 cookie（可选）→ ④ 小红书 / 快手 / 视频号人工。

**平台主页卡的二维码、账号名、定位在 `site.config.ts` + 后台维护；「收录 N 条」由对应集合条目计数，不需要外部爬取。**〔调研〕§4.3

---

### 6.6 明确不自动化的模块

| 模块 | 理由 |
|---|---|
| `products` 自研产品 | 作品集是亲测成果；定位、问题、方案、决策、实测指标、截图画廊只能人工写。GitHub 仓库名仅用于可选匹配补 star / 最近推送元信息 |
| `services` 服务 | 报价、交付承诺、保障、案例不可自动生成 |
| `profile` 画像 / qa / groups | 单文档，身份、时间线、价值观、平台矩阵、微信群配置全人工 |
| 首页 | 无独立采集，只消费各集合已发布数据（任一集合为空则隐藏该区块） |

---

### 6.7 横切机制（所有采集模块共用）

#### 6.7.1 统一六步管道

```
1 拉取（并发/超时10s/失败静默） → 2 过滤（AI 词表 + 二次相关性）
→ 3 归一化（RawItem 固定结构） → 4 去重（URL/标题归一 + 跨源同题合并）
→ 5 排序打分（热度模型 / 质量分） → 6 提交（IngestPayload → POST /api/ingest）
→ [人工闸口：补齐必填字段 → 发布]
```

#### 6.7.2 核心契约

```ts
// automation/src/adapters/types.ts —— 只抓与解析，不加工、不落库
export interface RawItem {
  externalId: string;              // 源内唯一（url 或源站 id）
  title: string;
  url?: string;
  publishedAt?: string;            // ISO
  excerpt?: string;
  extra?: Record<string, unknown>; // stars / 播放数 / 封面 / engagement…
  contentLevel?: "full" | "link" | "hint";  // 新增（§1 裁决 #5）
}
export interface SourceAdapter { id: string; collect(): Promise<RawItem[]>; }
export interface PipelineResult { pipeline: string; added: number; skipped: number; failed: number; }
```

`POST /api/ingest` 服务端 5 条硬规则〔架构〕§7.2：
1. `INGEST_TOKEN` 常量时间比对；
2. `sys:seen:{collection}` 指纹判重，`sha1(source + externalId)`，已见过直接跳过；
3. 目标 id 已存在且 `source=manual` → 跳过（人工数据神圣不可覆盖）；
4. 外部源强制 `status=draft`（脚本声称 published 也压回，自有白名单源除外）；
5. 每次调用写 `logs` 与 `sys:pipeline:{name}:lastRun`。

字段缺口显式记录：每条草稿标注「已具备字段 / 待人工补字段」，后台审核页按缺口提示，避免发布空卡。〔调研〕§6 第 5 条

#### 6.7.3 LLM 加工与降级〔架构〕§8.5、〔调研〕§9.3

- 输入 `{title, excerpt, source}`；输出 JSON `{summary(≤40字), why(≤60字), tags[], heat(1-4), difficulty?}`；Prompt 固化阿维口吻（说人话 / 不吹牛 / 给结论）。
- ideas / ops 生成型产物必须带 `aiGenerated:true`，ReviewPage 顶部提示「AI 生成，发布前请人工验证」。
- 降级：无 Key / 调用失败 → 不阻塞，excerpt 截断兜底、heat=2，审核时人工补。

#### 6.7.4 样本收集区（P0 前置，当前为空）〔样本〕全文

- 命名：`YYYY-MM-DD_<tier>_<source-slug>.json`（或 `.md` / `.html`，按原始返回形态存），一源一次真实抓取，不合并、不手改。
- 每条样本必含：`fetchedAt`、`url`、`httpStatus`、`raw`、`extracted`（按适配器目标字段提取的示例）、`contentLevel`、`notes`（判定依据 / 登录态说明 / 与 §11 结论的差异）。
- 首批待收：Tier1 sspai feed、wewe-rss 全文、Reddit RSS、yt-dlp 字幕稿；Tier2 Civitai meta、即梦 SSR、可灵、LiblibAI；Tier3 Cookbook 单篇、prompts.chat 片段、Anthropic（代理）；Tier4 n8n 模板 JSON、Coze 片段；复核样本：抖音热点宝登录壳、B站 AI 字幕（登录态）。
- **用途**：适配器开发时的解析基准与回归对照。样本未收齐前，相应适配器不得宣称「已按真实返回验证」。

#### 6.7.5 调度、监控与凭据

| 项 | 方案 |
|---|---|
| cron | 6h `hotspots + media`；每日 `resources`；每周一 `ideas`；`workflow_dispatch` 手动 / dry-run |
| 快照 | 每日 `sync-static`：GET 已发布数据 → 写 `public/data/*.json` → commit → Pages 重建 |
| 凭据 | CF：`JWT_SECRET` / `INGEST_TOKEN`；GH Secrets：`SITE_URL` / `INGEST_TOKEN` / `LLM_*`，可选 `GH_TOKEN` / `RSSHUB_COOKIE` / 平台 cookie |
| 监控 | 每次 ingest 写 logs；Dashboard 采集健康卡显示各管道最近运行 / 新增 / 跳过 / 失败；workflow 失败 GitHub 邮件通知 |
| 成本 | Actions 公共仓库免费 / 私有每月 2000 分钟（本任务每天 <10 分钟）；LLM 用廉价模型，采集日耗 < ¥1〔架构〕§8.6，具体单价需按实际模型复核 |

#### 6.7.6 合规红线汇总

- 登录 / 验证码 / 滑块一律**人工接管，不绕过**；不读取、不保存、不导出 cookie / token；会话只复用浏览器本地登录态。
- MediaCrawler **NON-COMMERCIAL**，不得商用分发；低频拟人。
- Civitai 强制 `nsfw=false` + API Key；不抓私密内容。
- 不达标源不进定时管道；失败静默不阻塞其他源。
- 采集只写草稿，永不冒充亲测内容发布。

### 6.8 实测状态与部署后复测清单

| 状态 | 源 |
|---|---|
| 本机 ✓ 可用 | qbitai、IT之家（需过滤）、HN Algolia、Product Hunt、OpenAI news、DeepMind、TechCrunch、The Verge、Latent Space、Simon Willison、arXiv、sspai、n8n Templates、raw GitHub（Cookbook / prompts.chat）、即梦、可灵、Coze、liblib、抖音外壳、douhot、GitHub Search/Trees、GitHub 种子 Skill 仓 |
| 本机 ✗ / △，需 Cloudflare / Actions 出口复测 | Reddit RSS、YouTube、Civitai、OpenArt、ComfyWorkflows、Anthropic docs、HF Daily Papers、Meta AI、Mistral、Lobsters、VentureBeat（429）、GitHub Trending 页面、公共 RSSHub demo |
| 已失效 / 弃用 | Microsoft AI feed（410）、The Batch（404）、DeepSeek 提示词库（页面下线）、Sora（产品下线）、Nitter / X 公共免费通道（归档 / 451）、LobeHub `/api/skills`（404）、`WaytoAGI/wayto-agi` 仓库（404） |

**2026-11-14 补测追加（本轮新可用源）**：中文侧 爱范儿 / 雷锋网 / IT之家 / 阮一峰周刊 / 宝玉 AI；官方与工程侧 Microsoft Research / NVIDIA Developer Blog / AWS ML Blog / Cloudflare Blog / BAIR / Lilian Weng / Eugene Yan / Andrej Karpathy / Sebastian Raschka；Newsletter 侧 The Rundown AI / Interconnects / One Useful Thing / TLDR AI（`tldr.tech/rss/ai`）/ Import AI（`importai.net/feed`）/ Ben's Bites（`bensbites.com/feed`）。逐源真实字段见 `DATA-SOURCES-V2.md` §2。

**2026-11-14 补测追加（本轮新可用源）**：中文侧 爱范儿 / 雷锋网 / IT之家 / 阮一峰周刊 / 宝玉 AI；官方与工程侧 Microsoft Research / NVIDIA Developer Blog / AWS ML Blog / Cloudflare Blog / BAIR / Lilian Weng / Eugene Yan / Andrej Karpathy / Sebastian Raschka；Newsletter 侧 The Rundown AI / Interconnects / One Useful Thing / TLDR AI（`tldr.tech/rss/ai`）/ Import AI（`importai.net/feed`）/ Ben's Bites（`bensbites.com/feed`）。逐源真实字段见 `DATA-SOURCES-V2.md` §2。

> **本地失败 ≠ 源不可用**：GitHub Actions 出口网络与本机不同，部署后必须逐源复测并回写调研文档 §11.7 与样本区。本轮 `huggingface.co` 全域、Reddit `.json`、RSSHub 公共实例 8 条路由在两条出口均不通，同样按「待部署复测」处理。本轮 `huggingface.co` 全域、Reddit `.json`、RSSHub 公共实例 8 条路由在两条出口均不通，同样按「待部署复测」处理。

### 6.9 适配器开发顺序与验收判据

| 顺序 | 适配器 | 验收判据 |
|---|---|---|
| 1 | `hotspots/rss-generic`、`hackernews` | 六步跑通，`--dry` 输出与 `hotspot-digest.json` 实采样本结构一致；跨源同题合并；IT之家误判条目被词表滤掉 |
| 2 | `media/blog-rss`、`github-user` | 自有源 `published` 直进；重放同 `runId` 不产生重复条目 |
| 3 | `resources/github-trending`、`awesome-diff` | star 下限 + 相关性过滤生效；fork/archived 被排除；Δstars 快照可回溯 |
| 4 | `resources/skills-discovery`（宽发现 + 质量判定） | `SKILL.md` 硬信号判定准确，框架/应用不误收为 Skill；跨仓去重生效 |
| 5 | `ideas/transcript-miner`、`prompt-library`、`media-gallery` | `contentLevel=full` 判定有样本依据；LLM 抽取稿带 `aiGenerated:true`；`effect` 字段保持留空 |
| 6 | `ideas/social-browser`（人工接管） | 登录/验证码暂停可接管；单轮 ≤15 条；未配 token 时 `--dry` 落本地 JSON |
| 7 | `media/bilibili`（授权后）、`wechat-feed`、`rsshub-generic` | 授权签名稳定；桥失效静默并回退人工录入 |

**通用门禁**：单批 ≤50 条；`source=manual` 条目零覆盖；外部源 100% 落 `draft`；每条草稿带字段缺口清单；任一源失败不影响其余源与主站。

### 6.10 数据源实测重构（2026-11-14）

按「页面要展示什么字段」重新选源并逐个真跑核验。**§6.2–§6.5 保留产品口径与字段需求；逐源真实字段、实测状态与覆盖度对账以 `docs/DATA-SOURCES-V2.md` 为准**（该文件为数据源事实源）。

| 项 | 实测结果 |
|---|---|
| 端点探测 | 63 个首轮 + 19 个修正地址复测；另有 3 组嵌套字段深挖（n8n `nodes` / GitHub `SKILL.md` / B站 `stat`） |
| 可用情况 | 37 个端点 HTTP 200 且解析出内容；其中 31 个可直进管道，6 个只有站点级 meta 或业务码报错 |
| 热点源 | 22 个 RSS/Atom 可用，单次合计 763 条；10 个源给 `content:encoded` 正文，5 个给 `enclosure` 封面 |
| 真实数字 | HN `points`/`num_comments`、RSS `slash:comments`/`thr:total`、GitHub `stargazers_count`、n8n `totalViews` —— **口径不统一，不可混算成「全网热度」** |
| 灵感硬结论 | n8n `nodes` 是节点类型清单（实测 `parameters=0`、`prompt=0`），模板详情两路径 404 —— 只能出步骤骨架，不产出提示词与参数值 |
| 矩阵硬结论 | B站 `x/web-interface/view` 给封面 / 播放 / 点赞 / 评论 / 时长全套；`wbi/arc/search` 实测 `code:-352 风控校验失败`，不能自动发现新稿 |
| 不可达 | `huggingface.co` 全域、Reddit `.json`、RSSHub 公共实例 8 条路由、工具目录站 403 等；本机与另一条出口均不通，**部署后必须复测** |

证据：`automation/probe/sources-v2-result.json`、`sources-v2b-result.json`、`sources-v2c-result.json`；`probe-sources-v2*.mjs` 可重跑。原型「数据源矩阵」屏已同步为 60 条源。

> 本轮**没有改动采集脚本、后端接口或站点代码**；适配器实现、自建 RSSHub、B站开放平台授权均需确认后再进入实施。

---

## 7 · 里程碑与验收〔方案〕§13

| 阶段 | 内容 | 验收点 |
|---|---|---|
| M1 前端骨架 | 路由 / Layout / 设计 token / 看板骨架 / 原子组件 / 引流组件（答疑+双群） | 原型各屏本地走通，搜索筛选 / 弹窗 / 复制可用 |
| M2 数据与后台 | types + 8 集合 CRUD + schema 驱动后台 + 鉴权 + 静态兜底 | 后台可增删改查，API 失败切快照 |
| M3 接口与鉴权 | Functions 聚合入口、JWT、ingest、logs、stats、seed | 读写鉴权正确、401 跳登录、日志留痕、判重幂等 |
| M4 **自动化采集** | automation 子工程 + ingest 联调 + ReviewPage + 两个 workflow + 样本区收齐 | 草稿进队列、字段缺口提示、审核可发布、自有源直发、失败降级 |
| M5 内容与 SEO | 种子数据、桥页、JSON-LD、sitemap、真实截图接入 | 四模块有真实内容，结构化标签正确，断更有快照兜底 |

总验收：`npm run check`（tsc）+ `npm run build` + 全部路由走查 + 四模块看板/详情页点测 + 单管道 dry-run 判据（§6.9）。

---

## 8 · 待确认项与风险（诚实清单）

| # | 事项 | 现状 | 需要谁决定 |
|---|---|---|---|
| 1 | `quotes` 需求工单 / `portfolio` 集合 | 〔方案〕§5、§6.4 出现，但〔架构〕无路由、〔设计〕无字段定义 | 确认是否纳入本期；纳入则需补类型 + 路由 + 后台配置 |
| 2 | 灵感浏览器采集运行口径 A / B | 〔调研〕§10.7 默认 A（人工在场），B 待评估 | 拍板；B 需先在 B站验证登录态稳定性 |
| 3 | `INGEST_TOKEN` / ingest 端点 | 〔调研〕§10.8 明示 `functions/_helper.ts` **尚未实现** ingest 端点与常量时间校验 | M3 实施 |
| 4 | 样本区 | 只有 README，零样本 | 适配器开发前收齐首批（§6.7.4） |
| 5 | 部署出口网络复测 | 多个源本机不通 | 部署后逐源复测并回写〔调研〕§11.7 |
| 6 | B站开放平台授权 | 未授权前只能低频网页接口兜底，实测 `-799` 频控 | 是否申请开放平台权限 |
| 7 | 中文社媒结构性遗漏 | 无开放 feed，不能宣称「全网最全 / 全网热度」 | 产品文案与预期管理 |
| 8 | 热度模型可信度 | 真实数字来自多源但口径不统一（HN 分数/评论、RSS 评论数、GitHub star、n8n 浏览数）；中文侧仍靠时效 + 分层权重 | 同源内归一化；后台保留人工改 heat；对外表述不得夸大 |
| 9 | 成本口径 | 〔架构〕§8.6 写「采集日耗 < ¥1」，属估算 | 按实际模型单价复核 |
| 10 | 旧代码清理 | `functions/` 旧接口、`src/` 旧实现、`package.json` 旧依赖仍在 | M1 按〔方案〕§2 清理清单执行 |
| 11 | 后台 `a-sources` / `a-pipeline` 两个屏 | 〔架构〕§5.6 的后台页面清单只有 Dashboard / CRUD / Review / Profile / Logs / Password / Login；**数据源矩阵与管道运行台是本次为讲清自动化采集而推导出的原型屏，不是四份设计中已定义的页面** | 实施前确认：做成独立页面（各加 1 个 `admin/pages/*` + 1 个只读 API），还是并入 Dashboard 的采集健康卡；确认后回写〔架构〕§5.6 |

---

## 附录 A · 源文件索引

| 想查什么 | 去哪份文档 |
|---|---|
| 本文 / 交互原型 | `docs/V2-BLUEPRINT.md` · `docs/v2-prototype.html` |
| 源实测状态、灵感定稿、热度公式、合规 | `docs/DATA-SOURCES-RESEARCH.md`（§8 热点 / §9 补充实测 / §10 浏览器 Skill / §11 灵感定稿 / 附录 A·B） |
| 样本命名与首批清单 | `docs/sample-collection/README.md` |
| 产品范围、数据分级、里程碑、原型两处校准 | `docs/IMPLEMENTATION-PLAN.md`（§0 / §1 / §5 / §13） |
| 文件级架构、分层规则、ingest 契约、KV、降级 | `docs/ARCHITECTURE.md`（§5 / §6 / §7 / §8 / §10 / §12） |
| 逐字段定义、设计 token、页面逐区块 | `docs/DESIGN.md`（Part 2 / 3 / 4） |
| 已确认的视觉基准（旧版 14 屏） | `docs/prototype.html` |
| 真实实跑脚本与原始结果 | `automation/probe/*.mjs` · `*-result.json` · `hotspot-digest.json/md` |
