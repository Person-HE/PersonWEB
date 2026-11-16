/**
 * 第九轮 probe：数据源重构候选 · 真实可达性与字段核验
 *
 * 目的：为「数据源太浅、太少、不能全面覆盖」提供一手证据。
 * 铁律：只记录服务器真实返回的字段名与样本，不做任何推测填充；
 *       连不上就记连不上，字段不存在就记不存在。
 *
 * 运行：node automation/probe/probe-sources-v2.mjs
 * 产物：sources-v2-result.json（证据）/ sources-v2-result.md（速读）
 */
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const UA = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 personweb-probe/2.0',
  'Accept': 'application/json, application/rss+xml, application/atom+xml, application/xml, text/xml, text/html;q=0.9, */*;q=0.8',
};
const TIMEOUT = 12000;
const S = (module, name, url, kind, note = '') => ({ module, name, url, kind, note });

// kind: rss = RSS/Atom；json = JSON API；html = 网页（只看可解析信号）
const SOURCES = [
  // ---- 模块 1 热点：中文媒体 ----
  S('hotspots-cn', '机器之心', 'https://www.jiqizhixin.com/rss', 'rss', '中文 AI 垂媒'),
  S('hotspots-cn', '量子位', 'https://www.qbitai.com/feed', 'rss', '基线复测'),
  S('hotspots-cn', '雷锋网', 'https://www.leiphone.com/feed', 'rss', '中文科技媒体'),
  S('hotspots-cn', '36氪', 'https://36kr.com/feed', 'rss', '中文综合科技'),
  S('hotspots-cn', '爱范儿', 'https://www.ifanr.com/feed', 'rss', '中文消费科技'),
  S('hotspots-cn', 'IT之家', 'https://www.ithome.com/rss', 'rss', '中文科技快讯'),
  S('hotspots-cn', '阮一峰科技爱好者周刊', 'https://www.ruanyifeng.com/blog/atom.xml', 'rss', '中文周更'),
  S('hotspots-cn', '宝玉 AI', 'https://baoyu.io/feed.xml', 'rss', '中文博主'),
  S('hotspots-cn', 'AIBase', 'https://www.aibase.com/zh/rss', 'rss', '中文 AI 资讯'),

  // ---- 模块 1 热点：官方 / 研究 / 工程博客 ----
  S('hotspots-official', 'Hugging Face Blog', 'https://huggingface.co/blog/feed.xml', 'rss', '开源生态官方'),
  S('hotspots-official', 'Microsoft Research', 'https://www.microsoft.com/en-us/research/feed/', 'rss', '研究院'),
  S('hotspots-official', 'NVIDIA Developer Blog', 'https://developer.nvidia.com/blog/feed/', 'rss', '硬件/工程'),
  S('hotspots-official', 'AWS ML Blog', 'https://aws.amazon.com/blogs/machine-learning/feed/', 'rss', '云厂工程'),
  S('hotspots-official', 'LangChain Blog', 'https://blog.langchain.dev/rss/', 'rss', 'Agent 框架官方'),
  S('hotspots-official', 'Cloudflare Blog', 'https://blog.cloudflare.com/rss/', 'rss', '基础设施'),
  S('hotspots-official', 'Google Research', 'https://research.google/blog/rss/', 'rss', '研究院'),
  S('hotspots-official', 'BAIR Blog', 'https://bair.berkeley.edu/blog/feed.xml', 'rss', '学术博客'),
  S('hotspots-official', 'Lilian Weng', 'https://lilianweng.github.io/index.xml', 'rss', '深度长文'),
  S('hotspots-official', 'Eugene Yan', 'https://eugeneyan.com/rss/', 'rss', 'ML 工程实践'),
  S('hotspots-official', 'Andrej Karpathy', 'https://karpathy.bearblog.dev/feed/?type=rss', 'rss', '个人深度'),
  S('hotspots-official', 'Sebastian Raschka', 'https://magazine.sebastianraschka.com/feed', 'rss', 'Ahead of AI'),

  // ---- 模块 1 热点：Newsletter ----
  S('hotspots-newsletter', 'Import AI', 'https://importai.substack.com/feed', 'rss', 'Jack Clark 周报'),
  S('hotspots-newsletter', 'The Rundown AI', 'https://www.therundown.ai/feed', 'rss', '日更'),
  S('hotspots-newsletter', 'TLDR AI', 'https://tldr.tech/ai/rss', 'rss', '摘要型'),
  S('hotspots-newsletter', 'Interconnects', 'https://www.interconnects.ai/feed', 'rss', '模型/训练深度'),
  S('hotspots-newsletter', 'One Useful Thing', 'https://www.oneusefulthing.org/feed', 'rss', 'Ethan Mollick'),
  S('hotspots-newsletter', "Ben's Bites", 'https://bensbites.beehiiv.com/feed', 'rss', '产品向'),
  S('hotspots-newsletter', 'AlphaSignal', 'https://www.alphasignal.ai/feed', 'rss', '研究/代码向'),
  S('hotspots-newsletter', 'The Neuron', 'https://www.theneurondaily.com/feed', 'rss', '日更'),
  S('hotspots-newsletter', 'Latent Space', 'https://www.latent.space/feed', 'rss', '基线复测'),

  // ---- 模块 1 热点：真实互动量 / 社区 / 开源生态 ----
  S('hotspots-heat', 'Hacker News Algolia', 'https://hn.algolia.com/api/v1/search?query=AI&tags=story&hitsPerPage=5', 'json', '基线：唯一带 points/comments'),
  S('hotspots-heat', 'Reddit r/LocalLLaMA', 'https://www.reddit.com/r/LocalLLaMA/new.json?limit=5', 'json', '候选：score/num_comments'),
  S('hotspots-heat', 'Reddit r/ChatGPT', 'https://www.reddit.com/r/ChatGPT/hot.json?limit=5', 'json', '候选：score/num_comments'),
  S('hotspots-heat', 'GitHub Trending', 'https://github.com/trending?since=daily', 'html', '候选：stars today'),
  S('hotspots-heat', 'GitHub Search API', 'https://api.github.com/search/repositories?q=topic:llm&sort=stars&order=desc&per_page=5', 'json', '候选：stargazers_count'),
  S('hotspots-heat', 'HF Hub models', 'https://huggingface.co/api/models?sort=trendingScore&direction=-1&limit=5', 'json', '候选：likes/downloads/trendingScore'),
  S('hotspots-heat', 'HF Hub spaces', 'https://huggingface.co/api/spaces?sort=trendingScore&direction=-1&limit=5', 'json', '候选：likes/trendingScore'),
  S('hotspots-heat', 'arXiv cs.AI', 'http://export.arxiv.org/api/query?search_query=cat:cs.AI&sortBy=submittedDate&sortOrder=descending&max_results=5', 'rss', '基线'),

  // ---- 模块 1 热点：RSSHub 公共实例路由（自建前先看可用性）----
  S('rsshub', '知乎热榜', 'https://rsshub.app/zhihu/hot', 'rss', '需自建实例 + cookie'),
  S('rsshub', '微博热搜', 'https://rsshub.app/weibo/search/hot', 'rss', '需自建实例 + cookie'),
  S('rsshub', '36氪快讯', 'https://rsshub.app/36kr/newsflash', 'rss', '需自建实例'),
  S('rsshub', '掘金前端周榜', 'https://rsshub.app/juejin/trending/all/weekly', 'rss', '需自建实例'),
  S('rsshub', 'GitHub Trending', 'https://rsshub.app/github/trending/daily', 'rss', '需自建实例'),
  S('rsshub', '财联社电报', 'https://rsshub.app/cls/telegraph', 'rss', '需自建实例'),
  S('rsshub', '少数派 Matrix', 'https://rsshub.app/sspai/matrix', 'rss', '需自建实例'),
  S('rsshub', 'B站用户投稿', 'https://rsshub.app/bilibili/user/video/2', 'rss', '需自建实例 + cookie'),

  // ---- 模块 2 灵感：全文 / 参数 / 可复制模板 ----
  S('ideas', 'n8n Templates API', 'https://api.n8n.io/api/templates/search?page=1&rows=5', 'json', '候选：工作流 JSON'),
  S('ideas', 'n8n Workflows 页', 'https://n8n.io/workflows/', 'html', '候选：模板列表页'),
  S('ideas', 'GitHub 搜 n8n 模板仓', 'https://api.github.com/search/repositories?q=n8n+templates+in:name,description&sort=stars&order=desc&per_page=5', 'json', '候选：workflow JSON 文件'),
  S('ideas', 'GitHub 搜 ComfyUI 工作流', 'https://api.github.com/search/repositories?q=comfyui+workflow+in:name,description&sort=stars&order=desc&per_page=5', 'json', '候选：workflow JSON'),
  S('ideas', 'LangChain Hub', 'https://smith.langchain.com/hub', 'html', '候选：prompt 模板'),
  S('ideas', 'PromptHero', 'https://prompthero.com/', 'html', '候选：prompt + 出图参数'),
  S('ideas', 'GitHub 搜 prompt 库', 'https://api.github.com/search/repositories?q=awesome-prompts+in:name&sort=stars&order=desc&per_page=5', 'json', '候选：提示词全文'),

  // ---- 模块 3 资料库：工具目录 / MCP / Skills ----
  S('resources', 'Futurepedia', 'https://www.futurepedia.io/', 'html', '候选：AI 工具目录'),
  S('resources', "There's An AI For That", 'https://theresanaiforthat.com/', 'html', '候选：AI 工具目录'),
  S('resources', 'Toolify', 'https://www.toolify.ai/', 'html', '候选：AI 工具目录'),
  S('resources', 'MCP servers README', 'https://raw.githubusercontent.com/modelcontextprotocol/servers/main/README.md', 'html', '候选：MCP 清单'),
  S('resources', 'GitHub 搜 MCP topic', 'https://api.github.com/search/repositories?q=topic:mcp-servers&sort=stars&order=desc&per_page=5', 'json', '候选：MCP 仓库'),
  S('resources', 'GitHub 搜 agent-skills', 'https://api.github.com/search/repositories?q=topic:agent-skills&sort=stars&order=desc&per_page=5', 'json', '基线'),
  S('resources', 'HF Hub datasets', 'https://huggingface.co/api/datasets?sort=trendingScore&direction=-1&limit=5', 'json', '候选：数据集'),

  // ---- 模块 4 内容矩阵：自有账号 / 平台开放接口 ----
  S('media', 'B站 空间投稿', 'https://api.bilibili.com/x/space/wbi/arc/search?mid=2&ps=5', 'json', '需 wbi 签名 + cookie'),
  S('media', 'B站 视频信息', 'https://api.bilibili.com/x/web-interface/view?aid=170001', 'json', '公开接口样本'),
  S('media', '搜狗微信搜索', 'https://weixin.sogou.com/weixin?type=2&query=AI', 'html', '反爬验证'),
];

const dec = s => (s || '')
  .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#39;/g, "'")
  .replace(/\s+/g, ' ').trim();

async function fetchOne(s) {
  const t0 = Date.now();
  const c = new AbortController();
  const timer = setTimeout(() => c.abort(), TIMEOUT);
  const base = { ...s, ok: false, httpStatus: null, contentType: '', bytes: 0, elapsedMs: 0, realFields: [], nonEmptyFields: [], itemCount: null, sample: null, signals: [], error: null };
  try {
    const r = await fetch(s.url, { headers: UA, signal: c.signal, redirect: 'follow' });
    const text = await r.text();
    const out = {
      ...base,
      ok: r.ok,
      httpStatus: r.status,
      contentType: (r.headers.get('content-type') || '').split(';')[0],
      bytes: text.length,
      elapsedMs: Date.now() - t0,
    };
    if (!r.ok) return { ...out, error: `HTTP ${r.status}` };

    if (s.kind === 'rss') {
      const blocks = [...text.matchAll(/<(?:item|entry)[\s\S]*?<\/(?:item|entry)>/gi)].map(m => m[0]);
      const b = blocks[0] || '';
      out.realFields = [...new Set([...b.matchAll(/<([A-Za-z][\w:.-]*)[^>]*>/g)].map(m => m[1].toLowerCase()))].sort();
      out.itemCount = blocks.length;
      const pick = re => dec(b.match(re)?.[1] || '').slice(0, 160);
      out.sample = {
        title: pick(/<title[^>]*>([\s\S]*?)<\/title>/i),
        link: pick(/<link[^>]*href=["']([^"']+)["']/i) || pick(/<link[^>]*>([\s\S]*?)<\/link>/i),
        date: pick(/<(?:pubDate|published|updated|dc:date|date)>([\s\S]*?)<\/(?:pubDate|published|updated|dc:date|date)>/i),
        summary: pick(/<(?:description|summary|content)[^>]*>([\s\S]*?)<\/(?:description|summary|content)>/i),
      };
      out.nonEmptyFields = Object.entries(out.sample).filter(([, v]) => !!v).map(([k]) => k);
      if (/content:encoded/i.test(b)) out.realFields.push('content:encoded');
      out.signals = [/content:encoded/i.test(b) && 'content:encoded(全文)', /<enclosure/i.test(b) && 'enclosure(封面)'].filter(Boolean);
      if (!blocks.length) out.error = '未解析到 item/entry';
    } else if (s.kind === 'json') {
      let j;
      try { j = JSON.parse(text); } catch (e) { return { ...out, error: 'JSON parse fail: ' + e.message }; }
      let arrKey = null, first = null;
      if (Array.isArray(j)) { first = j[0]; arrKey = 'root[]'; }
      else if (j && typeof j === 'object') {
        out.rootKeys = Object.keys(j);
        for (const [k, v] of Object.entries(j)) {
          if (Array.isArray(v) && v.length && v[0] && typeof v[0] === 'object') { arrKey = k; first = v[0]; break; }
        }
        if (!first) { arrKey = 'root{}'; first = j; }
      }
      out.arrayKey = arrKey;
      out.itemCount = Array.isArray(j) ? j.length : (arrKey && arrKey !== 'root{}' && Array.isArray(j[arrKey]) ? j[arrKey].length : null);
      out.realFields = first && typeof first === 'object' ? Object.keys(first).sort() : [];
      const compact = v => typeof v === 'string' ? v.slice(0, 120)
        : Array.isArray(v) ? `[${v.length} items]`
        : v && typeof v === 'object' ? `{${Object.keys(v).slice(0, 6).join(',')}}`
        : v;
      out.sample = first && typeof first === 'object' ? Object.fromEntries(Object.entries(first).slice(0, 18).map(([k, v]) => [k, compact(v)])) : null;
      out.nonEmptyFields = out.sample ? Object.entries(out.sample).filter(([, v]) => v !== null && v !== '' && v !== undefined).map(([k]) => k) : [];
    } else {
      out.signals = [
        /__NEXT_DATA__/.test(text) && '__NEXT_DATA__',
        /application\/ld\+json/.test(text) && 'ld+json',
        /__NUXT__/.test(text) && '__NUXT__',
        /window\.__INITIAL_STATE__/.test(text) && '__INITIAL_STATE__',
        /<meta[^>]+og:title/.test(text) && 'og:title',
      ].filter(Boolean);
      out.realFields = [...new Set([...text.matchAll(/<meta[^>]+(?:name|property)=["']([^"']+)["']/gi)].map(m => m[1]))].slice(0, 20);
      out.sample = { title: dec((text.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '').slice(0, 120) || null };
      out.nonEmptyFields = out.signals;
    }
    return out;
  } catch (e) {
    return { ...base, error: String(e.message || e) };
  } finally {
    clearTimeout(timer);
  }
}

const results = [];
const BATCH = 8;
for (let i = 0; i < SOURCES.length; i += BATCH) {
  const rs = await Promise.all(SOURCES.slice(i, i + BATCH).map(fetchOne));
  results.push(...rs);
  console.log(`[batch ${Math.floor(i / BATCH) + 1}/${Math.ceil(SOURCES.length / BATCH)}] ${rs.map(r => `${r.ok ? 'OK ' : 'ERR'} ${r.name}`).join(' | ')}`);
}

const summary = {
  fetchedAt: new Date().toISOString(),
  totalProbed: results.length,
  ok: results.filter(r => r.ok && !r.error).length,
  failed: results.filter(r => !r.ok || r.error).length,
  byModule: {},
};
for (const r of results) {
  const m = summary.byModule[r.module] ||= { total: 0, ok: 0 };
  m.total++; if (r.ok && !r.error) m.ok++;
}

writeFileSync(join(__dirname, 'sources-v2-result.json'), JSON.stringify({ summary, results }, null, 2), 'utf8');

const lines = [
  `# 数据源重构候选 · 真实可达性与字段核验`,
  '',
  `实采时间：${summary.fetchedAt}`,
  `共探测 ${summary.totalProbed} 个端点，成功 ${summary.ok} 个，失败 ${summary.failed} 个。`,
  `说明：realFields / sample 均为服务器真实返回，未做任何推测填充；失败即记失败。`,
  '',
  '## 按模块汇总',
  '',
  '| 模块 | 探测数 | 成功 |',
  '| --- | --- | --- |',
  ...Object.entries(summary.byModule).map(([k, v]) => `| ${k} | ${v.total} | ${v.ok} |`),
  '',
  '## 逐源实测',
  '',
  '| 模块 | 源 | 状态 | 条数 | 真实字段 | 非空字段 | 备注 |',
  '| --- | --- | --- | --- | --- | --- | --- |',
  ...results.map(r => `| ${r.module} | ${r.name} | ${r.ok && !r.error ? `HTTP ${r.httpStatus}` : 'FAIL'} | ${r.itemCount ?? '-'} | ${(r.realFields || []).slice(0, 14).join(', ') || '-'} | ${(r.nonEmptyFields || []).slice(0, 10).join(', ') || '-'} | ${r.error || r.signals.join(' / ') || ''} |`),
  '',
  '## 失败清单',
  '',
  ...results.filter(r => !r.ok || r.error).map(r => `- ${r.module} / ${r.name}：${r.error || `HTTP ${r.httpStatus}`} — ${r.url}`),
];
writeFileSync(join(__dirname, 'sources-v2-result.md'), lines.join('\n'), 'utf8');

console.log(`\nDONE total=${summary.totalProbed} ok=${summary.ok} failed=${summary.failed}`);
console.log('by module:', JSON.stringify(summary.byModule));
