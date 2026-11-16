# 「阿维」个人 IP 站 · 全面重设计方案 v1

> 状态：待确认。确认后按本文件逐条实施。
> 目标：自然搜索流量 + 自媒体矩阵联动 + 微信私域承接 = 完整商业闭环。

---

## 一、用户真实需求与痛点（2026 调研结论）

调研来源：亿欧《不反对AI，只反对万物皆AI》(2026-09)、36氪闲鱼AI副业数据(2026-11)、腾讯云开发者社区、Matt Wolfe FutureTools 模式拆解、小红书虚拟资料引流报告(运营研究社 2026-01)、私域SOP实战文章等。

| # | 真实痛点（原话级） | 站内解法（模块） |
|---|---|---|
| 1 | "我不知道AI到底能给我什么，但我又不敢不学" | **灵感库**：告诉你 AI 能干嘛 |
| 2 | "90%的人卡在第一步——不会把活拆清楚，只会让AI写点没用的东西" | **提示词库 + 灵感库步骤化**：给可直接复制的提示词和拆好的步骤 |
| 3 | "全网上万个AI工具，搜到的全是推广软文，不知道哪个靠谱" | **资料库·工具类**：策展人模式，只收亲测过的 |
| 4 | "AI迭代太快，怕掉队"（6.02亿生成式AI用户，但一半人还没用上） | **AI热点**：新闻 + 火的操作，周更 |
| 5 | "想靠AI搞副业/提效，不知道从哪单开始"（闲鱼2026上半年981万单AI服务，+157%） | **灵感库（副业场景）+ 服务**：从接单场景到付费服务 |
| 6 | "买了一堆课和账号，还是用不起来" | **资料库·领取式资料包** + 微信私域陪跑 |
| 7 | "AI味内容看腻了，不信任" | 全站内容强调"亲测、可验证、有效果截图" |

**核心洞察：**
- 新手最大误区：把AI用在不熟的领域、拿AI当搜索引擎、期待一次到位。→ 内容设计上每个场景都要给"验收标准"。
- 引流钩子设计三原则（私域SOP验证）：**价值前置**（先给内容再给钩子）、**路径最短**（一步领取）、**低价筛选**（免费吸引薅羊毛党，转化差；1元/关注公众号级别的小门槛更精准）。
- 虚拟资料引流是"线上副业首选"打法：整合清单/模板/报告作诱饵，前端筛选、后端升单。
- FutureTools 模式验证：导航+策展+周报（Newsletter）= 高粘性流量飞轮。公众号文章桥页解决"公众号内容搜索引擎搜不到"的断点。

---

## 二、信息架构总览

```
首页 /                      ← IP人设 + 全站导流 + 引流CTA
产品 /products              ← 我做过的产品：可玩Demo + 资料
AI热点 /hot/news /hot/ops   ← 细分①AI圈新闻 ②火的AI操作
灵感库 /ideas               ← 细分③"AI能干嘛"场景（按人群×任务筛选）
资料库 /resources           ← 细分④提示词/Skills/智能体/工具网站/开源
内容矩阵 /media             ← 公众号文章桥页 + 短视频作品索引
服务 /services              ← 变现承接（→微信私域）
关于 /about                 ← IP故事 + 信任背书
后台 /admin                 ← 全部内容可视化维护
```

导航栏 7 项 + 右侧"领资料"CTA 按钮。

**用户旅程设计（闭环）：**
```
搜索引擎命中(灵感/资料/热点/公众号桥页) → 详情页读完 → 相关推荐(工具/产品/文章) 
→ 领取资料(关注公众号/加微信) → 私域 → 服务转化
```

---

## 三、各页面 + 数据模型字段设计

> 每个模块给出：字段表（字段名/类型/为什么需要它/在哪展示）、列表页展示思路、详情页展示思路、引流点。

### 3.1 profile（个人画像，单例数据，后台"个人画像"编辑）

| 字段 | 类型 | 解释与用途 |
|---|---|---|
| name | string | IP名：阿维。全站标题、版权 |
| brand | string | 自媒体品牌名：阿维AI实验室。内容矩阵页、页脚 |
| title | string | 一句话定位："教普通人把AI真正用起来"。Hero 主标题 |
| slogan | string | 信任主张："每个方法都亲测跑通，拒绝套壳"。Hero 副标 |
| avatar | url | 头像。Hero/关于/页脚 |
| identity | string | 身份标签："AI实践者 · 全栈开发者"。SEO/JSON-LD |
| stats | array | 数字背书 [{label,value}]：如 "N个在线产品可玩" "N份免费资料" "公众号读者N"。首页 Hero 三连数字、关于页 |
| values | string[] | 原则标签：["只发亲测有效的","拒绝画饼","资料全部免费领取"]。Marquee/关于页 |
| focus | string[] | 内容方向：["AI提效场景","AI热点解读","提示词与工具","AI副业路径"]。关于页 |
| timeline | array | 成长时间线 [{year,event}]：建立信任。关于页 |
| handbook | object | 全站引流钩子物：{name:"《AI上手手册》", contents:"提示词模板×20+工具清单×30+避坑指南", claimText:"关注公众号回复【手册】领取", qrUrl}。全站引流区引用 |
| wechatId | string | 个人微信号。加微弹窗 |
| wechatQrUrl | url | 个人微信二维码 |
| officialQrUrl | url | 公众号二维码（领取资料主入口） |
| socials | object | 各平台：{official:"公众号名", douyin, xiaohongshu, kuaishou, bilibili, github, blog}。内容矩阵页/页脚/关于页 |

### 3.2 products（产品/作品集合）

> 页面：`/products` 列表 + `/products/:slug` 详情。
> 用户诉求原文："展示上传我做过的那些产品，能看到效果，能直接跳转访问，能直接下载对应资料。"

| 字段 | 类型 | 解释与用途 |
|---|---|---|
| id | string | 唯一标识，URL 用 |
| name | string | 产品名 |
| tagline | string | 一句话卖点。列表卡片副标、SEO description |
| category | enum | `自研产品/开源项目/小工具/在线Demo`。列表筛选 |
| status | enum | `在线可玩/维护中/已下线`。状态徽章，避免用户点了失效 |
| cover | url | 封面图。列表卡 + 详情 hero |
| screenshots | url[] | 效果截图画廊（核心！"能看到效果"） |
| demoUrl | url | 在线体验直跳（"能直接跳转访问"）。列表卡与详情都有按钮 |
| repoUrl | url | 开源仓库（信任：代码可查） |
| downloadUrl | url | 资料直链下载（"能直接下载"）。填了→直接下载；没填→走领取弹窗 |
| claimRequired | bool | true=点"领取资料"弹微信/公众号模态（引流点）；false=直接下载 |
| features | string[] | 功能亮点 3-5 条。详情页清单 |
| metrics | array | 量化效果 [{label:"写一份方案",value:"3小时→20分钟"}]。详情页数据条 |
| techStack | string[] | 技术栈标签。信任背书 |
| videoUrl | url | 演示视频（抖音/B站链接），可选 |
| story | text | 为什么做这个产品（1-2段）。详情页"开发者说"，拉近距离 |
| relatedIdeaId | string | 关联灵感场景。详情页尾部导流 |
| tags | string[] | 标签。搜索/筛选 |
| isFeatured | bool | 首页精选位 |
| published | bool | 上架开关 |
| order | number | 排序 |

**列表展示**：筛选（全部/在线可玩/开源）；卡片=封面+状态徽章+名称+一句话+「在线体验」「获取资料」双按钮。
**详情展示**：Hero（大封面+双CTA）→ 效果截图画廊 → 功能亮点 → 量化数据条 → 技术栈 → 开发者说 → 领取/下载区 → 相关灵感/文章。
**引流点**：claimRequired 时下载按钮弹模态；详情尾部"需要同款？微信聊"。

### 3.3 hotspots（AI热点集合，细分两类）

> 页面：`/hot`（默认跳 news）+ `/hot/news` + `/hot/ops`，详情 `/hot/:type/:slug`。
> 用户诉求："最近挺火的一些AI操作，AI圈的热点新闻"。

| 字段 | 类型 | 解释与用途 |
|---|---|---|
| id | string | 唯一标识 |
| type | enum | `news`（AI圈热点新闻）/ `ops`（火的AI操作玩法）。双 Tab 数据源 |
| title | string | 标题。news 偏信息量，ops 偏教程感（"3步用AI批量做封面"） |
| summary | string | 一句话摘要。列表卡 + SEO description |
| why | string | **为什么要关注这条**（一句话）——回应"怕掉队"焦虑，列表卡显示 |
| content | text | 正文（Markdown）。ops 必须步骤化可跟做；news = 信息 + 阿维的观点 |
| sourceName | string | 来源名（news 必填）。信任 |
| sourceUrl | url | 原文链接 |
| heat | number 1-5 | 热度。列表徽章 + 排序 |
| tryIt | text | "跟着做"最小实验（ops 必备）。详情页高亮框 |
| relatedResourceIds | string[] | 关联资料/工具。详情页尾部"马上用起来"卡片 |
| cover | url | 配图（可选） |
| tags | string[] | 标签 |
| publishedAt | date | 发布日期（时效性展示） |
| isFeatured | bool | 首页速递位 |
| published | bool | 上架开关 |

**列表展示**：双 Tab（热点速递 / 热门玩法）+ 按周分组"本周AI热点"；news 卡=热度徽章+日期+来源+why；ops 卡=步骤感标题+难度。
**详情展示**：标题+日期+热度 → 正文 → tryIt 框 → 来源链接 → 关联资料卡 → 关注公众号看每周盘点。
**SEO**：热点词时效流量；固定栏目《阿维AI周报·第N期》可做周更聚合。

### 3.4 ideas（灵感库 —— 全站核心流量引擎）

> 页面：`/ideas` + `/ideas/:slug`。
> 用户诉求："很多人根本不知道用AI能干嘛，提供灵感思路。"
> 调研依据：高频场景=周报/纪要/PPT/Excel/邮件/长文阅读/简历/小红书文案/短视频脚本/读书笔记/副业接单。

| 字段 | 类型 | 解释与用途 |
|---|---|---|
| id | string | 唯一标识 |
| title | string | 场景标题，带效果承诺："用AI写周报，45分钟→10分钟" |
| audience | enum | 适用人群：`打工人/学生/自媒体人/宝妈/实体店主/开发者`。**筛选维度1** |
| taskType | enum | 任务类型：`写作/办公/设计/视频/数据/编程/学习/副业`。**筛选维度2** |
| pain | string | 痛点描述（用户对号入座）："每周五下午对着空白周报发呆"。列表卡与详情开头 |
| solution | string | AI 方案一句话概述 |
| steps | string[] | 怎么做，3-5 步，每步可执行。详情页主内容 |
| prompt | text | **示例提示词全文，可一键复制**（核心转化钩子——复制后引导关注公众号） |
| effect | string | 效果预期："每天省40分钟"。卡片/详情数据条 |
| difficulty | enum | `零基础/进阶`。徽章 |
| toolIds | string[] | 用到的工具/资料 → 跳 resources。流量互导 |
| articleUrl | url | 对应公众号深度文章（跳转涨粉） |
| videoUrl | url | 对应视频作品 |
| relatedResourceId | string | 相关资料 |
| cover | url | 配图 |
| tags | string[] | 标签 |
| isFeatured | bool | 首页灵感墙位 |
| published | bool | 上架开关 |

**列表展示**：顶部"你是不是也有这些困惑？"痛点引入；人群×任务双筛选；卡片=难度徽章+标题+痛点一句话+效果数字。
**详情展示**："你是不是也…"（pain）→ 方案 → 步骤清单 → 【复制提示词】大按钮 → 用到的工具卡 → 效果 → 文章/视频延伸 → 引流区。
**SEO**：每个场景 = 一个长尾词落地页（"AI写周报""AI做PPT大纲""AI整理会议纪要"）。

### 3.5 resources（AI资料库 —— 打破信息差）

> 页面：`/resources` + `/resources/:slug`。分类 5 个：
> `prompt 提示词` / `skill Skills` / `agent 智能体` / `tool 工具·网站` / `opensource 开源项目`
> 用户诉求："提示词，skills，AI智能体工具，网站，开源项目，打破信息差。"

| 字段 | 类型 | 解释与用途 |
|---|---|---|
| id | string | 唯一标识 |
| category | enum | 五分类。Tab 筛选 |
| title | string | 名称 |
| description | string | 干什么用的（一句话） |
| effect | string | 能达到什么效果/解决什么痛点。卡片副标（信息差钩子） |
| why | string | 为什么大多数人都不知道它（"打破信息差"点题）。详情页开头 |
| linkUrl | url | 在线直达链接（工具/网站/GitHub）。列表卡"直达"按钮 |
| copyText | text | 可复制内容：提示词正文 / Skill 安装命令。一键复制按钮 |
| downloadUrl | url | 资料下载直链（可选） |
| claimRequired | bool | true=领取式 → 弹模态（引流）。资料包默认 true |
| claimCode | string | 公众号回复口令，如"回复【提示词包】"。模态里展示 |
| fileList | string[] | 资料包含什么文件（预览清单，提升领取意愿） |
| pricing | enum | tool 类：`免费/部分免费/付费`。徽章 |
| accessType | enum | tool 类：`国内可用/需中转/需翻墙`。徽章（真实痛点！） |
| usage | string[] | 3 步内怎么用 |
| example | text | 效果示例：输入→输出对比 |
| screenshots | url[] | 效果截图 |
| videoUrl | url | 演示视频 |
| tags | string[] | 标签 |
| isHot | bool | 热门徽章 |
| published | bool | 上架开关 |
| updatedAt | date | 更新时间（策展活跃度信号） |

**列表展示**：5 分类 Tab（各带数量）+ 热门排序；卡片=分类徽章+标题+effect+「直达/复制/领取」按钮。
**详情展示**：why（信息差点题）→ 效果+截图 → 一键复制/直达/下载 → 用法3步 → 相关灵感 → 领取区。
**引流点**：资料包领取=关注公众号回复口令；工具类免登录直达（积累信任后，资料包做私域筛选）。

### 3.6 articles（公众号文章桥页 —— 打通搜索→公众号）

> 页面：`/media`（Tab1）+ `/media/a/:slug` 桥页。
> 调研依据：公众号内容百度/谷歌基本不收录 → 站内桥页让每篇文章可被搜索。

| 字段 | 类型 | 解释与用途 |
|---|---|---|
| id | string | 唯一标识 |
| title | string | 文章标题（可直接用公众号标题） |
| cover | url | 文章头图 |
| summary | string | 一句话摘要。列表卡 + SEO |
| excerpt | text | **前 2-3 段正文**（桥页核心：搜索引擎收录 + 读者预览，读到一半引导去公众号看全文） |
| wechatUrl | url | 公众号原文链接。"阅读全文"跳转 |
| keywords | string[] | SEO 关键词 |
| publishDate | date | 发布日期 |
| relatedIdeaId / relatedResourceId | string | 站内内容互链（桥页尾部"站内还能看"） |
| published | bool | 上架开关 |

**列表展示**：标题+摘要+日期+"去公众号阅读"。
**桥页展示**：标题 → 头图 → excerpt 正文（末尾渐隐遮罩）→ 「去公众号阅读全文」按钮 → 公众号二维码 → 相关站内内容 → 手册领取区。

### 3.7 videos（短视频作品索引）

> 页面：`/media`（Tab2）。诉求："抖音，小红书，快手每一条作品"。

| 字段 | 类型 | 解释与用途 |
|---|---|---|
| id | string | 唯一标识 |
| platform | enum | `douyin/xiaohongshu/kuaishou/bilibili`。筛选 |
| title | string | 作品标题 |
| cover | url | 封面截图 |
| desc | string | 简介一句 |
| url | url | 原作品链接。卡片点击跳转 |
| topic | string | 主题标签（如"AI周报教程"） |
| publishedAt | date | 发布时间 |
| published | bool | 上架开关 |

**展示**：平台筛选 Tab + 卡片墙（封面+平台角标+标题→跳原平台）。视频无法内嵌，索引页的价值是"让搜索找到每一期内容"。

### 3.8 services（服务变现）

> 页面：`/services` + `/services/:id`。诉求："引流-微信私域和服务"。
> 调研依据：低价筛选原理——服务列表明码标价，咨询全部走微信。

沿用现有成熟模型，精简为 5 类：`工具配置服务 / AI成品代做 / 定制开发 / AI自动化 / 企业AI落地`。

| 字段 | 类型 | 解释与用途 |
|---|---|---|
| id | string | 唯一标识 |
| type | enum | 五类 |
| name | string | 服务名 |
| tagline | string | 一句话（"你不用折腾，我来搞定"） |
| pain | string | 针对什么痛点。列表卡 |
| priceRange | string | 价格区间（"9.9-99元"）。列表卡明码标价 |
| skus | array | 档位 [{name,price,desc}]。详情页定价表 |
| scene | string | 适合谁 |
| process | string[] | 服务流程步骤 |
| delivery | object | {method 方式, time 周期, revisions 修改次数} |
| guarantee | string | 保障承诺（"验收不通过不收尾款"） |
| cases | array | 案例 [{title,background,result}] |
| faqs | array | [{q,a}]（详情页 FAQ，富摘要） |
| order | number | 排序 |
| isFeatured / published | bool | 精选/上架 |

**列表**：卡片=pain+价格+「微信咨询」按钮（带备注场景文案）。
**详情**：档位表 → 流程 → 交付/保障 → 案例 → FAQ → 微信CTA。

---

## 四、首页布局（自上而下）

1. **Hero**：阿维 · 教你把AI真正用起来 ｜ 3 个数字（N个在线产品 / N份免费资料 / 公众号读者N）｜ CTA：免费领《AI上手手册》+ 看看AI能干嘛
2. **热点速递条**：最新 4 条热点横向滚动卡（有 isFeatured 时显示）
3. **痛点导航区**："你是不是也有这些困惑？" 4 卡 = 4 痛点 → 分别导流 灵感库/资料库/热点/服务
4. **精选产品**：2-4 个可玩产品卡
5. **灵感墙**：最新 6 个场景卡（带人群/任务筛选入口）
6. **资料精选**：提示词/Skills/工具/开源 各 1 条
7. **公众号最新**：3 篇文章桥页卡 + 平台矩阵一行图标
8. **服务条**：一句话 + 4 服务卡
9. **大引流区**：领取《AI上手手册》（contents 清单 + 领取方式 + 公众号二维码）
10. **Footer**：全站导航 + 平台 + 公众号引导

## 五、引流闭环（全站统一三层 CTA）

| 层 | 位置 | 形式 |
|---|---|---|
| 常驻层 | Navbar 右侧按钮 + Footer 引导块 | 「领资料」→ WeChatModal |
| 内容层 | 每个资源/灵感/产品详情 + 提示词复制后 | 领取弹窗（公众号二维码+口令） |
| 转化层 | 每个详情页尾部 + 桥页尾部 | 手册领取区 + 微信咨询（带备注文案） |

WeChatModal 三场景：`claim`（领资料：公众号二维码+回复口令）/ `add`（加微信：个人二维码+备注场景）/ `follow`（关注公众号）。

## 六、SEO 设计

- 每页 `<Seo>`：title/description 模板；JSON-LD：Person（首页/关于）、Article（hot/ideas/resources 详情）、FAQPage（services）、BreadcrumbList。
- `sitemap.xml` + `robots.txt` 静态生成。
- 关键词矩阵：场景词→ideas（量最大）；资源词→resources；热点词→hot；"阿维/阿维AI实验室"→about；公众号标题→articles 桥页。
- 全部页面服务端同构不可行（SPA），采用：预渲染 index.html meta + 每路由动态 document.title/description + sitemap 覆盖。

## 七、视觉：全新「AI 实验手账」设计语言

- 概念：阿维每天公开做 AI 实验 → 网站像他的公开实验记录本。
- 色板：纸白 `#FAF8F3` / 墨黑 `#17150F` / 实验绿 `#0E9F6E`（"已验证"）/ 高亮橙 `#FF6B2C`（CTA/热度）/ 注记黄 `#FFE9A8`（高亮块）。
- 字体：Noto Sans SC（900 大标题）+ JetBrains Mono（编号/标注/提示词块）。
- 组件语言：编号卡（EXP-001）、状态徽章（已验证/亲测有效）、勾选清单步骤、提示词终端块、虚线手账分隔。
- 动效：GSAP 入场 + 滚动揭示（保留现有 hooks），克制不花哨。
- 明确避免：紫渐变、毛玻璃、AI 味光斑。

## 八、技术方案

- 保留：React18+TS+Vite+Tailwind+GSAP+lucide+zustand+react-router；Cloudflare Pages Functions + KV。
- 重写：全部前台页面/组件/types/api/stores/admin/seed。
- 数据集合（KV）：`products / hotspots / ideas / resources / articles / videos / services / profile / users / logs`。
- 删除：three.js 全家桶、express 全家桶、playwright、bcryptjs、jsonwebtoken、旧 live 同步（github/blog/quote/portfolio/cron）。
- 依赖清理后新增：无（全部现有包可覆盖）。

## 九、实施清单（确认后执行）

1. 设计文档 + 新设计系统（index.css / tailwind / 字体）
2. 新 types + site.config + constants
3. Functions：新集合 CRUD + profile + seed + 删旧接口
4. 数据层：api client + store（API 优先、静态 JSON 兜底）
5. 公共组件：Navbar/Footer/WeChatModal/Seo/卡片组
6. 8 个前台页面 + 详情页
7. Admin：登录/布局/仪表盘/7 个 CRUD 配置
8. 种子数据：示例内容（阿维真实信息 + 各模块样例条目，后台可改）
9. 构建验证 + sitemap/robots
