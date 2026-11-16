# 数据源调研报告 · 目标字段驱动版（v2）

> 视角校正：本报告**不以「技术上能不能爬」为目的**，而以「**这个源能不能产出站点页面真正要展示的内容**」为目的。
> 方法：先从原型 `prototype.html` 逐模块拆出**页面必填/可选字段**，再逐个源评估「能直接给到哪些字段、缺哪些字段、缺口由 LLM 加工还是人工补」。
> 判定口径：
> - **达标**：源本身能给到卡片/详情页所需的核心字段（标题、链接、时间、主体内容/主体标识），缺口可由加工或人工补齐。
> - **部分达标**：只能给到标题/链接/摘要，详情页的观点、步骤、提示词、截图、数据必须人工补。
> - **不达标**：拿不到目标场景需要的主体信息（如具体做法、提示词、效果数据、封面/互动数），或字段与页面目标不符。
> 核实基础：候选源已在本机实测可达性与返回格式（2026-11-12），实测记录见文末附录 A。

---

## 0. 四个模块的页面目标（先定「要什么」）

### 0.1 AI 热点（hotspots）
- **卡片**：热度（🔥1–4）、类型（新闻/玩法）、标题、一句话摘要、日期 + 来源、原文链接。
- **详情页**：标题、`why（为什么值得关注）`、MD 正文（更新了什么 / 我的观点）、`TRY IT 最小实验` + 一段可复制指令、原报道链接、相关资源。
- **目标定位**：说人话的周报式盘点，不是新闻搬运；每条要有「跟普通人有什么关系」和「今晚能做的最小动作」。

### 0.2 AI 灵感（ideas）
- **卡片**：编号、难度（零基础/进阶）、标题（身份+任务+效果对比）、痛点引言、效果量化（如「45→10 分钟」）、人群/任务标签、提示词预览。
- **详情页**：三张指标卡（耗时对比/成本/可复用度）、痛点引文、方案概述、**分步做法（5 步左右）**、**完整可复制提示词**、关联工具/资料、延伸阅读。
- **目标定位**：可直接抄作业的场景——必须有「具体步骤 + 能跑通的提示词 + 真实效果」。

### 0.3 资料库（resources）
- **卡片**：分类（提示词 / Skills / 智能体 / 工具·网站 / 开源项目）、标题、一句话描述、一句价值点、权益清单或标签（免费/国内可用/HOT/NEW）、操作（直达/复制/领取/安装命令）。
- **详情页**：为什么有用、主体动作区（直达链接 / 安装命令 / 领取）、MD 用法说明、示例、相关灵感。
- **目标定位**：亲测在用、可用、可领取；分类口径：**开源项目、Skills 自动采集；提示词、工具网站人工录入**。

### 0.4 内容矩阵（media）
- **平台主页卡**：平台名、账号名、一句话定位、收录条数、二维码/主页链接。
- **混合流条目**：编号、平台徽章、标题、摘要 + 日期；视频/图文卡需**封面图、互动数据（播放/赞/收藏）**；文章卡需标题、导读摘要、原文跳转。
- **目标定位**：本人各账号作品的聚合与一键直达；条目是「自己发过的内容」，不是别人的爆款。

---

## 1. AI 热点：达标源与字段缺口

### 1.1 目标字段 → 源供给对照

| 页面字段 | 量子位 RSS | HN Algolia API | Product Hunt feed | IT之家 RSS | HF Daily Papers |
|---|---|---|---|---|---|
| 标题 | ✅ 直接给 | ✅ 直接给 | ✅ 直接给 | ✅ 直接给 | ✅ 直接给 |
| 原文链接 | ✅ | ✅ `url` | ✅ | ✅ | ✅ arXiv 链接 |
| 发布日期 | ✅ | ✅ `created_at` | ✅ | ✅ | ✅ |
| 来源名 | ✅ 站点名固定 | ✅ 作者/站点 | ✅ | ✅ | ✅ HF |
| 一句话摘要 | ✅ RSS excerpt（截断） | ⚠️ 仅标题+评论数，需 LLM 概括 | ✅ 描述 | ✅ excerpt | ✅ 摘要 |
| 热度 heat | ❌ 需按规则估算 | ✅ `points`/`num_comments` 可归一化 | ⚠️ 有 upvote 趋势 | ❌ | ✅ upvotes |
| why（为什么关注） | ❌ 人工/LLM | ❌ 人工/LLM | ❌ 人工/LLM | ❌ | ❌ |
| MD 正文（更新了什么/我的观点） | ❌ **必须人工** | ❌ **必须人工** | ❌ **必须人工** | ❌ | ⚠️ 论文摘要可作素材 |
| TRY IT 最小实验 + 指令 | ❌ **必须人工** | ❌ **必须人工** | ❌ | ❌ | ❌ |
| 类型（新闻/玩法） | ⚠️ LLM 归类 | ⚠️ LLM 归类 | ⚠️ 产品上线归新闻 | ⚠️ 关键词过滤 | ❌ 偏研究 |

### 1.2 达标结论

**达标（作为新闻类热点的选题与卡片骨架）：**
1. **量子位 RSS** `https://www.qbitai.com/feed` —— 中文 AI 垂直，标题/链接/日期/摘要齐全，最贴合「说人话盘点」的中文选题。✅ 实测标准 RSS。
2. **HN Algolia** `https://hn.algolia.com/api/v1/search?query=AI&tags=story` —— 英文技术圈，自带 points/评论数可定热度，适合捕捉海外技术风向。✅ 实测 JSON。
3. **Product Hunt** `https://www.producthunt.com/feed` —— 新品/新工具发布，适合「又上线了什么 AI 产品」类热点。✅ 实测 Atom。
4. **IT之家 RSS** `https://www.ithome.com/rss/` —— 综合科技，需 AI 关键词过滤后作为补充。✅ 实测 XML。
5. **HF Daily Papers** `https://huggingface.co/api/daily_papers` —— 研究/论文突破类素材（国内网络不稳，失败跳过）。

**部分达标 / 仅作补充：**
- 36氪、机器之心：**无标准 RSS**（实测 `/feed` 返回 HTML），只能解析列表页；结构易变，不做主源。
- 「热门玩法」类热点：**没有任何外部源能直接给**。它本质是本人亲测的做法，由 news 素材经 LLM 生成骨架草稿，**人工跑通后发布**——不依赖外部采集。

### 1.3 缺口谁来补（明确分工）

| 缺口字段 | 补齐方 | 说明 |
|---|---|---|
| 摘要截断、标签、why 初稿 | LLM 加工层 | 无 Key 时用 excerpt 兜底，不阻塞 |
| 「我的观点」「更新了什么」MD 正文 | **人工** | 站点人设核心，不可由 LLM 冒充亲测 |
| TRY IT 最小实验 + 可复制指令 | **人工** | 需本人验证过的动作 |
| 热度 heat | 规则估算（HN 用 points；中文源按时效+关键词）+ 人工可改 | —— |

> 结论：热点模块**自动采集只能产出「选题 + 卡片骨架」**，详情页的观点、实验、指令全部人工补。这与原型「每周盘点 · 说人话 · 值得跟的才写」的定位一致——自动负责不漏选题，人工负责观点和把关。

---

## 2. AI 灵感：达标源与字段缺口

### 2.1 先对齐灵感详情页的硬性字段（决定源是否达标）

灵感详情页必须有：**痛点引言、分步做法、完整提示词、效果量化、关联工具**。卡片还要有人群/任务标签和提示词预览。

### 2.2 源供给对照

| 目标字段 | HN Show HN | Product Hunt | GitHub 新库 | LLM 场景生成 | 小红书/抖音/即刻/X（社媒爆款） |
|---|---|---|---|---|---|
| 标题（做了什么） | ✅ 展示项目标题 | ✅ 产品名+用途 | ✅ 仓库名+描述 | ✅ 按矩阵拟 | ⚠️ 仅标题/封面可见 |
| 痛点/适用人群 | ⚠️ 需从描述+评论提炼 | ⚠️ 描述 | ❌ | ✅ 按人群×任务矩阵填 | ⚠️ 正文需登录/token |
| 分步做法 | ❌ | ❌ | ⚠️ README 步骤（偏工程） | ⚠️ 生成骨架，需人工验证 | ❌ 视频步骤在画面/口播，抓不到文本 |
| 完整可复制提示词 | ❌ | ❌ | ⚠️ README 内片段 | ⚠️ 生成草稿，需人工跑通 | ❌ 常在图里/评论区，抓不到 |
| 效果量化（省多久/几元） | ❌ | ❌ | ❌ | ❌ **必须人工实测** | ⚠️ 仅有点赞收藏，无本人实测数据 |
| 人群/任务标签 | ⚠️ LLM 归类 | ⚠️ | ❌ | ✅ 矩阵标签 | ⚠️ |
| 关联工具 | ✅ 链接到所用产品 | ✅ | ✅ 仓库 | ✅ 可关联 | ⚠️ |

### 2.3 达标结论

> **2026-11-14 更新**：本节结论已被 **§11「灵感源定稿（联网核实版）」** 细化取代——按「成品演示 + 讲解正文」双条件重筛后，新收了一批能给到讲解正文的源（B站字幕 / 少数派 / 公众号白名单 / 官方提示词库 / n8n 模板等），分层矩阵见 §11.3；本节保留作历史结论。

**部分达标（只能给选题/灵感苗头，填不满详情页）：**
- **HN Show HN**（`tags=show_hn`，近 24–72h，按 points 排序）：开发者/玩家展示的 AI 小用法，可作为「别人用 AI 做了什么」的选题苗头。
- **Product Hunt**：新工具催生的新用法，作选题补充。
- **GitHub 近期活跃新库**：工作流/自动化示例，偏工程场景。

**加工层（不是外部源，是站内生成草稿的手段）：**
- **LLM 按「人群 × 任务」矩阵补场景**：生成痛点、步骤骨架、提示词初稿、标签，落 `draft` 且带 `aiGenerated:true`。
- **群内高频问题**：人工导出群聊/问卷文本放入输入目录，community-miner 加工成选题。

**半自动（浏览器采集选题苗头，详见 §9.1）：**
- **B站 / 小红书 / 抖音 / 公众号（搜狗微信）**：你想要的「最近爆火的 AI 做法、教程、思路、灵感」主体在这些平台。实测浏览器会话可采集标题/作者/互动/封面/链接入草稿；但：① 步骤在视频画面/口播或图片里，文本抓不到；② 提示词常在图内或评论区；③ 需 cookie/签名/登录，反爬严格、封 IP 快；④ 互动数据不等于本人实测效果。**浏览器采集只解决选题苗头，拿不到灵感详情页必需的「步骤 + 提示词 + 实测效果」。**
- 执行约束：登录/验证码人工接管；低频拟人；抖音/公众号稳定性低，按人工辅助对待；稳定订阅指定公众号可走自建 RSSHub。

### 2.4 缺口谁来补（灵感模块的关键现实）

| 缺口字段 | 补齐方 |
|---|---|
| 场景苗头、选题方向 | HN/PH/GitHub + LLM 草稿 |
| 痛点、人群/任务标签、步骤骨架、提示词初稿 | LLM 生成草稿 |
| **跑通验证、完整步骤、真实提示词、效果量化** | **人工（硬性闸口）**：AI 草稿必须本人跑通、补截图/数字后才发布 |

> 结论：灵感模块**外部源解决「不缺选题」，详情页的可抄作业内容 100% 靠人工沉淀**。这是由灵感详情页的字段要求决定的——没有步骤和提示词的条目，在灵感库里就是空卡，不能发布。

---

## 3. 资料库：按你的四类分工评估达标源

### 3.1 开源项目（自动采集）

**目标字段**：项目名、一句话描述、语言、star 数、最近推送、链接、开源地址；后台核验国内可用性/定价/是否维护/亲测理由。

| 源 | 达标度 | 供给字段 | 缺口 |
|---|---|---|---|
| **GitHub Search API** `api.github.com/search/repositories?q=topic:ai-agent&sort=stars` | ✅ 达标 | full_name、description、language、stargazers_count、pushed_at、html_url、topics | 国内访问性、定价、亲测理由需人工核验 |
| **GitHub 用户仓库** `api.github.com/users/{user}/repos` | ✅ 达标（自有作品匹配） | 同上 | —— |
| **GitHub Trending 页面** | ⚠️ 部分达标 | 当日/周期 star 增量、语言（HTML 解析，结构易变） | 无官方 JSON，作补充 |
| **awesome 清单 diff** | ⚠️ 部分达标 | 项目名、链接、一句话说明 | 需解析 Markdown，质量参差 |

**结论**：开源项目用 **GitHub Search API 为主链路即达标**，字段足以填满开源卡与详情骨架；存量热度用 stars，新增活跃用近期 pushed 排序；fork/archived 过滤。草稿入库，人工核验后发布。

### 3.2 Skills / MCP（自动采集，定稿口径）

**目标**：覆盖**全生态被分享出来的优质开源 Skills**，来源不是写死的几个清单仓；固定清单只作高可信种子，发现层动态增长。
**目标字段**：名称、用途描述、安装方式（命令/仓库）、所属 Agent 平台、活跃度（star/推送时间）、链接；「是否可安装、国内可用性、亲测理由」人工核验。

#### A. 发现层（宽口径，多入口滚动捞候选仓）

| 发现入口 | 检索条件 / 接口 | 说明 |
|---|---|---|
| GitHub topic 检索 | `topic:agent-skills`（实测 42514）、`topic:claude-skills`（15704）、`topic:skills`、`topic:mcp-server` | 按 stars 与最近推送双排序，翻近期新增与高星两档 |
| 名称/描述检索 | `agent skill`、`claude skill`、`awesome skills` in:name,description，配 star 下限 | 补充 topic 覆盖不到的命名 |
| 清单仓动态发现 | 定期检索 `awesome skills in:name,description`，把高星、近期维护的清单仓**加入可增长的源注册表** | 注册表本身随发现扩充，不锁死初始几个仓 |
| 代码搜索（需 `GH_TOKEN`） | `filename:SKILL.md` | 最硬的「仓内含 Skill 文件」信号；未认证 401，鉴权后可用 |

> 实测：宽检索已挖出种子仓之外的 Skill，trees 核验均含真实 `SKILL.md`：`addyosmani/agent-skills`（25 个）、`coreyhaines31/marketingskills`（55 个）、`K-Dense-AI/scientific-agent-skills`（178 个），另有 `Leonxlnx/taste-skill`、`pbakaus/impeccable`、`ayghri/i-have-adhd`、`tt-a1i/archify` 等。

#### B. 质量 / 类型判定层（避免把应用、框架当 Skill 收录）

每个候选仓拉 `git/trees/HEAD?recursive=1` + README，按信号分类打分：

- **硬信号**：含 ≥1 个 `SKILL.md`、`skills/<name>/` 目录或 skill manifest；有即判定为 Skill 相关。
- **排除**：fork、archived、0 star 新仓；描述/结构明显是 Agent 应用、通用框架、工具库但不含 Skill 包的，归到「开源项目」，不进 Skills。
- **质量分**：star 数、近 30 天是否推送、`SKILL.md` 数量、README 完整度、issues/活跃度；高分优先入草稿。
- **类型归类**（规则 + LLM 复核）：离散 Skill 包 / Skill 合集仓 / Agent 应用 / 框架 / MCP Server。
- **去重**：跨仓同名、同内容 Skill 归并，保留活跃度最高的来源。

#### C. 种子清单仓（高可信，非全部）

| 种子仓库 | 实测条目 | 可解析包 | 角色 |
|---|---|---|---|
| `anthropics/skills`（官方） | 542 | 20 `SKILL.md` + 14 README | 官方基准 |
| `ComposioHQ/awesome-claude-skills` | 2048 | 864 `SKILL.md` + 2 README | 直采集合 |
| `alirezarezvani/claude-skills` | 7364 | 486 `SKILL.md` + 127 README + 8 manifest | 跨 Agent 集合 |

#### D. MCP Servers

| 源 | 实测形态 | 做法 |
|---|---|---|
| `punkpeye/awesome-mcp-servers` README | 1.59MB，4634 条 `- [名称](链接) — 描述` | 解析 markdown 条目；该清单仓同样纳入动态发现 |
| GitHub `topic:mcp-server` + 名称检索 | JSON API | 补充，排除挂错标签的非 MCP 仓库 |

#### E. 不纳入自动主链路

- **LobeHub 市集**：`/api/skills` 实测 404、其 GitHub 仓库本机 fetch failed；无公开目录接口，列人工参考。
- **skills.sh**（The Agent Skills Directory）：目录站，初始 HTML 无内嵌数据、未发现公开 `/api`，客户端渲染；待抓其 XHR 或浏览器读取，暂列候选。

**过滤与闸口**：多数 Skill 只有 `SKILL.md` 正文、无结构化 manifest，安装命令/依赖由 LLM 从 README 抽草稿；人工核验可安装性、平台归属与可用性后发布。

**结论**：Skills = 宽发现（topic/名称检索 + 清单仓动态扩充 + 鉴权代码搜索）→ 质量判定（SKILL.md 硬信号 + 质量分 + 类型归类）→ 归一去重 → 人工闸口；种子仓只是起点。

### 3.3 提示词包 / 工具网站（人工录入，不自动）

| 类型 | 为什么自动源不达标 | 人工必填 |
|---|---|---|
| **提示词包** | 外部搬运的模板易过时、失效；适用场景与变体需亲测；页面要展示「按行业分好的 N 个变体 + 反例」这类沉淀内容，外部源给不了 | 标题、分类、正文模板、适用场景、标签、文件清单/领取方式 |
| **工具网站（非开源）** | 定价、国内是否可用、是否需翻墙、是否仍免费、亲测效果都需人工确认；商业站点反爬与条款不适合自动抓；卡片要标「免费/国内可用」等人工判断标签 | 名称、官网、访问类型、定价、描述、标签、截图 |

### 3.4 资料库达标一览

| 子类型 | 自动源达标情况 | 采集策略 | 发布 |
|---|---|---|---|
| 开源项目 | GitHub Search API 达标 | 每日定时，草稿入库 | 人工核验发布 |
| Skills / MCP | 宽发现（topic/名称检索 + 清单仓动态扩充）+ SKILL.md 质量判定达标；LobeHub/skills.sh 不进主链路 | 每日定时，草稿入库 | 人工核验安装与可用性 |
| 提示词包 | 自动源不达标 | 人工录入 | manual |
| 工具网站 | 自动源不达标 | 人工录入 | manual |

---

## 4. 内容矩阵：自有账号作品聚合

### 4.1 先对齐两类条目的字段要求

- **文章卡**：编号、平台、标题、导读摘要、日期、原文跳转链接、头图（桥页）。
- **视频/图文卡**：编号、平台、标题、封面图、互动数据（播放/赞/收藏）、日期、跳转链接。
- **平台主页卡**：平台名、账号、定位、收录条数、二维码/主页链接。

### 4.2 源供给对照（只评估「自有账号」）

| 自有平台 | 文章/标题/链接/日期 | 封面图 | 互动数据 | 达标度 | 说明 |
|---|---|---|---|---|---|
| **个人博客**（Hexo，git trees / RSS） | ✅ 全有 | ⚠️ 正文头图可解析 | —— | ✅ 达标，直发 | 现有 `_live.ts` 已跑通 |
| **GitHub 动态/仓库** | ✅ 名称/描述/语言/推送时间/链接 | ❌ 无封面 | ⚠️ stars | ✅ 达标（仓库类卡片） | 现有已跑通 |
| **B站** | ✅ 标题/链接/发布时间/封面（开放平台稿件列表） | ✅ 封面 URL | ✅ 播放/点赞（开放数据接口） | ✅ 达标（需授权） | 网页空间接口有频控（实测 `-799`），稳定方案走开放平台授权签名；网页侧只能低频兜底 |
| **公众号文章** | ✅ 标题/链接/时间/正文（自建桥） | ✅ 头图 | ❌ 无阅读/在看数（微信不开放） | ⚠️ 部分达标 | 需自建 `wewe-rss`/`wechat2rss` 桥扫码订阅；桥不可用时人工录入（必填标题/链接/摘要）；互动数本就不展示在文章卡 |
| **抖音** | ⚠️ 需本人 cookie 取作品列表 | ⚠️ 封面 | ⚠️ 需 cookie | ⚠️ 部分达标（可选） | RSSHub 路由需 `DOUYIN_COOKIE`；失败静默，回退人工录卡 |
| **小红书** | ❌ 笔记/媒体需 `xsec_token` + `a1`/`web_session` | ❌ | ❌ | ❌ 不达标（自动） | 无公开 API，反爬严格；人工补作品卡 |
| **快手** | ❌ 公开接口薄弱 | ❌ | ❌ | ❌ 不达标（自动） | 人工为主 |

### 4.3 达标结论与落地顺序

1. **第一期达标直发**：个人博客 + GitHub。字段完整、无鉴权风险。
2. **第二期达标**：B站（优先开放平台授权；网页接口限速兜底），可拿到封面与互动数据。
3. **第三期部分达标（可选）**：公众号自建桥 RSS；抖音 cookie 路由。
4. **不达标（人工录入）**：小红书、快手、视频号作品卡；桥失效时公众号文章同样手录。

> 注意：内容矩阵聚合的是**本人账号**，不是他人爆款。平台主页卡的二维码、账号名、定位、条数在 `site.config.ts` + 后台维护；条数由对应集合条目计数，不需外部爬取。

---

## 5. 汇总：模块 × 目标 × 达标源 × 缺口归属

| 模块 | 页面核心目标 | 达标自动源 | 部分达标（补充/草稿） | 不达标（人工/不接） | 必须人工补的字段 |
|---|---|---|---|---|---|
| AI 热点 | 选题不漏 + 说人话盘点 | 量子位 RSS、HN Algolia、Product Hunt | IT之家、HF Papers；36氪/机器之心 HTML | —— | 观点 MD 正文、why 定稿、TRY IT 实验与指令 |
| AI 灵感 | 可抄作业的场景 | ——（外部源只给苗头） | HN Show HN、PH、GitHub 新库；B站/小红书浏览器采集选题苗头；LLM 草稿 | 抖音/公众号无人值守自动抓；步骤/提示词/效果自动取 | 跑通验证、完整步骤、真实提示词、效果量化 |
| 资源·开源 | 可核验的开源清单 | GitHub Search/用户仓库 | Trending 页面、awesome diff | —— | 国内访问性、定价、亲测理由 |
| 资源·Skills | 可安装的技能/MCP | GitHub topic/名称宽发现 + SKILL.md 质量判定；种子清单仓 | skills.sh 候选；清单仓动态扩充 | LobeHub 前端市集自动抓 | 安装可用性核验、平台归属 |
| 资源·提示词 | 亲测可复制模板 | —— | —— | 外部搬运 | 全部人工录入 |
| 资源·工具站 | 可用可判断的工具 | —— | —— | 商业站点自动抓 | 定价/访问性/亲测截图，人工录入 |
| 内容矩阵 | 自有作品聚合直达 | 博客、GitHub、B站（授权） | 公众号桥、抖音 cookie | 小红书/快手/视频号自动抓 | 人工补卡；桥失效时文章手录 |

---

## 6. 对采集管道的目标驱动要求

1. **采集器只负责「把达标源的目标字段取全」**：适配器输出固定结构（externalId/title/url/publishedAt/excerpt/extra 原始字段），缺字段不编造。
2. **加工层补「可由规则/LLM 推断的字段」**：摘要、标签、热度、人群归类；无 Key 时用兜底，不阻塞。
3. **人工闸口补「必须亲测的字段」**：观点、步骤、提示词、效果数据、截图、定价与可用性；草稿在后台高亮 `aiGenerated`/`draft`，未补齐不发布。
4. **不达标源不进定时管道**：避免拿不到目标字段的源空跑、污染草稿箱；需要时走人工录入或本地浏览器一次性辅助。
5. **字段缺口显式记录**：每条草稿标注「已具备字段 / 待人工补字段」，后台审核页按缺口提示，避免发布空卡。

---

## 7. 真实采集实测核验（2026-11-13 两轮实跑）

> 脚本：`automation/probe/probe.mjs`、`probe2.mjs`；原始结果：`probe-result.json`、`probe2-result.json`。
> 目的：回答「采下来是否最新、最火、无遗漏」。结论基于真实返回，非搜索摘要。

### 7.1 直接回答：当前源**不能**保证「最新 + 最火 + 无遗漏」

| 检验维度 | 实测结论 | 证据 |
|---|---|---|
| **时效性（新不新）** | 基本达标，但中文源深度浅 | 量子位 10 条中 9 条在 24h 内、最新 13h 前；HN 最新 1h 前、48h 内 30 条；PH 有 22h 内条目。但量子位 RSS 只暴露最近 10 条，更早内容取不到 |
| **热度（火不火）** | 仅英文源有真实热度信号，中文源没有 | HN 自带 `points`/`num_comments` 可归一化热度；**量子位/IT之家 RSS 无任何互动量**，PH feed **不带 upvote 数**。中文侧热度只能按时效 + 人工判定，拿不到真实「火的程度」 |
| **完整性（漏不漏）** | **有明确遗漏**，不可宣称全覆盖 | 见 7.2 |

### 7.2 实测发现的遗漏与缺陷（逐条）

1. **中文 AI 讨论主阵地无开放 feed，覆盖不到**：公众号、即刻、微博 AI 热搜、知乎、抖音/小红书爆款玩法均无公开接口；当前源采不到这些渠道正在火的话题与教程。
2. **中文垂直媒体缺标准 RSS**：机器之心、36氪实测无 feed；RSSHub 公共实例路由（机器之心、36氪快讯）本机**超时不可用**。36氪 AI 频道页、AIBase 资讯页可达（HTML），需解析且结构易变。
3. **IT之家过滤误伤**：宽松正则把电影定档、Windows 激活、苹果硬件、慈善新闻误判为 AI。必须用收紧词表（明确大模型/智能体/Agent/LLM/MCP 等）二次过滤，否则草稿箱混入噪声。
4. **Product Hunt 首轮链接解析错误（已修正）**：真实链接在 `<link rel="alternate" href="…">` 属性，不在标签文本；描述在 `<content>` 内且夹带 Discussion/Link 外链需剥离。修正后 50 条中 AI 相关 22 条；feed 无票数、部分为通用 SaaS。
5. **HF Daily Papers 本机网络失败**；arXiv `cs.AI` 最新列表实测可达（XML），可作研究向补充，但无热度信号。
6. **GitHub 开源相关性噪声**：topic 被滥用——前端清单、简历工具、量化交易终端也挂 `ai-agent/mcp-server` 标签；近 7 天更新查询混入 0 star 新仓。入库需：star 阈值 + 描述/topics 相关性复核 + 排除 fork/archived。
7. **Skills 自由文本检索严重过宽（已证伪原方案）**：`claude skill OR agent-skill` 命中 62 万、`SKILL.md in:readme` 命中 198 万，结果多为 Claude Code 框架/工具，**不是离散 Skill 包**。

### 7.3 修正后的可靠采集锚点（实测可用）

**开源项目**
- 主链路：GitHub Search API `topic:ai-agent` / `topic:llm` / `topic:mcp-server`，按 stars 与 pushed_at 双排序；加 star 下限与相关性过滤。
- 实测返回字段完整：`full_name / description / language / stargazers_count / pushed_at / topics / html_url`。

**Skills / MCP（宽发现 + 质量判定，种子清单只是起点）**

| 种子/清单仓库 | 实测条目 | 可解析包（probe7） | 用途 |
|---|---|---|---|
| `anthropics/skills`（官方） | 542 | 20 `SKILL.md` + 14 README | 官方 Skill 基准目录 |
| `ComposioHQ/awesome-claude-skills` | 2048 | 864 `SKILL.md` + 2 README | 直采 Claude Skills 包集合 |
| `alirezarezvani/claude-skills` | 7364 | 486 `SKILL.md` + 127 README + 8 manifest | 跨 Agent skill/agent 集合（含 .gemini/skills） |
| `punkpeye/awesome-mcp-servers` | 4634 条目 | README markdown 清单 | MCP Servers 精选目录 |

- 发现层：`topic:agent-skills`（42514）、`topic:claude-skills`（15704）+ 名称/描述检索 + 清单仓动态扩充；鉴权后用代码搜索 `filename:SKILL.md` 定位含 Skill 文件的仓。
- 判定层：拉 trees 数 `SKILL.md`/skill 目录作硬信号，质量分（star/近期推送/包数量/README 完整度）+ 类型归类（Skill 包 / 合集仓 / 应用 / 框架 / MCP），去重后入草稿。
- 宽检索实测已挖出种子仓之外的 Skill：`addyosmani/agent-skills`、`taste-skill`、`impeccable`、`marketingskills`、`scientific-agent-skills` 等。
- MCP：清单 README 解析为主，`topic:mcp-server` 补充；排除挂标签的非 MCP 仓库。

### 7.4 为达到「最新 + 最火 + 不漏」还需补的源/手段

| 目标 | 当前缺口 | 建议补充 |
|---|---|---|
| 中文实时热度 | 无互动量、缺社区源 | 评估 RSSHub 自建实例（非公共 demo）抓机器之心/36氪/即刻；微博/知乎热搜需浏览器真人辅助，不做无人值守 |
| 爆款玩法/教程灵感 | 社媒抓不到步骤与提示词 | 维持人工选题 + LLM 草稿；不把自动抓取当灵感主源 |
| 研究向热点 | HF 不通，arXiv 已通 | arXiv cs.AI/cs.CL 最新列表作补充，无热度 |
| 热度可信度 | 中文源无票数 | 后台允许人工改热度；规则热度仅作排序参考 |

### 7.5 实测样本（节选，完整见 probe JSON）

- **HN 热门（48h，按 points+评论）**：United Airlines bans AI agents from booking flights（661 分/683 评）；My AI agents found an unmapped Maya site（1026/390）；AI, activity, and outcomes in software engineering（125/112）。
- **量子位（24h 内）**：MiniMax 开源 SOTA 生图模型原生 4K；Anthropic 启动 IPO 路演；让 AI 真正懂业务：璇玑企业语义基础设施。
- **PH 修正后 AI 条目**：Insight7 Voice AI Agents（1d 前）；Crossfade — coding agent 设计 Figma（22h 前）；Adobe AI Assistant（2d 前）；Spacefast by Automattic（3d 前）。
- **GitHub 开源（topic:ai-agent，star 排序）**：NousResearch/hermes-agent；Panniantong/Agent-Reach；career-ops-hq/career-ops；hugohe3/ppt-master；HKUDS/nanobot。
- **MCP（topic:mcp-server）**：upstash/context7；ChromeDevTools/chrome-devtools-mcp；DeusData/codebase-memory-mcp。

---

## 8. 热点模块采集方案（实采校准版，2026-11-13）

> 端到端实采脚本：`automation/probe/collect-hotspots.mjs`；本轮产物：`hotspot-digest.json` / `hotspot-digest.md`。
> 视角：以「页面要展示的最新、最热 AI 话题」为目标，按一手分层组织源；状态均为本机实测，部署到 Cloudflare 出口后需复测网络受限源。

### 8.1 模块目标与数据边界

- **自动负责**：把达标一手源最近 7 天内的 AI 话题取全、去重、按热度+时效排序，进草稿箱；补摘要、标签、来源、时间、原始链接。
- **人工闸口负责**：观点判断、摘要润色、配图、是否发布；自动热度仅作排序参考，后台可人工改。
- **不承诺**：覆盖中文社媒爆款、提供中文侧真实互动量、替代人工选题。

### 8.2 一手源注册表（实测状态）

| 分层 | 源 | 端点 | 格式 | 热度信号 | 本机实测 | 备注 |
|---|---|---|---|---|---|---|
| official | OpenAI | `https://openai.com/news/rss.xml` | RSS | 无 | ✓ 7d 内 18 条 | 偏客户案例/产品公告 |
| official | Google AI Blog | `https://blog.google/technology/ai/rss/` | RSS | 无 | ✓（偶发 abort） | 模型/产品发布 |
| official | DeepMind | `https://deepmind.google/blog/feed/basic/` | Atom | 无 | ✓ 7d 内 5 条 | 研究+模型 |
| official | Anthropic | 无 RSS；`https://www.anthropic.com/sitemap.xml` | sitemap | 无 | ✓ 15 条 | 标题取 URL slug，需二次解析正文与日期 |
| official | Microsoft AI | `https://blogs.microsoft.com/ai/feed/` | — | — | ✗ 410 Gone | 弃用或换地址 |
| official | Meta AI | `https://ai.meta.com/blog/rss/` | — | — | ✗ abort | 部署出口复测 |
| official | Mistral | `https://mistral.ai/rss.xml` | — | — | ✗ abort | 部署出口复测 |
| community | Hacker News | `hn.algolia.com/api/v1/search?query=AI&tags=story&numericFilters=created_at_i>{7d}` | JSON | **points + comments** | ✓ | 唯一带真实互动量的源 |
| community | Lobsters | `https://lobste.rs/rss` | RSS | 无 | ✓ 偶发 abort | 需 AI 过滤，样本多为非 AI 技术 |
| community | Reddit LocalLLaMA / artificial | `https://www.reddit.com/r/LocalLLaMA/.rss`、`/r/artificial/.rss` | RSS | 点赞（待验） | ✗ abort | 部署出口复测；限流风险 |
| media | TechCrunch AI | `https://techcrunch.com/category/artificial-intelligence/feed/` | RSS | 无 | ✓ 18 条 | 混入行业八卦，需二次相关性过滤 |
| media | The Verge | `https://www.theverge.com/rss/index.xml` | Atom | 无 | ✓ feed 可达 | 全量 feed，本轮严格过滤后 0 条 AI |
| media | VentureBeat AI | `https://venturebeat.com/category/ai/feed/` | RSS | 无 | ✗ 429 限流 | 降频或部署复测 |
| media-cn | 量子位 | `https://www.qbitai.com/feed` | RSS | 无 | ✓ 10 条 | 中文垂直，无互动量 |
| media-cn | IT之家 | `https://www.ithome.com/rss/` | RSS | 无 | △ 噪声大 | 必须收紧 AI 词表 |
| media-cn | 机器之心 / 36氪 / AIBase | HTML 页 / RSSHub | HTML | 无 | △ 无标准 feed | RSSHub demo 超时；要稳需自建实例 |
| newsletter | Latent Space | `https://www.latent.space/feed` | RSS | 无 | ✓ 13 条 | 行业通讯/融资/模型动态 |
| newsletter | The Batch | `https://www.deeplearning.ai/the-batch/feed/` | — | — | ✗ 404（两路地址） | 待找正确地址或弃用 |
| blogger | Simon Willison | `https://simonwillison.net/atom/everything/` | Atom | 无 | ✓ 17 条 | 工具发布为主，混入个人非 AI 条目 |
| research | arXiv | `export.arxiv.org/api/query?search_query=cat:cs.AI+OR+cat:cs.CL&sortBy=submittedDate` | Atom | 无 | ✓ 15 条 | 滞后约 2 天，研究向补充 |
| product | Product Hunt | `https://www.producthunt.com/feed` | Atom | 无票数 | ✓ 40 条 | 描述噪声多，需二次过滤；链接取 alternate href |
| research | HF Daily Papers | `https://huggingface.co/api/daily_papers` | JSON | 点赞 | ✗ 本机超时 | 部署出口复测 |

### 8.3 采集管道（六步）

1. **拉取**：按注册表并发，单源超时 10s；失败静默记日志，不阻塞其他源；记录 `source / tier / 原始状态码`。
2. **过滤**：strict 源（媒体/社区/产品/博主）用 AI 词表匹配标题+摘要；非 strict（官方/中文/通讯）保留并打标；二次相关性复核（关键词命中 + 可选 LLM）滤除 PH 通用 SaaS、博主个人非 AI、媒体八卦。
3. **归一化**：输出固定结构 `externalId / title / url / publishedAt / excerpt / extra{source, tier, engagement}`；缺字段不编造。
4. **去重**：URL 归一 + 标题归一；跨源同题（如 United Airlines 同时出现在 HN 与 TechCrunch）合并为一条，保留各源原始链接。
5. **排序入库**：按热度分降序，写入草稿箱 `status: draft`、`aiGenerated: true`；自动热度可被人工覆盖。
6. **人工闸口**：观点、摘要润色、配图、发布由后台确认；未补齐不发布。

### 8.4 热度模型

```
heat = 0.6 × engagementNorm + 0.4 × recencyNorm + tierBoost
engagementNorm = 无互动量源 = 0；HN = min(points/50,1)×0.6 + min(comments/30,1)×0.4
recencyNorm    = max(0, 1 − ageHours / 168)          // 7 天线性衰减
tierBoost      = official 0.5 / community 0.4 / media·media-cn·product·newsletter 0.3 / blogger·research 0.2
```

- 只有 HN 提供真实互动量；其余源 `engagementNorm=0`，排序主要靠时效 + 分层权重，**不可对外宣称是「全网热度」**。
- 中文侧无点赞/评论/收藏数，热度结论需人工复核。

### 8.5 本轮实采概览（7 天窗口，去重后 187 条）

| 分组 | 条数 | 观察 |
|---|---|---|
| 社区热度（HN 为主） | 29 | 带真实 points/评论，排序最可信 |
| 官方实验室/公司 | 45 | 偏客户案例、艺术专题，话题性弱于媒体/社区 |
| 英文媒体（TechCrunch） | 18 | 黄仁勋/Nvidia 行业八卦占比高，需二次过滤 |
| 技术博主（Simon Willison） | 17 | 工具版本发布，混入个人非 AI 条目 |
| 中文媒体（量子位） | 10 | 时效新，但无互动量 |
| 产品上新（PH） | 40 | 通用 SaaS 噪声多，描述需复核 |
| 行业通讯（Latent Space） | 13 | 融资/模型/工程实践，质量较高 |
| 论文研究（arXiv） | 15 | 滞后 2 天，研究向 |
| 失败 | Lobsters abort；Google AI 偶发 abort | 部署出口复测 |

**真实样本（热度前列）**：United Airlines bans AI agents from booking flights（HN 661 分/685 评）；Chinese frontier AI models carry the fingerprint of export-controlled GPUs（HN 142/41）；Apple has new Mac app for local AI models（HN 550/551）；Introducing Gemini 4 Hydrogen（DeepMind/Google）；MiniMax 开源 SOTA 生图模型原生 4K（量子位）；[AINews] Mercor $750m Series D at $20B（Latent Space）。

### 8.6 已知缺口与不可自动项

- **中文社媒无开放 feed**：公众号、即刻、微博 AI 热搜、知乎、抖音/小红书爆款玩法，自动采集覆盖不到；属结构性遗漏，不做无人值守脚本。
- **本机网络受限源**：Reddit、HF Papers、Meta、Mistral、Lobsters 偶发 abort；需在 Cloudflare Workers 出口复测，本地失败不等于源不可用。
- **地址失效源**：Microsoft AI 410、The Batch 404、Anthropic 无 RSS；需换正确地址或走 sitemap/HTML 解析。
- **热度可信度**：除 HN 外无真实互动量；跨源话题聚类/情绪判断当前未做，先按源分组。
- **官方博客偏案例**：「最火话题」主要靠 HN + 媒体 + 通讯交叉印证，官方源用于确认事实与一手发布。

---

## 9. 补充实测：灵感浏览器采集、GitHub 总榜/飙升、热点 LLM 加工（2026-11-13）

> 脚本：`probe5.mjs` / `probe6.mjs`；原始结果：`probe5-result.json` / `probe6-result.json`。

### 9.1 灵感：四平台浏览器自动化可行性（实测 HTTP 形态）

定位：浏览器自动化只采集**选题苗头**（标题/作者/互动/封面/链接）入草稿；分步做法、完整提示词、效果量化仍属人工闸口，未补齐不发布。

| 平台 | 入口 | 实测形态 | 内嵌数据 | 反爬/登录 | 可行性 | 能拿到的选题字段 | 拿不到的详情字段 |
|---|---|---|---|---|---|---|---|
| B站 | `search.bilibili.com/all?keyword=` | 200 HTML 338KB，含 `__INITIAL_STATE__/pinia`，标题命中 679 | 有 SSR 初始态 | 搜索 API 412（wbi/风控）；页面有登录提示 | **中高**：真实浏览器会话带 cookie/wbi，驱动搜索页读卡片 | 标题、UP 主、点赞/收藏、时长、封面、链接 | 口播/画面步骤；简介/评论区提示词 |
| 小红书 | `xiaohongshu.com/search_result?keyword=` | 200 HTML 60KB，含 `INITIAL_STATE/NEXT_DATA`，标题命中 76 | 部分 SSR | 登录墙 + `x-s` 签名 | **中**：需登录接管后浏览器读取，滚动加载 | 标题、作者、点赞收藏、封面、笔记链接 | 正文步骤、图内提示词、实测效果 |
| 抖音 | `douyin.com/search/<keyword>` | 200 HTML 73KB，**无内嵌状态**，标题命中仅 1 | 纯 JS 外壳，数据走签名 XHR（`a_bogus`） | 强反爬 + 登录 + 验证码 | **低**：浏览器可开页，结果受签名/验证码/登录拦截，稳定性差；建议低频人工辅助 | 未登录仅可见有限标题/封面/点赞 | 口播步骤、评论区提示词、数据 |
| 公众号 | 搜狗微信 `weixin.sogou.com/weixin?type=2&query=` | 200 HTML 31KB，无内嵌状态，标题命中 123 | 服务端渲染列表 | 验证码/IP 频控；无官方站内搜索 | **低**：浏览器临时读取易触发验证码；稳定方案为自建 RSSHub 实例订阅指定公众号 | 文章标题、公众号名、摘要、链接、时间 | 正文需进文章页；步骤/提示词仍需人工 |

**浏览器执行约束**
- 执行器：浏览器会话（Browser Use / Playwright 类）；登录、扫码、验证码一律走人工接管，不绕过、不保存凭据。
- 节奏：低频、拟人滚动；失败静默记日志，不阻塞其他平台。
- 边界重申：本模块外部源只解决「不缺选题」；灵感详情页的可抄作业内容（步骤 + 提示词 + 实测效果）100% 靠人工沉淀（见 §2.4）。

### 9.2 GitHub 开源：总榜与「star 飙升」口径（实测）

**总榜（历史头部）**
- 接口：`/search/repositories?q=topic:llm|ai-agent|mcp-server&sort=stars&order=desc`，加 star 下限；字段 `full_name / description / language / stargazers_count / pushed_at / archived / fork / topics / html_url`。
- 实测头部（`topic:llm stars:>5000`）：affaan-m/ECC ★302029、NousResearch/hermes-agent ★262976、firecrawl/firecrawl ★201295、DietrichGebert/ponytail ★189796、Significant-Gravitas/AutoGPT ★188012、ollama/ollama ★186818、f/prompts.chat ★177009、huggingface/transformers ★168928、langgenius/dify ★161060、open-webui/open-webui ★158507。
- 噪声样本：`thedaviddias/Front-End-Checklist`（前端清单误挂 ai-agent）、`ZhuLinsen/daily_stock_analysis`（量化交易误挂）；必须做描述/topics 相关性复核 + 排除 fork/archived。

**飙升（近期 star 增量）**
- GitHub 官方 Search API **不提供 star 增量或近 24h 涨幅字段**；`Trending` 页按近期 star 速度排序，但本机 `github.com/trending` HTML fetch failed（API 通、页面不通），需部署出口复测或浏览器读取。
- **唯一可核验口径（自建快照差分）**：定时把候选仓库 star 数快照存入 KV，计算 `Δstars/24h`、`Δstars/7d` 作为飙升信号；增量前后两次快照都留存，数值可回溯。
- 代理补充：GitHub Trending（daily/weekly/monthly）HTML 解析；star-history 第三方数据仅作参考。
- 限流：未认证 60/h、搜索 10–30 次/分；配 `GH_TOKEN` 到 5000/h。

### 9.3 热点 LLM 讲解加工链路

**输入**：采集归一后的草稿 `title / url / publishedAt / excerpt / source / tier / engagement`。

**LLM 自动生成字段（落 `draft`，`aiGenerated: true`）**

| 字段 | 含义 | 约束 |
|---|---|---|
| `summary` | 一句话讲解：这条热点是什么 | 只基于标题+原文摘要扩写 |
| `whyHot` | 为什么值得关注：影响面、受众、关联产品/模型 | 不编造结论与数字 |
| `techAngle` | 技术/产品要点：涉及的模型、工具、概念 | 原文未提及则标「待核实」 |
| `experiment` | 零基础可上手的最小一步实验建议 | 可降级为「待人工补充」 |
| `tags` | 人群 × 任务标签 | LLM 归类，后台可改 |

**规则**
- 无 `LLM_API_KEY` 时跳过加工，草稿保留原始标题/链接/摘要，不阻塞入库。
- 提示词要求模型区分「原文事实 / 推断 / 待核实」三档；禁止补造发布时间、融资额、跑分等数字。
- 人工闸口：讲解措辞、观点倾向、实验可行性、配图由后台确认后发布；可整体覆盖 LLM 草稿。
- 环境变量（既定）：`LLM_BASE_URL / LLM_API_KEY / LLM_MODEL`。

**提示词骨架（加工草稿用）**
```
你是 AI 领域内容编辑。依据下面这条热点的标题、摘要与来源，输出 JSON：
summary（一句话讲清是什么）、whyHot（为什么值得关注）、techAngle（技术/产品要点）、
experiment（最小上手建议）、tags（人群×任务标签）。
要求：只使用原文信息；原文没有的内容写「待核实」；不要编造数字、融资额、跑分或发布结论。
来源：{source}｜分层：{tier}｜标题：{title}｜摘要：{excerpt}
```

---

## 附录 A：候选源实测记录（2026-11-12 / 11-13，本机请求）

| 地址 | 状态 | Content-Type / 长度 | 结论 |
|---|---|---|---|
| `https://www.qbitai.com/feed` | 200 | application/rss+xml，5.6KB | 标准 RSS，可用 |
| `https://www.ithome.com/rss/` | 200 | text/xml，145KB | 标准 RSS，可用 |
| `https://hn.algolia.com/api/v1/search?query=AI&tags=story` | 200 | application/json，7.2KB | JSON API，可用；1 万次/小时 |
| `https://www.producthunt.com/feed` | 200 | application/atom+xml，43KB | Atom feed，可用 |
| `https://36kr.com/feed`、`/feed-moment` | 200 | text/html，25KB | **非 RSS**，HTML 解析降级 |
| `https://www.jiqizhixin.com/rss` | 200 | text/html，7.2KB | **非 feed**，HTML 解析降级 |
| `https://api.github.com/search/repositories?q=topic:ai-agent` | 200 | JSON，17.5KB | 可用；未认证 60/h，认证 5000/h；搜索 10–30 次/分 |
| `https://api.bilibili.com/x/space/arc/search?mid=1` | 200 但 `code:-799` | JSON 46B | 频控，需限速/cookie；稳定走开放平台 |
| `https://lobehub.com/api/skills` | 404 | —— | 无公开目录 API |
| `https://huggingface.co/api/daily_papers?limit=3` | 超时 | —— | 网络不稳，备用源 |
| `https://www.v2ex.com/index.xml` | 超时 | —— | 网络不稳，未纳入 |
| `https://rsshub.app/twitter/user/OpenAI` | 超时 | —— | 不可用，未纳入 |
| `http://export.arxiv.org/api/query?search_query=cat:cs.AI&sortBy=submittedDate` | 200 | XML，26.9KB | 研究向补充，无热度信号 |
| `https://openai.com/news/rss.xml` | 200 | RSS，1385 条 | ✓ 官方，7d 内 6–18 条 |
| `https://blog.google/technology/ai/rss/` | 200 | RSS，20 条 | ✓ 官方，偶发 abort |
| `https://deepmind.google/blog/feed/basic/` | 200 | Atom，100 条 | ✓ 官方 |
| `https://techcrunch.com/category/artificial-intelligence/feed/` | 200 | RSS，20 条 | ✓ 媒体，需二次过滤 |
| `https://www.theverge.com/rss/index.xml` | 200 | Atom，31KB | ✓ 全量 feed，需 AI 过滤 |
| `https://www.latent.space/feed` | 200 | RSS，20 条 | ✓ 行业通讯 |
| `https://simonwillison.net/atom/everything/` | 200 | Atom，30 条 | ✓ 博主，混入非 AI |
| `https://www.anthropic.com/sitemap.xml` | 200 | XML，76KB | 无 RSS，解析 /news slug |
| `https://www.reddit.com/r/LocalLLaMA/.rss`、`/r/artificial/.rss` | 超时 | —— | 本机不通，部署复测 |
| `https://venturebeat.com/category/ai/feed/` | 429 | —— | 限流，降频复测 |
| `https://blogs.microsoft.com/ai/feed/` | 410 | —— | Gone，弃用或换址 |
| `https://www.deeplearning.ai/the-batch/feed/` | 404 | —— | 两路地址均 404 |
| `https://search.bilibili.com/all?keyword=…` | 200 | HTML 338KB，含初始态 | 浏览器采集可行；搜索 API 412 风控 |
| `https://api.bilibili.com/x/web-interface/search/type` | 412 | HTML 3.3KB | 需 wbi/cookie，不走裸 API |
| `https://www.douyin.com/search/…` | 200 | HTML 73KB，无内嵌态 | 纯 JS 外壳 + a_bogus 签名，浏览器兜底 |
| `https://www.xiaohongshu.com/search_result?keyword=…` | 200 | HTML 60KB，含初始态 | 需登录接管，x-s 签名 |
| `https://weixin.sogou.com/weixin?type=2&query=…` | 200 | HTML 31KB | 验证码/频控，浏览器临时读取 |
| GitHub Search `sort=stars` | 200 / 403 | JSON | 总榜可用；未认证限流 60/h，需 GH_TOKEN |
| `https://github.com/trending?since=daily` | fetch failed | —— | 本机页面不通，部署出口复测或浏览器读 |
| `anthropics/skills`、`ComposioHQ/awesome-claude-skills`、`alirezarezvani/claude-skills` trees | 200 | JSON | SKILL.md 分别 20 / 864 / 486，目录 diff 可行 |
| `punkpeye/awesome-mcp-servers` README | 200 | MD 1.59MB，4634 条目 | MCP 清单 markdown 解析 |
| `https://lobehub.com/api/skills` | 404 | —— | 无公开目录 API |
| `https://skills.sh/` | 200 | HTML 907KB，无内嵌态/明显 API | 客户端渲染，候选待抓 XHR |
| GitHub `topic:agent-skills` | 200 | JSON，42514 | 宽发现入口；tag 滥用，需 SKILL.md 硬信号复核 |
| GitHub `topic:claude-skills` | 200 | JSON，15704 | 宽发现入口；混应用/框架，需类型归类 |
| 代码搜索 `filename:SKILL.md` | 401 | —— | 需 `GH_TOKEN` 鉴权；最硬的 Skill 文件信号 |
| `https://36kr.com/information/AI/` | 200 | HTML，25.3KB | 需 HTML 解析，结构易变 |
| `https://www.aibase.com/zh/news` | 200 | HTML，150KB | 需 HTML 解析，候选补充 |
| `https://rsshub.app/jiqizhixin/news`、`/36kr/newsflashes` | 超时 | —— | 公共 demo 不稳定，需自建实例 |
| GitHub 精选 Skills 仓库 trees | 200 | JSON | anthropics/skills 542 条、awesome-claude-skills 2048 条、alirezarezvani/claude-skills 7364 条，目录 diff 可行 |

## 10. 灵感浏览器采集 Skill（idea-browser-collector）设计

### 10.1 定位与边界

- **形态**：一个可被智能体调用的 Skill；智能体在内置浏览器走 **GUI 采集**，规避裸 HTTP 直打签名接口的风控；采完经既有 ingest 契约**自动回写草稿库**。
- **只采选题苗头**：标题 / 作者 / 互动 / 封面 / 链接 / 话题；分步做法、完整提示词、效果量化属人工闸口，未补齐不发布（见 §2.4）。
- **集合归属**：社媒教程苗头 → `ideas` 草稿；本人作品 → `videos` / 内容矩阵，两类不混用。

### 10.2 两层结构（高内聚、低耦合）

| 层 | 位置 | 职责 |
|---|---|---|
| Skill 指令层 | `.agents/skills/idea-browser-collector/SKILL.md` | 触发条件、平台入口、GUI 操作步骤、字段提取、风控节奏、登录接管规则、禁止项；不含站点私有实现 |
| 执行回写层 | `automation/src/adapters/ideas/social-browser.ts` + 复用 `core/ingest.ts` 提交器 | 浏览器采集 → `RawItem[]`；适配器只抓与解析，不加工、不落库（对齐 ARCHITECTURE §8.4 接口） |
| 配置 | `automation/config/sources.ts` | 平台开关、关键词、单轮上限、延迟区间 |

### 10.3 采集字段映射（RawItem → Idea 草稿）

| Idea 字段 | 来源 | 说明 |
|---|---|---|
| `id` / `slug` | 指纹 `sha1(platform + externalId)` | 幂等判重 |
| `title` | 帖子 / 视频标题 | 直接取 |
| `excerpt` | 简介 / 文案片段 | LLM 摘要兜底；无 Key 时截断原文 |
| `videoUrl` / `articleUrl` | 原文链接 | 详情「看视频 / 深度阅读」 |
| `cover` | 封面图 | 卡片配图 |
| `extra` | `platform / author / engagement{views,likes,collects,comments} / publishedAt` | 源特有信息，存扩展位 |
| `audience` / `taskType` | LLM 初判草稿 | 人工复核后定型 |
| `pain` / `solution` | 由 excerpt 初判 | 人工补痛点场景与方案 |
| `steps` / `prompt` / `effect` / `difficulty` | **留空** | 人工跑通验证后填，未补齐不发布 |
| 固定标记 | `source=auto`、`status=draft`、`aiGenerated=false`、`sourceName=平台` | 原始采集，非 AI 生成稿 |

### 10.4 风控与合规（GUI 路线）

- **真实浏览器环境**：真实 UA / 指纹 / 已登录会话；不直接逆向或直打签名 XHR（`wbi` / `x-s` / `a_bogus`）。
- **拟人节奏**：随机间隔、滚动加载、单轮每平台 ≤15 条、不并发；某源失败静默记日志，不阻塞其他平台。
- **登录 / 扫码 / 验证码 / 滑块**：暂停并人工接管（browserControl），不绕过；不读取、不保存、不导出密码与凭据；不抓私密内容。
- **会话隔离**：只复用浏览器本地登录态，不把 cookie / token 导出到脚本或落盘。

### 10.5 平台落地顺序（按 §9.1 可行性）

1. **B站（中高）**：搜索页读卡片，取标题 / UP 主 / 播放 / 点赞 / 封面 / 链接。
2. **小红书（中）**：先人工接管登录，再滚动读取标题 / 作者 / 点赞收藏 / 封面 / 链接。
3. **抖音（低）**：低频人工辅助，不挂无人值守。
4. **公众号（低）**：浏览器临时读取兜底；稳定订阅走自建 RSSHub 实例。

### 10.6 回写契约

- `POST {SITE_URL}/api/ingest`，Header `Authorization: Bearer ${INGEST_TOKEN}`。
- Body：`runId`（幂等键）、`pipeline="ideas-social-browser"`、`collection="ideas"`、`items[]`（单批 ≤50）。
- 服务端规则沿用 §7.2：指纹判重、`source=manual` 条目永不覆盖、外部源强制 `draft`、写 logs；返回 `added / skipped / failed`。
- 降级：未配 `INGEST_TOKEN` 或接口不可达 → `--dry` 落本地 JSON，不阻塞采集流程。

### 10.7 运行口径（待拍板，默认 A）

- **A（默认，按需智能体会话）**：人工在场，内置浏览器按需触发；可接管登录；不做无人值守 cron。
- **B（后续评估，定时无头）**：Playwright 持久化 profile 跑 cron；登录态易失效、风控高，抖音 / 小红书不稳；先在 B站验证稳定后再议。

### 10.8 依赖与前置（当前未实现项）

- `INGEST_TOKEN` 需在 Functions Env 与 `automation/.env` 配置；`functions/_helper.ts` 目前**尚未实现** ingest 端点与 token 常量时间比对校验。
- `ideas` 集合类型（`src/types/index.ts`）与 `/api/ideas` 路由待建。
- 浏览器执行前遵循 browser-use-automation Skill 规则；任何登录 / 验证码检查点强制人工接管。

---

## 11. 灵感源定稿（2026-11-14 联网核实版）

> 背景：§2.3/§2.4 的「外部源只给苗头、详情 100% 人工」结论建立在**标题级**社媒源之上。本轮按新判定标准重筛：**源必须同时给到 ①真实成品演示（看得到具体内容，不是光一个标题）②讲解正文（步骤/提示词/参数，文本级可得）**，据此淘汰一批、新收一批，落成本节定稿矩阵。§10 的浏览器采集 Skill 设计继续有效，作为 `link` 级源的人工接管通道。
> 实测方式：2026-11-14 本机 Code Mode fetch 26 个 URL（记录见 §11.7）；本机网络受限的源标注「部署出口复测」（GitHub Actions 出口网络与本机不同）。

### 11.1 contentLevel 三级判定（灵感条目新字段）

| 级别 | 定义 | 管道处理 |
|---|---|---|
| `full` | 成品演示 + 讲解正文都能从源直接取到（全文 / 字幕稿 / 参数 JSON） | 自动采集 → LLM 抽「痛点/步骤/提示词」草稿 → 人工跑通验证 |
| `link` | 成品演示可见；讲解正文需登录态浏览器人工读取 | 浏览器人工接管采集（§10）→ 人工补正文 |
| `hint` | 只有标题/封面/互动数，看不到内容 | **不单独作为灵感源**：并入热点选题，或不入 ideas |

### 11.2 已定源复核（抖音 / B站）

**抖音（定位：爆款选题雷达 + 登录态讲解文本）— `link`**
- `douhot.douyin.com`（抖音热点宝）实测 200（9KB 登录壳）：需创作者登录，提供热点榜 / 上升热点榜 / 话题榜 / 视频榜 / 同行爆款监控 → 负责「最近爆火的 AI 做法」苗头定位。
- 视频详情：本机匿名实测为 JSVMP 风控外壳（`jsvmprt`，73KB 无内嵌数据）；讲解文本线索 = 登录态 SSR 中的「AI 文稿」（自动生成文稿）+ 简介 + 置顶评论（提示词常在评论区）→ **待登录态浏览器验证**（§10 人工接管）。
- 配套工具：MediaCrawler `dy` 模式（★71,096，NON-COMMERCIAL，2026-11-09 仍在推送）可拿视频正文 + 全量评论。

**B站（中文侧唯一能自动拿到「讲解全文」的视频源）— `full`（登录态）**
- 苗头：搜索页 SSR（§9.1，中高可行）。
- 讲解正文三条路：① 简介全文（API 公开）；② 置顶评论（MediaCrawler `bili` 模式拿全量评论）；③ **AI 字幕**：`/x/player/wbi/v2` 需 wbi 签名 + SESSDATA——本机匿名实测 `code=0` 但 `subtitle` 为空，登录态才有 `ai-zh` 字幕 JSON（托管于 aisubtitle.hdslb.com）。
- 字幕稿 → LLM 抽 steps/prompt/pain 草稿 → 人工跑通验证（闸口不变）。

### 11.3 新增源矩阵（Tier 分层）

**Tier1 必接 · 讲解全文可自动拿（RSS / 字幕 / 全文，零或低登录）**

| 源 | 端点/工具 | 给什么 | 本机实测 | 备注 |
|---|---|---|---|---|
| 少数派 RSS | `https://sspai.com/feed` | 每批 10 条标题+摘要（excerpt-only，4.2KB） | ✅ 200 XML | 文章页公开可读 → 正文补全即 `full`；AI 用法教程密度高 |
| 公众号白名单 | wewe-rss 自建（★9,619，MIT，`fulltext` 模式） | 指定公众号全文 | 需自建+扫码订阅 | 唯一存活公众号自动桥（wechat-article-exporter 2026-07-30 阵亡）；2026-03 后维护放缓，失效走人工 |
| Reddit RSS | `reddit.com/r/<sub>/.rss`（LocalLLaMA / StableDiffusion / midjourney） | 帖子标题+链接+正文，自带热度/评论数 | ❌ 本机不通 | GitHub Actions 出口可达 |
| YouTube 字幕稿 | yt-dlp `--skip-download --write-auto-subs`（★207,601） | 教程口播全文 → LLM 抽步骤/提示词 | ❌ 本机不通 | Actions 可达；覆盖英文教程 |

**Tier2 爆火作品 + 完整参数（社区 API / 登录浏览器）**

| 源 | 入口 | 给什么 | 本机实测 | 备注 |
|---|---|---|---|---|
| Civitai | `/api/v1/images?nsfw=false&withMeta=true` | 每张图完整 prompt/negative/seed/steps/sampler/resources | ❌ 本机不通 | 匿名可用；配 API Key + NSFW 过滤；参数级 `full`，部署出口跑 |
| 即梦探索 | `jimeng.jianying.com/ai-tool/explore` | SSR 696KB 富数据；「查看创作过程」「做同款」 | ✅ 200 | 部分需登录；浏览器人工接管 |
| 可灵灵感社区 | `klingai.com/explore`（klingai.kuaishou.com 已重定向到 klingai.com） | 作品 + 生成参数 | ✅ 200（JS 壳） | 需登录；浏览器人工接管 |
| LiblibAI | `liblib.art` 模型广场返图区 + 工作流市场（2026-05 上线） | 返图提示词、工作流文件 | ✅ 200（27KB 客户端渲染壳） | 登录+滑块人工接管 |
| X KOL | Nitter 已死；路线 = 自建 RSSHub+auth_token / Grok Bot / FxTwitter 单帖 | 玩法分享帖正文 | —— | 按成本选型；默认浏览器苗头 |

**Tier3 官方示范库（低频同步，灵感 + 资源双料）**

| 源 | 端点 | 给什么 | 本机实测 | 备注 |
|---|---|---|---|---|
| OpenAI Cookbook | `raw.githubusercontent.com/openai/openai-cookbook` | 示例含完整 prompt | ✅ 200 | |
| awesome-chatgpt-prompts | prompts.chat（raw README 12.7KB） | 全量提示词 | ✅ 200 | |
| Anthropic Prompt Library | `docs.anthropic.com/en/prompt-library/library` | 完整提示词 | ❌ 区域屏蔽（302 → claude.com/app-unavailable-in-region） | Actions / 代理可达 |
| ~~DeepSeek 提示词库~~ | `api-docs.deepseek.com/zh-cn/prompt-library` | —— | ⚠️ **已下线**：所有路径回落「Your First API Call」兜底页，sitemap 70 条无 prompt 页 | 从源清单摘除，浏览器复核后再定 |

> WaytoAGI（飞书公开知识库 waytoagi.feishu.cn）为中文全套教程（AI 绘画/ComfyUI/即梦/LiblibAI），归入本层作低频参考源；**GitHub 无官方仓库**（`WaytoAGI/wayto-agi` 实测 404，org 下仅 1 个无关旧仓），文档不引用仓库地址。

**Tier4 工作流模板**

| 源 | 端点 | 给什么 | 本机实测 | 备注 |
|---|---|---|---|---|
| n8n Templates API | `api.n8n.io/templates/search`（totalWorkflows 9,843，AI 分类过滤可用）+ `/workflows/templates/<id>` | 工作流 JSON 全量 → LLM 抽「步骤+提示词」草稿 | ✅ 200 JSON | 全自动可达 |
| Coze 模板广场 | `coze.cn/explore`、`/open/templates/market` | bot 模板 + 搭建步骤 | ✅ 200（JS 壳，数据走 XHR） | 浏览器采集 |
| OpenArt Workflows / ComfyWorkflows | `openart.ai/workflows`、`comfyworkflows.com` | Comfy 工作流 JSON（含提示词） | ❌ 本机不通（REFUSED / RESET） | 部署出口复测 |

### 11.4 明确不接（维持/新增结论）

- **HN Show HN / Product Hunt / GitHub 新库**：降为选题苗头，不再单独做灵感源（苗头需求由热点模块覆盖，避免空卡）。
- **Sora**：产品 2026-04-26 已下线，不可作源。
- **Nitter / X 公共免费通道**：2026-08/09 ceast-and-desist、仓库 2026-10-09 归档、xcancel 返回 451——已死。
- **公众号自动桥**：仅存 wewe-rss（微信读书路线）；搜狗微信浏览器路线维持「临时兜底」。
- **小红书 / 快手**：仅浏览器苗头（反爬/登录墙维持原判）。

### 11.5 采集工具链（定稿）

| 工具 | 用途 | 实测状态 | 许可/风险 |
|---|---|---|---|
| MediaCrawler（NanmiCoder） | 抖音/B站/小红书/知乎/微博 正文+评论（search/detail/creator 三模式） | ★71,096，2026-11-09 活跃 | **NON-COMMERCIAL**：个人站研究用途，不得商用分发；账号风控要求低频拟人 |
| wewe-rss（cooderl） | 公众号全文 RSS（微信读书路线） | ★9,619，MIT；2026-03 后维护放缓 | 自建 + 扫码；上游失效则人工兜底 |
| yt-dlp | YouTube 字幕稿下载 | ★207,601，Unlicense | 稳定成熟 |
| Civitai API | 图像生成参数全量 | 本机不通，部署复测 | `nsfw=false` + API Key |
| n8n Templates API | 工作流 JSON | ✅ 200 | 公开 |
| RSSHub 自建实例 | 微博/X/知乎/B站 cookie 路由 | 公共实例不可用 | 需 `WEIBO_COOKIES` / `TWITTER_AUTH_TOKEN` / `BILIBILI_COOKIE_{uid}` / `ZHIHU_COOKIES` 等配置 |
| 浏览器人工接管（§10 Skill） | 即梦/可灵/LiblibAI/Coze/热点宝/抖音 | 设计完成 | 登录/滑块/验证码一律人工接管，不绕过 |

### 11.6 管道落地要求（对 automation 的改动清单）

1. **新字段**：`RawItem`/Idea 增加 `contentLevel: "full" | "link" | "hint"`（§10.3 映射表同步加一行）；`hint` 级不进 ideas 集合（并入热点或丢弃）。
2. **新增 adapters**（`automation/src/adapters/ideas/`）：`transcript-miner.ts`（B站字幕 / YouTube 字幕 / 公众号全文 → LLM 抽步骤与提示词）、`prompt-library.ts`（Cookbook / awesome-prompts / n8n JSON → 草稿）、`media-gallery.ts`（Civitai API 部署出口跑；即梦/可灵/LiblibAI 走 §10 浏览器）。
3. **加工链固定**：讲解正文 → LLM 抽「痛点/步骤/提示词初稿」（`aiGenerated:true`）→ 人工跑通验证；效果量化 `effect` 必须本人实测（硬闸口不变）。
4. **网络差异**：本机不通但 Actions 出口预期可达 = Reddit / YouTube / Civitai / OpenArt / ComfyWorkflows / Anthropic docs；本机已通 = sspai / n8n / 即梦 / 可灵 / coze / liblib / 抖音外壳 / douhot。部署后逐源复测并更新本节。
5. **合规红线**：MediaCrawler NON-COMMERCIAL + 低频拟人；登录/验证码/滑块人工接管不绕过、不落盘凭据；Civitai NSFW 过滤；不抓私密内容。

### 11.7 本轮实测记录（2026-11-14，本机 Code Mode fetch）

| URL | 状态 | 大小/关键标记 | 结论 |
|---|---|---|---|
| `sspai.com/feed` | 200 | XML 4.2KB，10 条 | excerpt-only，文章页公开可补全 |
| `api-docs.deepseek.com/zh-cn/prompt-library`（及 3 个变体） | 200 | 51KB，均回落「Your First API Call」 | **提示词库页面已不可达** |
| `api-docs.deepseek.com/sitemap.xml` | 200 | 70 条 | 无任何 prompt 页 → 页面下线/重构 |
| `docs.anthropic.com/en/prompt-library/library` | 302 | finalUrl = claude.com/app-unavailable-in-region | 区域屏蔽 |
| `api.n8n.io/templates/search?category=AI` | 200 | JSON 99KB，totalWorkflows 9843 | 可用 |
| `civitai.com/api/v1/images?…` | — | ECONNREFUSED | 本机不通 |
| `openart.ai/workflows` | — | ECONNREFUSED | 本机不通 |
| `comfyworkflows.com` | — | ECONNRESET | 本机不通 |
| `reddit.com/r/StableDiffusion/.rss` | — | ECONNREFUSED | 本机不通（同 §8.2 记录） |
| `youtube.com` | — | ECONNREFUSED | 本机不通 |
| `m.weibo.cn/api/container/getIndex` | 432 | 0B | 风控，需 cookie |
| `www.douyin.com/video/7412594659304843539` | 200 | HTML 73KB，`jsvmprt` 外壳 | 无内嵌数据；「AI 文稿」待登录态验证 |
| `douhot.douyin.com` | 200 | 9KB，「热点」命中 | 登录壳可达 |
| `jimeng.jianying.com/ai-tool/explore` | 200 | 696KB 富 SSR，「创作/灵感」命中 | 数据丰富，浏览器可读 |
| `klingai.kuaishou.com` → `klingai.com/app` | 200 | 175KB | **域名已重定向** |
| `klingai.com/explore` | 200 | 204KB JS 壳 | 客户端渲染 |
| `coze.cn/open/templates/market`、`/explore` | 200 | 67–89KB JS 壳 | 数据走 XHR，浏览器采集 |
| `www.liblib.art` | 200 | 27KB 壳 | 客户端渲染 |
| `raw.githubusercontent.com/openai/openai-cookbook/main/README.md` | 200 | 1.2KB | 可用 |
| `raw.githubusercontent.com/f/awesome-chatgpt-prompts/main/README.md` | 200 | 12.7KB | 可用 |
| `api.bilibili.com/x/player/wbi/v2?…`（匿名） | 200 | code=0 | subtitle 为空 → 登录态才有字幕 |
| `api.github.com/repos/WaytoAGI/wayto-agi` | 404 | —— | **仓库名不存在**（org 实测仅 1 个无关旧仓）→ WaytoAGI 以飞书知识库为准 |
| `api.github.com/repos/NanmiCoder/MediaCrawler` | 200 | ★71,096 | NON-COMMERCIAL（license: NOASSERTION） |
| `api.github.com/repos/cooderl/wewe-rss` | 200 | ★9,619 | MIT |
| `api.github.com/repos/yt-dlp/yt-dlp` | 200 | ★207,601 | Unlicense |

---

## 附录 B：与其他文档的关系

- 字段定义以 `DESIGN.md` Part 3 为准；分层与自动化细则以 `ARCHITECTURE.md` §8 为准；落地路线见 `IMPLEMENTATION-PLAN.md`。
- 本文 v2 取代 v1「按可爬性分级」的视角；v1 中的 A/B/C/D 技术分级仅保留在附录 A 作为可达性参考。
