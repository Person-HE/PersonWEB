# 「阿维」个人 IP 站 · 完整实现设计书 v3.0

> 前置阅读：REDESIGN.md（痛点调研与模块定位）。本文件是实施依据：UI 每个界面逐区块定义、每个数据类型逐字段定义、业务规则。
> 工程架构（文件级架构 / 系统架构图 / 自动化采集子系统）唯一权威文档：**docs/ARCHITECTURE.md**。
> 状态：原型已获用户确认；按 0 章 + 0B 章修订意见实施。

---

# 0 · v2.1 修订记录（用户 4 条反馈的落实）

| # | 反馈 | 落实 |
|---|---|---|
| 1 | 详情页描述内容要 MD 文档、支持富文本 | 新增 `MdView` 组件（0.1）；所有详情正文类字段统一 Markdown |
| 2 | 模块列表页不要列表、要可搜索筛选、创新展示 | 四个模块列表页统一重构为「实验看板」模式（0.2）：终端搜索条 + 筛选 chips + **Masonry 瀑布流** + hover 快捷操作条 |
| 3 | 内容矩阵不只公众号+抖音，其他平台要有主页链接和二维码 | Media 页重构（0.3）：顶部「平台主页卡区」（每平台二维码+账号+去主页）+ 混合内容流（文章桥页卡 + 各平台作品卡） |
| 4 | 引流加免费答疑咨询 + 私域双群 | 新增 `LeadCommunity` 组件与 `profile.groups`（0.4）：前沿资料分享群 + AI 交流群；WeChatModal 备注场景扩展 |

## 0.1 Markdown 富文本（MdView）

- 适用字段：hotspot.content / product.story+features / idea.steps 等 / resource.usage+example / service.details / article.excerpt —— 全部为 **Markdown 源文**，后台编辑与前台渲染一致。
- 实现：手写轻量渲染器 `components/ui/MdView.tsx`（约 120 行，不引第三方库），支持：h2/h3、**粗体** *斜体*、无序/有序列表、引用块、行内代码、代码块、表格、图片、链接、分割线。XSS 安全：纯文本解析+受控标签输出。
- 渲染样式：文章排版（max-w-3xl；标题下加 mono 编号线；代码块=CopyBlock 风格；表格纸底条纹；引用=墨线引言）。
- 后台：编辑框为 textarea（md 源文）+ 底部「格式速查」提示；后续可升级实时预览。

## 0.2 「实验看板」列表模式（products / hot / ideas / resources 四页统一骨架）

**取代全部行列表/普通网格。** 每页结构：

1. 页头（编号 + 大标 + 副文）
2. **搜索终端条**：`⌕ 输入关键词，实时过滤…`（mono 大输入框，聚焦绿色边框；对 title/summary/pain/tags/why 做包含匹配；清空按钮）
3. **筛选 chips 行**（模块自定义维度，见下）+ 右侧结果计数 `N / 200 条 · 按热门`
4. **Masonry 瀑布流**（CSS columns，3列/平板2列/手机1列）：
   - 卡片三变体：`普通卡`、`大卡 featured`（含截图或提示词预览，占满列宽）、`窄卡`
   - 手账贴纸感：卡片默认交替微旋转 ±0.5°，hover 转正 + 上浮
   - **底部快捷操作条**：hover 时从底部滑入（直达 ↗ / 一键复制 / 领取 / 详情 →），移动端常显
   - 每卡保留：编号、状态徽章、效果条
5. **空结果状态**：EMPTY 卡「换个关键词试试」+ 一键清除筛选
6. 页尾模块专属引导（资料库→进群领全部资料；灵感库→关注上新；产品→微信定制；热点→订阅周报）

**筛选维度（每模块）**：

| 模块 | chips | 特色 |
|---|---|---|
| 产品 | 分类 + 状态 | 顶部「试玩台」：1-2 张 featured 大卡带大截图+在线体验按钮，置顶于瀑布流外 |
| 热点 | 类型（news/ops）+ 热度 | news 卡=🔥+why+来源；ops 卡=难度+「N 步搞定」；按周分组小标 |
| 灵感 | 人群 + 任务类型 | featured 大卡内嵌提示词预览（MiniCopyBlock）；卡=痛点+效果 |
| 资料 | 五分类 + 定价 + 访问性 | 卡面直出快捷操作（复制/直达/领取不进详情也能用） |

搜索为纯前端过滤（集合量级 <500 条，无需后端）；URL 同步 `?q=&aud=&t=` 可分享。

## 0.3 Media 内容矩阵重构

```
1. 页头 + 副文
2. 平台主页卡区（grid 4-7 卡，横向可滚）：
   每卡 = 平台图标 + 账号名 + 二维码小图 + 「去主页 ↗」 + 本站收录 N 条
   覆盖：公众号 / 抖音 / 小红书 / 快手 / B站 / GitHub / 博客
3. Tab：全部 | 公众号文章 | 抖音 | 小红书 | 快手 | B站
4. 混合内容流（搜索 + Masonry）：
   - 文章卡 = 桥页入口（日期+标题+摘要+「先看导读 →」）
   - 视频卡 = 封面 16:9 + 平台角标 + 标题 + 外跳原作品
   - 统一编号 ART-xxx / VID-xxx
5. 底部 LeadCommunity（双群引流）
```

videos.platform 扩展 bilibili（原有）；每条作品/文章可关联 platform。

## 0.4 社群引流（免费答疑 + 双群）

- **profile.groups**（新增字段）：
  - `{name:"前沿资料分享群", desc:"每周整理的资料/工具/提示词，第一时间发群里", perks:string[], qrUrl, scene:"group-res"}`
  - `{name:"AI 交流群", desc:"免费答疑 · 实操经验交流 · 不定时直播拆解", perks:string[], qrUrl, scene:"group-chat"}`
- **LeadCommunity 组件**（双群横排卡，注记黄底）：每卡 = 群名 + desc + 权益勾选清单 + 「加微信拉群」→ add 模态（自动备注场景）。
- **投放位置**：Home 大引流区下方、Media 页底、About、Services 页底；详情页 LeadCommunity 保持不变（不叠加，避免 CTA 过载）。
- **wechatScenes 扩展**：`qa 答疑咨询` / `group-res 进资料群` / `group-chat 进交流群`。
- **add 模态升级**：备注文案区带 3 个场景 chips（答疑 / 资料群 / 交流群），点击切换备注文案，用户不用回退改口。

---

# 0B · v3.0 修订记录（原型确认后的定稿修订）

| # | 决定 | 落实 |
|---|---|---|
| 1 | **废除《AI 上手手册》口令领取**，全站引流钩子统一为「免费答疑咨询 + 私域双群」 | claim 模态/口令机制整体删除；LeadCommunity 全部替换为 LeadCommunity（答疑卡 + 双群卡）；资料包改为「进群领取」 |
| 2 | Navbar 右上角 CTA 改「咨询」 | 主按钮「免费咨询」→ add 模态（备注场景：答疑） |
| 3 | **AI热点 / AI灵感 / 资料库 / 内容矩阵 走自动化采集**，人工 CRUD 与自动采集双通道并存 | 新增 `automation/` 子工程 + ingest API + 后台「采集审核」页（ReviewPage）；范围与数据源矩阵见 ARCHITECTURE.md §7 |
| 4 | 代码文件架构细化到每个文件，要求高内聚低耦合 | 新增 **docs/ARCHITECTURE.md**（唯一权威）：完整文件树逐文件职责、系统架构图、分层依赖规则、四大子系统（UI 前端 / Functions API / 后台管理 / 自动化脚本） |

## 0B.1 数据模型增量（v3.0）

- 通用字段：`published(bool)` → **`status("draft" | "published")` + `source("manual" | "auto")`**（前台只渲染 status=published）。
- 删除字段：profile.handbook；product.claimRequired / claimCode；resource.claimRequired / claimCode。
- 新增字段：profile.qa（答疑卡配置）；article.platform（`official` 公众号 / `blog` 博客）。
- Product / Resource 无 downloadUrl 时，资料按钮 = 「进群领取」（add 模态 scene=group-res，资料包在群内发放）。

## 0B.2 自动化总原则

- **自动 ≠ 直接发布**：外部源采集一律落 `status=draft` → 后台审核 → 人工发布（保证「亲测有效」人设不塌）。
- 例外（阿维自有内容，低风险可全自动发布）：博客 RSS、B站投稿、GitHub 仓库动态 → `status=published` 直进。
- 公众号文章：RSS 桥可用则半自动（落草稿），不可用则手动录入（后台仅 3 个必填字段：标题/链接/摘要）。
- **人工 CRUD 能力完整保留**：任何条目都能在后台手动增删改；自动化只新增「草稿」这一条来源，不覆盖人工数据。

---

# Part 1 · 总体架构

## 1.1 技术选型（重写后保留/清除清单）

| 保留 | 用途 |
|---|---|
| React 18 + TypeScript + Vite 6 | 前端框架与构建 |
| Tailwind CSS 3 | 样式系统（新增设计 token） |
| react-router-dom 7 | SPA 路由 |
| zustand 5 | 数据/登录态 store |
| GSAP 3 | 入场/滚动动效（保留现有 useGsap hooks） |
| lucide-react | 图标 |
| Cloudflare Pages + Functions | 托管 + API |
| Workers KV | 数据存储（集合式 JSON） |
| functions/_helper.ts | KV 集合读写 / JWT(HMAC) / PBKDF2 密码 / CRUD 工厂 / 日志 —— 基础设施，原样保留 |

| 清除（依赖+代码） | 原因 |
|---|---|
| three、@react-three/* | 旧首页 3D，新设计不需要 |
| express / cors / helmet / morgan / express-rate-limit | 旧 Express 残留，Functions 已替代 |
| playwright、bcryptjs、jsonwebtoken | 未使用 |
| functions/_live.ts、api/github、api/blog、api/quote、api/portfolio、api/tools、api/resources、api/cron.ts | 旧数据结构/旧同步机制，被新集合替代 |
| src/store/useLiveStore.ts、src/lib/resourceLink.ts | 同上 |

## 1.2 目录结构（概览）

> **完整到每一个文件的架构书 → `docs/ARCHITECTURE.md`**（唯一权威：文件树逐文件职责、系统架构图、分层依赖规则、四大子系统与自动化采集）。下方为前端 + Functions 概览：

```
src/
  main.tsx                    # 入口
  App.tsx                     # 路由表 + 全局布局
  index.css                   # 设计系统：token + 组件类
  config/site.config.ts       # 站点常量（导航、品牌、外链）
  constants/index.ts          # 枚举元数据：分类、人群、任务类型、服务类型
  types/index.ts              # 全部数据类型（Part 3）
  lib/api.ts                  # API client（集合 CRUD + profile）
  lib/utils.ts                # cn()、日期格式化、复制到剪贴板
  store/useDataStore.ts       # 前台数据（API 优先 → 静态 JSON 兜底）
  store/useAuthStore.ts       # 后台 JWT 登录态
  hooks/useGsap.ts            # useElasticEnter / useScrollReveal（保留）
  components/
    layout/Navbar.tsx  Footer.tsx
    feedback/WeChatModal.tsx  EmptyState.tsx  BackToTop.tsx
    seo/Seo.tsx
    ui/SectionTitle.tsx  Badge.tsx  CopyBlock.tsx  MarqueeStrip.tsx
    media/SmartMedia.tsx      # 图片/视频智能渲染（保留逻辑）
    cards/ProductCard.tsx  HotNewsRow.tsx  HotOpsCard.tsx
        IdeaCard.tsx  ResourceCard.tsx  ArticleRow.tsx
        VideoCard.tsx  ServiceCard.tsx  LeadCommunity.tsx
  pages/
    Home.tsx
    Products.tsx  ProductDetail.tsx
    HotList.tsx   HotDetail.tsx
    Ideas.tsx     IdeaDetail.tsx
    Resources.tsx ResourceDetail.tsx
    Media.tsx     ArticleBridge.tsx
    Services.tsx  ServiceDetail.tsx
    About.tsx
    admin/（见 Part 6）
functions/
  _helper.ts
  api/auth/{login,logout,me,change-password}.ts
  api/profile.ts  api/logs.ts  api/seed.ts  api/setup.ts  api/health.ts
  api/products/[[path]].ts  api/hotspots/[[path]].ts  api/ideas/[[path]].ts
  api/resources/[[path]].ts  api/articles/[[path]].ts
  api/videos/[[path]].ts    api/services/[[path]].ts
public/
  data/seed-profile.json  seed-products.json  seed-hotspots.json
      seed-ideas.json  seed-resources.json  seed-articles.json
      seed-videos.json  seed-services.json        # 静态兜底 + 首次种子
  qrcode-wechat.jpg  qrcode-official.jpg       # 二维码（复用现有图）
  robots.txt  sitemap.xml
```

## 1.3 路由表（完整）

| 路由 | 页面 | 说明 |
|---|---|---|
| `/` | Home | 首页 |
| `/products` · `/products/:slug` | Products · ProductDetail | 产品列表/详情 |
| `/hot` | → Navigate `/hot/news` | 热点入口重定向 |
| `/hot/:type` | HotList | type ∈ news / ops |
| `/hot/:type/:slug` | HotDetail | 热点详情 |
| `/ideas` · `/ideas/:slug` | Ideas · IdeaDetail | 灵感库 |
| `/resources` · `/resources/:slug` | Resources · ResourceDetail | 资料库 |
| `/media` · `/media/a/:slug` | Media · ArticleBridge | 内容矩阵/文章桥页 |
| `/services` · `/services/:id` | Services · ServiceDetail | 服务 |
| `/about` | About | 关于 |
| `/admin/login` · `/admin/*` | 后台 | Part 6 |
| `*` | Navigate `/` | 兜底 |

**数据流**：页面 mount → useDataStore.load() → GET `/api/<collection>`（KV 实时）→ 失败/非数组 → GET `/data/seed-<collection>.json` 兜底 → 均无 → 整块隐藏（EmptyState 或不渲染）。后台保存后调用 reload() 立即生效。

## 1.4 SEO 机制

- `<Seo title description path jsonLd />` 组件：设置 `document.title`、`meta description/keywords`、canonical、OG 标签、注入 JSON-LD script。
- JSON-LD 类型：Person（首页/关于）、Article（hot/ideas/resources 详情）、FAQPage（services 详情）、BreadcrumbList（全部详情页）、WebSite（首页）。
- `robots.txt` + `sitemap.xml`（静态文件，含全部列表路由；详情路由在后台 Profile 页提供「导出 sitemap」生成文本，复制进 sitemap.xml）。
- 关键词矩阵：

| 词类 | 例 | 落地页 |
|---|---|---|
| 场景词 | AI写周报 / AI做PPT / AI整理会议纪要 | /ideas/:slug |
| 资源词 | XX提示词 / XX开源项目 / XX工具官网 | /resources/:slug |
| 热点词 | 当月热点事件名 | /hot/* |
| 桥接词 | 公众号文章原标题 | /media/a/:slug |
| 品牌词 | 阿维 / 阿维AI实验室 | / · /about |

---

# Part 2 · UI 设计系统「AI 实验手账」

## 2.1 设计概念

阿维每天公开做 AI 实验 → 网站是**他的公开实验记录本**：纸感白底、编号卡片、状态徽章（已验证/亲测有效）、可复制的提示词终端块。亲和、可信、零 AI 味。

## 2.2 设计 Token（写入 index.css :root + tailwind.config 扩展）

```css
:root {
  /* 底与面板 */
  --paper: #FAF8F3;        /* 页面底：暖纸白 */
  --panel: #FFFFFF;        /* 卡片面板 */
  --panel-warm: #F5F1E8;   /* 次级面板（黄纸感） */
  /* 墨色 */
  --ink: #17150F;          /* 主文字：暖墨黑 */
  --ink-soft: #57534E;     /* 次级文字 */
  --ink-mute: #A8A29E;     /* 弱文字/占位 */
  /* 功能色 */
  --lab: #0E9F6E;          /* 实验绿：已验证/在线/成功 */
  --lab-deep: #0B7A56;
  --flare: #FF6B2C;        /* 高亮橙：CTA/热度/价格 */
  --note: #FFE9A8;         /* 注记黄：高亮框底色 */
  --note-line: #F2D57E;
  /* 边框 */
  --line: #E7E0D5;         /* 常规边框 */
  --line-strong: #17150F;  /* 重边框（编号卡顶边） */
  /* 终端块 */
  --term-bg: #1C1917;      /* 提示词块底 */
  --term-ok: #4ADE80;      /* 终端成功绿 */
}
```

- 字体：`Noto Sans SC`（400/500/700/900）正文与标题；`JetBrains Mono`（400/700）编号/标签/日期/提示词。
- 圆角：卡片 12px、按钮 8px、徽章 4px。边框统一 1.5px。
- 阴影：仅 hover 抬升 `0 6px 0 0 rgba(23,21,15,.08)`（硬阴影，贴纸感）。
- 布局容器：`max-w-6xl mx-auto px-4 sm:px-6`；文章正文列 `max-w-3xl`。

## 2.3 核心组件规范

**编号徽章（Badge）**：mono 11px、大写、1px 边框；变体：分类（默认墨）、已验证（绿底白字）、热门（橙底白字）、新（注记黄底墨字）、状态（绿=在线可玩 / 灰=维护中 / 白=已下线）。

**SectionTitle（区块标题）**：`EXP-003 · 灵感墙`（mono 小字）→ 中文大标（Noto 900, 28-36px）→ 英文注（mono, mute）。左对齐，右侧可带「查看全部 →」链接。

**CopyBlock（提示词终端块）**：深色块（--term-bg），顶部栏：`● 提示词 · 点击复制`（mono 绿点）+ 主体白字 mono 13px 保留换行 + 右上复制按钮（点击→按钮变「已复制 ✓」2s）。全站复用（灵感 prompt、资料 copyText、周报 tryIt）。

**卡片通用**：白底 + --line 边框 + 顶部 3px 墨色条（编号卡顶边）；hover 抬升 2px + 边框变墨色；整个卡片可点（除内部按钮 stopPropagation）。

**按钮**：主=橙底白字；次=墨边白底墨字；ghost=无框下划线箭头链接「查看全部 →」。

**MarqueeStrip**：纸底黑字滚动条（profile.values + 固定口号），细分隔线 `✦`。

**WeChatModal**：见 2.4。

**EmptyState**：虚线框卡片 + mono 编号 `EMPTY-01` + 一句话 + CTA（如"内容整理中，先去灵感库看看"）。

**SmartMedia**：图片懒加载+占位底色；视频链接自动识别抖音/B站，渲染为「跳转观看」图卡。（沿用现有实现。）

## 2.4 WeChatModal（引流核心组件）

Provider 挂 App 根部；`useWechatModal().open({ mode, title, scene })`。**v3.0：claim 模式（口令领取）已废除**——答疑 / 进群 / 领资料统一走 add 模态 + 场景备注。

| mode | 场景 | 内容 |
|---|---|---|
| add | 加微信（默认） | 个人二维码 + 微信号（点击复制）+ 备注文案（siteConfig.wechatScenes[scene]，默认 qa）+ 备注场景 chips（💬答疑 / 📗资料群 / 📘交流群 / 🛠服务咨询，点击即换备注文案） |
| follow | 关注公众号 | 公众号二维码 + 公众号名 + 更新频率说明 |

统一交互：遮罩点击/ESC 关闭；打开时 body 锁滚动；focus 二维码区域（无障碍）。

## 2.5 全站常驻引流位（v3.0 定稿：免费答疑 + 双群，无手册）

1. **Navbar 右侧**：主按钮「免费咨询」→ open(add, qa)。
2. **Footer**：「免费答疑 · 进群」引导卡：个人微信二维码 + 备注「答疑」+ 双群入口。
3. **详情页尾部**：`<LeadCommunity />` 统一组件 —— 免费答疑卡（QA）+ 双群卡（前沿资料群 / AI 交流群）；产品/资料详情的「领取」按钮 = 进群领取（add, group-res）。
4. **提示词复制后**：不出弹窗（不打扰），由详情页尾部 LeadCommunity 承接。

---

# Part 3 · 数据类型完整定义（逐字段）

> 约定：所有集合条目通用字段 `id`(string，URL 标识，必填) `status`(`draft | published`，前台只读 published) `source`(`manual | auto`，标记人工录入或脚本采集) `order`(number，后台排序) `createdAt`/`updatedAt`(ISO 日期)。下表只列业务字段。「渲染位」指该字段出现在哪个 UI 位置。

## 3.1 Profile（单例，存 KV `profile`，同时 seed-profile.json 兜底）

| 字段 | 类型 | 必填 | 解释 | 渲染位 |
|---|---|---|---|---|
| name | string | ✓ | IP 名「阿维」。全站 <title> 后缀、页脚版权 | Navbar logo、Hero、About |
| brand | string | ✓ | 自媒体品牌「阿维AI实验室」。与各平台账号名一致，强调"站内=公众号=同一个我" | 内容矩阵页头、Footer |
| title | string | ✓ | 一句话定位「教普通人把AI真正用起来」。网站存在的理由 | Hero H1、About、SEO |
| slogan | string | ✓ | 信任主张「每个方法都亲测跑通，拒绝画饼」 | Hero 副标、Marquee |
| avatar | url | ✓ | 头像图 | Hero 右卡、About、桥页作者栏 |
| identity | string | ✓ | 身份行「AI 实践者 · 全栈开发者 · 大三」 | Hero eyebrow、About、JSON-LD jobTitle |
| location | string | ✗ | 坐标「中国 · 在线服务全国」 | About |
| stats | {label,value}[] | ✓ | 数字背书：[{value:"12+",label:"在线产品可玩"},{value:"200+",label:"份免费资料"},{value:"1w+",label:"公众号读者"}]。后台可改，不硬编码 | Hero 三连数字、About |
| values | string[] | ✓ | 原则标签：["只发亲测有效的","资料全部免费领","拒绝画饼和套壳"] | MarqueeStrip、About |
| focus | string[] | ✓ | 内容方向 4 条：["AI 提效场景","AI 热点解读","提示词与工具","AI 副业路径"] | About「我在做什么」 |
| timeline | {year,event}[] | ✗ | 成长时间线（信任积累） | About |
| groups | object[] | ✓ | 私域双群：[{name:"前沿资料分享群", desc:"每周整理的资料/工具/提示词，第一时间发群里", perks:string[], memberCount, scene:"group-res"}, {name:"AI 交流群", desc:"免费答疑 · 实操经验交流 · 不定时直播拆解", perks, memberCount, scene:"group-chat"}]。**全站引流钩子** | Home 大引流区、Media/About/Services 页底 LeadCommunity |
| qa | object | ✓ | 免费答疑卡配置：{title:"免费 AI 答疑咨询", desc, perks:string[]} | LeadCommunity 答疑卡、Navbar CTA、Footer |
| wechatId | string | ✓ | 个人微信号 | add 模态 |
| wechatQrUrl | url | ✓ | 个人微信二维码 | add 模态、About |
| officialQrUrl | url | ✓ | 公众号二维码 | follow 模态、Footer、About |
| socials | object | ✓ | {official:"阿维AI实验室", douyin, xiaohongshu, kuaishou, bilibili, github, blog}（url 或账号名） | Media 平台矩阵、Footer、About |

## 3.2 Product（KV 集合 `products`）—— 产品/作品

> 诉求：看到效果 / 直接跳转 / 直接下载。

| 字段 | 类型 | 必填 | 解释 | 渲染位 |
|---|---|---|---|---|
| slug | string | ✓ | URL 标识（英文短横线） | /products/:slug |
| name | string | ✓ | 产品名 | 卡片标题、详情 H1 |
| tagline | string | ✓ | 一句话卖点 | 卡片副标、meta description |
| category | enum | ✓ | `自研产品/开源项目/小工具/在线Demo` | 卡片徽章、列表筛选 |
| status | enum | ✓ | `在线可玩/维护中/已下线` | 状态徽章（绿/灰/白）——防用户踩空 |
| cover | url | ✓ | 封面图 16:10 | 卡片图、详情 hero |
| screenshots | url[] | ✗ | 效果截图画廊 | 详情画廊（点击放大） |
| demoUrl | url | ✗ | 在线体验直链 | 卡片「在线体验」钮、详情 hero 钮 |
| repoUrl | url | ✗ | 代码仓库 | 详情「查看源码」ghost 链接（信任） |
| downloadUrl | url | ✗ | 资料直链。**填了→点击直接下载；没填→按钮变「进群领取」**（add 模态 scene=group-res，资料包在群内发放） | 卡片/详情「获取资料」 |
| features | string[] | ✗ | 功能亮点 3-5 条 | 详情清单（✓ 样式） |
| metrics | {label,value}[] | ✗ | 量化效果：[{label:"写一份周报",value:"45min→10min"}] | 详情数据条（橙色大数字） |
| techStack | string[] | ✗ | 技术栈 mono 小标签 | 详情、卡片 hover |
| story | text | ✗ | 为什么做它（1-2 段第一人称） | 详情「开发者说」灰底引言块 |
| relatedIdeaId | string | ✗ | 关联灵感 slug | 详情尾部「这个产品解决的场景 →」 |
| videoUrl | url | ✗ | 演示视频（平台链接） | 详情视频卡 |
| tags | string[] | ✗ | 标签 | 详情、（低优先）筛选 |
| isFeatured | bool | ✗ | 首页精选位 | Home |
| published / order | 通用 | ✓ | 上架/排序 | — |

## 3.3 Hotspot（KV 集合 `hotspots`）—— AI 热点（细分两类）

| 字段 | 类型 | 必填 | 解释 | 渲染位 |
|---|---|---|---|---|
| slug | string | ✓ | URL 标识 | /hot/:type/:slug |
| type | enum | ✓ | `news`（AI圈热点新闻）/ `ops`（火的AI操作玩法）——用户诉求原话的两半 | 双 Tab 数据源 |
| title | string | ✓ | 标题。news 偏信息；ops 偏教程感（"3 步用 AI 批量做小红书封面"） | 行标题/卡标题 |
| summary | string | ✓ | 一句话摘要 | 列表行、meta description |
| why | string | ✓ | **为什么值得关注**（回应"怕掉队"焦虑，也逼编辑说人话） | 列表行副文、详情开头 |
| content | text(md) | ✓ | 正文。news=事实+阿维观点；ops=步骤化教程 | 详情正文 |
| sourceName | string | news✓ | 来源媒体名 | 列表行右侧 mono、详情来源行 |
| sourceUrl | url | news✓ | 原文链接 | 「查看原报道」 |
| heat | 1-5 | ✓ | 热度（后台拍脑袋给，用于排序+火苗徽章） | 列表 🔥×N mono |
| tryIt | text | ops✓ | 「跟着做」最小实验步骤 | 详情黄色高亮框 + CopyBlock |
| difficulty | enum | ops✗ | `零基础/进阶` | ops 卡徽章 |
| relatedResourceIds | string[] | ✗ | 关联资料（资源库 slug 数组） | 详情尾部「马上用起来」资源卡 → 流量互导 |
| cover | url | ✗ | 配图 | 详情头图、（news 不强制配图） |
| tags | string[] | ✗ | 标签 | 详情 |
| publishedAt | date | ✓ | 发布日期（时效展示+按周分组） | 列表 mono 日期 |
| isFeatured | bool | ✗ | 首页速递位 | Home 热点条 |
| published / order | 通用 | ✓ | — | — |

## 3.4 Idea（KV 集合 `ideas`）—— 灵感库（核心流量引擎）

| 字段 | 类型 | 必填 | 解释 | 渲染位 |
|---|---|---|---|---|
| slug | string | ✓ | URL 标识 | /ideas/:slug |
| title | string | ✓ | 场景标题带承诺：「用 AI 写周报：45 分钟 → 10 分钟」 | 卡片、详情 H1、SEO title |
| audience | enum | ✓ | `打工人/学生/自媒体人/宝妈/实体店主/开发者`——**筛选维度1**（按"我是谁"找） | 卡片徽章、筛选 chips |
| taskType | enum | ✓ | `写作/办公/设计/视频/数据/编程/学习/副业`——**筛选维度2**（按"要干什么"找） | 卡片徽章、筛选 chips |
| pain | string | ✓ | 痛点场景描述：「每周五下午，对着空白周报文档发呆」 | 卡片副文、详情第一段（对号入座） |
| solution | string | ✓ | AI 方案一句话 | 卡片 hover、详情第二段 |
| steps | string[] | ✓ | 3-5 步可执行步骤（每步一个动作） | 详情勾选清单（核心内容） |
| prompt | text | ✓✓ | **完整示例提示词，可一键复制**——全站最强转化钩子（复制=价值感知） | 详情 CopyBlock |
| effect | string | ✓ | 效果/省时数字：「每天省 40 分钟」 | 卡片橙字、详情数据条 |
| difficulty | enum | ✓ | `零基础/进阶` | 徽章 |
| toolIds | string[] | ✗ | 用到的资源库条目 | 详情「用到的工具」卡 → /resources 流量互导 |
| articleUrl | url | ✗ | 对应公众号文章 | 详情「深度阅读 → 公众号」 |
| videoUrl | url | ✗ | 对应视频作品 | 详情「看视频演示」 |
| cover | url | ✗ | 配图 | 卡片（可选，无图用编号纹理底） |
| tags | string[] | ✗ | 标签 | 详情 |
| isFeatured | bool | ✗ | 首页灵感墙位 | Home |
| published / order | 通用 | ✓ | — | — |

## 3.5 Resource（KV 集合 `resources`）—— AI 资料库（打破信息差）

> 五分类：`prompt 提示词` / `skill Skills` / `agent 智能体` / `tool 工具·网站` / `opensource 开源项目`（合并旧"工具导航"，对应用户诉求原话）。

| 字段 | 类型 | 必填 | 解释 | 渲染位 |
|---|---|---|---|---|
| slug | string | ✓ | URL 标识 | /resources/:slug |
| category | enum | ✓ | 五分类 | Tab 徽章、卡片角标 |
| title | string | ✓ | 名称 | 卡片、详情 H1 |
| description | string | ✓ | 一句话：是干什么的 | 卡片、详情首段 |
| effect | string | ✓ | 能达到什么效果（信息差钩子：「多数人不知道 Claude 能自动读表」） | 卡片橙字、详情 |
| why | string | ✗ | 为什么大多数人不知道它 / 为什么值得收藏（点题"打破信息差"） | 详情开头注记黄框 |
| linkUrl | url | tool/agent/opensource✓ | 在线直达（官网/GitHub） | 卡片「直达」外链钮 |
| copyText | text | prompt/skill✓ | 可复制主体：提示词全文 / Skill 安装命令 | 详情 CopyBlock |
| downloadUrl | url | ✗ | 资料直链（可选，公开资料直接下载） | 「直接下载」 |
| fileList | string[] | ✗ | 资料包内容清单（提升领取意愿） | 卡片 hover 提示、进群领取弹窗 |

> 无 downloadUrl 的资料包 → 按钮「进群免费领」（add 模态 scene=group-res），fileList 在弹窗中展示。
| pricing | enum | tool✗ | `免费/部分免费/付费` | 徽章 |
| accessType | enum | tool✗ | `国内可用/需中转/需翻墙`（真实刚需信息） | 徽章 |
| usage | string[] | ✗ | 3 步内怎么用 | 详情步骤 |
| example | text | ✗ | 效果示例：输入→输出 | 详情示例块 |
| screenshots | url[] | ✗ | 效果截图 | 详情画廊 |
| videoUrl | url | ✗ | 演示视频 | 详情 |
| tags | string[] | ✗ | 标签 | 详情、卡片 |
| isHot | bool | ✗ | 热门徽章+默认排序权重 | 卡片 |
| published / order | 通用 | ✓ | — | — |
| updatedAt | date | ✓ | 更新时间（策展活跃度：列表显示"更新于 x 天前"） | 卡片 mono |

## 3.6 Article（KV 集合 `articles`）—— 公众号文章桥页

| 字段 | 类型 | 必填 | 解释 | 渲染位 |
|---|---|---|---|---|
| slug | string | ✓ | URL 标识 | /media/a/:slug |
| title | string | ✓ | 文章标题（可直接用公众号原标题，桥页做 SEO 承载） | 行标题、桥页 H1 |
| cover | url | ✗ | 头图 | 桥页头图 |
| summary | string | ✓ | 一句话摘要 | 列表行、meta description |
| excerpt | text | ✓✓ | **前 2-3 段正文**。桥页核心：①搜索引擎收录正文 ②读者读到一半被引导去公众号 | 桥页正文（末尾渐隐遮罩） |
| platform | enum | ✓ | `official`（公众号）/ `blog`（个人博客）——**内容矩阵自动化采集的目标标记** | 卡片角标、桥页逻辑开关 |
| url | url | ✓ | 原文链接（official=公众号文章链接；blog=博客文章链接） | 「去公众号阅读全文」/「去博客阅读」主按钮 |

> blog 类型不建桥页（博客本身可被搜索引擎收录），列表与桥页出口直接外链；official 类型走桥页。
| keywords | string[] | ✗ | SEO 关键词 | meta keywords |
| publishDate | date | ✓ | 发布日期 | 列表 mono 日期 |
| relatedIdeaId / relatedResourceId | string | ✗ | 站内互链 | 桥页尾部「站内还能看」 |
| published / order | 通用 | ✓ | — | — |

## 3.7 Video（KV 集合 `videos`）—— 短视频作品索引

| 字段 | 类型 | 必填 | 解释 | 渲染位 |
|---|---|---|---|---|
| platform | enum | ✓ | `douyin/xiaohongshu/kuaishou/bilibili` | 卡片平台角标、筛选 chips |
| title | string | ✓ | 作品标题 | 卡片 |
| cover | url | ✓ | 封面截图 16:9 | 卡片图 |
| desc | string | ✗ | 一句简介 | 卡片副文 |
| url | url | ✓ | 原作品链接 | 卡片点击整卡跳转（新窗） |
| topic | string | ✗ | 主题标签 | 卡片角标 |
| publishedAt | date | ✗ | 时间 | 卡片 mono |
| published / order | 通用 | ✓ | — | — |

## 3.8 Service（KV 集合 `services`）—— 变现承接

> 精简为 5 类：`tool-config 工具配置 / ai-output AI成品代做 / custom 定制开发 / automation AI自动化 / enterprise 企业AI落地`（删掉与产品重复的"自研产品/付费版"两类——产品去 /products 承载）。

| 字段 | 类型 | 必填 | 解释 | 渲染位 |
|---|---|---|---|---|
| type | enum | ✓ | 五类 | 卡片类型徽章、列表分组 |
| name | string | ✓ | 服务名 | 卡片、详情 H1 |
| tagline | string | ✓ | 一句话（「你不用折腾，我来搞定」） | 卡片副标 |
| pain | string | ✓ | 针对痛点（「买了一堆账号不会用」） | 卡片引文、详情开头 |
| priceRange | string | ✓ | 区间「9.9-99 元」（明码标价降低咨询门槛） | 卡片橙字 |
| skus | {name,price,desc}[] | ✗ | 档位表 | 详情定价卡三列 |
| scene | string | ✗ | 适合谁 | 详情 |
| process | string[] | ✗ | 流程步骤 | 详情步骤条 |
| delivery | {method,time,revisions} | ✗ | 交付方式/周期/修改次数 | 详情两栏卡 |
| guarantee | string | ✗ | 保障承诺 | 详情绿色勾选框 |
| cases | {title,background,result}[] | ✗ | 案例（轻量三件套） | 详情案例卡 |
| faqs | {q,a}[] | ✗ | FAQ（富摘要） | 详情手风琴 |
| isFeatured / published / order | 通用 | ✓ | — | — |

---

# Part 4 · 每个界面的详细设计（逐区块）

> 每页标注：数据依赖、区块序列、每区块渲染字段、交互、空状态、移动端规则。

## 4.1 全局框架

**Navbar**（sticky top，纸底 90% 透明 + 底边框）：
- 左：Logo「阿维 · AI实验室」（name + brand，mono 点缀）
- 中（≥lg）：首页 / 产品 / AI热点 / 灵感库 / 资料库 / 内容矩阵 / 服务 / 关于 —— 当前路由橙色下划线
- 右：按钮「免费咨询」→ open(add, qa)；移动端：logo + 汉堡 → 全屏抽屉（导航+CTA+平台图标）
- 交互：滚动 >24px 时加阴影；路由切换自动收起抽屉。

**Footer**（墨黑底反白，与纸面强对比收尾）：
- 列1 品牌：logo + slogan + values
- 列2 站内导航
- 列3 内容矩阵：公众号/抖音/小红书/快手/B站/GitHub/博客 图标+名（socials）
- 列4 答疑/进群引导卡：个人微信二维码 + 备注「答疑」+ 双群入口（add 弹窗）
- 底行：© 阿维 · 备案占位 · 「本站由 React + Cloudflare 构建」

**BackToTop / MarqueeStrip**：沿用；Marquee 只在首页 Hero 下方出现。

## 4.2 Home（`/`）

依赖：profile, hotspots, products, ideas, resources, articles, services。任何一块数据为空→该块隐藏。

| # | 区块 | 展示内容与方式 |
|---|---|---|
| 1 | **Hero**（min-h 85vh，左文右卡） | 左：eyebrow mono「AI 实验手账 · 第 {周数} 期更新中」→ H1 name+title（两行，900 weight，「AI」二字橙色）→ 副标 slogan → stats 三连（橙色 value 大数字+label mono）→ 双 CTA【免费答疑咨询】(add 模态 scene=qa) 【看看 AI 能干嘛 →】(/ideas)。<br>右：两张叠放手账卡（旋转 ±2°）：卡A=最新精选产品（cover+name+「在线体验」）；卡B=最新灵感 prompt 预览（CopyBlock 迷你版+「复制这条提示词」）。首屏即有价值感知 |
| 2 | **MarqueeStrip** | values + slogan 循环滚动 |
| 3 | **热点速递**（isFeatured 4条） | 横向 4 卡：热度火苗 + type 徽章 + title + why + 日期 → /hot/:type/:slug。区块标题右侧「全部热点 →」 |
| 4 | **痛点导航 4 卡**（本站导流核心） | 2×2 网格，每卡= mono 编号 + 痛点问句大字 + 一句回应 + 模块入口：<br>①「不知道 AI 能干嘛？」→ /ideas（灵感库）<br>②「工具太多不会选？」→ /resources（资料库）<br>③「热点太多跟不上？」→ /hot（AI热点）<br>④「想用 AI 搞点副业？」→ /services（服务）<br>文案由 constants 硬编码（导航性质，不走数据） |
| 5 | **精选产品**（isFeatured ≤3） | 卡片网格：cover+status 徽章+name+tagline+【在线体验】【获取资料】 |
| 6 | **灵感墙**（isFeatured 6条） | 卡片网格：EXP 编号+audience/taskType 徽章+title+pain+effect 橙字。标题右「全部灵感 →」 |
| 7 | **资料精选** | 4 列横排（每分类 1 条 isHot）：分类徽章+title+effect+按钮 |
| 8 | **公众号最新**（articles 3条） | 列表行：日期+title+summary+「去公众号阅读 →」；右侧平台矩阵竖排图标（socials → 外链） |
| 9 | **服务条**（isFeatured 4） | 横向 4 卡：type+name+priceRange+「微信咨询」(add 模态带 scene) |
| 10 | **大引流区**（LeadCommunity 大块） | 免费答疑大卡 + 双群卡（前沿资料分享群 / AI 交流群），注记黄底。数据=profile.qa + profile.groups |
| — | Footer | 全局 |

移动端：Hero 右卡移到文字下方横滑；4/5/6 区块全部单列；第7区横向滑动条。

## 4.3 Products（`/products` + `/products/:slug`）

**列表**：
- 页头：SectionTitle「产品与作品」+ 副文「每一个都能点开就用」。
- 筛选行：category chips（全部/自研产品/开源项目/小工具/在线Demo）+ status 计数。
- 卡片网格（3列）：cover（上）→ 编号 PRO-xxx + status 徽章 → name → tagline → 底部双按钮【在线体验(demoUrl)】【获取资料(下载/领取)】。无 demo 时按钮禁用灰态。
- 空状态：EmptyState。

**详情**：
1. Hero（max-w-4xl）：back 链接「← 全部产品」→ cover 大图（圆角+墨边框）→ 下方：name(H1) + tagline + status/techStack 徽章行 → 按钮组【在线体验】【获取资料】【查看源码(ghost)】
2. 效果截图画廊：screenshots 横向滚动大图（点击 Lightbox 放大）
3. 能做什么：features ✓ 勾选清单（两列）
4. 效果数据条：metrics 三列（value 橙色大字）
5. 开发者说：story 灰底引言块（左侧竖线）
6. 领取/下载区：downloadUrl→下载按钮；无直链→「进群领取」（add 模态, group-res）
7. 相关场景：relatedIdeaId 灵感卡 1 张
8. LeadCommunity + 面包屑 JSON-LD

## 4.4 Hot（`/hot/:type` + `/hot/:type/:slug`）

**列表（/hot）**：顶部 Tab 切换器（大号分段控件）：`📰 热点速递 news` ｜ `🔥 热门玩法 ops`（URL 驱动，可直达 /hot/ops）。
- news 视图＝**周报列表**：按 publishedAt 分组「本周 · 第 N 周」；每行：日期(mono) + 🔥heat + title + why（ink-soft）+ 来源右侧。行 hover 底色变暖。行点击进详情。
- ops 视图＝卡片网格：difficulty 徽章 + title + summary + 「3 步搞定」mono 角标。
- 顶部右：「订阅每周盘点 → 关注公众号」小按钮（follow 模态）。

**详情（/hot/:type/:slug）**（max-w-3xl 文章排版）：
1. 面包屑 mono：/hot/news · 2026-11-12 · 🔥4
2. H1 title → why（注记黄框「为什么值得关注」）
3. content 正文（Markdown 简渲染：h2/h3/p/ul/code）
4. ops 专属：tryIt 黄框「跟着做 · 最小实验」+ CopyBlock
5. 来源行：sourceName/sourceUrl「查看原报道 →」
6. 相关资源卡（relatedResourceIds 横滑 2-3 张）
7. LeadCommunity + Article JSON-LD

## 4.5 Ideas（`/ideas` + `/ideas/:slug`）

**列表**：
1. 页头：「不知道 AI 能干嘛？」大标 + 副文「按你的身份找，或按你要干的活找。」
2. 双筛选行：audience chips（打工人/学生/自媒体人/宝妈/实体店主/开发者）+ taskType chips（写作/办公/设计/视频/数据/编程/学习/副业）；单选可取消；URL query 同步（/ideas?aud=打工&t=写作）便于分享/SEO。
3. 卡片网格（3列）：EXP 编号 + difficulty 徽章 + audience/taskType 角标 → title → pain（「你是不是也…」）→ effect 橙色大数字底条。
4. 底部引导：「这些场景每周更新，关注公众号第一时间收到 →」follow 模态。

**详情**：
1. 面包屑 + 徽章行（audience/taskType/difficulty）
2. H1 title → effect 数据条（橙）
3. pain 灰底引言块「你是不是也这样」
4. solution 一段
5. steps 勾选清单（编号复选样式，核心内容）
6. prompt CopyBlock（大块，可复制）
7. toolIds 资源卡横滑「用到的工具/资料」
8. 延伸：articleUrl「深度阅读 → 公众号」/ videoUrl「看视频演示」
9. LeadCommunity + Article JSON-LD

## 4.6 Resources（`/resources` + `/resources/:slug`）

**列表**：
1. 页头：「打破信息差的 AI 资料库」+ 副文「都是我亲测在用的，资料包免费领。」
2. 分类 Tab（5 个，各带 count mono）：全部 / 提示词 / Skills / 智能体 / 工具·网站 / 开源项目；排序 chips：热门/最新。
3. 卡片网格（3列）：category 徽章 + isHot 🔥 + title → description → effect 橙字 → 底部按钮（按类型）：tool/agent/opensource=【直达 ↗】+【详情】；prompt/skill=【复制】+【详情】；资料包=【领取】。
4. updatedAt 显示「更新于 N 天前」（策展活跃信号）。

**详情**：
1. 徽章行（category/pricing/accessType/isHot）
2. H1 + description → why 注记黄框「为什么大多数人不知道它」
3. 主体动作区（大卡）：copyText→CopyBlock / linkUrl→直达按钮 / downloadUrl→下载；无直链→「进群免费领」主按钮（add 模态 group-res，fileList 勾选展示）
4. usage 步骤 + example 示例块（输入→输出对照片）
5. screenshots 画廊
6. 相关灵感（按 tag 匹配 ideas 2 张）
7. LeadCommunity

## 4.7 Media（`/media` + `/media/a/:slug`）

**列表**：页头「阿维 AI 实验室 · 全平台内容」+ 副文「公众号长文看深度，短视频看操作。」
- Tab1 **公众号文章**：报纸式行列表（日期 mono 左对齐列 + title + summary + 「去公众号阅读 →」）。每行点击进桥页（不是直接外跳——先给搜索引擎一个落地页）。
- Tab2 **短视频作品**：platform chips 筛选 + 卡片墙（cover 16:9 + 平台角标 + title + topic）→ 整卡新窗跳原平台。
- 页尾平台矩阵大卡（socials 全部，含 GitHub/博客）。

**桥页（/media/a/:slug）**（搜索引擎主力页）：
1. 面包屑 mono + publishDate
2. H1 title（公众号原标题）→ cover
3. excerpt 正文若干段 → **末尾渐隐遮罩**（白→透明渐变盖住最后半段）
4. 遮罩之上居中 CTA 卡：【去公众号阅读全文】（wechatUrl 新窗）+ 公众号二维码 + 「微信搜「阿维AI实验室」」
5. 站内互链：relatedIdea/relatedResource 两卡
6. LeadCommunity + Article JSON-LD（headline/description/date）

## 4.8 Services（`/services` + `/services/:id`）

**列表**：页头「不想自己折腾？我来帮你」+ 副文「明码标价，微信直达。」
- 5 张横向卡：type 徽章 + name + tagline + pain 引文 + priceRange 橙字 + 【微信咨询】(add 模态 scene=type)。
- 底部一行信任条：guarantee 摘要（「验收不通过不收尾款 · 全程透明报价」）。

**详情**：
1. H1 + tagline + type 徽章 → pain 引文块
2. skus 定价卡三列（name/price 橙大字/desc）
3. process 步骤条（编号圆点连线）
4. delivery + guarantee 两栏卡
5. cases 案例卡（title/background/result 三段式）
6. FAQ 手风琴（FAQPage JSON-LD）
7. 底部大 CTA：【微信咨询】+ 备注文案提示

## 4.9 About（`/about`）

1. Hero：avatar（圆角大图，墨边框）+ name(H1) + identity + title → stats 四列
2. 「我在做什么」：focus 四卡（编号+说明一句）
3. 「为什么可以听我的」：values 清单 + 一段人话解释（不吹牛，承认在学，强调亲测）
4. 成长时间线 timeline（左侧竖线+年份 mono 节点）
5. 全平台矩阵：socials 大卡网格（平台图标+账号名+跳转）
6. 微信卡片：个人二维码 + wechatId（可复制）+ 答疑/进群入口
7. Person JSON-LD（name/jobTitle/sameAs=socials 全部链接）

## 4.10 Admin（`/admin/*`，深色主题沿用现有视觉）

- **登录** `/admin/login`：居中卡，用户名+密码 → POST /api/auth/login → JWT 存 useAuthStore（localStorage）。
- **Layout**：左侧栏：仪表盘 / 内容管理（产品·AI热点·灵感库·资料库·公众号文章·短视频·服务）/ **采集审核（草稿队列）** / 个人画像 / 操作日志 / 修改密码 / 退出。顶栏显示站点名。
- **Dashboard**：统计卡（各集合条数 + **待审核草稿数** + 最近更新时间）+ 最近 10 条操作日志表 + 「采集健康」卡（各管道最近一次运行时间 / 成功失败 / 新增草稿数）。
- **ReviewPage（采集审核）**：status=draft 条目队列，按集合/来源筛选；操作：编辑 → 发布 / 直接发布 / 删除。AI 生成内容必须人工过目后发布。
- **通用 CRUD**（配置驱动，7 个集合共用一个 AdminCrudPage）：
  - 列表：id/slug + titleKey + 分类列 + published 开关 + updatedAt；行操作：编辑/删除/上移/下移（reorder）。
  - 表单模态：FieldDef 驱动（text/textarea/number/select/tags/boolean/url/gallery/arrayOfObjects）。arrayOfObjects 为新增类型：skus/cases/faqs/metrics/steps/process 等数组对象的行编辑器（每行 JSON 键值或子字段输入）。
  - 保存 → PUT/POST → reload 前台数据。
- **Profile 编辑**：分区表单（基础/stats/values/focus/timeline/社交 socials/微信/**答疑 qa/双群 groups**），arrayOfObjects 行编辑。
- **Logs / Password**：沿用现有实现逻辑，样式换新。

---

# Part 5 · 引流闭环总图（v3.0 定稿）

```
公域内容（公众号/抖音/小红书/快手/B站/GitHub/博客 → 站内内容矩阵索引，可搜索可收录）
搜索流量（ideas/resources/hot/桥页 长尾词命中）
        │
        ▼
详情页价值交付（步骤/提示词可复制/资料预览/在线Demo）
        │ 复制提示词 → 页尾 LeadCommunity
        │ 领资料包 → 「进群领取」→ add 模态（备注：进资料群）
        ▼
微信私域（个人微信）──► 免费答疑咨询（信任建立，全程免费）
        │              ► 前沿资料分享群（每周资料留存+上新通知）
        │              ► AI 交流群（免费答疑 · 实操交流 · 直播拆解）
        ▼
公众号沉淀（关注=内容推送触达）＋ 群内每周推送
        │
        ▼
服务转化（9.9 配置 → 99 代做 → 定制/自动化/企业）
```

与 v2.1 差异：删除《AI上手手册》口令领取环节；引流动作统一为「免费答疑 + 进群」，路径更短（扫码 → 加微 → 进群，一跳完成）。

公众号运营配合（站外动作，非代码）：关注自动回复＝个人微信引导+群入口；菜单栏挂本站链接；每篇文章尾部带站内对应详情页链接（回流）。

---

# Part 6 · 实施步骤（确认后执行顺序）

1. **基建**：删旧依赖/旧文件 → index.css 设计系统 → tailwind.config → index.html 字体与 meta → site.config / constants / types
2. **Functions**：_helper 保留 → 单入口 api/[[path]].ts + handlers（auth/collections×8/ingest/logs/stats）+ 删旧接口 → seed JSON ×8
3. **数据层**：api.ts → useDataStore（8 集合加载+兜底）→ useAuthStore / useUiStore
4. **公共组件**：Seo → Navbar/Footer → WeChatModal → Badge/SectionTitle/CopyBlock/MdView/EmptyState → 看板骨架 → 卡片组件 → **LeadCommunity（答疑+双群）**
5. **页面**：Home → Ideas（核心流量页先做）→ Resources → Hot → Products → Media+桥页 → Services → About
6. **Admin**：字段配置（8 集合）→ 通用 CrudPage（arrayOfObjects）→ **ReviewPage（采集审核）** → Dashboard/Profile/Logs/Password
7. **自动化**：automation/ 子工程（adapters→pipelines→core）→ ingest 联调 → GitHub Actions workflows → sync-static 静态快照
8. **SEO**：robots.txt / sitemap.xml / JSON-LD 检查
9. **验证**：`npm run check`（tsc）→ `npm run build` → 本地 preview 走查全部路由 → 空数据/兜底路径走查
10. **种子内容**：每集合 2-4 条贴近真实的示例（阿维人设），后台可改可删

> 文件级实施清单（每个文件建什么）见 **docs/ARCHITECTURE.md §5**；自动化细节见 **§8**。
