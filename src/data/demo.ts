/**
 * v2 数据层 —— 一比一复刻 docs/v2-prototype.html 数据区
 *
 * 本文件只保留：看板配置、真实实测数据源清单（SOURCES，来自 probe 实跑）、
 * 管道步骤说明（STEPS）、蓝图功能清单（FEATURES）。全部为配置/文档性质数据。
 * 内容数据（卡片、条目、草稿）一律来自 /api/{collection} 真实集合，不用演示占位。
 */

export interface CardItem {
  id: string;
  url?: string;
  prompt?: string;
  cat: string;
  title: string;
  desc: string;
  badge?: string;
  badgeCls?: string;
  heat?: number;
  src?: string;
  date?: string;
  sample?: boolean;
  demo?: boolean;
  featured?: boolean;
  /** 封面图（来自集合数据的 coverImage / cover），有就渲染真图，没有才显示占位 */
  cover?: string;
  effect: string;
}

export interface SourceItem {
  /** automation 适配器真实 id（有值 = 已在定时管道实现，后台开关可真实启停）；无 = 调研总表条目，尚未实现 */
  sid?: string;
  /** 所属定时管道 */
  pipe?: string;
  m: string;
  tier: string;
  name: string;
  ep: string;
  level: string;
  freq: string;
  st: 'ok' | 'warn' | 'fail' | 'off' | 'auto';
  give: string;
  gap: string;
  pub: string;
  note: string;
}

export const SOURCES: SourceItem[] = [
  // ---- 定时管道注册源（automation 真实实现，后台开关真实启停；automation/src/config/sources.mjs 一一对应）----
  { sid: 'openai-rss', pipe: 'hotspots', m: 'AI 热点', tier: '管道注册', name: 'OpenAI 官方 RSS', ep: 'openai.com/news/rss.xml', level: '全自动采集', freq: '6h', st: 'ok', give: 'title / link / pubDate / description / guid', gap: '互动量 · 全文 · 封面 · why', pub: 'draft → 人工审核', note: 'rss-generic 适配器，上轮实跑产出' },
  { sid: 'deepmind-rss', pipe: 'hotspots', m: 'AI 热点', tier: '管道注册', name: 'Google DeepMind 官方 RSS', ep: 'deepmind.google/blog/rss.xml', level: '全自动采集', freq: '6h', st: 'ok', give: 'title / link / pubDate / description / guid', gap: '互动量 · 全文 · 封面 · why', pub: 'draft → 人工审核', note: '上轮抓窗落地 100 条实证' },
  { sid: 'bilibili', pipe: 'ideas', m: 'AI 灵感', tier: '管道注册', name: 'B站搜索（AI 字幕稿）', ep: 'api.bilibili.com/x/web-interface/wbi/search/type', level: '全自动采集（登录态受限）', freq: '每周', st: 'warn', give: '标题 / BV号 / UP主 / 简介 / 播放互动', gap: 'ai-zh 字幕 JSON 需登录态', pub: 'draft → 人工验证', note: '无登录态时只拿搜索结果卡' },
  { sid: 'douyin', pipe: 'ideas', m: 'AI 灵感', tier: '管道注册', name: '抖音 AI 内容（DataXAPI）', ep: 'DataXAPI douyin.videos.search / douyin.index.trends.list', level: '全自动采集（需 Key）', freq: '每周', st: 'warn', give: 'AI 相关视频 / 热点榜（AI 词二次校验）', gap: '未配置 DATAXAPI_KEY 时返回 0', pub: 'draft → 人工验证', note: '绝不用泛热搜冒充 AI 热点；免费试用 333 次' },
  { sid: 'show-hn', pipe: 'ideas', m: 'AI 灵感', tier: '管道注册', name: 'Show HN（AI 关键词）', ep: 'hn.algolia.com search_by_date', level: '全自动采集', freq: '每周', st: 'ok', give: '标题 / url / points / num_comments / created_at', gap: '步骤 · 提示词 · 效果', pub: 'draft → 人工验证', note: '上轮实跑产出' },
  { sid: 'hf-spaces', pipe: 'ideas', m: 'AI 灵感', tier: '管道注册', name: 'Hugging Face Spaces', ep: 'hf.co/api/spaces?sort=trendingScore', level: '全自动采集', freq: '每周', st: 'ok', give: 'id / likes / sdk / trendingScore', gap: '使用步骤 · 效果量化', pub: 'draft → 人工验证', note: '上轮修复后实跑产出' },
  { sid: 'reddit', pipe: 'ideas', m: 'AI 灵感', tier: '管道注册', name: 'Reddit r/*（.json）', ep: 'reddit.com/r/{sub}/top.json', level: '全自动采集', freq: '每周', st: 'ok', give: 'title / permalink / score / num_comments', gap: '正文细节 · 效果量化', pub: 'draft → 人工验证', note: '上轮修复后实跑产出' },
  { sid: 'gh-trending', pipe: 'resources', m: '资料库', tier: '管道注册', name: 'GitHub Trending（爬取页）', ep: 'github.com/trending（HTML 解析）', level: '全自动采集', freq: '每日', st: 'ok', give: '仓库名 / 描述 / 语言 / star 增量', gap: '国内可用性 · 亲测理由', pub: 'draft → 人工核验', note: '上轮实跑产出' },
  { sid: 'skillsmp', pipe: 'resources', m: '资料库', tier: '管道注册', name: 'SkillsMP（Skill 平台）', ep: 'skillsmp.com API', level: '全自动采集', freq: '每日', st: 'ok', give: 'skill 条目 / 元信息', gap: '安装可用性 · 平台归属', pub: 'draft → 人工核验', note: '上轮修复后实跑产出' },
  // ---- AI 热点 · 中文媒体 ----
  { m: 'AI 热点', tier: '中文媒体', name: '量子位 RSS', ep: 'qbitai.com/feed', level: '全自动采集', freq: '6h', st: 'ok', give: 'title / link / pubDate / description / guid / category / dc:creator（实测 10 条）', gap: '互动量 · 全文 · 封面 · why', pub: 'draft → 人工审核', note: '中文垂直，无热度数字' },
  { m: 'AI 热点', tier: '中文媒体', name: '雷锋网 RSS', ep: 'leiphone.com/feed', level: '全自动采集', freq: '6h', st: 'ok', give: 'title / link / pubDate / description / category / comments（20 条）', gap: '互动量数值 · 全文 · 封面', pub: 'draft → 人工审核', note: 'comments 是评论入口，不是评论数' },
  { m: 'AI 热点', tier: '中文媒体', name: '爱范儿 RSS', ep: 'ifanr.com/feed', level: '全自动采集 · full', freq: '6h', st: 'ok', give: 'title / link / pubDate / description / content:encoded / slash:comments / dc:creator / category / source（20 条）', gap: '封面 · why · TRY IT', pub: 'draft → 人工审核', note: '实测有全文与评论数；样本是华为问界，必须收紧 AI 词表' },
  { m: 'AI 热点', tier: '中文媒体', name: 'IT之家 RSS', ep: 'ithome.com/rss', level: '全自动采集（需过滤）', freq: '6h', st: 'warn', give: 'title / link / pubDate / description / guid（60 条）', gap: '全文 · 封面 · 全部观点字段', pub: 'draft → 人工审核', note: '条数最多最杂，宽松正则会误收非 AI 内容' },
  { m: 'AI 热点', tier: '中文媒体', name: '阮一峰科技爱好者周刊', ep: 'ruanyifeng.com/blog/atom.xml', level: '全自动采集 · full', freq: '每周', st: 'ok', give: 'entry / title / link / id / published / content / author / category（3 条）', gap: '互动量 · 封面', pub: 'draft → 人工审核', note: 'Atom content 是全文；周更条数少' },
  { m: 'AI 热点', tier: '中文媒体', name: '宝玉 AI', ep: 'baoyu.io/feed.xml', level: '全自动采集', freq: '6h', st: 'ok', give: 'title / link / pubDate / description / guid / category / author（50 条）', gap: '互动量 · 全文 · 封面', pub: 'draft → 人工审核', note: '中文博主' },
  // ---- AI 热点 · 官方 / 研究 / 工程 ----
  { m: 'AI 热点', tier: '官方研究', name: 'Microsoft Research', ep: 'microsoft.com/en-us/research/feed/', level: '全自动采集 · full', freq: '6h', st: 'ok', give: 'title / link / pubDate / description / content:encoded / dc:creator（10 条）', gap: '互动量 · 封面', pub: 'draft → 人工审核', note: '实测有正文全文' },
  { m: 'AI 热点', tier: '官方研究', name: 'NVIDIA Developer Blog', ep: 'developer.nvidia.com/blog/feed/', level: '全自动采集 · full', freq: '6h', st: 'ok', give: 'entry / title / link / published / summary / content / author / thr:total（100 条）', gap: '封面 · 观点', pub: 'draft → 人工审核', note: 'Atom；thr:total 是评论总数，条数最多需过滤' },
  { m: 'AI 热点', tier: '官方研究', name: 'AWS ML Blog', ep: 'aws.amazon.com/blogs/machine-learning/feed/', level: '全自动采集 · full', freq: '6h', st: 'ok', give: 'title / link / pubDate / description / content:encoded / dc:creator（20 条）', gap: '互动量 · 封面', pub: 'draft → 人工审核', note: '实测有正文全文' },
  { m: 'AI 热点', tier: '官方研究', name: 'Cloudflare Blog', ep: 'blog.cloudflare.com/rss/', level: '全自动采集 · full', freq: '6h', st: 'ok', give: 'title / link / pubDate / description / content:encoded / enclosure / dc:creator（20 条）', gap: '互动量 · 观点', pub: 'draft → 人工审核', note: '实测正文 + 封面同时具备' },
  { m: 'AI 热点', tier: '官方研究', name: 'Andrej Karpathy', ep: 'karpathy.bearblog.dev/feed/?type=rss', level: '全自动采集 · full', freq: '6h', st: 'ok', give: 'title / link / pubDate / description / content:encoded / guid（10 条）', gap: '互动量 · 封面', pub: 'draft → 人工审核', note: '正文全文，更新频率低' },
  { m: 'AI 热点', tier: '官方研究', name: 'Sebastian Raschka', ep: 'magazine.sebastianraschka.com/feed', level: '全自动采集 · full', freq: '6h', st: 'ok', give: 'title / link / pubDate / description / content:encoded / enclosure / dc:creator（20 条）', gap: '互动量 · 观点', pub: 'draft → 人工审核', note: 'Ahead of AI，正文 + 封面' },
  { m: 'AI 热点', tier: '官方研究', name: 'BAIR Blog', ep: 'bair.berkeley.edu/blog/feed.xml', level: '全自动采集', freq: '6h', st: 'ok', give: 'title / link / pubDate / description / guid（10 条）', gap: '全文 · 互动量 · 封面', pub: 'draft → 人工审核', note: '学术博客' },
  { m: 'AI 热点', tier: '官方研究', name: 'Lilian Weng', ep: 'lilianweng.github.io/index.xml', level: '全自动采集', freq: '6h', st: 'ok', give: 'title / link / pubDate / description / guid（53 条）', gap: '全文 · 互动量 · 封面', pub: 'draft → 人工审核', note: 'feed 只有摘要，深度长文需另取' },
  { m: 'AI 热点', tier: '官方研究', name: 'Eugene Yan', ep: 'eugeneyan.com/rss/', level: '全自动采集', freq: '6h', st: 'warn', give: 'title / link / pubDate / description / guid（212 条）', gap: '全文 · 互动量 · 封面', pub: 'draft → 人工审核', note: '全量历史，必须按 7 天时间窗截断' },
  // ---- AI 热点 · Newsletter ----
  { m: 'AI 热点', tier: 'Newsletter', name: 'The Rundown AI', ep: 'therundown.ai/feed', level: '全自动采集', freq: '6h', st: 'ok', give: 'title / link / pubDate / description / guid / category（50 条）', gap: '全文 · 互动量 · 封面', pub: 'draft → 人工审核', note: '日更摘要型' },
  { m: 'AI 热点', tier: 'Newsletter', name: 'Interconnects', ep: 'interconnects.ai/feed', level: '全自动采集 · full', freq: '6h', st: 'warn', give: 'title / link / pubDate / description / content:encoded / enclosure / dc:creator（20 条）', gap: '互动量 · 观点', pub: 'draft → 人工审核', note: '正文 + 封面；部分全文是付费墙后截断' },
  { m: 'AI 热点', tier: 'Newsletter', name: 'One Useful Thing', ep: 'oneusefulthing.org/feed', level: '全自动采集 · full', freq: '6h', st: 'ok', give: 'title / link / pubDate / description / content:encoded / enclosure / dc:creator（20 条）', gap: '互动量 · 观点', pub: 'draft → 人工审核', note: '正文 + 封面' },
  { m: 'AI 热点', tier: 'Newsletter', name: 'TLDR AI', ep: 'tldr.tech/rss/ai', level: '全自动采集 · hint', freq: '6h', st: 'warn', give: 'title / link / pubDate / guid / category / dc:creator（20 条）', gap: 'description 都没有 · 全文 · 互动量', pub: 'draft → 人工审核', note: '实测无 description，只有标题级' },
  { m: 'AI 热点', tier: 'Newsletter', name: 'Import AI', ep: 'importai.net/feed', level: '全自动采集 · full', freq: '6h', st: 'ok', give: 'title / link / pubDate / description / content:encoded / slash:comments / post-id / dc:creator（10 条）', gap: '封面 · 观点', pub: 'draft → 人工审核', note: '正文全文 + 评论数；正确域名是 importai.net' },
  { m: 'AI 热点', tier: 'Newsletter', name: "Ben's Bites", ep: 'bensbites.com/feed', level: '全自动采集 · full', freq: '6h', st: 'ok', give: 'title / link / pubDate / description / content:encoded / enclosure / dc:creator（20 条）', gap: '互动量 · 观点', pub: 'draft → 人工审核', note: '正文 + 封面；正确域名是 bensbites.com' },
  // ---- AI 热点 · 结构化数字源 ----
  { sid: 'hn-algolia', pipe: 'hotspots', m: 'AI 热点', tier: '社区热度', name: 'Hacker News Algolia', ep: 'hn.algolia.com/api/v1/search', level: '全自动采集', freq: '6h', st: 'ok', give: 'objectID / title / url / author / created_at_i / points / num_comments / story_id / _tags', gap: 'why · 观点 MD · TRY IT', pub: 'draft → 人工审核', note: '真实分数 + 评论数；热度分母只在本源内成立' },
  { m: 'AI 热点', tier: '开源生态', name: 'GitHub Search API', ep: 'api.github.com/search/repositories', level: '全自动采集', freq: '6h', st: 'ok', give: 'full_name / description / html_url / homepage / language / license / topics / stargazers_count / forks_count / pushed_at / archived（70+ 字段）', gap: '国内可用性 · 定价 · 亲测理由', pub: 'draft → 人工核验', note: 'star 是真实数字，但不是新闻热度' },
  { sid: 'arxiv', pipe: 'hotspots', m: 'AI 热点', tier: '论文', name: 'arXiv cs.AI', ep: 'export.arxiv.org/api/query', level: '全自动采集', freq: '6h', st: 'ok', give: 'title / id / link / published / updated / summary / author / category / arxiv:primary_category / arxiv:comment', gap: '热度 · 观点', pub: 'draft → 人工审核', note: 'Atom；无互动量，滞后约 2 天' },
  { m: 'AI 热点', tier: '不可达', name: '机器之心 / 36氪 / LangChain Blog', ep: '多个 RSS 路径', level: '不进定时主链路', freq: '—', st: 'fail', give: '—', gap: '返回 text/html，无 item/entry', pub: '—', note: '首轮与修正地址复测均为 HTML，需另找入口或自建解析' },
  { m: 'AI 热点', tier: '不可达', name: 'Hugging Face / Reddit / RSSHub 公共实例', ep: 'hf.co/api · reddit .json · rsshub.app', level: '待部署复测', freq: '—', st: 'fail', give: '—', gap: '本机与另一条出口均 fetch failed', pub: '—', note: '不能断言失效；RSSHub 需自建实例 + cookie' },
  // ---- AI 灵感 ----
  { m: 'AI 灵感', tier: '工作流模板', name: 'n8n Templates API', ep: 'api.n8n.io/api/templates/search', level: '全自动采集 · 骨架', freq: '每周', st: 'ok', give: 'totalWorkflows / workflows[]：id / name / description / totalViews / price / user{} / createdAt / nodes[]', gap: '完整步骤 · 提示词全文 · 参数值 · 效果量化', pub: 'draft → 人工跑通验证', note: '实测 17 个 nodes 里 parameters=0、prompt=0，只有节点类型清单' },
  { m: 'AI 灵感', tier: '工作流模板', name: 'n8n 模板详情', ep: '/api/templates/{id} · /workflow', level: '不可用', freq: '—', st: 'fail', give: '—', gap: '两个候选路径都 404', pub: '—', note: '拿不到可导入的 workflow JSON' },
  { m: 'AI 灵感', tier: '开源模板', name: 'GitHub 搜 n8n 模板仓', ep: 'search/repositories?q=n8n templates', level: '全自动采集', freq: '每周', st: 'ok', give: '仓库 70+ 字段 / 候选仓列表', gap: '需二次 trees 确认有 workflow JSON', pub: 'draft → 人工验证', note: '候选发现层' },
  { m: 'AI 灵感', tier: '开源模板', name: 'GitHub 搜 ComfyUI 工作流', ep: 'search/repositories?q=comfyui workflow', level: '全自动采集', freq: '每周', st: 'ok', give: '仓库 70+ 字段 / 候选仓列表', gap: '需定位 JSON 文件并解析参数', pub: 'draft → 人工验证', note: '候选发现层' },
  { m: 'AI 灵感', tier: '开源模板', name: 'GitHub 搜 prompt 库', ep: 'search/repositories?q=awesome-prompts', level: '全自动采集', freq: '每周', st: 'ok', give: '仓库 70+ 字段 / 候选仓列表', gap: '需定位提示词全文文件', pub: 'draft → 人工验证', note: '候选发现层' },
  { m: 'AI 灵感', tier: 'Skill 正文', name: 'GitHub git/trees', ep: '.../git/trees/main?recursive=1', level: '全自动采集', freq: '每周', st: 'ok', give: 'sha / tree[{path,mode,type,sha,url}] / truncated；实测 542 path、20 个 SKILL.md', gap: '只是路径，正文需再拉 raw', pub: 'draft → 人工验证', note: 'SKILL.md 是离散 Skill 的硬信号' },
  { m: 'AI 灵感', tier: 'Skill 正文', name: 'GitHub raw SKILL.md', ep: 'raw.githubusercontent.com/.../SKILL.md', level: '全自动采集 · full', freq: '每周', st: 'ok', give: '7715 字节正文；frontmatter name / description；headings Purpose / Rules / The catalog', gap: '安装量 · 评分 · 难度 · 效果', pub: 'draft → 人工验证', note: '正文全文可达' },
  { m: 'AI 灵感', tier: '网页', name: 'n8n Workflows 页', ep: 'n8n.io/workflows/', level: '不进主链路', freq: '—', st: 'warn', give: '__NUXT__ 标记 + og:title 等站点级 meta', gap: 'HTML 里没有条目数据', pub: '候选', note: '列表是 JS 渲染，需抓 XHR' },
  { m: 'AI 灵感', tier: '网页', name: 'LangChain Hub', ep: 'smith.langchain.com/hub', level: '不进主链路', freq: '—', st: 'warn', give: 'og:title / og:description 等 meta', gap: 'HTML 里没有条目数据', pub: '候选', note: '需抓 XHR' },
  { m: 'AI 灵感', tier: '沿用调研', name: '少数派 RSS / 公众号桥 / B站字幕', ep: '全文类源', level: '半自动 · full', freq: '每周', st: 'warn', give: '讲解正文 / 全文', gap: '步骤 · 提示词 · 效果由人工跑通', pub: 'draft → 人工验证', note: '本轮未复测，沿用调研结论' },
  { m: 'AI 灵感', tier: '生成型', name: 'scene-miner / community-miner / ops-miner', ep: 'LLM 加工层（非外部源）', level: '半自动生成', freq: '每周 / 按需', st: 'auto', give: '痛点 / 步骤骨架 / 提示词初稿 / 标签', gap: '跑通验证 · 真实提示词 · 效果量化', pub: 'draft + aiGenerated:true', note: '硬闸口：未跑通不发布' },
  { m: 'AI 灵感', tier: 'hint', name: 'Show HN / PH / 小红书 / 快手', ep: '标题级苗头', level: '不进 ideas', freq: '—', st: 'off', give: '仅标题 / 封面 / 互动', gap: '拿不到步骤与提示词', pub: '并入热点或丢弃', note: '避免空卡' },
  // ---- 资料库 ----
  { sid: 'gh-search', pipe: 'resources', m: '资料库', tier: 'opensource', name: 'GitHub Search API', ep: 'search/repositories?q=topic:llm', level: '全自动采集', freq: '每日', st: 'ok', give: 'full_name / description / html_url / homepage / language / license / topics / stargazers_count / watchers_count / forks_count / open_issues_count / created_at / pushed_at / archived / fork / owner{}', gap: '国内可用性 · 定价 · 亲测理由', pub: 'draft → 人工核验', note: '实测 70+ 字段，需 star 下限 + 排除 fork/archived' },
  { m: '资料库', tier: 'skills', name: 'GitHub topic 宽发现', ep: '?q=topic:mcp-servers / topic:agent-skills', level: '全自动采集', freq: '每日', st: 'ok', give: '候选仓列表（仓库 70+ 字段）', gap: '类型判定 · 质量分 · 去重', pub: 'draft → 人工核验', note: 'topic 噪声大，需 SKILL.md 硬信号复核' },
  { sid: 'anthropic-skills', pipe: 'resources', m: '资料库', tier: 'skills', name: 'GitHub trees + raw SKILL.md', ep: 'git/trees + raw.githubusercontent.com', level: '全自动采集', freq: '每日', st: 'ok', give: '542 path / 20 SKILL.md / frontmatter name+description / 正文全文', gap: '安装命令人工核验', pub: 'draft → 人工核验', note: '防把框架当 Skill' },
  { m: '资料库', tier: 'skills', name: '清单仓 README', ep: 'raw .../anthropics/skills/main/README.md', level: '全自动采集', freq: '每日', st: 'ok', give: '纯文本 README（13 个标题）', gap: '非条目源', pub: 'draft', note: '实测 200 text/plain' },
  { m: '资料库', tier: '工具目录', name: 'Futurepedia', ep: 'futurepedia.io/', level: '不进主链路', freq: '—', st: 'warn', give: 'ld+json / og:title / og:description / og:image（站点级）', gap: '没有工具条目列表', pub: '候选', note: '200 但只有站点 meta，需抓条目级 XHR' },
  { m: '资料库', tier: '工具目录', name: "There's An AI For That", ep: 'theresanaiforthat.com/', level: '不可用', freq: '—', st: 'fail', give: '—', gap: 'HTTP 403', pub: '—', note: '不进管道' },
  { m: '资料库', tier: '工具目录', name: 'Toolify', ep: 'toolify.ai/', level: '不可用', freq: '—', st: 'fail', give: '—', gap: 'HTTP 403', pub: '—', note: '不进管道' },
  { m: '资料库', tier: '工具目录', name: 'MCP servers README', ep: 'raw .../modelcontextprotocol/servers', level: '待重试', freq: '—', st: 'warn', give: '—', gap: '本次超时', pub: '候选', note: '同域其他 raw 文件 200，判断为偶发超时' },
  { m: '资料库', tier: 'manual', name: '提示词包 / 工具网站', ep: '—', level: '人工录入（不自动）', freq: '—', st: 'off', give: '—', gap: '全部字段', pub: 'manual', note: '外部模板易过时；定价/访问性需亲测' },
  // ---- 内容矩阵 ----
  { m: '内容矩阵', tier: 'B站', name: 'B站 单视频详情', ep: 'api.bilibili.com/x/web-interface/view?aid=...', level: '全自动（按已知 ID）', freq: '每日', st: 'ok', give: 'data：bvid / aid / title / pic / pubdate / duration / desc / owner{mid,name,face} / stat{view,danmaku,reply,favorite,coin,share,like,dislike,his_rank} / pages[]', gap: '不会自己发现新稿', pub: 'published 直进', note: '实测 code:0；字段齐全，需人工维护 BV/aid 清单' },
  { m: '内容矩阵', tier: 'B站', name: 'B站 投稿列表', ep: 'x/space/wbi/arc/search', level: '不可用', freq: '—', st: 'fail', give: '—', gap: 'code:-352 风控校验失败 / data.v_voucher', pub: '—', note: '无 wbi 签名 + cookie 拿不到；自动同步新稿不成立' },
  { m: '内容矩阵', tier: 'B站', name: 'B站 关系数', ep: 'x/relation/stat?vmid=...', level: '全自动', freq: '每日', st: 'ok', give: 'mid / following / follower / whisper / black', gap: '无作品数据', pub: 'published 直进', note: '粉丝数、关注数' },
  { m: '内容矩阵', tier: '微信', name: '搜狗微信搜索', ep: 'weixin.sogou.com/weixin?type=2', level: '不可用', freq: '—', st: 'fail', give: '—', gap: '返回反爬页，只有 viewport meta', pub: '—', note: '200 但不是文章列表；阅读数/在看数无公开接口' },
  { m: '内容矩阵', tier: '自有', name: '个人博客（Hexo）', ep: 'RSS / git trees', level: '全自动', freq: '每日', st: 'warn', give: '标题 / 链接 / 日期 / 头图', gap: '导读摘要校对', pub: 'published 直进', note: '本轮未复测，沿用调研结论' },
  { m: '内容矩阵', tier: '自有', name: 'GitHub 用户仓库 / events', ep: 'api.github.com/users/{user}', level: '全自动', freq: '每日', st: 'warn', give: '名称 / 描述 / 语言 / 推送时间 / 链接', gap: '无封面', pub: 'published 直进', note: '本轮未复测，沿用调研结论' },
  { m: '内容矩阵', tier: '桥', name: '公众号 wewe-rss 自建桥', ep: '全文 RSS（扫码订阅）', level: '半自动（可选）', freq: '每日', st: 'warn', give: '标题 / 链接 / 时间 / 正文 / 头图', gap: '无阅读在看数 · 桥失效手录 3 字段', pub: 'draft', note: '本轮未复测' },
  { m: '内容矩阵', tier: '桥', name: '抖音 RSSHub 路由', ep: '需 DOUYIN_COOKIE + 自建实例', level: '可选半自动', freq: '按需', st: 'fail', give: '—', gap: '公共实例 8 条路由本次全不通', pub: 'draft / 人工补卡', note: '自建跑通并留样本前不进管道' },
  { m: '内容矩阵', tier: '人工', name: '小红书 / 快手 / 视频号', ep: '—', level: '人工录入（不自动）', freq: '—', st: 'off', give: '—', gap: '全部字段', pub: 'manual', note: 'xsec_token / 登录墙 / 公开接口薄弱' },
  // ---- 不自动模块 ----
  { m: '不自动模块', tier: 'manual', name: 'products 自研产品', ep: '—', level: '人工', freq: '—', st: 'off', give: '—', gap: '定位 / 决策 / 实测指标 / 截图', pub: 'manual', note: 'GitHub 仓库仅可选补 star/推送元信息' },
  { m: '不自动模块', tier: 'manual', name: 'services 服务', ep: '—', level: '人工', freq: '—', st: 'off', give: '—', gap: '报价 / 交付承诺 / 保障 / 案例', pub: 'manual', note: '不可自动生成' },
  { m: '不自动模块', tier: 'manual', name: 'profile 画像 / qa / groups', ep: '—', level: '人工', freq: '—', st: 'off', give: '—', gap: '身份 / 时间线 / 平台矩阵 / 双群', pub: 'manual', note: '单文档' },
  { m: '不自动模块', tier: 'manual', name: '首页', ep: '聚合已发布数据', level: '无独立采集', freq: '—', st: 'off', give: '—', gap: '任一集合为空则隐藏该区块', pub: '—', note: '消费 7 个集合' },
];

export const STEPS = [
  { t: '拉取', log: '并发拉取注册表源 · 单源超时 10s · 失败静默记日志' },
  { t: '过滤', log: 'strict 源用收紧 AI 词表匹配标题+摘要 · 二次相关性复核' },
  { t: '归一化', log: '输出 RawItem{externalId,title,url,publishedAt,excerpt,extra,contentLevel}' },
  { t: '去重', log: 'URL 归一 + 标题归一 · 跨源同题合并 · sha1(source+externalId)' },
  { t: '排序打分', log: 'heat = 0.6×engagementNorm + 0.4×recencyNorm + tierBoost' },
  { t: '提交 ingest', log: 'POST /api/ingest · Bearer INGEST_TOKEN · 单批 ≤50 条' },
];

export const FEATURES = [
  { g: '前台功能 F', items: [['F01', '全局导航与移动抽屉'], ['F02', '首页 10 区块聚合（空数据隐藏）'], ['F03', '实验看板通用骨架'], ['F04', '看板筛选 + URL 同步'], ['F05', '产品试玩台与详情'], ['F06', '热点 news/ops 双形态'], ['F07', '灵感双维筛选 + 提示词预览'], ['F08', '资料五分类与卡面直出操作'], ['F09', '内容矩阵平台主页卡区'], ['F10', '公众号桥页'], ['F11', '服务定价与 FAQ'], ['F12', 'Markdown 富文本'], ['F13', 'CopyBlock 一键复制'], ['F14', '答疑 + 双群引流组件'], ['F15', 'SEO / JSON-LD'], ['F16', '三级读兜底']] },
  { g: '后台功能 A', items: [['A01', '登录与 JWT 守卫'], ['A02', 'schema 驱动 CRUD'], ['A03', '对象数组行编辑器'], ['A04', '草稿审核队列'], ['A05', '审核字段缺口提示'], ['A06', '采集健康卡'], ['A07', '数据源矩阵视图'], ['A08', '管道运行台'], ['A09', '画像分区编辑'], ['A10', '操作与采集日志'], ['A11', '统计接口'], ['A12', '修改密码 / 退出']] },
  { g: '采集功能 C', items: [['C01', '数据源注册表'], ['C02', '统一六步管道'], ['C03', '适配器可插拔'], ['C04', '指纹判重 + runId 幂等'], ['C05', 'LLM 加工与降级'], ['C06', '热点八层多源采集'], ['C07', '热度打分模型'], ['C08', 'contentLevel 分级'], ['C09', '讲解正文抽取'], ['C10', '浏览器人工接管'], ['C11', 'Skills 宽发现 + 质量判定'], ['C12', '自有源直发'], ['C13', '静态快照回流'], ['C14', '真实样本收集区']] },
  { g: '平台能力 P', items: [['P01', '一套代码两入口'], ['P02', 'KV 唯一真源 + 快照兜底'], ['P03', '双写通道 + manual 保护'], ['P04', '外部源强制 draft'], ['P05', 'automation 子工程隔离'], ['P06', '分层单向依赖'], ['P07', '全链路日志留痕'], ['P08', '失败静默降级'], ['P09', '凭据分离'], ['P10', '扩展性最小改动面']] },
];

export interface BoardConf {
  no: string;
  title: string;
  desc: string;
  chips: string[];
  detail: string;
  tail: string;
  tailAct: 'wx' | 'none';
}

export const BOARD_CONF: Record<'products' | 'hotspots' | 'ideas' | 'resources' | 'media', BoardConf> = {
  products: { no: 'BOARD-01', title: '产品与作品', desc: '每一个都能点开就用', chips: ['全部', '自研产品', '开源项目', '小工具', '在线Demo'], detail: 'p-product-detail', tail: '想定制一个？微信聊聊 →', tailAct: 'wx' },
  hotspots: { no: 'BOARD-02', title: 'AI 热点', desc: '自动采集不漏选题，人工负责观点和把关', chips: ['全部', 'news', 'ops', '实测样本'], detail: 'p-hot-detail', tail: '订阅每周盘点 → 关注公众号', tailAct: 'wx' },
  ideas: { no: 'BOARD-03', title: '不知道 AI 能干嘛？', desc: '按你的身份找，或按你要干的活找', chips: ['全部', '打工人', '学生', '自媒体人', '开发者', '实体店主', 'full', 'link'], detail: 'p-idea-detail', tail: '这些场景每周更新，关注公众号第一时间收到', tailAct: 'wx' },
  resources: { no: 'BOARD-04', title: '打破信息差的 AI 资料库', desc: '都是亲测在用的，资料包免费领', chips: ['全部', '开源项目', 'Skills', '智能体', '提示词', '工具·网站', '人工录入'], detail: 'p-resource-detail', tail: '进群领全部资料 →', tailAct: 'wx' },
  media: { no: 'BOARD-05', title: '阿维 AI 实验室 · 全平台内容', desc: '公众号长文看深度，短视频看操作', chips: ['全部', '博客', 'B站', '公众号', '抖音', '小红书', '快手'], detail: 'p-bridge', tail: '全平台主页 → 见下方平台卡区', tailAct: 'none' },
};

/** 详情页路由映射（原型 data-act="detail" 的 kind → 屏） */
export const DETAIL_ROUTE: Record<string, string> = {
  products: '/products',
  hotspots: '/hot',
  ideas: '/ideas',
  resources: '/resources',
  media: '/media',
  services: '/services',
};
