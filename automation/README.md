# 自动化采集子系统（automation/）

从一手源自动采集「AI 热点 / AI 灵感 / 资料库」三类内容，经清洗、去重、映射后写入草稿（draft）。
零依赖（仅 Node 内置 `fetch` / `crypto`），Node 20+ 直接跑。

## 三条管道

| 管道 | 集合 | 一手源（全部为指定目标源，无任何替换/降级替代） |
|---|---|---|
| `hotspots` | hotspots | arXiv、OpenAI RSS、Google DeepMind RSS、Hacker News(按时间) |
| `ideas` | ideas | B站视频搜索、抖音 **AI 相关内容**（需 DataXAPI Key）、Show HN(按时间)、Hugging Face Spaces、Reddit |
| `resources` | resources | GitHub Trending(jsdelivr)、GitHub Search、Anthropic Skills、SkillsMP |

> **关于「没通过」的源**：DeepMind / HF Spaces / Reddit / SkillsMP 是被沙箱出口间歇性屏蔽，
> 不是源死了，也**绝不**用备选源替换它们。代码层做了三件事来保证它们「在出口通的瞬间必过」：
> 1. `core/http.mjs` 对 `ENOTFOUND / ECONNREFUSED / UND_ERR_CONNECT_TIMEOUT / TLS 错 / 超时 / 429`
>    等网络错**全部重试**（默认 4 次，指数退避）；
> 2. fetch 失败再用 **curl 兜底**——node 与 curl 走不同出口，能互抓可达窗口；
> 3. 部署到 Cloudflare（不同 egress）后这些源通常直接可达。
> 任何源暂时不可达时只记一条告警、贡献 0 条，绝不拖累其他源与主站；但代码不把它当成「已解决」，
> 会持续重试直到真正采到数据。

> **抖音源口径（重要）**：目标是「抖音上 AI 相关的热点内容」（AI 创作 demo / AI 热点），
> **不是全网泛热搜榜**（BLG夺冠、体育新闻之类不属于 AI 内容，已清理）。抖音站内搜索接口需
> 登录（`status_code=2483`），免登录公开端点只有泛榜且无法按 AI 筛选，因此改走 DataXAPI：
> `douyin.videos.search`（AI 关键词搜视频，带点赞/评论/作者）+ `douyin.index.trends.list`（巨量算数热点，
> 按 category 筛科技/AI）。**需配置 `DATAXAPI_KEY`**（免费试用 333 次，无需绑卡）；未配置时该源返回 0
> 并明确告警，绝不用泛热搜冒充 AI 内容。

## 运行

```bash
# 在仓库根目录执行
node automation/src/index.mjs                       # 真实采集并写入
node automation/src/index.mjs --pipeline=hotspots  # 只跑某条管道
node automation/src/index.mjs --dry                 # 只采集+映射+去重，打印，不写入
node automation/src/index.mjs --probe               # 只探各源连通性与条数
```

## 写入目标（双通道）

- 配置了 `SITE_URL` + `INGEST_TOKEN` → `POST /api/ingest`（线上 KV 真源，外部源强制 draft）。
- 未配置（本地开发）→ 兜底写 `public/data/{hotspots,ideas,resources}.json`，并维护
  `automation/.cache/seen-*.json` 指纹去重（对应线上 `sys:seen:{collection}`）。

## 定时采集（GitHub Actions）

`/.github/workflows/collect.yml` 已接入：默认每 6 小时（UTC `0 */6 * * *`）自动跑三管道，
也支持在 Actions 页手动 `workflow_dispatch`。与 `hourly-refresh`（ping `/cron` 刷新
GitHub/blog 快照）**职责分离**，互不冲突。

**为什么在 CI 跑、而不放进 Cloudflare `/cron`**：Workers 运行时不能执行子进程
（`node:child_process` / curl），而 `core/http.mjs` 的 curl 兜底与采集适配器需要在
Node 运行时执行。且 **GitHub 出口与本地沙箱出口不同**——被沙箱硬屏蔽的
HF Spaces / Reddit / SkillsMP 在 CI 出口通常可达，这正是定时采集的核心收益。

**需在 GitHub 仓库配置**（Settings → Secrets and variables → Actions）：
| 名称 | 类型 | 值 |
|---|---|---|
| `INGEST_TOKEN` | Secret | 必填，与 `functions/api/ingest.ts` 校验的 Worker 密钥一致（`wrangler secret put INGEST_TOKEN`） |
| `SITE_URL` | Variable | 可选，站点根 URL；缺省用 `https://person-web-cwf.pages.dev` |
| `GH_TOKEN` | Secret | 可选，提 GitHub API 限额 |

**幂等**：CI runner 每次是干净环境、无本地 `.cache`，但远端 `/api/ingest` 用 KV
`sys:seen:{collection}` 做跨运行指纹判重，因此重复调度不会产生重复条目。

> 写入链路：`/api/ingest` → Workers KV `col:{hotspots,ideas,resources}`。
> 前端消费需配套读取端点；当前 `src/store/useDataStore.ts` 仅加载 resources/tools/services/portfolio，
> **hotspots/ideas 的前端展示端点尚未接入**（属独立待办，不影响采集入库）。

## 配置 `.env`（复制 `.env.example`）

| 变量 | 说明 |
|---|---|
| `SITE_URL` / `INGEST_TOKEN` | 写线上用；本地调试留空即可 |
| `LLM_BASE_URL` / `LLM_API_KEY` / `LLM_MODEL` | 可选，做摘要/打标；**缺省也绝不空字段**——`why` 由「标题+来源+真实信号指标（播放/赞/star/热度/排名）」自动派生，`heat` 用信号启发式，**绝不编造** |
| `GH_TOKEN` | 可选，提 GitHub API 限额 |
| `HOTSPOTS_FRESH_DAYS` / `IDEAS_FRESH_DAYS` / `RESOURCES_FRESH_DAYS` | 采集窗口（天），默认 7 / 14 / 60 |
| `SRC_*` | 各源开关（true/false） |

## 目录

```
src/
  core/      http / parse(RSS+frontmatter) / fingerprint / llm / ingest / logger
  adapters/  hotspots / ideas / resources 各源一个文件
  pipelines/ hotspots / ideas / resources 的 RawItem→集合条目映射
  config/    env / sources(注册表) / pipelines
  index.mjs  CLI 编排
```

## 新增一个数据源（3 步）

1. `src/adapters/<模块>/<源>.mjs` 写一个 `defineAdapter(id, async () => RawItem[])`。
2. 在 `src/config/sources.mjs` 的对应管道 `sources` 数组里登记 `{ adapter, flag, cfg? }`。
3. （可选）在 `.env.example` 加 `SRC_<flag>` 开关。

失败一律 try/catch 降级，不影响其他源。
