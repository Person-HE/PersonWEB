# 「阿维」网站 · 工程架构书 v1.0（唯一权威）

> 配套文档：`DESIGN.md`（产品/页面/数据规范）、`REDESIGN.md`（策略调研）。
> 本文回答四件事：**① 系统整体长什么样（架构图）② 每一个文件是干什么的（文件树）③ 模块之间怎么解耦（分层规则）④ AI热点/灵感/资料/内容矩阵怎么自动化（采集子系统）**。
> 覆盖四大子系统：**UI 前端 / Functions API（后端） / 后台管理系统 / 数据采集自动化脚本**。

---

# §1 设计原则（高内聚、低耦合如何落地）

| # | 原则 | 落地方式 |
|---|---|---|
| 1 | **单一职责** | 一个文件只做一件事：卡片组件不管数据来源，页面不管渲染细节，store 不管 UI |
| 2 | **配置驱动** | 会变化的东西全部抽成配置：导航/外链→`site.config.ts`；后台表单→`admin/config/collections/*`；看板筛选→`constants/filters.ts`；数据源→`automation/config/sources.ts`。改需求=改配置文件，不动逻辑 |
| 3 | **依赖单向** | 组件只能被下层引用、不能反向 import（见 §6 依赖图，可用 eslint 边界规则强制） |
| 4 | **唯一出口** | 所有 API URL 只出现在 `lib/endpoints.ts`；所有品牌/微信/平台信息只出现在 `config/site.config.ts`；所有枚举只出现在 `constants/` |
| 5 | **集合无关骨架** | 「实验看板」`BoardPage` 是通用骨架：搜索/筛选/瀑布流/空态只写一次，每个模块只注入「数据 + 筛选配置 + 卡片渲染函数」。新增模块零改动骨架 |
| 6 | **唯一写路径** | 数据入库只有两条路：后台 CRUD（管理员 JWT）和自动化 ingest（脚本专用 Token）。automation 不直接摸 KV，只走 HTTP API——权限清晰、可审计、可本地调试 |
| 7 | **子工程隔离** | `automation/` 有独立 package.json/tsconfig，依赖不污染主站；主站构建不受采集脚本影响 |

---

# §2 系统总体架构图

```mermaid
graph TB
    subgraph USER["使用者"]
        V["访客 / 读者"]
        SE["搜索引擎爬虫"]
        ADM["管理员（阿维本人）"]
    end

    subgraph CF["Cloudflare 边缘"]
        SPA["Pages 静态托管<br/>React SPA（含 /admin 同一包）"]
        API["Pages Functions<br/>/api/* 单入口聚合路由"]
        KV[("Workers KV<br/>8 内容集合 + users/logs/sys")]
    end

    subgraph AUTO["GitHub Actions（定时器）"]
        CRON["cron 触发器<br/>6h / 每日 / 每周一"]
        RUNNER["automation 子工程<br/>adapters → pipelines → ingest"]
        SNAP["sync-static 快照任务<br/>（可选）"]
    end

    subgraph SRC["外部数据源"]
        RSS["RSS：机器之心 / 量子位 / 36氪 / IT之家"]
        HN["Hacker News Algolia API"]
        GH["GitHub API：trending / 用户仓库"]
        BILI["B站开放 API（投稿列表）"]
        BLOG["博客 RSS + 公众号 RSS 桥（可选）"]
        RSHUB["RSSHub（可选：抖音/小红书/快手）"]
        LLM["LLM API（OpenAI 兼容）"]
    end

    V -->|浏览| SPA
    SE -->|收录 静态兜底+桥页| SPA
    ADM -->|内容管理 / 审核| SPA
    SPA -->|fetch GET/POST| API
    API -->|KV 读写| KV

    CRON --> RUNNER
    RUNNER -->|抓取解析| RSS
    RUNNER --> HN
    RUNNER --> GH
    RUNNER --> BILI
    RUNNER --> BLOG
    RUNNER --> RSHUB
    RUNNER -->|摘要/why/打标/评分| LLM
    RUNNER -->|"POST /api/ingest（专用Token）"| API
    SNAP -->|"GET 已发布数据 → 写 public/data/*.json → commit"| SPA
```

要点：
- **一套代码两个入口**：`/` 面向访客，`/admin/*` 面向管理员（同一 SPA 包，路由隔离 + JWT 鉴权），节省一次部署。
- **KV 是唯一真源**；`public/data/*.json` 是构建期静态快照（SEO 兜底 + KV 故障兜底 + 首屏加速）。
- **自动化只进不出**：脚本只能通过 `/api/ingest` 写入草稿，永远无法直接改线上已发布内容。

---

# §3 四大子系统总览

| 子系统 | 位置 | 职责 | 与外界的唯一接口 |
|---|---|---|---|
| ① UI 前端 | `src/` | 全部访客页面、实验看板、引流组件、SEO | 调 `lib/api.ts` 读 `/api/*`；构建产物 = 静态文件 |
| ② Functions API | `functions/` | 鉴权、集合 CRUD、ingest、日志、统计；KV 读写封装 | HTTP + Bearer Token（管理员 JWT / 脚本 INGEST_TOKEN） |
| ③ 后台管理 | `src/admin/` | 登录、8 集合 CRUD、**采集审核（草稿→发布）**、画像/日志/密码、Dashboard | 同 ② 的 API（JWT） |
| ④ 自动化采集 | `automation/` + `.github/workflows/` | 定时抓外部源 → 清洗去重 → LLM 加工 → 提交草稿 | 只调 `/api/ingest`（INGEST_TOKEN） |

---

# §4 数据流架构图（双写通道 + 审核发布 + 读路径）

```mermaid
graph LR
    subgraph W1["写通道 A：人工（随时）"]
        M1["后台 CRUD"] -->|"JWT · status=published"| KVDB[("KV 集合")]
    end

    subgraph W2["写通道 B：自动化（定时）"]
        S["外部源抓取"] --> P["解析+清洗"]
        P --> D{"指纹判重<br/>sys:seen:{collection}"}
        D -->|新条目| E["LLM 加工<br/>摘要/why/标签/热度"]
        D -->|重复| SKIP["跳过"]
        E -->|"POST /api/ingest"| I["ingest 校验<br/>manual 条目永不覆盖"]
        I -->|"status=draft（外部源）"| KVDB
        I -->|"status=published（自有源：<br/>博客/B站/GitHub）"| KVDB
    end

    KVDB --> RV["后台 ReviewPage<br/>草稿审核队列"]
    RV -->|"编辑→发布 / 删除"| KVDB

    subgraph R["读路径（前台）"]
        FE["useDataStore"] -->|"1 内存缓存"| FE
        FE -->|"2 GET /api/{collection}"| KVDB
        FE -->|"3 失败→ /data/*.json 静态兜底"| SNAPSHOT[("构建期快照")]
        FE -->|"4 仍无→ 空态/隐藏"| FE
    end

    KVDB -.->|"sync-static（每日）<br/>已发布数据落盘"| SNAPSHOT
```

关键规则：
1. **draft 永远不出现在前台**：所有读接口默认只返回 `status=published`。
2. **ingest 幂等**：`指纹 = sha1(source + externalId)`，已见过的直接跳过；同 slug 且 `source=manual` 的条目绝不被脚本覆盖。
3. **快照回流闭环**：采集发布 → 次日快照落盘 → 触发 Pages 重新构建 → 静态兜底/SEO 内容始终接近实时。

---

# §5 完整文件架构（每一个文件）

> 标注：★=本次新写 / 重写；☆=保留复用；—=普通存在。`[auto]` 标记与自动化子系统相关。

## 5.1 根目录（工程配置层）

```
├─ package.json               ★ 依赖（清理 three/express/playwright 等）+ scripts（dev/build/check/preview）
├─ tsconfig.json              ☆ TS 配置（app）
├─ tsconfig.node.json         ☆ TS 配置（vite/node）
├─ vite.config.ts             ☆ 构建配置（react 插件 + @ 路径别名）
├─ tailwind.config.js         ★ 设计 token 映射（paper/lab/flare/note…）
├─ postcss.config.js          ☆ tailwind 管道
├─ index.html                 ★ SPA 壳：Noto Sans SC + JetBrains Mono 字体、全局 meta、OG 默认值
├─ wrangler.jsonc             ★ Pages/KV 绑定 + vars（JWT_SECRET、INGEST_TOKEN 占位）
├─ .env.example               ★ 本地开发变量样例
├─ .gitignore                 ☆
└─ README.md                  ★ 本地起跑 + 部署 + 采集使用说明
```

## 5.2 public/（静态层）

```
├─ favicon.svg                ★ 新 logo（烧杯/手账贴纸风）
├─ robots.txt                 ★ 全站允许 + sitemap 指向
├─ sitemap.xml                ★ 全部列表路由 + 详情路由占位
├─ img/
│  ├─ avatar.jpg              ☆ 头像
│  ├─ qr-wechat.jpg           ☆ 个人微信二维码（复用现有 qrcode-*.jpg）
│  └─ qr-official.jpg         ☆ 公众号二维码（复用现有 qrcode-*.jpg）
└─ data/                      [auto] 静态兜底数据（构建期快照 + 首次种子）
   ├─ profile.json            ★ 站点画像
   ├─ products.json           ★ 种子 2-4 条
   ├─ hotspots.json           ★ 种子 3-4 条
   ├─ ideas.json              ★ 种子 3-4 条
   ├─ resources.json          ★ 种子 4-5 条
   ├─ articles.json           ★ 种子 3 条
   ├─ videos.json             ★ 种子 3-4 条
   └─ services.json           ★ 种子 5 条（五类服务）
```

## 5.3 docs/（文档层）

```
├─ REDESIGN.md                ☆ 策略与调研
├─ DESIGN.md                  ★ v3.0 产品/页面/数据规范（唯一产品侧依据）
├─ ARCHITECTURE.md            ★ 本文（唯一工程侧依据）
└─ prototype.html             ★ 高保真原型（已确认，v3.0 微调两处）
```

## 5.4 functions/（子系统②：后端 API）

> 结构采用**单入口聚合路由**：`api/[[path]].ts` 做方法+路径分发，业务分散到 `handlers/`——新增接口=新增 handler 文件+注册一行，不动入口。

```
├─ _helper.ts                 ☆ KV 读写 / JWT(HMAC) / PBKDF2 / createCrudHandlers 工厂 / 日志 —— 原样保留
├─ _routes.json               ★ Functions 路由白名单：仅 /api/* 走 Functions，其余回退静态资源
└─ api/
   └─ [[path]].ts             ★ 入口：解析 method+path → 鉴权（admin JWT 或 ingest token）→ 分发到 handler → 统一错误响应
```

```
functions/handlers/           （由 [[path]].ts 引用；与 src 同构的纯函数）
├─ auth.ts                    ★ login / logout / me / change-password（PBKDF2，users 集合）
├─ collections.ts             ★ 8 集合注册表：products/hotspots/ideas/resources/articles/videos/services/profile
│                               —— 每集合复用 _helper.createCrudHandlers；列表接口默认过滤 status=published，
│                                  admin 带 JWT 时返回全部（含 draft）
├─ ingest.ts                  ★ [auto] 自动化写入端：校验 INGEST_TOKEN → 指纹判重（sys:seen:{collection}）
│                               → manual 条目保护 → upsert（外部源=draft，自有源=published）→ 写 logs
├─ logs.ts                    ★ 操作日志/采集日志查询（分页）
├─ stats.ts                   ★ [auto] Dashboard 统计：各集合计数 + draft 队列数 + 最近管道运行状态
└─ seed.ts                    ★ 首次种子灌入（admin 触发，从 KV 缺省时用默认 JSON）
```

## 5.5 src/（子系统①：UI 前端）

### 5.5.1 入口与全局

```
├─ main.tsx                   ★ React 挂载 + BrowserRouter + Providers（弹窗/数据）
├─ App.tsx                    ★ 路由表（懒加载页面）+ Layout + NotFound 兜底
├─ index.css                  ★ 设计系统：@tailwind 三层 + :root token + 组件类（.card/.btn/.badge/.copy-block/.md/.masonry…）
└─ vite-env.d.ts              ☆
```

### 5.5.2 config / constants / types（纯配置与契约层，零依赖）

```
├─ config/
│  └─ site.config.ts          ★ 品牌（阿维/阿维AI实验室）、导航项、微信号、二维码路径、wechatScenes（qa/group-res/group-chat/service）、
│                               平台主页矩阵（名称/图标/账号/homeUrl/qrUrl）、群配置默认文案
├─ constants/
│  ├─ routes.ts               ★ 全部路由路径常量（导航/面包屑共用，杜绝魔法字符串）
│  ├─ collections.ts          ★ 集合名 + 通用字段枚举（status/source）
│  ├─ enums.ts                ★ 业务枚举：产品分类/状态、热点类型、人群×任务、资料五分类、服务五类、视频平台
│  ├─ filters.ts              ★ [看板] 各模块筛选维度配置（chips 定义 → BoardPage 消费）
│  └─ index.ts                ★ re-export
└─ types/
   ├─ content.ts              ★ Product/Hotspot/Idea/Resource（字段与 DESIGN.md §3 一一对应）
   ├─ media.ts                ★ Article（platform: official|blog）/Video
   ├─ business.ts             ★ Service/Profile（含 qa、groups）
   ├─ api.ts                  ★ 请求/响应包装、ListResult、IngestPayload
   └─ index.ts                ★ re-export
```

### 5.5.3 lib/（基础工具层，零 UI 依赖）

```
├─ endpoints.ts               ★ 全部 API URL 常量（唯一出口）
├─ api.ts                     ★ fetch 封装：超时/JSON 解析/错误归一；列表读取
├─ kv-fallback.ts             ★ 静态兜底加载器：/data/{collection}.json（含内存缓存）
├─ markdown.ts               ★ 轻量 md → 安全 HTML 转换（MdView 依赖，白名单标签，XSS 安全）
├─ seo.ts                    ★ title/description/JSON-LD 生成器（Person/Article/FAQPage/BreadcrumbList/WebSite）
├─ format.ts                 ★ 日期（11-09）、编号（PRO-001）、相对时间（更新于 N 天前）
├─ clipboard.ts              ★ 复制 + toast
├─ urlState.ts               ★ ?q=&t= 与组件状态双向同步（看板可分享）
└─ utils.ts                  ★ cn() 等
```

### 5.5.4 store/ 与 hooks/（状态层）

```
├─ store/
│  ├─ useDataStore.ts         ★ 8 集合数据仓库：API 优先 → 静态兜底 → 空数组；load()/reload()；后台保存后刷新
│  ├─ useAuthStore.ts         ★ admin JWT 持久化（localStorage）
│  ├─ useUiStore.ts           ★ WeChatModal 全局开合 + scene 上下文；BackToTop 显隐
│  └─ index.ts                ★ re-export
├─ hooks/
│  ├─ useCollection.ts        ★ 按集合取数（含 loading/error）
│  ├─ useBoardFilter.ts       ★ [看板] 搜索词+chips → 过滤+计数逻辑（纯函数钩子）
│  ├─ useDebounce.ts          ★
│  ├─ useGsap.ts              ☆ useElasticEnter / useScrollReveal（保留）
│  ├─ useLockBody.ts          ★ 弹窗锁滚动
│  └─ index.ts                ★ re-export
```

### 5.5.5 components/（组件层，三层）

**a. layout/（页面骨架）**

```
├─ Layout.tsx                 ★ Navbar + Outlet + Footer + BackToTop 组装
├─ Navbar.tsx                 ★ logo/导航/右上「免费咨询」按钮（open add+qa）/滚动阴影
├─ MobileNav.tsx              ★ 汉堡全屏抽屉（导航+CTA+平台图标）
├─ Footer.tsx                 ★ 四列：品牌/站内/全平台/答疑进群卡
└─ BackToTop.tsx              ☆
```

**b. ui/（原子组件，零业务依赖，人人可用）**

```
├─ Badge.tsx                  ★ 编号/状态/热度徽章（lab/hot/new/ghost/warm 变体）
├─ Button.tsx                 ★ primary/line/ghost/sm
├─ SectionTitle.tsx           ★ mono 编号 + 大标 + 副文 + 右侧链接
├─ CopyBlock.tsx              ★ 终端提示词块（●标题 + 复制按钮→已复制✓）
├─ MdView.tsx                 ★ Markdown 富文本渲染（详情页正文，lib/markdown 驱动）
├─ Modal.tsx                  ★ 通用弹窗外壳（遮罩/ESC/锁滚动/聚焦）
├─ SearchBar.tsx              ★ [看板] 终端搜索条（mono、聚焦绿框、计数、清空）
├─ FilterChips.tsx            ★ [看板] chips 行（受控 + 单选可取消 + URL 同步）
├─ Masonry.tsx                ★ [看板] CSS columns 瀑布流容器（响应式 3/2/1 列）
├─ EmptyState.tsx             ★ 虚线空态卡（编号+一句话+清除筛选 CTA）
├─ StatCard.tsx               ★ 数字卡（橙色大数字）
├─ Skeleton.tsx               ★ 加载占位
├─ SmartMedia.tsx             ☆ 图片懒加载/视频外跳卡（保留逻辑）
├─ MarqueeStrip.tsx           ★ 口号滚动条
└─ index.ts                   ★ re-export
```

**c. board/（实验看板骨架，集合无关 ← 低耦合关键件）**

```
├─ BoardPage.tsx              ★ 通用看板页骨架：SectionTitle + SearchBar + FilterChips + Masonry
│                               （props 注入：items、filterConfig、renderCard、页尾引导、空态文案）
├─ BoardCard.tsx              ★ 通用卡壳：微旋转/转正 hover/编号+徽章头/底部滑入操作条
├─ cardVariants.ts            ★ featured（试玩台/提示词预览）/ 普通 / 窄卡 变体规则
└─ index.ts                   ★ re-export
```

**d. cards/（业务卡片，只管展示，不取数）**

```
├─ ProductCard.tsx            ★  含 featured 试玩台大卡
├─ HotspotCard.tsx            ★  news（🔥+why+来源）/ ops（难度+N步）两形态 + 周分组标签
├─ IdeaCard.tsx               ★  含 featured 提示词预览卡（内嵌 MiniCopyBlock）
├─ ResourceCard.tsx           ★  五分类形态（直达/复制/进群领取）
├─ ArticleCard.tsx            ★  公众号桥页卡（日期+摘要+先看导读）
├─ VideoCard.tsx              ★  封面+平台角标+外跳
├─ ServiceCard.tsx            ★  价格橙字+痛点引文
├─ PlatformCard.tsx           ★  平台主页卡（图标+账号+二维码+去主页+收录 N 条）
└─ index.ts                   ★ re-export
```

**e. lead/（引流组件群）**

```
├─ LeadCommunity.tsx          ★ 统一收口组件：答疑卡（QA）+ 双群卡，四种密度（hero大区/页底/紧凑行/侧栏）
├─ QaCard.tsx                 ★ 免费答疑卡（权益勾选清单 + 加微信按钮 scene=qa）
├─ GroupCard.tsx              ★ 单群卡（名称/desc/权益/memberCount/加微信 scene）
├─ WeChatModal.tsx            ★ add（二维码+微信号复制+场景 chips 自动备注）/ follow 两模式
├─ PlatformCards.tsx          ★ 平台主页卡区（Media 顶部 + About + Footer 复用）
└─ index.ts                   ★ re-export
```

**f. seo/**

```
├─ Seo.tsx                    ★ 每页 title/description/canonical/OG
└─ JsonLd.tsx                 ★ JSON-LD 注入（结构化数据）
```

### 5.5.6 pages/（页面层：组装组件+取数，不写 UI 细节）

```
├─ HomePage.tsx               ★ 10 区块（Hero/Marquee/热点速递/痛点导航/精选产品/灵感墙/资料精选/公众号最新/服务条/大引流区）
├─ ProductsPage.tsx           ★ [看板] 注入 product 筛选配置 + ProductCard；顶部试玩台 featured
├─ ProductDetailPage.tsx      ★ Hero/画廊/功能/数据条/故事/MD 富文本正文/领取区/相关场景
├─ HotPage.tsx                ★ [看板] 类型+热度 chips；news/ops 双形态卡；按周分组
├─ HotDetailPage.tsx          ★ why 黄框/MD 正文/tryIt+CopyBlock/相关资源/关注订阅区
├─ IdeasPage.tsx              ★ [看板] 人群×任务双维 chips；featured 提示词预览卡
├─ IdeaDetailPage.tsx         ★ 痛点引言/步骤清单/prompt CopyBlock/工具卡/延伸阅读
├─ ResourcesPage.tsx          ★ [看板] 五分类+定价+访问性 chips；卡面直出快捷操作
├─ ResourceDetailPage.tsx     ★ why/主体动作区/MD 用法/示例/相关灵感/进群领取
├─ MediaPage.tsx              ★ 平台主页卡区 + 混合流（文章桥页卡+视频卡）搜索筛选
├─ ArticleBridgePage.tsx      ★ 桥页：摘要正文+渐隐遮罩+去公众号 CTA+站内互链（platform=official 专用）
├─ ServicesPage.tsx           ★ 五服务卡 + 信任条 + 免费答疑卡
├─ ServiceDetailPage.tsx      ★ 定价三档/流程/交付保障/FAQ/微信直达 CTA
├─ AboutPage.tsx              ★ 画像/我在做什么/为什么可信/时间线/全平台/答疑进群
└─ NotFoundPage.tsx           ★
```

## 5.6 src/admin/（子系统③：后台管理，与前台完全隔离）

> 鉴权：Guard 组件校验 useAuthStore 的 JWT；未登录 → /admin/login。

```
├─ AdminApp.tsx               ★ /admin/* 子路由挂载点（独立于前台 Layout）
├─ Guard.tsx                  ★ 鉴权守卫
├─ api.ts                     ★ admin 专用 fetch（自动带 JWT、401 跳登录）
├─ AdminLayout.tsx            ★ 侧栏（仪表盘/内容管理×8/采集审核/画像/日志/密码/退出）+ 顶栏
├─ config/                    ← 配置驱动 CRUD 的核心（改字段=改这里）
│  ├─ schema.ts               ★ FieldDef 类型：text/textarea/md/number/select/boolean/url/tags/image/arrayOfObjects
│  ├─ fieldTypes.tsx          ★ 各 FieldDef 的表单控件渲染器（含 MdEditor 包装）
│  ├─ collections/            ★ 8 个集合的字段配置（字段名/类型/必填/列显示）
│  │  ├─ products.tsx  hotspots.tsx  ideas.tsx  resources.tsx
│  │  ├─ articles.tsx  videos.tsx    services.tsx  profile.tsx
│  └─ index.ts                ★ 注册表：collection → {label, fields, titleKey, group}
├─ components/
│  ├─ DataTable.tsx           ★ 列表表（published 状态开关/排序/行操作）
│  ├─ FormField.tsx           ★ 单字段渲染分发
│  ├─ MdEditor.tsx            ★ md 源文 textarea + 格式速查（可升级预览）
│  ├─ ArrayOfObjectsField.tsx ★ 对象数组行编辑器（metrics/skus/faqs/steps/groups…）
│  ├─ TagsField.tsx           ★ 标签输入
│  └─ ImageField.tsx          ★ 图片 URL + 预览
└─ pages/
   ├─ LoginPage.tsx           ★ 登录
   ├─ DashboardPage.tsx       ★ 统计卡+待审核草稿数+采集健康卡+最近日志
   ├─ CollectionPage.tsx      ★ 通用 CRUD 页（schema 驱动，8 集合复用）
   ├─ ReviewPage.tsx          ★ [auto] 草稿审核队列：按集合/来源筛选；编辑→发布/直接发布/删除
   ├─ ProfilePage.tsx         ★ 画像分区表单（基础/stats/values/focus/timeline/socials/微信/qa/groups）
   ├─ LogsPage.tsx            ★ 日志表（人工操作+采集运行记录）
   └─ PasswordPage.tsx        ★ 修改密码
```

## 5.7 automation/（子系统④：数据采集自动化，独立子工程）

> 独立 `package.json`（只装抓取/解析/LLM 的小依赖），运行环境：GitHub Actions 的 Node 20。

```
automation/
├─ package.json               ★ 独立依赖：tsx / fast-xml-parser / yaml / openai 兼容客户端 / undici
├─ tsconfig.json              ★
├─ .env.example               ★ SITE_URL / INGEST_TOKEN / LLM_* / 源开关样例
└─ src/
   ├─ index.ts                ★ CLI 入口：npm run collect -- --pipeline=hotspots [--dry]（--dry 只打印不提交）
   ├─ config/
   │  ├─ sources.ts           ★ [auto] 数据源注册表：每个源的 {id, url, enabled, 频率, 解析器, 目标集合, autoPublish}
   │  ├─ pipelines.ts         ★ [auto] 管道定义：源组合、每批上限、LLM 开关、发布策略
   │  └─ env.ts               ★ 环境变量读取与校验（缺失即 fail-fast）
   ├─ core/                   ← 与具体源无关的公共能力（高内聚）
   │  ├─ http.ts              ★ 抓取封装：超时/重试/限速/UA/ETag
   │  ├─ parse.ts             ★ RSS/Atom/HTML/JSON 提取工具
   │  ├─ fingerprint.ts       ★ sha1 指纹生成与比对
   │  ├─ llm.ts               ★ LLM 客户端 + 任务库（摘要/why/打标/热度评分/场景生成）+ 无 Key 降级
   │  ├─ ingest.ts            ★ 提交器：组装 IngestPayload → POST /api/ingest → 汇总结果
   │  └─ logger.ts            ★ 运行日志（本地 stdout + 可选上报 logs 集合）
   ├─ adapters/               ← ★ 每个数据源一个文件（可插拔，互不影响）
   │  ├─ types.ts             ★ SourceAdapter / RawItem 接口定义（见 §8.4）
   │  ├─ hotspots/
   │  │  ├─ rss-generic.ts    ★ RSS 通用适配器（配置驱动的 feed 列表：机器之心/量子位/36氪/IT之家…）
   │  │  ├─ hackernews.ts     ★ HN Algolia（关键词 AI 检索）
   │  │  └─ ops-miner.ts      ★ [LLM] 从 news 素材生成「热门玩法」教程骨架（半自动）
   │  ├─ ideas/
   │  │  ├─ social-browser.ts  ★ [浏览器 GUI] 智能体内置浏览器采集 B站/小红书/抖音/公众号选题苗头 → ideas 草稿（登录/验证码人工接管；详见调研文档 §10）
   │  │  ├─ scene-miner.ts    ★ [LLM] 人群×任务矩阵缺位补场景（生成草稿，待人工跑通验证）
   │  │  ├─ community-miner.ts★ [LLM] 群内高频问题 → 灵感草稿（素材=手动导出的群聊/问卷）
   │  │  ├─ transcript-miner.ts ★ [定稿§11] B站 AI 字幕 / YouTube 字幕稿 / 公众号全文 → LLM 抽步骤与提示词草稿
   │  │  ├─ prompt-library.ts   ★ [定稿§11] OpenAI Cookbook / awesome-prompts / n8n 模板 JSON → 灵感草稿
   │  │  └─ media-gallery.ts    ★ [定稿§11] Civitai API（部署出口）+ 即梦/可灵/LiblibAI（浏览器）→ 作品+参数草稿
   │  ├─ resources/
   │  │  ├─ github-trending.ts★ GitHub API：AI topic 高星仓库 → opensource/tool 条目
   │  │  ├─ awesome-diff.ts   ★ awesome-lists 增量 → 新条目草稿
   │  │  └─ tool-from-news.ts ★ [LLM] 从热点里发现的新工具 → tool 条目草稿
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

## 5.8 .github/workflows/ 与 scripts/

```
.github/workflows/
├─ collect.yml                ★ [auto] 定时采集：cron『0 */6 * * *』hotspots + media；『0 3 * * *』resources；
│                               『0 4 * * 1』ideas；支持 workflow_dispatch 手动跑；secrets：SITE_URL/INGEST_TOKEN/LLM_*
└─ sync-static.yml            ★ [auto] 每日快照：GET 已发布数据 → 写 public/data/*.json → commit → 触发 Pages 重建

scripts/                      （本地运维一次性脚本，不参与构建）
├─ seed.mjs                   ★ 首次把 public/data/*.json 灌入 KV（走 ingest token 或 wrangler）
└─ backup.mjs                 ★ KV 全量导出到 backups/YYYY-MM-DD.json（防手滑）
```

---

# §6 分层依赖规则（前端）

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

**允许 / 禁止（代码评审硬规则）：**

| 规则 | 说明 |
|---|---|
| ✅ pages → board/cards/lead/ui | 页面组装一切 |
| ✅ board/cards/lead → ui | 组件复用原子件 |
| ✅ 任何层 → config/constants/types | 配置全局可见 |
| ❌ ui/ 反向 import cards/board/pages | 原子件零业务依赖（否则无法复用） |
| ❌ 组件内直接 fetch | 取数只走 store/hooks（api.ts 唯一出口） |
| ❌ lib/store import 任何组件 | 基础层保持纯净 |
| ❌ admin 引用 pages/ 前台页面 | 后台只共享 ui/lib/types，业务页面完全隔离 |
| ❌ automation 触碰 functions/ 内部或 KV | 只走 `/api/ingest` HTTP 契约 |

---

# §7 Functions API 设计

## 7.1 路由表（`api/[[path]].ts` 内部分发）

| 方法+路径 | 鉴权 | 说明 |
|---|---|---|
| `POST /api/auth/login` · `/logout` · `/me` · `/change-password` | —/JWT | 登录态（PBKDF2 + JWT，复用 _helper） |
| `GET/POST/PUT/DELETE /api/{collection}[/id]` | 读=公开（仅 published）；写=JWT | collection ∈ products/hotspots/ideas/resources/articles/videos/services/profile |
| `POST /api/ingest` | INGEST_TOKEN | [auto] 自动化写入（见 7.2） |
| `GET /api/logs` · `GET /api/stats` | JWT | 日志 / Dashboard 统计 |
| `POST /api/seed` | JWT | 首次种子灌入 |
| `GET /api/health` | — | 存活检查（KV 连通） |

## 7.2 ingest 契约（自动化唯一写入口）

```jsonc
// POST /api/ingest    Headers: Authorization: Bearer ${INGEST_TOKEN}
{
  "runId": "hotspots-20261112T0600Z",     // 幂等键：同 runId 重放安全
  "pipeline": "hotspots-news-rss",        // 来源管道标识（写入 logs 供 Dashboard 健康卡）
  "collection": "hotspots",
  "items": [                              // 单批 ≤ 50 条
    { "id": "gpt6-astra-computer-use",    // slug（由脚本按标题生成）
      "title": "…", "summary": "…", "why": "…", "heat": 3,
      "type": "news", "sourceName": "机器之心", "sourceUrl": "https://…",
      "publishedAt": "2026-11-12",
      "source": "auto", "status": "draft" }
  ]
}
// 200 → { added: 12, skipped: 30, failed: 0 }   写 logs：{ type:"ingest", pipeline, runId, added, skipped }
```

服务端规则：① token 常量时间比对；② `sys:seen:{collection}` 指纹判重；③ 目标 id 已存在且 `source=manual` → 跳过（人工数据神圣不可覆盖）；④ 外部源强制 `status=draft`（脚本声称 published 也压回，除白名单自有源）；⑤ 每次调用写 logs。

---

# §8 自动化采集子系统（详细设计）

## 8.1 总原则

1. **人工优先**：自动化是「内容采集员」，不是「编辑」。全部外部源落 **draft**，阿维在后台 ReviewPage 过目、改写、补亲测内容后发布 ——「只发亲测有效」的人设不被自动化破坏。
2. **自有内容可直发**：博客 / B站 / GitHub 是阿维本人产出，无失真风险 → `autoPublish=true` 直接 published。
3. **双通道并存**：后台 CRUD 完整保留，随时手动增删改；自动化只是往草稿箱里放料。
4. **失败静默降级**：任何源失败都不影响其他源和主站；公众号/抖音等不稳源直接回退手动录入。

## 8.2 数据源矩阵（范围 = 用户指定的四模块）

| 目标模块 | 数据源 | 方式 | 频率 | 自动化等级 | 发布策略 |
|---|---|---|---|---|---|
| hotspots · news | 机器之心 / 量子位 / 36氪AI / IT之家（RSS）；HN Algolia | HTTP+RSS | 每 6h | **全自动采集** | draft → 人工审核（改标题口吻+补 why+定 heat） |
| hotspots · ops | 由当期 news 素材派生「玩法」选题 | LLM 生成教程骨架 | 每周 | 半自动 | draft（人工跑通后补完整教程再发） |
| ideas | 定稿三层（DATA-SOURCES-RESEARCH §11）：① 讲解全文自动源——B站（登录态 AI 字幕/简介/置顶评论）、少数派 RSS、公众号白名单（wewe-rss 全文）、Reddit RSS、YouTube 字幕稿（yt-dlp）；② 爆火作品+参数——抖音热点宝+抖音、Civitai API、即梦/可灵/LiblibAI、X KOL；③ 示范与模板——OpenAI Cookbook、awesome-chatgpt-prompts、Anthropic Prompt Library、n8n Templates API、Coze 模板广场；另：LLM 人群×任务矩阵补场景 + 群内高频问题 | HTTP(RSS/API) + 浏览器 GUI + LLM 加工 | 每周 / 按需 | 半自动 | draft（条目带 `contentLevel: full/link/hint`；**必须人工跑通验证后才发布**） |
| resources · opensource/tool | GitHub trending / AI topic 高星库 / awesome 增量 | GitHub API | 每日 | **全自动采集** | draft（可选 autoPublish） |
| resources · prompt/skill | —— | 不自动（亲测原则） | — | 人工 | manual |
| articles · blog | person-he.github.io RSS | HTTP+RSS | 每日 | **全自动** | **published 直进** |
| articles · 公众号 | RSS 桥（feeddd/wechat2rss，可选） | HTTP | 每日 | 半自动 | draft；**桥不可用 → 手动录入**（3 必填字段） |
| videos · bilibili | B站开放 API（投稿列表） | HTTP | 每日 | **全自动** | **published 直进** |
| videos · 抖音/小红书/快手 | RSSHub 路由（需 cookie，不稳） | HTTP | 每日 | 可选 | 失败静默 → 手动录入 |
| videos · GitHub 动态 | GitHub 用户 events API | HTTP | 每日 | 全自动 | published |

## 8.3 管道流程（每个 pipeline 统一五步）

```
collect（adapters 抓取） → clean（去广告/截断/字段规整） → dedupe（指纹比对 sys:seen）
 → enrich（LLM：摘要/为什么值得关注/标签/热度评分；无 Key 则跳过，原文摘要兜底）
 → submit（映射成集合条目 → POST /api/ingest → 返回 added/skipped/failed 写入 logs）
```

## 8.4 核心接口（automation/src/adapters/types.ts）

```ts
/** 适配器产出：只负责抓取与解析，不做加工、不落库 */
export interface RawItem {
  externalId: string;              // 源内唯一（url 或源站 id）
  title: string;
  url?: string;
  publishedAt?: string;            // ISO
  excerpt?: string;                // 摘要/正文片段
  extra?: Record<string, unknown>; // 源特有：stars / 播放数 / 封面…
}

export interface SourceAdapter {
  id: string;                      // 与 config/sources.ts 注册表对应
  collect(): Promise<RawItem[]>;
}

/** 管道只做编排；「源 → 集合字段」的映射函数由各 pipeline 自带 */
export interface PipelineResult {
  pipeline: string; added: number; skipped: number; failed: number;
}
```

## 8.5 LLM 加工契约（core/llm.ts）

- 输入：`{ title, excerpt, source }`；输出（JSON 模式）：`{ summary(≤40字), why(为什么值得关注·说人话≤60字), tags[], heat(1-4), difficulty? }`。
- Prompt 里固化阿维口吻规则（说人话/不吹牛/给结论）。
- **降级**：无 LLM_API_KEY 或调用失败 → 不阻塞管道，字段用 excerpt 截断兜底，heat=2，等人工审核补全。
- ideas/ops 两个生成型管道的产物**必须**在 `draft` 附带 `aiGenerated:true` 标记，ReviewPage 顶部提示「AI 生成，发布前请人工验证」。

## 8.6 调度与监控

| 项 | 方案 |
|---|---|
| 调度 | `.github/workflows/collect.yml`：3 个 cron job（6h hotspots+media / 每日 resources / 每周一 ideas）+ 手动 dispatch |
| 凭据 | GitHub Secrets：`SITE_URL`、`INGEST_TOKEN`、`LLM_BASE_URL/LLM_API_KEY/LLM_MODEL`；可选 `RSSHUB_COOKIE` |
| 监控 | 每次运行 → `/api/ingest` 写 logs；Dashboard「采集健康」卡显示各管道最近运行/新增/失败；workflow 失败自动邮件通知 GitHub 账号 |
| 成本 | GitHub Actions 公共仓库免费 / 私有每月 2000 分钟（本任务每天 <10 分钟）；LLM 仅审核草稿时人工介入，采集日耗 < ¥1（廉价模型） |

## 8.7 降级矩阵（任何一层坏掉都不影响网站）

| 故障 | 影响 | 兜底 |
|---|---|---|
| 某数据源挂/被封 | 该源无新草稿 | 其余源照常；该模块手动录入 |
| RSSHub/公众号桥失效 | 对应平台不更新 | 手动录入（后台必填仅 3 字段） |
| LLM Key 失效 | 草稿缺少摘要/why | excerpt 兜底，审核时人工补 |
| GitHub Actions 停跑 | 无新内容 | 站点照常展示存量数据 |
| KV 故障 | API 读取失败 | 前台自动切 `/data/*.json` 静态兜底 |
| 全站断更 | — | sync-static 快照保证静态数据 ≤24h 新鲜度 |

---

# §9 后台管理架构（子系统③）

| 模块 | 机制 |
|---|---|
| 鉴权 | PBKDF2(users 集合) → JWT(HMAC, _helper) → Guard 路由守卫 |
| CRUD | **schema 驱动**：8 集合各一个字段配置文件（FieldDef[]）→ DataTable + 表单模态全自动生成；新增字段=加一行配置 |
| arrayOfObjects | 对象数组行编辑器组件：metrics/skus/faqs/steps/process/cases/groups/timeline 全部走它 |
| ReviewPage | 读 `?status=draft` 列表；顶部按来源分组计数；卡片式审核：预览 → 编辑 → 发布 / 删除；`aiGenerated` 高亮提醒 |
| Dashboard | stats 接口：集合计数、draft 数、最近 logs、采集健康 |
| 安全 | ingest token 与 admin JWT 分离；ingest 无法触达 users/profile 敏感写；logs 全程留痕 |

---

# §10 KV 键空间与环境变量

## 10.1 KV 键空间

| Key | 内容 | 写入者 |
|---|---|---|
| `products / hotspots / ideas / resources / articles / videos / services` | 集合数组（JSON） | 后台 CRUD、ingest |
| `profile` | 单例对象 | 后台 |
| `users` | 管理员账号（PBKDF2） | 后台 |
| `logs` | 操作/采集日志数组（尾部追加，上限 500） | 全部写端 |
| `sys:seen:{collection}` | 指纹集合（判重） | ingest |
| `sys:pipeline:{name}:lastRun` | 管道最近运行摘要（Dashboard 用） | ingest |

## 10.2 环境变量

| 位置 | 变量 | 用途 |
|---|---|---|
| Cloudflare（wrangler vars） | `JWT_SECRET` | admin JWT 签名 |
| Cloudflare | `INGEST_TOKEN` | 自动化写入凭据 |
| GitHub Secrets | `SITE_URL` / `INGEST_TOKEN` / `LLM_BASE_URL` / `LLM_API_KEY` / `LLM_MODEL` | 采集管道 |
| automation/.env（本地调试） | 同上 + 源开关 | 单管道 dry-run |

---

# §11 构建与部署流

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
- `npm run check`（tsc）+ `npm run build` + 路由走查 = 验收门槛。

---

# §12 可扩展性验证（改需求时的最小改动面）

| 场景 | 需要动的文件 |
|---|---|
| **新增内容模块**（如「AI 案例」） | 7 个：`types/content.ts` + `constants/collections.ts` + `lib/endpoints.ts` + `functions/handlers/collections.ts`(注册) + `admin/config/collections/cases.ts` + `components/cards/CaseCard.tsx` + `pages/CasesPage.tsx`(注册路由)。**看板骨架/后台框架零改动** |
| 新增一个数据源（如「知乎热榜」） | 3 步：新建 `adapters/xxx.ts` → `config/sources.ts` 注册 →（必要时）pipeline 加一行 |
| 新增自媒体平台（如「视频号」） | 2 处：`site.config.ts` 平台矩阵加一项 + （可选）adapters 加 RSSHub 源；PlatformCards 自动渲染 |
| 后台某集合加字段 | 2 处：`types` + `admin/config/collections/{c}.ts` 加一行 FieldDef |
| 引流位调整（加新群） | `profile.groups` 后台加一条 → LeadCommunity 自动多一张卡 |
| 换品牌/换微信号/换二维码 | 只改 `site.config.ts` + 替换 public/img 两张二维码 |

> 以上每一条都对应 §1 的原则，改需求不伤筋动骨。
