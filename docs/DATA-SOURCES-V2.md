# 数据源重构清单（实测版）

> 本文只回答一件事：**每个模块到底有哪些数据源、每个源实际采到了哪些具体字段、还差什么。**
> 所有字段名都是服务器真实返回的，连不上就记连不上，拿不到就写拿不到，没有一条是推测填充的。

---

## 0 · 先说人话：这轮做了什么

选源口径：**先看页面要展示什么字段，再去找能产出这些字段的源**。做法是把候选源挨个真跑一遍，看它真实返回什么，再决定要不要。

- 首轮探测 **63 个端点**（`probe-sources-v2.mjs`）
- 对返回 HTML / 404 / 403 的源，换正确地址**复测 19 个**（`probe-sources-v2b.mjs`）
- 对关键源做**嵌套字段深挖**（`probe-sources-v2c.mjs`）：n8n 模板节点、GitHub `SKILL.md`、B站视频数据
- 实采时间：`2026-11-14T04:02:22.751Z`（首轮），补测同日
- 结果：**37 个端点 HTTP 200 且解析出内容**；按「能不能产出结构化条目」再分级，可直进采集管道的 **31 个**，剩下 6 个只有站点级 meta 或业务码报错，不计入可用源。端点按 URL 计；GitHub Search API 的不同查询条件算同一类能力，不重复算作「源」
- 「可用」不等于「能覆盖需求」。逐字段对账见 §1

**证据文件**（都在 `automation/probe/`）：

| 文件 | 内容 |
|---|---|
| `sources-v2-result.json` / `.md` | 63 端点逐源真实字段、条数、失败原因 |
| `sources-v2b-result.json` | 19 个修正地址复测 + B站 / GitHub trees 嵌套字段 |
| `sources-v2c-result.json` | n8n `nodes` 内部、GitHub `SKILL.md` 正文、B站 `stat` 真实数值 |
| `probe-sources-v2*.mjs` | 三个可重跑的实采脚本 |

**一个必须说清的边界**：本机跑不通的源，我另外用服务端出口交叉验证过（`huggingface.co`、`reddit.com`、`rsshub.app` 三个域同样 `fetch failed`）。所以这批源**不能断言「已失效」**，只能记「本次环境不可达，部署到 Cloudflare Workers / GitHub Actions 出口后必须复测」。§7 有完整清单。

---

## 1 · 覆盖度总账（先看结论）

页面真正要展示的字段，逐个对账：

| 页面字段 | 现在能自动拿到吗 | 靠哪些源 | 剩下的谁补 |
|---|---|---|---|
| 热点卡：标题 / 链接 / 日期 / 来源 | **能**，22 个 RSS/Atom 源，单次合计 763 条 | §2 全部源 | 摘要要清洗 HTML 标签 |
| 热点卡：一句话摘要 | **部分**，多数源有 `description`；TLDR AI 无 `description` | §2 | 人工润色；未给摘要的源靠 `content:encoded` 截首段 |
| 热点详情：正文 | **能（本轮最大补强）**，10 个源给 `content:encoded` / Atom `content` | 爱范儿、MS Research、AWS ML、Cloudflare、Karpathy、Raschka、Interconnects、One Useful Thing、Import AI、Ben's Bites | 正文是**别人写的原文**，不是我的观点；只能当「原报道」引用 |
| 热点卡 / 详情：封面图 | **能**，5 个源给 `enclosure` | Cloudflare、Raschka、Interconnects、One Useful Thing、Ben's Bites | 其余源需人工配图或走原站 `og:image` |
| 热点：热度 1–4 级 | **部分**，真互动量有 4 类口径 | HN `points`/`num_comments`；RSS `slash:comments`/`thr:total`；GitHub `stargazers_count`；n8n `totalViews` | **口径不统一，不能混算成「全网热度」**，需归一化 + 人工复核 |
| 热点详情：我的观点 / why | **完全不能** | 无 | 人工，这是站点人设核心 |
| 热点详情：TRY IT 最小实验 + 可复制指令 | **完全不能** | 无 | 人工跑通后写 |
| 灵感：分步做法 | **部分**，只能给「用了哪些节点」的骨架 | n8n `nodes[].name`（17 个节点类型）、GitHub 教程仓正文 | 完整步骤人工 |
| 灵感：完整提示词 | **本轮实测拿不到** | n8n 模板详情接口 404，`nodes` 内无 `parameters`、无 prompt | 人工 / 登录态按需会话 |
| 灵感：效果量化 / 难度 | **完全不能** | 无 | 必须本人跑通验证 |
| 资料：名称 / 描述 / star / 语言 / 推送时间 / 链接 | **能**，GitHub API 字段最全（70+ 字段） | §4 | 国内可用性 / 定价 / 亲测理由人工 |
| 资料：Skill 判定 / 正文 | **能** | `git/trees` 里 `SKILL.md` 硬信号 + raw 正文 | 安装命令人工核验 |
| 资料：工具目录站条目 | **不能** | Futurepedia 只给站点级 `ld+json`；TAAFT / Toolify 403 | 全字段人工录入 |
| 矩阵：B站单条作品（封面/播放/点赞/评论/时长/发布时间） | **能**，字段齐全 | `x/web-interface/view` | 需要已知 BV/aid 列表 |
| 矩阵：B站「自动发现我新发的稿子」 | **不能** | `wbi/arc/search` 实测 `code:-352 风控校验失败` | 人工维护作品 ID 列表，或申请开放平台授权 |
| 矩阵：公众号阅读数 / 在看数 | **完全不能** | 无公开接口 | 人工，且搜狗微信入口返回反爬页 |
| 矩阵：小红书 / 快手 / 视频号作品卡 | **完全不能** | 登录墙 + 反爬 | 人工补卡 |

**一句话结论**：**列表页的字段基本齐了**——标题、链接、日期、来源之外，正文、封面、评论数都有真实源能供；**详情页值钱的内容 100% 靠人工**，因为那些字段本身就不存在于公开数据里。

---

## 2 · 模块 1：AI 热点（hotspots）

### 2.1 页面要什么

- 卡片：热度徽章（1–4 级）、类型（新闻 / 玩法）、标题、一句话摘要、日期 + 来源、原文链接、可选封面
- 详情页：标题、why（我的判断）、MD 正文、TRY IT 最小实验 + 一段可复制指令、原报道链接、相关资源

### 2.2 中文媒体（6 个可用）

一行一个源。「真实字段」列是实际解析出来的标签名。

| 源 | 端点 | 采集方式 | 实测 | 单次条数 | 真实字段 | 能供页面哪些字段 | 还缺什么 |
|---|---|---|---|---|---|---|---|
| 量子位 | `qbitai.com/feed` | RSS / HTTP GET | 200 | 10 | `title, link, pubDate, description, guid, category, dc:creator` | 标题、链接、日期、摘要、来源、分类、作者 | 无互动量、无全文、无封面 |
| 雷锋网 | `leiphone.com/feed` | RSS | 200 | 20 | `title, link, pubDate, description, category, comments` | 同上 + 评论入口 | 无互动量数值、无全文 |
| 爱范儿 | `ifanr.com/feed` | RSS | 200 | 20 | `title, link, pubDate, description, content:encoded, guid, category, dc:creator, slash:comments, wfw:commentrss, source` | **全文**、**评论数**、作者、分类、来源 | 无封面；需 AI 词表过滤（样本是华为问界，非 AI） |
| IT之家 | `ithome.com/rss` | RSS | 200 | 60 | `title, link, pubDate, description, guid` | 标题、链接、日期、摘要 | 条数最多但最杂，必须收紧 AI 词表；无全文 |
| 阮一峰科技爱好者周刊 | `ruanyifeng.com/blog/atom.xml` | Atom | 200 | 3 | `entry, title, link, id, published/updated, content, author, category` | **全文**、标题、链接、日期、作者 | 周更，条数少，非 AI 垂类 |
| 宝玉 AI | `baoyu.io/feed.xml` | RSS | 200 | 50 | `title, link, pubDate, description, guid, category, author` | 标题、链接、日期、摘要、分类、作者 | 无互动量、无全文、无封面 |

### 2.3 官方 / 研究 / 工程博客（9 个可用）

| 源 | 端点 | 实测 | 条数 | 真实字段 | 能供页面哪些字段 | 还缺什么 |
|---|---|---|---|---|---|---|
| Microsoft Research | `microsoft.com/en-us/research/feed/` | 200 | 10 | `title, link, pubDate, description, content:encoded, guid, category, dc:creator` | **全文**、标题、链接、日期、作者 | 无互动量 |
| NVIDIA Developer Blog | `developer.nvidia.com/blog/feed/` | 200 | 100 | `entry, title, link, published, summary, content, author, name, category, thr:total` | **全文**、**评论总数 `thr:total`**、作者、分类 | 条数最多，需过滤 |
| AWS ML Blog | `aws.amazon.com/blogs/machine-learning/feed/` | 200 | 20 | `title, link, pubDate, description, content:encoded, guid, category, dc:creator` | **全文**、标题、链接、日期、作者 | 无互动量 |
| Cloudflare Blog | `blog.cloudflare.com/rss/` | 200 | 20 | `title, link, pubDate, description, content:encoded, enclosure, guid, category, dc:creator` | **全文 + 封面**、标题、链接、日期、作者 | 无互动量 |
| BAIR Blog | `bair.berkeley.edu/blog/feed.xml` | 200 | 10 | `title, link, pubDate, description, guid` | 标题、链接、日期、摘要 | 无全文、无互动量 |
| Lilian Weng | `lilianweng.github.io/index.xml` | 200 | 53 | `title, link, pubDate, description, guid` | 标题、链接、日期、摘要 | 深度长文但 feed 只给摘要 |
| Eugene Yan | `eugeneyan.com/rss/` | 200 | 212 | `title, link, pubDate, description, guid` | 标题、链接、日期、摘要 | 全量历史，需按时间窗截断 |
| Andrej Karpathy | `karpathy.bearblog.dev/feed/?type=rss` | 200 | 10 | `title, link, pubDate, description, content:encoded, guid` | **全文**、标题、链接、日期 | 更新频率低 |
| Sebastian Raschka | `magazine.sebastianraschka.com/feed` | 200 | 20 | `title, link, pubDate, description, content:encoded, enclosure, guid, dc:creator` | **全文 + 封面**、标题、链接、日期 | 无互动量 |

### 2.4 Newsletter（6 个可用）

首轮探测里几个 Newsletter 地址返回 404 / 403，换正确域名与路径后复测通过。

| 源 | 端点（正确地址） | 实测 | 条数 | 真实字段 | 能供页面哪些字段 | 还缺什么 |
|---|---|---|---|---|---|---|
| The Rundown AI | `therundown.ai/feed` | 200 | 50 | `title, link, pubDate, description, guid, category` | 标题、链接、日期、摘要、分类 | 无全文 |
| Interconnects | `interconnects.ai/feed` | 200 | 20 | `title, link, pubDate, description, content:encoded, enclosure, guid, dc:creator, source` | **全文 + 封面**、标题、链接、日期、作者 | 部分全文是付费墙后的截断（样本摘要写 "for paid subscribers"） |
| One Useful Thing | `oneusefulthing.org/feed` | 200 | 20 | `title, link, pubDate, description, content:encoded, enclosure, guid, dc:creator` | **全文 + 封面**、标题、链接、日期、作者 | 无互动量 |
| TLDR AI | `tldr.tech/rss/ai` | 200 | 20 | `title, link, pubDate, guid, category, dc:creator` | 标题、链接、日期、分类、作者 | **无 `description`**，只有标题级；需点进去才有内容 |
| Import AI | `importai.net/feed` | 200 | 10 | `title, link, pubDate, description, content:encoded, slash:comments, post-id, guid, category, dc:creator` | **全文**、**评论数**、标题、链接、日期 | 无封面 |
| Ben's Bites | `bensbites.com/feed` | 200 | 20 | `title, link, pubDate, description, content:encoded, enclosure, guid, dc:creator` | **全文 + 封面**、标题、链接、日期、作者 | 无互动量 |

### 2.5 社区 / 开源 / 论文结构化源（3 个可用，其中 2 个带真实数字）

| 源 | 端点 | 实测 | 真实字段 | 数字口径 | 能供页面哪些字段 |
|---|---|---|---|---|---|
| Hacker News Algolia | `hn.algolia.com/api/v1/search` | 200 | `objectID, title, url, author, created_at, created_at_i, points, num_comments, story_id, children, _tags, updated_at` | `points` 分数 + `num_comments` 评论数（样本 4229 分 / 1668 评） | 标题、链接、时间、作者、**热度** |
| GitHub Search API | `api.github.com/search/repositories` | 200 | 共 70+ 字段，关键：`full_name, description, html_url, stargazers_count, watchers_count, forks_count, open_issues_count, language, license, topics, homepage, created_at, updated_at, pushed_at, archived, fork, size, score, owner{}` | `stargazers_count` / `forks_count` | 项目名、描述、语言、**star 数**、更新时间、标签、链接 |
| arXiv cs.AI | `export.arxiv.org/api/query` | 200 | `entry, title, id, link, published, updated, summary, author, category, arxiv:primary_category, arxiv:comment` | 无 | 论文标题、摘要、作者、分类、链接、日期 |

> **热度口径必须说人话**：现在有 4 种真实数字——HN 的分数/评论数、部分 RSS 的 `slash:comments` / `thr:total` 评论数、GitHub 的 star、n8n 的浏览数。**它们不是同一个东西，不能直接加权算成一个「全网热度」**。热度徽章只能是「同源内归一化 + 人工复核」，这一点不能靠换源解决。

### 2.6 这个模块的分界线

- **自动给**：标题、链接、日期、来源、分类、作者、摘要、10 个源的正文、5 个源的封面、部分源的评论数 / star
- **人工补**：why（我的判断）、MD 观点正文、TRY IT 最小实验、可复制指令、类型判定、热度徽章终值、相关资源关联
- **过滤是硬要求**：IT之家 60 条、NVIDIA 100 条、Eugene Yan 212 条里有大量非 AI 内容，必须走收紧词表 + 7 天时间窗，否则草稿箱会被噪声淹没

---

## 3 · 模块 2：AI 灵感（ideas）

### 3.1 页面要什么

分步做法（完整步骤）、完整提示词、效果量化、难度、成品演示 / 封面、痛点。

### 3.2 逐源实测

| 源 | 端点 | 实测 | 真实字段 | 能给页面什么 | 关键缺口 |
|---|---|---|---|---|---|
| n8n Templates API | `api.n8n.io/api/templates/search?page=1&rows=5` | 200 | 根：`totalWorkflows, workflows, filters`；单条：`id, name, description, totalViews, price, purchaseUrl, user{id,name,username,bio,verified,links}, createdAt, nodes[]` | 模板名、说明全文、**浏览数**、价格、作者、创建时间、节点清单 | 见下方「重要更正」 |
| n8n 模板 `nodes[]` 内部 | 同上 | — | 每个节点：`id, icon, name, codex{data}, group, defaults, iconData, displayName, typeVersion, nodeCategories`；样本 17 个节点，如 `n8n-nodes-base.emailSend`、`@n8n/n8n-nodes-langchain.agent` | **步骤骨架**：能看出这个工作流用了哪些节点、大致流程 | `nodesWithParameters = 0`、`nodesWithPromptText = 0` —— **没有参数值、没有提示词全文** |
| n8n 模板详情 | `/api/templates/11807`、`/api/templates/11807/workflow` | **404** | 无 | 无 | 拿不到可复制的 workflow JSON |
| n8n Workflows 页 | `n8n.io/workflows/` | 200 | 只有 `__NUXT__` 标记 + `og:title` 等站点级 meta | 无条目数据 | 列表是 JS 渲染，HTML 里没有条目 |
| LangChain Hub | `smith.langchain.com/hub` | 200 | 只有 `og:title` / `og:description` 等 meta | 无条目数据 | 同上 |
| GitHub 搜 n8n 模板仓 | `api.github.com/search/repositories?q=n8n+templates...` | 200 | 仓库 70+ 字段 | 候选仓库列表（里面可能有 workflow JSON 文件） | 需二次 `git/trees` 才能确认有 JSON |
| GitHub 搜 ComfyUI 工作流 | `...?q=comfyui+workflow...` | 200 | 同上 | 候选仓库列表 | 同上 |
| GitHub 搜 prompt 库 | `...?q=awesome-prompts...` | 200 | 同上 | 候选仓库列表 | 同上 |
| GitHub `git/trees` | `api.github.com/repos/anthropics/skills/git/trees/main?recursive=1` | 200 | `sha, url, tree[{path,mode,type,sha,url}], truncated`；实测 **542 个 path**、`truncated=false`、其中 **20 个 `SKILL.md`** | 全站文件清单，可定位教程 / 模板 / SKILL.md | 只是路径，正文要再拉 raw |
| GitHub raw `SKILL.md` | `raw.githubusercontent.com/anthropics/skills/main/skills/academy-guide/SKILL.md` | 200 | 7715 字节；YAML frontmatter 只有 `name, description`；正文 headings：`Purpose / Rules / The catalog` | 名称、描述、**正文全文** | 没有安装量、评分、难度、效果 |
| PromptHero | `prompthero.com/` | 不可达 | — | — | §7 |

> **实测结论（不能吹的地方）**：n8n 模板 API 返回的 `nodes` 是**节点类型目录**，不是可导入的工作流。实测 17 个节点里带 `parameters` 的是 0 个、含 prompt 文本的是 0 个，模板详情两个候选路径都返回 404。它能自动产出的是「**这个玩法用了哪些节点、大致分几步**」的骨架，**不产出完整提示词、参数值、seed、steps 这类可复制参数**。

### 3.3 这个模块的分界线

- **自动给**：选题、说明全文、节点步骤骨架、浏览数、作者、Skill 正文
- **人工补**：完整步骤、完整提示词、参数、效果量化、难度、成品演示、痛点
- **硬闸口不变**：`effect` 留空直到本人跑通验证；`hint` 级（只有标题/封面/互动）不进 ideas

---

## 4 · 模块 3：资料库（resources）

### 4.1 页面要什么

名称、分类、一句话说明、链接、标签、star / 安装量、更新时间、封面、国内可用性、定价、亲测理由。

### 4.2 逐源实测

| 源 | 端点 | 实测 | 真实字段 | 能给页面什么 | 还缺什么 |
|---|---|---|---|---|---|
| GitHub Search API | `api.github.com/search/repositories?q=topic:llm` | 200 | `full_name, name, description, html_url, homepage, language, license, topics, stargazers_count, watchers_count, forks_count, open_issues_count, size, score, created_at, updated_at, pushed_at, archived, fork, is_template, default_branch, visibility, owner{login,avatar_url}` 等 70+ 字段 | 名称、说明、链接、语言、标签、star、推送时间、许可证、作者头像 | 国内可用性、定价、亲测理由；需 star 下限 + 排除 fork/archived |
| GitHub topic 宽发现 | `...?q=topic:mcp-servers` / `topic:agent-skills` | 200 | 同上 | MCP / Skills 候选仓 | topic 噪声大，需 `SKILL.md` 硬信号复核 |
| GitHub `git/trees` | `.../git/trees/main?recursive=1` | 200 | 542 path / 20 `SKILL.md`（`anthropics/skills`） | 判定「这是离散 Skill 包」还是「框架 / 应用」 | 只是路径 |
| GitHub raw `SKILL.md` | `raw.githubusercontent.com/.../SKILL.md` | 200 | frontmatter `name, description` + 正文 Markdown | 名称、描述、正文全文 | 安装命令需 LLM 抽草稿 + 人工核验 |
| GitHub raw 仓库 README | `raw.githubusercontent.com/anthropics/skills/main/README.md` | 200 | 纯文本，13 个标题 | 清单仓说明 | 非条目源 |
| Futurepedia | `futurepedia.io/` | 200 | 只有 `ld+json`、`og:title`、`og:description`、`og:image` 等**站点级** meta | 站点名 / 站点封面，**没有工具条目列表** | 条目列表需抓 XHR 或浏览器渲染 |
| There's An AI For That | `theresanaiforthat.com/` | **403** | — | — | §7 |
| Toolify | `toolify.ai/` | **403** | — | — | §7 |
| MCP servers README | `raw.githubusercontent.com/modelcontextprotocol/servers/main/README.md` | 超时 | — | — | 同域其他文件可达，判断为偶发超时，需重试 |

### 4.3 这个模块的分界线

- **自动给**：项目名、说明、语言、标签、star、推送时间、许可证、链接、Skill 判定与正文
- **人工补**：分类归属、国内可用性、定价、亲测理由、安装命令核验
- **不自动**：工具目录站（无条目级公开数据）、提示词包（易过时、字段主观）

---

## 5 · 模块 4：内容矩阵（media）

### 5.1 页面要什么

平台、标题、封面、播放 / 阅读、点赞、评论、发布时间、链接。

### 5.2 逐源实测

| 源 | 端点 | 实测 | 真实字段 | 能供页面哪些字段 | 关键缺口 |
|---|---|---|---|---|---|
| B站 单视频详情 | `api.bilibili.com/x/web-interface/view?aid=170001` | 200 `code:0` | 外层 `code, message, ttl, data`；`data`：`bvid, aid, title, pic, pubdate, ctime, desc, duration, tname, owner{mid,name,face}, stat{aid,view,danmaku,reply,favorite,coin,share,like,dislike,now_rank,his_rank,evaluation}, pages[], dimension{}, rights{}, subtitle{}` | **封面、标题、简介、时长、发布时间、UP 主、播放、弹幕、评论、收藏、投币、分享、点赞** | 需要已知 `aid` / `bvid`，不会自己发现新稿 |
| B站 投稿列表 | `api.bilibili.com/x/space/wbi/arc/search?mid=2&ps=5` | 200 但 `code:-352` | `{code:-352, message:"风控校验失败", ttl:1, data:{v_voucher}}` | **无** | 无 wbi 签名 / cookie 拿不到投稿列表；「自动同步我新发的稿子」不成立 |
| B站 关系数 | `api.bilibili.com/x/relation/stat?vmid=2` | 200 | `mid, following, follower, whisper, black` | 粉丝数、关注数 | 无作品数据 |
| 搜狗微信搜索 | `weixin.sogou.com/weixin?type=2&query=AI` | 200 | 只有 `viewport` meta，标题是「AI的相关微信公众号文章 – 搜狗微信搜索」 | **无** | 返回反爬 / 验证页，拿不到文章列表 |

真实样本（B站 `view`，用于校准字段含义，不是页面数据）：
`BV17x411w7KC` / `stat.view = 45848120` / `stat.like = 943870` / `stat.reply = 184329` / `stat.favorite = 876776` / `stat.coin = 295151` / `duration = 2412` 秒 / `pubdate = 1320850533`。

> **本轮没有复测**的源：个人博客 Hexo RSS、GitHub 用户仓库 / events、公众号 wewe-rss 自建桥、抖音 RSSHub 路由。这些沿用〔调研〕里的既有结论，本文不把没跑过的东西写成实测。

### 5.3 这个模块的分界线

- **能自动**：在「已知作品 ID 列表」的前提下，逐条拉 B站详情，把封面 / 播放 / 点赞 / 评论 / 时长补齐；博客 RSS / GitHub 自有源字段齐、可直发
- **不能自动**：自动发现新投稿（风控）、公众号阅读数 / 在看数、小红书 / 快手 / 视频号作品卡
- **人工补**：作品 ID 清单维护、导读校对、桥失效后手录

---

## 6 · 模块 5：完全不采集

| 模块 | 原因 |
|---|---|
| `products` 自研产品 | 定位、决策、实测指标、截图都是我自己的判断和亲测数据，外部源不存在 |
| `services` 服务报价 | 定价、交付承诺是主观商业决策 |
| `profile` 个人画像 | 自我介绍、经历、能力边界必须本人写 |
| 首页聚合 | 消费站内已发布数据，不采集外部 |

---

## 7 · 本次不可达清单（分清原因，不误判）

| 类别 | 源 | 实测结果 |
|---|---|---|
| **本机 + 服务端出口都不通**（需部署后复测） | `huggingface.co` 全域（`api/models`、`api/spaces`、`api/datasets`、`blog/feed.xml`）、`reddit.com` 两个 `.json`、`rsshub.app` 公共实例全部 8 条路由、`research.google`、`importai.substack.com`、`prompthero.com`、`github.com/trending` | `fetch failed` / 超时；用另一条网络出口交叉验证同样失败，**不能断言源已失效** |
| **明确 403 / 404** | There's An AI For That（403）、Toolify（403）、Ben's Bites 旧域名 `bensbites.beehiiv.com`（403）、The Neuron（403）、TLDR AI 旧路径 `tldr.tech/ai/rss`（404）、AlphaSignal（404）、AIBase 三个地址（404 / 空）、`www.aibase.com/zh/rss`（404） | 换地址后有 3 个救回来了（TLDR、Import AI、Ben's Bites），其余仍未找到可用 feed |
| **返回 HTML 而非 feed** | 机器之心 `/rss`、`/rss.xml`、`/feed`；36氪 `/feed`、`/feed-newsflash`；LangChain `blog.langchain.dev/rss/`、`blog.langchain.com/rss/`、`changelog.langchain.com/rss` | 200 但 `text/html`，无 `item/entry`；要么被反爬挡回首页，要么站点已不提供 RSS |
| **HTTP 200 但业务失败** | B站 `wbi/arc/search`（`code:-352 风控校验失败`）、搜狗微信（反爬页） | 不能计入可用源 |
| **偶发超时** | `modelcontextprotocol/servers/main/README.md` | 同域 `anthropics/skills` 的 raw 文件 200，判断为偶发，需重试 |

**RSSHub 的处置**：公共实例 8 条路由全不通。这一层不是「源不行」，是**没有自建实例**。要做知乎热榜 / 微博热搜 / 36氪快讯 / 掘金周榜 / 财联社电报 / 少数派 Matrix / B站用户投稿，必须先自建 RSSHub 并配 `ZHIHU_COOKIES` / `WEIBO_COOKIES` / `BILIBILI_COOKIE_{uid}`。**在自建实例跑通并留下样本之前，这些源一律不进定时管道。**

---

## 8 · 客观不可能自动覆盖的字段（换源也解决不了）

| 字段 | 为什么不可能 |
|---|---|
| why / 我的观点 / TRY IT 实验 / 可复制指令 | 这些是我的判断和亲测动作，公开数据里不存在；让 LLM 代写就是编造 |
| 灵感的效果量化、难度 | 必须本人跑通才有数值 |
| 资料库的国内可用性、定价、亲测理由 | 主观判断，且随时变化 |
| 公众号阅读数 / 在看数 | 微信不开放，自建桥也拿不到 |
| 小红书 / 快手 / 视频号作品数据 | 登录墙 + 反爬，不做无人值守 |
| 「全网热度」 | 各源数字口径不同（分数 / 评论数 / star / 浏览数），没有统一分母 |
| 登录墙后的正文、付费 Newsletter 全文 | 需要凭据，且合规上不做自动绕过 |

---

## 9 · 落地顺序与所需凭据

| 优先级 | 动作 | 依据 |
|---|---|---|
| P0 | 把 22 个 RSS/Atom 源接进 `rss-generic` 适配器，`content:encoded` / `enclosure` / `slash:comments` / `thr:total` 单独解析成字段 | 本轮实测字段，覆盖度提升最大、无需凭据 |
| P0 | 收紧 AI 词表 + 7 天时间窗 + 二次相关性复核 | IT之家 60 条 / NVIDIA 100 条 / Eugene Yan 212 条的噪声实测 |
| P1 | `hackernews`、`github-search`、`arxiv` 三个适配器；热度按同源内归一化，不跨源混算 | §2.5 |
| P1 | `bili-by-id`：人工维护 BV/aid 清单 → 逐条拉 `view` 补全字段 | §5.2；投稿列表风控不可得 |
| P1 | `skills-discovery`：`git/trees` → `SKILL.md` 硬信号 → raw 正文 | §4.2 实测 542 path / 20 `SKILL.md` |
| P2 | 自建 RSSHub 实例 + cookie，跑通后再逐条评估中文热榜源 | §7 |
| P2 | 部署到 Cloudflare Workers 出口后，把 §7 的不可达源逐源复测并回写结论 | 本机 ≠ 生产出口 |
| P2 | 工具目录站若要接，需先抓到条目级 XHR / `ld+json` 列表并留样本 | Futurepedia 目前只有站点级 meta |

**所需凭据**：`GH_TOKEN`（GitHub 搜索 / trees 提额）、`INGEST_TOKEN`（写入口）、自建 RSSHub 的各类 cookie、B站开放平台授权（若要自动发现投稿）。**本轮没有改动任何采集脚本、后端接口或站点代码。**

**待确认**：
1. 是否接受「热度按同源归一化」而不是一个统一的全网热度分
2. 是否投入自建 RSSHub 实例（决定中文社媒热榜能不能补上）
3. B站是否申请开放平台授权（决定矩阵能否自动发现新稿）
4. 工具目录站是否值得继续投入抓条目级接口
5. 灵感模块在「n8n 只能给步骤骨架」的前提下，是否仍保留自动采集入口

---

## 附录 · 与总纲的关系

- 本文是数据源的事实源补充，逐源字段以本轮实采为准
- 总纲 `V2-BLUEPRINT.md` 的 §6 保留产品口径与六步管道机制；原型 `v2-prototype.html` 的「数据源矩阵」屏按本文同步了源清单
- 三个 probe 脚本可重跑：`node automation/probe/probe-sources-v2.mjs`（及 `v2b` / `v2c`）
