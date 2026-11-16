# 灵感源样本收集区（sample-collection）

> 配套 `docs/DATA-SOURCES-RESEARCH.md` §11「灵感源定稿（2026-11-14 联网核实版）」。
> 用途：给定稿矩阵里的每个源**留一份真实样本**，作为适配器开发时的解析基准与回归对照。

## 目录约定

- 命名：`YYYY-MM-DD_<tier>_<source-slug>.json`（或 `.md` / `.html`，按原始返回形态存）
  - 例：`2026-11-14_tier1_sspai-feed.json`、`2026-11-14_tier2_civitai-images-meta.json`
- 每个样本只对应**一个源的一次真实抓取**，不合并、不手改内容。

## 样本记录必须包含的字段

| 字段 | 说明 |
|---|---|
| `fetchedAt` | 抓取时间（ISO） |
| `url` | 请求的端点 |
| `httpStatus` | 状态码 / 失败原因 |
| `raw` | 原始返回（截取即可，或截图文件同目录放置） |
| `extracted` | 按适配器目标字段提取出的示例（title/url/publishedAt/excerpt/extra…） |
| `contentLevel` | `full` / `link` / `hint`（判定依据写进 `notes`） |
| `notes` | 判定依据、登录态说明、与文档 §11 结论的差异 |

## 首批待收集清单（对齐 §11 分层）

- Tier1：sspai feed、wewe-rss 公众号全文、Reddit RSS（部署出口）、YouTube 自动字幕稿（yt-dlp）
- Tier2：Civitai `/api/v1/images?withMeta=true`（部署出口）、即梦探索 SSR 片段、可灵灵感页、LiblibAI 返图区
- Tier3：OpenAI Cookbook 单篇示例、awesome-chatgpt-prompts 片段、Anthropic Prompt Library（代理/Actions）
- Tier4：n8n 模板 JSON（含 AI 分类）、Coze 模板广场片段
- 已定源复核：抖音热点宝登录壳、B站 AI 字幕 JSON（登录态）
