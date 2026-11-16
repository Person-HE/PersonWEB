# 数据源重构候选 · 真实可达性与字段核验

实采时间：2026-11-14T04:02:22.751Z
共探测 63 个端点，成功 33 个，失败 30 个。
说明：realFields / sample 均为服务器真实返回，未做任何推测填充；失败即记失败。

## 按模块汇总

| 模块 | 探测数 | 成功 |
| --- | --- | --- |
| hotspots-cn | 9 | 6 |
| hotspots-official | 12 | 9 |
| hotspots-newsletter | 9 | 3 |
| hotspots-heat | 8 | 3 |
| rsshub | 8 | 0 |
| ideas | 7 | 6 |
| resources | 7 | 3 |
| media | 3 | 3 |

## 逐源实测

| 模块 | 源 | 状态 | 条数 | 真实字段 | 非空字段 | 备注 |
| --- | --- | --- | --- | --- | --- | --- |
| hotspots-cn | 机器之心 | FAIL | 0 | - | - | 未解析到 item/entry |
| hotspots-cn | 量子位 | HTTP 200 | 10 | category, dc:creator, description, guid, item, link, pubdate, title | title, link, date, summary |  |
| hotspots-cn | 雷锋网 | HTTP 200 | 20 | br, category, comments, description, img, item, link, p, pubdate, section, span, strong, title | title, link, date, summary |  |
| hotspots-cn | 36氪 | FAIL | 0 | - | - | 未解析到 item/entry |
| hotspots-cn | 爱范儿 | HTTP 200 | 20 | blockquote, category, comments, content:encoded, dc:creator, description, guid, h3, image, img, index, item, link, p | title, link, date, summary | content:encoded(全文) |
| hotspots-cn | IT之家 | HTTP 200 | 60 | description, guid, item, link, pubdate, title | title, link, date, summary |  |
| hotspots-cn | 阮一峰科技爱好者周刊 | HTTP 200 | 3 | a, abbr, author, blockquote, category, content, div, entry, h2, h3, id, img, li, link | title, link, date, summary |  |
| hotspots-cn | 宝玉 AI | HTTP 200 | 50 | author, category, description, guid, item, link, pubdate, title | title, link, date, summary |  |
| hotspots-cn | AIBase | FAIL | - | - | - | HTTP 404 |
| hotspots-official | Hugging Face Blog | FAIL | - | - | - | fetch failed |
| hotspots-official | Microsoft Research | HTTP 200 | 10 | a, button, category, content:encoded, dc:creator, description, div, em, guid, h2, h3, hr, iframe, item | title, link, date, summary | content:encoded(全文) |
| hotspots-official | NVIDIA Developer Blog | HTTP 200 | 100 | a, author, category, content, entry, id, img, link, name, p, published, summary, thr:total, title | title, link, date, summary |  |
| hotspots-official | AWS ML Blog | HTTP 200 | 20 | category, content:encoded, dc:creator, description, guid, item, link, pubdate, title, content:encoded | title, link, date, summary | content:encoded(全文) |
| hotspots-official | LangChain Blog | FAIL | 0 | - | - | 未解析到 item/entry |
| hotspots-official | Cloudflare Blog | HTTP 200 | 20 | a, category, code, content:encoded, dc:creator, description, enclosure, guid, h2, item, li, link, p, pre | title, link, date, summary | content:encoded(全文) / enclosure(封面) |
| hotspots-official | Google Research | FAIL | - | - | - | fetch failed |
| hotspots-official | BAIR Blog | HTTP 200 | 10 | description, guid, item, link, pubdate, title | title, link, date, summary |  |
| hotspots-official | Lilian Weng | HTTP 200 | 53 | description, guid, item, link, pubdate, title | title, link, date, summary |  |
| hotspots-official | Eugene Yan | HTTP 200 | 212 | description, guid, item, link, pubdate, title | title, link, date, summary |  |
| hotspots-official | Andrej Karpathy | HTTP 200 | 10 | content:encoded, description, guid, item, link, pubdate, title, content:encoded | title, link, date, summary | content:encoded(全文) |
| hotspots-official | Sebastian Raschka | HTTP 200 | 20 | a, button, code, content:encoded, dc:creator, description, div, em, enclosure, figure, g, guid, h2, h3 | title, link, date, summary | content:encoded(全文) / enclosure(封面) |
| hotspots-newsletter | Import AI | FAIL | - | - | - | fetch failed |
| hotspots-newsletter | The Rundown AI | HTTP 200 | 50 | category, description, guid, item, link, pubdate, title | title, link, date, summary |  |
| hotspots-newsletter | TLDR AI | FAIL | - | - | - | HTTP 404 |
| hotspots-newsletter | Interconnects | HTTP 200 | 20 | a, button, content:encoded, dc:creator, description, div, enclosure, figure, g, guid, img, item, line, link | title, link, date, summary | content:encoded(全文) / enclosure(封面) |
| hotspots-newsletter | One Useful Thing | HTTP 200 | 20 | a, button, content:encoded, dc:creator, description, div, em, enclosure, figure, g, guid, h1, img, item | title, link, date, summary | content:encoded(全文) / enclosure(封面) |
| hotspots-newsletter | Ben's Bites | FAIL | - | - | - | HTTP 403 |
| hotspots-newsletter | AlphaSignal | FAIL | - | - | - | HTTP 404 |
| hotspots-newsletter | The Neuron | FAIL | - | - | - | HTTP 403 |
| hotspots-newsletter | Latent Space | FAIL | - | - | - | This operation was aborted |
| hotspots-heat | Hacker News Algolia | HTTP 200 | 5 | _highlightResult, _tags, author, children, created_at, created_at_i, num_comments, objectID, points, story_id, title, updated_at, url | _highlightResult, _tags, author, children, created_at, created_at_i, num_comments, objectID, points, story_id |  |
| hotspots-heat | Reddit r/LocalLLaMA | FAIL | - | - | - | fetch failed |
| hotspots-heat | Reddit r/ChatGPT | FAIL | - | - | - | fetch failed |
| hotspots-heat | GitHub Trending | FAIL | - | - | - | fetch failed |
| hotspots-heat | GitHub Search API | HTTP 200 | 5 | allow_forking, archive_url, archived, assignees_url, blobs_url, branches_url, clone_url, collaborators_url, comments_url, commits_url, compare_url, contents_url, contributors_url, created_at | id, node_id, name, full_name, private, owner, html_url, description, fork, url |  |
| hotspots-heat | HF Hub models | FAIL | - | - | - | fetch failed |
| hotspots-heat | HF Hub spaces | FAIL | - | - | - | fetch failed |
| hotspots-heat | arXiv cs.AI | HTTP 200 | 5 | arxiv:comment, arxiv:primary_category, author, category, entry, id, link, name, published, summary, title, updated | title, link, date, summary |  |
| rsshub | 知乎热榜 | FAIL | - | - | - | fetch failed |
| rsshub | 微博热搜 | FAIL | - | - | - | fetch failed |
| rsshub | 36氪快讯 | FAIL | - | - | - | fetch failed |
| rsshub | 掘金前端周榜 | FAIL | - | - | - | fetch failed |
| rsshub | GitHub Trending | FAIL | - | - | - | fetch failed |
| rsshub | 财联社电报 | FAIL | - | - | - | fetch failed |
| rsshub | 少数派 Matrix | FAIL | - | - | - | fetch failed |
| rsshub | B站用户投稿 | FAIL | - | - | - | fetch failed |
| ideas | n8n Templates API | HTTP 200 | 5 | createdAt, description, id, name, nodes, price, purchaseUrl, totalViews, user | id, name, totalViews, price, user, description, createdAt, nodes |  |
| ideas | n8n Workflows 页 | HTTP 200 | - | viewport, description, og:title, og:description, og:url, og:type, og:image, twitter:title, twitter:description, twitter:domain, twitter:card, twitter:image, twitter:url, twitter:site | __NUXT__, og:title | __NUXT__ / og:title |
| ideas | GitHub 搜 n8n 模板仓 | HTTP 200 | 5 | allow_forking, archive_url, archived, assignees_url, blobs_url, branches_url, clone_url, collaborators_url, comments_url, commits_url, compare_url, contents_url, contributors_url, created_at | id, node_id, name, full_name, private, owner, html_url, description, fork, url |  |
| ideas | GitHub 搜 ComfyUI 工作流 | HTTP 200 | 5 | allow_forking, archive_url, archived, assignees_url, blobs_url, branches_url, clone_url, collaborators_url, comments_url, commits_url, compare_url, contents_url, contributors_url, created_at | id, node_id, name, full_name, private, owner, html_url, description, fork, url |  |
| ideas | LangChain Hub | HTTP 200 | - | google, viewport, theme-color, apple-mobile-web-app-capable, mobile-web-app-capable, apple-mobile-web-app-title, apple-mobile-web-app-status-bar-style, description, og:title, og:description, og:type, twitter:card, twitter:title | og:title | og:title |
| ideas | PromptHero | FAIL | - | - | - | fetch failed |
| ideas | GitHub 搜 prompt 库 | HTTP 200 | 5 | allow_forking, archive_url, archived, assignees_url, blobs_url, branches_url, clone_url, collaborators_url, comments_url, commits_url, compare_url, contents_url, contributors_url, created_at | id, node_id, name, full_name, private, owner, html_url, description, fork, url |  |
| resources | Futurepedia | HTTP 200 | - | viewport, next-size-adjust, description, author, creator, robots, fo-verify, og:title, og:description, og:url, og:site_name, og:image, og:image:secure_url, og:image:width | ld+json, og:title | ld+json / og:title |
| resources | There's An AI For That | FAIL | - | - | - | HTTP 403 |
| resources | Toolify | FAIL | - | - | - | HTTP 403 |
| resources | MCP servers README | FAIL | - | - | - | This operation was aborted |
| resources | GitHub 搜 MCP topic | HTTP 200 | 5 | allow_forking, archive_url, archived, assignees_url, blobs_url, branches_url, clone_url, collaborators_url, comments_url, commits_url, compare_url, contents_url, contributors_url, created_at | id, node_id, name, full_name, private, owner, html_url, description, fork, url |  |
| resources | GitHub 搜 agent-skills | HTTP 200 | 5 | allow_forking, archive_url, archived, assignees_url, blobs_url, branches_url, clone_url, collaborators_url, comments_url, commits_url, compare_url, contents_url, contributors_url, created_at | id, node_id, name, full_name, private, owner, html_url, description, fork, url |  |
| resources | HF Hub datasets | FAIL | - | - | - | fetch failed |
| media | B站 空间投稿 | HTTP 200 | - | code, data, message, ttl | code, message, ttl, data |  |
| media | B站 视频信息 | HTTP 200 | - | code, data, message, ttl | code, message, ttl, data |  |
| media | 搜狗微信搜索 | HTTP 200 | - | viewport | - |  |

## 失败清单

- hotspots-cn / 机器之心：未解析到 item/entry — https://www.jiqizhixin.com/rss
- hotspots-cn / 36氪：未解析到 item/entry — https://36kr.com/feed
- hotspots-cn / AIBase：HTTP 404 — https://www.aibase.com/zh/rss
- hotspots-official / Hugging Face Blog：fetch failed — https://huggingface.co/blog/feed.xml
- hotspots-official / LangChain Blog：未解析到 item/entry — https://blog.langchain.dev/rss/
- hotspots-official / Google Research：fetch failed — https://research.google/blog/rss/
- hotspots-newsletter / Import AI：fetch failed — https://importai.substack.com/feed
- hotspots-newsletter / TLDR AI：HTTP 404 — https://tldr.tech/ai/rss
- hotspots-newsletter / Ben's Bites：HTTP 403 — https://bensbites.beehiiv.com/feed
- hotspots-newsletter / AlphaSignal：HTTP 404 — https://www.alphasignal.ai/feed
- hotspots-newsletter / The Neuron：HTTP 403 — https://www.theneurondaily.com/feed
- hotspots-newsletter / Latent Space：This operation was aborted — https://www.latent.space/feed
- hotspots-heat / Reddit r/LocalLLaMA：fetch failed — https://www.reddit.com/r/LocalLLaMA/new.json?limit=5
- hotspots-heat / Reddit r/ChatGPT：fetch failed — https://www.reddit.com/r/ChatGPT/hot.json?limit=5
- hotspots-heat / GitHub Trending：fetch failed — https://github.com/trending?since=daily
- hotspots-heat / HF Hub models：fetch failed — https://huggingface.co/api/models?sort=trendingScore&direction=-1&limit=5
- hotspots-heat / HF Hub spaces：fetch failed — https://huggingface.co/api/spaces?sort=trendingScore&direction=-1&limit=5
- rsshub / 知乎热榜：fetch failed — https://rsshub.app/zhihu/hot
- rsshub / 微博热搜：fetch failed — https://rsshub.app/weibo/search/hot
- rsshub / 36氪快讯：fetch failed — https://rsshub.app/36kr/newsflash
- rsshub / 掘金前端周榜：fetch failed — https://rsshub.app/juejin/trending/all/weekly
- rsshub / GitHub Trending：fetch failed — https://rsshub.app/github/trending/daily
- rsshub / 财联社电报：fetch failed — https://rsshub.app/cls/telegraph
- rsshub / 少数派 Matrix：fetch failed — https://rsshub.app/sspai/matrix
- rsshub / B站用户投稿：fetch failed — https://rsshub.app/bilibili/user/video/2
- ideas / PromptHero：fetch failed — https://prompthero.com/
- resources / There's An AI For That：HTTP 403 — https://theresanaiforthat.com/
- resources / Toolify：HTTP 403 — https://www.toolify.ai/
- resources / MCP servers README：This operation was aborted — https://raw.githubusercontent.com/modelcontextprotocol/servers/main/README.md
- resources / HF Hub datasets：fetch failed — https://huggingface.co/api/datasets?sort=trendingScore&direction=-1&limit=5