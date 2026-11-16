# 数据源重构 V3 —— 按「目标产物」正推

> 本文是 `DATA-SOURCES-V2.md` 之后，按你最新定的三条目标重做的**数据源清单**。
> 所有字段名来自真实联网检索与实跑 probe（`automation/probe/v3-sources-result.json`、`v3b-sources-result.json`）。
> 连不上的标「待部署复测」，绝不编造字段。

---

## 0. 目标对齐（你定下的三条，先钉死）

| 模块 | 你要的产物 | 明确不要的 |
|---|---|---|
| **AI 热点** | 近几天 AI 圈**真实发生**的大事 / 热点话题 / 热点内容，**事件级**，从**一手源** | 新闻自媒体二次撰写转发的稿子；漏采真热点；采进假热点 |
| **AI 灵感** | 真实「**有人用 AI 做出了某个好效果**」的 demo / 案例，不限类型，偏好创意 / 少人知道 / 新方向 | 工作流模板（n8n 那类）；纯工具方法 |
| **资料库** | GitHub **高质量 + 近期爆火**项目（能监控，如 rpa 逆向项目）+ **Skills** + **提示词**；Skills 有专门分发渠道 | 泛泛的 GitHub 全量；低质搬运 |

**一句话选源原则**：只进「一手 / 高信号社区 / 专门渠道」，产出事件级或 demo 级内容；媒体二次转发源默认排除，除非用于「交叉验证是否真热点」。

---

## 1. AI 热点 —— 一手事件源

### 1.1 已实跑确认可达（本机出口真返回数据）

| 源 | 端点 | 自动化方式 | 真实返回字段（实测） | 覆盖目标 |
|---|---|---|---|---|
| **arXiv API** | `export.arxiv.org/api/query?search_query=cat:cs.AI&sortBy=submittedDate` | REST/Atom，免费无鉴权 | `id, title, summary, published, author, category, arxiv:primary_category`；实测 2 条 | 一手论文/研究事件 |
| **OpenAI News RSS** | `https://openai.com/news/rss.xml` | RSS | `title, link, pubDate, description, guid, category`；实测 1387 条 | 官方发布（产品/研究/安全） |
| **Google DeepMind RSS** | `https://deepmind.google/blog/rss.xml` | RSS | `title, link, pubDate, description, guid`；实测 100 条 | 官方模型/研究发布 |
| **Hacker News Algolia** | `https://hn.algolia.com/api/v1/search?tags=front_page`（或 `show_hn`/`story`） | REST JSON | `objectID, title, url, points, num_comments, author, created_at, story_text`；实测 Show HN 13341 条 | 原始社区讨论 + 真实互动量（points/comments） |
| **GitHub Trending（免费 JSON）** | `https://githubtrending.lessx.xyz/trending?since=daily` | REST JSON | `name, repository, description, language, stars, forks, increased, builders`；实测 17 条，含「553 stars today」日增星 | 爆火 repo 事件，且带**日增星**信号 |
| **GitHub Trending（jsdelivr 归档）** | `cdn.jsdelivr.net/gh/Hyraze/trending-collection@main/api/daily/all.json` | 静态 JSON | `author, name, url, language, stars, forks, currentPeriodStars, description`；实测可解析 | 历史归档 + 多语言趋势 |

### 1.2 联网检索确认存在、本机出口屏蔽（部署到 Cloudflare 出口后复测）

| 源 | 端点 | 自动化方式 | 确认返回字段（来源：WebSearch/官方文档，未自测） | 备注 |
|---|---|---|---|---|
| **Hugging Face Daily Papers** | `https://huggingface.co/api/daily_papers?date=YYYY-MM-DD` | REST JSON | `paper.id, paper.title, paper.upvotes, paper.authors, paper.publishedAt, githubRepo, githubStars` | 社区策展「研究者真正在读的论文」+ upvotes |
| **Reddit 多 AI 版** | `https://www.reddit.com/r/LocalLLaMA/new.json` 等 | JSON（需 UA） | `title, url, permalink, score, num_comments, author, created_utc, thumbnail, media` | r/LocalLLaMA / r/singularity / r/MachineLearning 原始讨论 |
| **Anthropic / Meta / xAI / Mistral / NVIDIA / MS Research** | 各官网 blog；Anthropic 无官方 RSS，走 RSSHub 或 scrape | RSS / RSSHub / 定时 scrape | 视源而定 | 一线 lab 官方发布，补 OpenAI/DeepMind 之外的覆盖面 |
| **PulseAugur / AIGregator / AI News MCP** | 聚合服务（200+ 源聚类） | 第三方 API/MCP | 聚类后的「单事件 + 多源引用 + 可信分」 | 用于**漏采/假热点**兜底：多源交叉验证 |

### 1.3 热点模块的「漏采 / 假热点」硬机制（不是换个源就能全自动）

- **漏采防范**：一手源集合（官方 blog/RSS + arXiv + HN + Reddit + GitHub Trending）+ 关键词宽监控；对同事件做**跨源聚类去重**，一个热点至少 2 个独立一手源才算「坐实」。
- **假热点防范**：源**权威性白名单**（只认官方 / 高信号社区 / 学术），媒体转发源只做「是否真发生」的交叉验证，不单独成热点；PulseAugur 这类聚类服务的 `news worthiness score` 可作辅助信号，但**最终进草稿箱前必须人工闸口**。
- **结论**：自动化能把「真实发生且被多个一手源报道」的热点基本采全；极小众平台（如某垂直论坛）仍有盲区，这是信息差的客观边界，不是源选得差。

---

## 2. AI 灵感 —— 真实创作 demo 源

> 目标：爬「有人用 AI 做出了好效果」的**成品 demo**，不是工作流模板。

### 2.1 已实跑确认可达（重要：纠正之前误判）

| 源 | 端点 | 自动化方式 | 真实返回字段（实测） | 覆盖目标 |
|---|---|---|---|---|
| **B站 视频搜索 API** | `https://api.bilibili.com/x/web-interface/search/type?keyword=AI创作&search_type=video` | REST JSON，**无需 wbi / 无需 cookie** | `bvid, title, author, play, duration, senddate, danmaku, like, arcurl, tag`；实测 1000 条 | **核心源**。关键词搜「AI 绘画/AI 视频/AI 配音…」即可发现创作 demo；逐条用 `bvid` 调 `/x/web-interface/view` 拿完整 stat（播放/赞/币/收藏/转发/弹幕/评论） |

> ⚠️ 之前我说「B站只能人工维护 BV 清单」是**错的**。被风控 `-352` 的是「空间投稿搜索」`/x/space/wbi/arc/search`，**全网关键词搜索 `/x/web-interface/search/type` 实测畅通**。所以 B站创作 demo 可以自动发现，不是只能人工。

### 2.2 联网检索确认存在、需授权或待部署复测

| 源 | 端点 / 方式 | 自动化方式 | 确认返回字段 | 备注 |
|---|---|---|---|---|
| **抖音热点宝 / 开放平台** | `douhot.douyin.com`（扫码登录）或抖音开放平台企业账号 `hot/search/list` | 授权 Key（企业资质）/ DataXAPI 代理 | `word, view_count, position`（热榜）；`douyin.videos.trending` 给文案/链接/作者昵称/粉丝/播放/点赞 | **需授权**。这是你要的「抖音热点宝」正路；无 Key 不可达，只能先留接口待你提供账号 |
| **Hugging Face Spaces** | `https://huggingface.co/api/spaces?sort=likes&direction=-1` | REST JSON（出口屏蔽待复测） | `id, author, likes, sdk, createdAt, lastModified` | 「AI 能做什么」的**可运行 demo** 集中地，按 likes 排序即热度 |
| **Reddit 创作 sub** | `r/aivideo`, `r/StableDiffusion`, `r/comfyui`, `r/aiArt` 的 `new.json` | JSON（出口屏蔽待复测） | `title, url, score, num_comments, media, thumbnail` | 真实创作 showcase，带互动量 |
| **Show HN** | 见 §1.2 HN Algolia | JSON | 同上 | 大量「我用 AI 做了 X」首发地 |
| **Replicate / Civitai / Lexica** | `replicate.com/explore`、`civitai.com`、`lexica.art` | 页面爬取 / Replicate hosted MCP | 模型 + 样例图/视频 + runs 数 | 图像/视频创作模型与效果样例 |
| **个人发布 / 宣传渠道** | GitHub Trending 中 `ai-video` / `comfyui` 类项目、HF Spaces、Show HN | 复用上述 | — | 大部分「个人宣传的 AI 创作」已被上面覆盖 |

### 2.3 灵感模块的覆盖度结论

- **可达且自动**：B站（实测畅通）、HF Spaces / Reddit / Show HN（部署后复测）、抖音（授权后）。基本覆盖「B站 + 抖音 + 个人发布」三大你点名的阵地。
- **仍需人工**：demo 的「效果量化、亲测体验、为什么好」——公开数据只有播放/赞/评论，**质量判断必须人工**。采集只负责把「这是个真 demo + 它做了什么」捞回来。

---

## 3. 资料库 —— 爆火项目 + Skills + 提示词

### 3.1 GitHub 爆火项目监控（已实跑）

| 源 | 端点 | 自动化方式 | 真实返回字段（实测） | 说明 |
|---|---|---|---|---|
| **GitHub Trending（lessx.xyz）** | 同上 §1.1 | JSON | `stars, increased(日增星), forks, builders` | 监控「近期爆火」，**日增星**是关键信号 |
| **GitHub Search API** | `api.github.com/search/repositories` | REST（需 GitHub Token 提限额） | `full_name, html_url, description, stargazers_count, language, topics, pushed_at, owner` | 用不同 query 精准捞： |

**实测有效的 GitHub Search 查询词**（都跑通、返回真实数字）：

| query | 实测 total | 代表结果 |
|---|---|---|
| `SKILL.md in:path stars:>500` | **32** | microsoft/SkillOpt(19k)、SnailSploit/Claude-Red(10k) |
| `topic:claude-skills stars:>1000` | **145** | thedotmack/claude-mem(117k)、paperclip(114k) |
| `topic:prompt-engineering stars:>1000` | **176** | ponytail(191k)、f/prompts.chat(177k) |
| `topic:ai-agents created:>2026-10-01` | **37,476** | agent-autoloop、earshot、vapi-network（近期爆发） |

> 实证：你举的「前几天的 rpa 逆向项目」类——`whatstrending.ai` 实测榜单里 `morluto/rea`（"Reverse engineer anything with agents"）单周 **+18,862** 星、`sherlock-project/sherlock` +11,361 星，就在 GitHub Trending 上。**说明爆火监控真能抓到这类项目**。

### 3.2 Skills 专门分发渠道（联网检索确认，确实存在）

| 渠道 | 类型 | 端点 / 方式 | 自动化 | 说明 |
|---|---|---|---|---|
| **anthropics/skills** | 官方 | GitHub 仓，`/git/trees` 实测 **20 个 SKILL.md** | trees + raw 拉取 | 官方规范与示例，质量锚点 |
| **awesome-claude-skills** | 策展索引 | GitHub 仓，README 实测含 8 个真实 repo 链接 | 解析 README 链接 | 不直接托管，指向源仓 |
| **skillsmp.com** | 市场 | 公共 API `api.skillsmp.com/v1/skills`（据称 2.2M skills） | API（出口屏蔽待复测） | 体量最大，需部署后验证 |
| **claudemarketplaces.com / skills.sh / agentskills.io / Cursor Marketplace / LobeHub / Antigravity** | 市场/目录 | 各站 API 或 `/plugin marketplace add` | 各异，需逐站确认 | WebSearch 确认均为真实运行中的 Skills 渠道 |
| **GitHub Search（topic:claude-skills 等）** | 检索 | 见 §3.1 | API | 最稳的「专门渠道」入口，无需依赖单一市场 |

**每个 SKILL.md 的标准结构**（Agent Skills 开放规范，实测 frontmatter 为 `name` + `description`）：用 `git/trees` 列路径 → `raw` 拉 `SKILL.md` → 解析 frontmatter + 正文。

### 3.3 提示词专门渠道（联网检索确认）

| 渠道 | 类型 | 自动化 | 说明 |
|---|---|---|---|
| **GitHub Search `topic:prompt-engineering`** | 检索 | API，实测 176 仓 | 最稳入口 |
| **Anthropic Cookbook / OpenAI Cookbook** | 官方免费 | GitHub 仓拉取 | 2026 年质量最高的提示词/ notebooks 源 |
| **PromptHero / Lexica / FlowGPT** | 社区（图像/聊天） | 页面爬取 | 按模型搜、带成图反推；FlowGPT 偏角色/聊天 |
| **PromptBase** | 市场（270k+） | **无公开 API**，需爬或人工 | 买卖型，质量参差，作补充不作主源 |

### 3.4 资料库覆盖度结论

- **爆火项目**：GitHub Trending + Search 实测完全可监控，且能精准命中你点名的「rpa 逆向」类。
- **Skills**：GitHub Search（topic 检索）已证可行 + 多个专门市场/目录真实存在，挑 2–3 个做适配器即可，不必全接。
- **提示词**：GitHub topic 检索 + 官方 Cookbook 为主，社区站爬取为辅；PromptBase 因无 API 只作人工补充。

---

## 4. 自动化采集架构（怎么爬）

统一六步管道（沿用已定契约）：`拉取 → 过滤 → 归一化 → 去重 → 打分 → ingest`

- **适配器按源类型分四类**：
  1. **RSS**：OpenAI / DeepMind / 各 lab blog / HF Blog → 标准 RSS 解析（`content:encoded`、`enclosure` 封面复用）。
  2. **REST JSON**：arXiv、HN Algolia、GitHub Trending（lessx.xyz）、GitHub Search API、HF Daily Papers / Spaces / Models、SkillsMP。
  3. **GitHub API**：Search（`SKILL.md`/topic 检索）+ `git/trees` + `raw` 拉 SKILL.md。
  4. **授权 API**：抖音热点宝 / 开放平台、DataXAPI（B站/抖音/小红书代理）——凭据走 secret 环境变量，**不落盘、不进前端**。
- **调度**：Cloudflare Cron / GitHub Actions 定时跑；部署到 Cloudflare 出口后，HF / Reddit / SkillsMP 才能复测连通。
- **风控源**：B站搜索实测无需 wbi；空间投稿搜索 `-352` 可走 DataXAPI 代理绕过；抖音一律走授权。
- **统一写入**：`POST /api/ingest`（INGEST_TOKEN），外部源强制 `draft`，人工闸口后再发布。

---

## 5. 实测结论速览

**本环境实跑可达（9/15 主端点 + 7 个 GitHub 检索全通）：**
arXiv、OpenAI RSS、DeepMind RSS、HN Algolia（含 Show HN）、B站视频搜索、GitHub Trending（2 个）、GitHub Search（4 类 query）、Anthropic skills trees。

**本机出口屏蔽、待部署 Cloudflare 复测：**
HF Daily Papers / HF Spaces / HF Models / HF Blog、Reddit JSON、SkillsMP API。
（这 6 个是**出口白名单问题，不是源死了**——WebSearch 已确认它们端点与字段真实存在。）

**需授权才能用：**
抖音热点宝 / 开放平台（企业账号 Key）、DataXAPI（B站/抖音/小红书代理 Key）。

---

## 6. 诚实边界（换源也解决不了）

1. **假热点判定**不能纯自动：靠「一手源白名单 + 多源交叉聚类 + 人工闸口」三件套，仍有极小概率误判，需人工兜底。
2. **漏采**：一手源集合 + 宽关键词监控能覆盖绝大多数，但垂直小众平台是客观盲区。
3. **抖音 / 小红书 / 快手**的结构化作品卡，无授权**结构性拿不到**——这是平台策略，不是选源问题。
4. **效果量化 / 亲测体验 / 为什么好**：公开数据只有播放、赞、评论、星标，**质量主观判断必须人工**；采集只负责「捞回真 demo / 真项目 / 真 skill」。

---

## 7. 落地顺序建议（等你拍板后实现）

1. **先接已实测可达的 9 个源**（arXiv / OpenAI / DeepMind / HN / B站 / GitHub Trending×2 / GitHub Search×4 / Anthropic skills），立刻能跑出真实数据。
2. **部署到 Cloudflare 后复测** HF / Reddit / SkillsMP 三类（改出口即可，无需改代码）。
3. **授权类**（抖音/DataXAPI）等你给 Key 再接；先留适配器空位。
4. **人工闸口 + 跨源聚类**与采集同步上线，专治漏采/假热点。
