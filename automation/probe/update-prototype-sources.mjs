/**
 * 把 v2-prototype.html 的「数据源矩阵」屏同步为 2026-11-14 实测源清单。
 * 同时修掉两处与实测冲突的旧文案（n8n 草稿卡、口径说明）。
 * 运行：node automation/probe/update-prototype-sources.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const htmlPath = join(here, '..', '..', 'docs', 'v2-prototype.html');
let html = readFileSync(htmlPath, 'utf8');

const NEW_SOURCES = `const SOURCES = [
  // ---- AI 热点 · 中文媒体 ----
  {m:"AI 热点",tier:"中文媒体",name:"量子位 RSS",ep:"qbitai.com/feed",level:"全自动采集",freq:"6h",st:"ok",give:"title / link / pubDate / description / guid / category / dc:creator（实测 10 条）",gap:"互动量 · 全文 · 封面 · why",pub:"draft → 人工审核",note:"中文垂直，无热度数字"},
  {m:"AI 热点",tier:"中文媒体",name:"雷锋网 RSS",ep:"leiphone.com/feed",level:"全自动采集",freq:"6h",st:"ok",give:"title / link / pubDate / description / category / comments（20 条）",gap:"互动量数值 · 全文 · 封面",pub:"draft → 人工审核",note:"comments 是评论入口，不是评论数"},
  {m:"AI 热点",tier:"中文媒体",name:"爱范儿 RSS",ep:"ifanr.com/feed",level:"全自动采集 · full",freq:"6h",st:"ok",give:"title / link / pubDate / description / content:encoded / slash:comments / dc:creator / category / source（20 条）",gap:"封面 · why · TRY IT",pub:"draft → 人工审核",note:"实测有全文与评论数；样本是华为问界，必须收紧 AI 词表"},
  {m:"AI 热点",tier:"中文媒体",name:"IT之家 RSS",ep:"ithome.com/rss",level:"全自动采集（需过滤）",freq:"6h",st:"warn",give:"title / link / pubDate / description / guid（60 条）",gap:"全文 · 封面 · 全部观点字段",pub:"draft → 人工审核",note:"条数最多最杂，宽松正则会误收非 AI 内容"},
  {m:"AI 热点",tier:"中文媒体",name:"阮一峰科技爱好者周刊",ep:"ruanyifeng.com/blog/atom.xml",level:"全自动采集 · full",freq:"每周",st:"ok",give:"entry / title / link / id / published / content / author / category（3 条）",gap:"互动量 · 封面",pub:"draft → 人工审核",note:"Atom content 是全文；周更条数少"},
  {m:"AI 热点",tier:"中文媒体",name:"宝玉 AI",ep:"baoyu.io/feed.xml",level:"全自动采集",freq:"6h",st:"ok",give:"title / link / pubDate / description / guid / category / author（50 条）",gap:"互动量 · 全文 · 封面",pub:"draft → 人工审核",note:"中文博主"},

  // ---- AI 热点 · 官方 / 研究 / 工程 ----
  {m:"AI 热点",tier:"官方研究",name:"Microsoft Research",ep:"microsoft.com/en-us/research/feed/",level:"全自动采集 · full",freq:"6h",st:"ok",give:"title / link / pubDate / description / content:encoded / dc:creator（10 条）",gap:"互动量 · 封面",pub:"draft → 人工审核",note:"实测有正文全文"},
  {m:"AI 热点",tier:"官方研究",name:"NVIDIA Developer Blog",ep:"developer.nvidia.com/blog/feed/",level:"全自动采集 · full",freq:"6h",st:"ok",give:"entry / title / link / published / summary / content / author / thr:total（100 条）",gap:"封面 · 观点",pub:"draft → 人工审核",note:"Atom；thr:total 是评论总数，条数最多需过滤"},
  {m:"AI 热点",tier:"官方研究",name:"AWS ML Blog",ep:"aws.amazon.com/blogs/machine-learning/feed/",level:"全自动采集 · full",freq:"6h",st:"ok",give:"title / link / pubDate / description / content:encoded / dc:creator（20 条）",gap:"互动量 · 封面",pub:"draft → 人工审核",note:"实测有正文全文"},
  {m:"AI 热点",tier:"官方研究",name:"Cloudflare Blog",ep:"blog.cloudflare.com/rss/",level:"全自动采集 · full",freq:"6h",st:"ok",give:"title / link / pubDate / description / content:encoded / enclosure / dc:creator（20 条）",gap:"互动量 · 观点",pub:"draft → 人工审核",note:"实测正文 + 封面同时具备"},
  {m:"AI 热点",tier:"官方研究",name:"Andrej Karpathy",ep:"karpathy.bearblog.dev/feed/?type=rss",level:"全自动采集 · full",freq:"6h",st:"ok",give:"title / link / pubDate / description / content:encoded / guid（10 条）",gap:"互动量 · 封面",pub:"draft → 人工审核",note:"正文全文，更新频率低"},
  {m:"AI 热点",tier:"官方研究",name:"Sebastian Raschka",ep:"magazine.sebastianraschka.com/feed",level:"全自动采集 · full",freq:"6h",st:"ok",give:"title / link / pubDate / description / content:encoded / enclosure / dc:creator（20 条）",gap:"互动量 · 观点",pub:"draft → 人工审核",note:"Ahead of AI，正文 + 封面"},
  {m:"AI 热点",tier:"官方研究",name:"BAIR Blog",ep:"bair.berkeley.edu/blog/feed.xml",level:"全自动采集",freq:"6h",st:"ok",give:"title / link / pubDate / description / guid（10 条）",gap:"全文 · 互动量 · 封面",pub:"draft → 人工审核",note:"学术博客"},
  {m:"AI 热点",tier:"官方研究",name:"Lilian Weng",ep:"lilianweng.github.io/index.xml",level:"全自动采集",freq:"6h",st:"ok",give:"title / link / pubDate / description / guid（53 条）",gap:"全文 · 互动量 · 封面",pub:"draft → 人工审核",note:"feed 只有摘要，深度长文需另取"},
  {m:"AI 热点",tier:"官方研究",name:"Eugene Yan",ep:"eugeneyan.com/rss/",level:"全自动采集",freq:"6h",st:"warn",give:"title / link / pubDate / description / guid（212 条）",gap:"全文 · 互动量 · 封面",pub:"draft → 人工审核",note:"全量历史，必须按 7 天时间窗截断"},

  // ---- AI 热点 · Newsletter ----
  {m:"AI 热点",tier:"Newsletter",name:"The Rundown AI",ep:"therundown.ai/feed",level:"全自动采集",freq:"6h",st:"ok",give:"title / link / pubDate / description / guid / category（50 条）",gap:"全文 · 互动量 · 封面",pub:"draft → 人工审核",note:"日更摘要型"},
  {m:"AI 热点",tier:"Newsletter",name:"Interconnects",ep:"interconnects.ai/feed",level:"全自动采集 · full",freq:"6h",st:"warn",give:"title / link / pubDate / description / content:encoded / enclosure / dc:creator（20 条）",gap:"互动量 · 观点",pub:"draft → 人工审核",note:"正文 + 封面；部分全文是付费墙后截断"},
  {m:"AI 热点",tier:"Newsletter",name:"One Useful Thing",ep:"oneusefulthing.org/feed",level:"全自动采集 · full",freq:"6h",st:"ok",give:"title / link / pubDate / description / content:encoded / enclosure / dc:creator（20 条）",gap:"互动量 · 观点",pub:"draft → 人工审核",note:"正文 + 封面"},
  {m:"AI 热点",tier:"Newsletter",name:"TLDR AI",ep:"tldr.tech/rss/ai",level:"全自动采集 · hint",freq:"6h",st:"warn",give:"title / link / pubDate / guid / category / dc:creator（20 条）",gap:"description 都没有 · 全文 · 互动量",pub:"draft → 人工审核",note:"实测无 description，只有标题级"},
  {m:"AI 热点",tier:"Newsletter",name:"Import AI",ep:"importai.net/feed",level:"全自动采集 · full",freq:"6h",st:"ok",give:"title / link / pubDate / description / content:encoded / slash:comments / post-id / dc:creator（10 条）",gap:"封面 · 观点",pub:"draft → 人工审核",note:"正文全文 + 评论数；正确域名是 importai.net"},
  {m:"AI 热点",tier:"Newsletter",name:"Ben's Bites",ep:"bensbites.com/feed",level:"全自动采集 · full",freq:"6h",st:"ok",give:"title / link / pubDate / description / content:encoded / enclosure / dc:creator（20 条）",gap:"互动量 · 观点",pub:"draft → 人工审核",note:"正文 + 封面；正确域名是 bensbites.com"},

  // ---- AI 热点 · 结构化数字源 ----
  {m:"AI 热点",tier:"社区热度",name:"Hacker News Algolia",ep:"hn.algolia.com/api/v1/search",level:"全自动采集",freq:"6h",st:"ok",give:"objectID / title / url / author / created_at_i / points / num_comments / story_id / _tags",gap:"why · 观点 MD · TRY IT",pub:"draft → 人工审核",note:"真实分数 + 评论数；热度分母只在本源内成立"},
  {m:"AI 热点",tier:"开源生态",name:"GitHub Search API",ep:"api.github.com/search/repositories",level:"全自动采集",freq:"6h",st:"ok",give:"full_name / description / html_url / homepage / language / license / topics / stargazers_count / forks_count / pushed_at / archived（70+ 字段）",gap:"国内可用性 · 定价 · 亲测理由",pub:"draft → 人工核验",note:"star 是真实数字，但不是新闻热度"},
  {m:"AI 热点",tier:"论文",name:"arXiv cs.AI",ep:"export.arxiv.org/api/query",level:"全自动采集",freq:"6h",st:"ok",give:"title / id / link / published / updated / summary / author / category / arxiv:primary_category / arxiv:comment",gap:"热度 · 观点",pub:"draft → 人工审核",note:"Atom；无互动量，滞后约 2 天"},
  {m:"AI 热点",tier:"不可达",name:"机器之心 / 36氪 / LangChain Blog",ep:"多个 RSS 路径",level:"不进定时主链路",freq:"—",st:"fail",give:"—",gap:"返回 text/html，无 item/entry",pub:"—",note:"首轮与修正地址复测均为 HTML，需另找入口或自建解析"},
  {m:"AI 热点",tier:"不可达",name:"Hugging Face / Reddit / RSSHub 公共实例",ep:"hf.co/api · reddit .json · rsshub.app",level:"待部署复测",freq:"—",st:"fail",give:"—",gap:"本机与另一条出口均 fetch failed",pub:"—",note:"不能断言失效；RSSHub 需自建实例 + cookie"},

  // ---- AI 灵感 ----
  {m:"AI 灵感",tier:"工作流模板",name:"n8n Templates API",ep:"api.n8n.io/api/templates/search",level:"全自动采集 · 骨架",freq:"每周",st:"ok",give:"totalWorkflows / workflows[]：id / name / description / totalViews / price / user{} / createdAt / nodes[]",gap:"完整步骤 · 提示词全文 · 参数值 · 效果量化",pub:"draft → 人工跑通验证",note:"实测 17 个 nodes 里 parameters=0、prompt=0，只有节点类型清单"},
  {m:"AI 灵感",tier:"工作流模板",name:"n8n 模板详情",ep:"/api/templates/{id} · /workflow",level:"不可用",freq:"—",st:"fail",give:"—",gap:"两个候选路径都 404",pub:"—",note:"拿不到可导入的 workflow JSON"},
  {m:"AI 灵感",tier:"开源模板",name:"GitHub 搜 n8n 模板仓",ep:"search/repositories?q=n8n templates",level:"全自动采集",freq:"每周",st:"ok",give:"仓库 70+ 字段 / 候选仓列表",gap:"需二次 trees 确认有 workflow JSON",pub:"draft → 人工验证",note:"候选发现层"},
  {m:"AI 灵感",tier:"开源模板",name:"GitHub 搜 ComfyUI 工作流",ep:"search/repositories?q=comfyui workflow",level:"全自动采集",freq:"每周",st:"ok",give:"仓库 70+ 字段 / 候选仓列表",gap:"需定位 JSON 文件并解析参数",pub:"draft → 人工验证",note:"候选发现层"},
  {m:"AI 灵感",tier:"开源模板",name:"GitHub 搜 prompt 库",ep:"search/repositories?q=awesome-prompts",level:"全自动采集",freq:"每周",st:"ok",give:"仓库 70+ 字段 / 候选仓列表",gap:"需定位提示词全文文件",pub:"draft → 人工验证",note:"候选发现层"},
  {m:"AI 灵感",tier:"Skill 正文",name:"GitHub git/trees",ep:".../git/trees/main?recursive=1",level:"全自动采集",freq:"每周",st:"ok",give:"sha / tree[{path,mode,type,sha,url}] / truncated；实测 542 path、20 个 SKILL.md",gap:"只是路径，正文需再拉 raw",pub:"draft → 人工验证",note:"SKILL.md 是离散 Skill 的硬信号"},
  {m:"AI 灵感",tier:"Skill 正文",name:"GitHub raw SKILL.md",ep:"raw.githubusercontent.com/.../SKILL.md",level:"全自动采集 · full",freq:"每周",st:"ok",give:"7715 字节正文；frontmatter name / description；headings Purpose / Rules / The catalog",gap:"安装量 · 评分 · 难度 · 效果",pub:"draft → 人工验证",note:"正文全文可达"},
  {m:"AI 灵感",tier:"网页",name:"n8n Workflows 页",ep:"n8n.io/workflows/",level:"不进主链路",freq:"—",st:"warn",give:"__NUXT__ 标记 + og:title 等站点级 meta",gap:"HTML 里没有条目数据",pub:"候选",note:"列表是 JS 渲染，需抓 XHR"},
  {m:"AI 灵感",tier:"网页",name:"LangChain Hub",ep:"smith.langchain.com/hub",level:"不进主链路",freq:"—",st:"warn",give:"og:title / og:description 等 meta",gap:"HTML 里没有条目数据",pub:"候选",note:"需抓 XHR"},
  {m:"AI 灵感",tier:"沿用调研",name:"少数派 RSS / 公众号桥 / B站字幕",ep:"全文类源",level:"半自动 · full",freq:"每周",st:"warn",give:"讲解正文 / 全文",gap:"步骤 · 提示词 · 效果由人工跑通",pub:"draft → 人工验证",note:"本轮未复测，沿用调研结论"},
  {m:"AI 灵感",tier:"生成型",name:"scene-miner / community-miner / ops-miner",ep:"LLM 加工层（非外部源）",level:"半自动生成",freq:"每周 / 按需",st:"auto",give:"痛点 / 步骤骨架 / 提示词初稿 / 标签",gap:"跑通验证 · 真实提示词 · 效果量化",pub:"draft + aiGenerated:true",note:"硬闸口：未跑通不发布"},
  {m:"AI 灵感",tier:"hint",name:"Show HN / PH / 小红书 / 快手",ep:"标题级苗头",level:"不进 ideas",freq:"—",st:"off",give:"仅标题 / 封面 / 互动",gap:"拿不到步骤与提示词",pub:"并入热点或丢弃",note:"避免空卡"},

  // ---- 资料库 ----
  {m:"资料库",tier:"opensource",name:"GitHub Search API",ep:"search/repositories?q=topic:llm",level:"全自动采集",freq:"每日",st:"ok",give:"full_name / description / html_url / homepage / language / license / topics / stargazers_count / watchers_count / forks_count / open_issues_count / created_at / pushed_at / archived / fork / owner{}",gap:"国内可用性 · 定价 · 亲测理由",pub:"draft → 人工核验",note:"实测 70+ 字段，需 star 下限 + 排除 fork/archived"},
  {m:"资料库",tier:"skills",name:"GitHub topic 宽发现",ep:"?q=topic:mcp-servers / topic:agent-skills",level:"全自动采集",freq:"每日",st:"ok",give:"候选仓列表（仓库 70+ 字段）",gap:"类型判定 · 质量分 · 去重",pub:"draft → 人工核验",note:"topic 噪声大，需 SKILL.md 硬信号复核"},
  {m:"资料库",tier:"skills",name:"GitHub trees + raw SKILL.md",ep:"git/trees + raw.githubusercontent.com",level:"全自动采集",freq:"每日",st:"ok",give:"542 path / 20 SKILL.md / frontmatter name+description / 正文全文",gap:"安装命令人工核验",pub:"draft → 人工核验",note:"防把框架当 Skill"},
  {m:"资料库",tier:"skills",name:"清单仓 README",ep:"raw .../anthropics/skills/main/README.md",level:"全自动采集",freq:"每日",st:"ok",give:"纯文本 README（13 个标题）",gap:"非条目源",pub:"draft",note:"实测 200 text/plain"},
  {m:"资料库",tier:"工具目录",name:"Futurepedia",ep:"futurepedia.io/",level:"不进主链路",freq:"—",st:"warn",give:"ld+json / og:title / og:description / og:image（站点级）",gap:"没有工具条目列表",pub:"候选",note:"200 但只有站点 meta，需抓条目级 XHR"},
  {m:"资料库",tier:"工具目录",name:"There's An AI For That",ep:"theresanaiforthat.com/",level:"不可用",freq:"—",st:"fail",give:"—",gap:"HTTP 403",pub:"—",note:"不进管道"},
  {m:"资料库",tier:"工具目录",name:"Toolify",ep:"toolify.ai/",level:"不可用",freq:"—",st:"fail",give:"—",gap:"HTTP 403",pub:"—",note:"不进管道"},
  {m:"资料库",tier:"工具目录",name:"MCP servers README",ep:"raw .../modelcontextprotocol/servers",level:"待重试",freq:"—",st:"warn",give:"—",gap:"本次超时",pub:"候选",note:"同域其他 raw 文件 200，判断为偶发超时"},
  {m:"资料库",tier:"manual",name:"提示词包 / 工具网站",ep:"—",level:"人工录入（不自动）",freq:"—",st:"off",give:"—",gap:"全部字段",pub:"manual",note:"外部模板易过时；定价/访问性需亲测"},

  // ---- 内容矩阵 ----
  {m:"内容矩阵",tier:"B站",name:"B站 单视频详情",ep:"api.bilibili.com/x/web-interface/view?aid=...",level:"全自动（按已知 ID）",freq:"每日",st:"ok",give:"data：bvid / aid / title / pic / pubdate / duration / desc / owner{mid,name,face} / stat{view,danmaku,reply,favorite,coin,share,like,dislike,his_rank} / pages[]",gap:"不会自己发现新稿",pub:"published 直进",note:"实测 code:0；字段齐全，需人工维护 BV/aid 清单"},
  {m:"内容矩阵",tier:"B站",name:"B站 投稿列表",ep:"x/space/wbi/arc/search",level:"不可用",freq:"—",st:"fail",give:"—",gap:"code:-352 风控校验失败 / data.v_voucher",pub:"—",note:"无 wbi 签名 + cookie 拿不到；自动同步新稿不成立"},
  {m:"内容矩阵",tier:"B站",name:"B站 关系数",ep:"x/relation/stat?vmid=...",level:"全自动",freq:"每日",st:"ok",give:"mid / following / follower / whisper / black",gap:"无作品数据",pub:"published 直进",note:"粉丝数、关注数"},
  {m:"内容矩阵",tier:"微信",name:"搜狗微信搜索",ep:"weixin.sogou.com/weixin?type=2",level:"不可用",freq:"—",st:"fail",give:"—",gap:"返回反爬页，只有 viewport meta",pub:"—",note:"200 但不是文章列表；阅读数/在看数无公开接口"},
  {m:"内容矩阵",tier:"自有",name:"个人博客（Hexo）",ep:"RSS / git trees",level:"全自动",freq:"每日",st:"warn",give:"标题 / 链接 / 日期 / 头图",gap:"导读摘要校对",pub:"published 直进",note:"本轮未复测，沿用调研结论"},
  {m:"内容矩阵",tier:"自有",name:"GitHub 用户仓库 / events",ep:"api.github.com/users/{user}",level:"全自动",freq:"每日",st:"warn",give:"名称 / 描述 / 语言 / 推送时间 / 链接",gap:"无封面",pub:"published 直进",note:"本轮未复测，沿用调研结论"},
  {m:"内容矩阵",tier:"桥",name:"公众号 wewe-rss 自建桥",ep:"全文 RSS（扫码订阅）",level:"半自动（可选）",freq:"每日",st:"warn",give:"标题 / 链接 / 时间 / 正文 / 头图",gap:"无阅读在看数 · 桥失效手录 3 字段",pub:"draft",note:"本轮未复测"},
  {m:"内容矩阵",tier:"桥",name:"抖音 RSSHub 路由",ep:"需 DOUYIN_COOKIE + 自建实例",level:"可选半自动",freq:"按需",st:"fail",give:"—",gap:"公共实例 8 条路由本次全不通",pub:"draft / 人工补卡",note:"自建跑通并留样本前不进管道"},
  {m:"内容矩阵",tier:"人工",name:"小红书 / 快手 / 视频号",ep:"—",level:"人工录入（不自动）",freq:"—",st:"off",give:"—",gap:"全部字段",pub:"manual",note:"xsec_token / 登录墙 / 公开接口薄弱"},

  // ---- 不自动模块 ----
  {m:"不自动模块",tier:"manual",name:"products 自研产品",ep:"—",level:"人工",freq:"—",st:"off",give:"—",gap:"定位 / 决策 / 实测指标 / 截图",pub:"manual",note:"GitHub 仓库仅可选补 star/推送元信息"},
  {m:"不自动模块",tier:"manual",name:"services 服务",ep:"—",level:"人工",freq:"—",st:"off",give:"—",gap:"报价 / 交付承诺 / 保障 / 案例",pub:"manual",note:"不可自动生成"},
  {m:"不自动模块",tier:"manual",name:"profile 画像 / qa / groups",ep:"—",level:"人工",freq:"—",st:"off",give:"—",gap:"身份 / 时间线 / 平台矩阵 / 双群",pub:"manual",note:"单文档"},
  {m:"不自动模块",tier:"manual",name:"首页",ep:"聚合已发布数据",level:"无独立采集",freq:"—",st:"off",give:"—",gap:"任一集合为空则隐藏该区块",pub:"—",note:"消费 7 个集合"}
];`;

const START = 'const SOURCES = [';
const END_MARK = '\n];\n\nconst DRAFTS';
const s = html.indexOf(START);
const e = html.indexOf(END_MARK, s);
if (s < 0 || e < 0) throw new Error('SOURCES 数组边界未找到');
html = html.slice(0, s) + NEW_SOURCES + html.slice(e + '\n];'.length);

const NOTE_OLD = '<b>冲突裁决口径</b>：机器之心 / 36氪无标准 RSS，不进定时主链路；工具网站不自动采集；灵感 hint 级不进 ideas；B站需开放平台授权才可宣称全自动直发。详见 V2-BLUEPRINT.md §1。';
const NOTE_NEW = '<b>实测口径</b>：字段均来自 2026-11-14 真实 probe（63 端点 + 19 修正复测 + 嵌套字段深挖），证据在 automation/probe/sources-v2*.json，逐源清单见 DATA-SOURCES-V2.md。状态「不通」含本次环境不可达，部署后需复测；B站投稿列表实测 -352 风控，只能按已知 ID 拉详情。';
if (html.includes(NOTE_OLD)) html = html.replace(NOTE_OLD, NOTE_NEW);
else if (!html.includes(NOTE_NEW)) throw new Error('口径说明未找到');

const DRAFT_OLD = '{id:"D-010",col:"ideas",title:"n8n 模板：Gmail 附件自动归档并摘要",src:"n8n Templates API",ct:"full",ai:true,have:"工作流 JSON 全量 / 标题 / 链接",miss:"跑通验证 · 效果量化",note:"totalWorkflows 9843，AI 分类过滤"}';
const DRAFT_NEW = '{id:"D-010",col:"ideas",title:"n8n 模板：多渠道客服 RAG（OpenAI + Supabase）",src:"n8n Templates API",ct:"link",ai:true,have:"name / description / totalViews / user / createdAt / nodes[]（17 个节点类型）",miss:"完整步骤 · 提示词全文 · 参数值 · 效果量化",note:"实测 nodes 无 parameters、无 prompt；模板详情 404，只能出步骤骨架"}';
if (html.includes(DRAFT_OLD)) html = html.replace(DRAFT_OLD, DRAFT_NEW);
else if (!html.includes(DRAFT_NEW)) throw new Error('D-010 草稿卡未找到');

writeFileSync(htmlPath, html, 'utf8');

// JS 语法校验：抽 <script> 主体
const m = html.match(/<script>([\s\S]*?)<\/script>/);
if (!m) throw new Error('script 标签未找到');
new Function(m[1]);
const count = (NEW_SOURCES.match(/\{m:"/g) || []).length;
console.log(`OK 已写入 ${htmlPath}`);
console.log(`SOURCES 条目数 ${count}；JS 语法通过`);
