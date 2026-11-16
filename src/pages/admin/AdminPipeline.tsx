/**
 * 后台 · 管道运行台 —— 六步管道说明 + 交互演示（按钮明确标注「模拟运行」；
 * 真实运行在 GitHub Actions 定时触发，前端无 GH token 不做真实 dispatch）。
 * 统计数字为演示运行的示意输出，不冒充真实采集结果。
 */
import { useRef, useState } from 'react';
import { AdminShell } from '@/components/v2/AdminShell';
import { CopyBlock, useToast } from '@/components/v2/shared';
import { STEPS } from '@/data/demo';

const PIPES = ['hotspots-news-rss', 'media-self-owned', 'resources-github', 'ideas-weekly', 'ideas-social-browser'];
const INGEST_EXAMPLE = `{
  "runId": "hotspots-20261114T0600Z",
  "pipeline": "hotspots-news-rss",
  "collection": "hotspots",
  "items": [ /* 单批 ≤ 50 条，外部源 status=draft */ ]
}
// 200 → { added, skipped, failed }`;

export default function AdminPipeline() {
  const toast = useToast();
  const [pipe, setPipe] = useState(PIPES[0]);
  const [runStep, setRunStep] = useState(-1);
  const [logs, setLogs] = useState<string[]>([]);
  const [stats, setStats] = useState<[string, string, string] | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const run = (dry: boolean) => {
    if (timer.current) return;
    setRunStep(-1);
    const init = [`<div class="dim">[start] pipeline=${pipe} · ${dry ? 'dry-run（只打印不提交）' : '正式提交'} · runId=prototype-001</div>`];
    setLogs(init);
    let i = 0;
    timer.current = setInterval(() => {
      if (i >= STEPS.length) {
        if (timer.current) { clearInterval(timer.current); timer.current = null; }
        setRunStep(STEPS.length);
        init.push(`<div class="ok">[done] ${dry ? 'dry-run 完成，未调用 /api/ingest' : 'added=12 skipped=30 failed=0 · 全部落 draft · 写 logs 与 lastRun'}</div>`);
        setLogs([...init]);
        if (!dry) setStats(['12', '30', '0']);
        toast(dry ? 'dry-run 完成（未提交）' : '管道运行完成 · 草稿已入队');
        return;
      }
      setRunStep(i);
      const s = STEPS[i];
      init.push(`<div class="${s.log.indexOf('超时') > -1 ? 'warn' : ''}">[step 0${i + 1}] ${s.t} — ${s.log}</div>`);
      if (i === 0) init.push('<div class="warn">[fetch] Reddit RSS / Civitai 本机不通 → 失败静默，跳过该源</div>');
      if (i === 3) init.push('<div class="dim">[dedupe] 跨源同题合并 2 组 · sha1(source+externalId) 命中 30 条已见</div>');
      setLogs([...init]);
      i++;
    }, 620);
  };

  return (
    <AdminShell active="/admin/pipeline" title="管道运行台" sub="六步管道说明 · 交互演示（真实运行在 GitHub Actions 定时触发，前端无凭据不做真实 dispatch）">
      <div className="panel">
        <div style={{ display: 'flex', gap: 9, flexWrap: 'wrap', alignItems: 'center' }}>
          <select className="chip" value={pipe} onChange={(e) => setPipe(e.target.value)}>
            {PIPES.map((p) => <option key={p}>{p}</option>)}
          </select>
          <button className="btn dark sm" onClick={() => run(false)}>模拟运行</button>
          <button className="btn line sm" onClick={() => run(true)}>dry-run（不提交）</button>
          <span className="num">runId: hotspots-20261114T0600Z</span>
        </div>
        <div className="flow">
          {STEPS.map((s, i) => (
            <div key={s.t} className={`step${runStep > i ? ' done' : runStep === i ? ' active' : ''}`}>
              <div className="n">STEP 0{i + 1}</div>
              <div className="t">{s.t}</div>
            </div>
          ))}
        </div>
        <div className="grid4" style={{ margin: '12px 0' }}>
          <div className="stat"><div className="k">ADDED</div><div className="v">{stats ? stats[0] : '—'}</div></div>
          <div className="stat"><div className="k">SKIPPED</div><div className="v">{stats ? stats[1] : '—'}</div></div>
          <div className="stat"><div className="k">FAILED</div><div className="v">{stats ? stats[2] : '—'}</div></div>
          <div className="stat green"><div className="k">人工闸口</div><div className="v" style={{ fontSize: 15, color: 'var(--lab)' }}>draft 待审核</div></div>
        </div>
        <div className="logbox">
          {logs.length
            ? logs.map((l, i) => <div key={i} dangerouslySetInnerHTML={{ __html: l }} />)
            : <div className="dim">[就绪] 选择管道后点「模拟运行」；--dry 模式只打印不提交。</div>}
        </div>
      </div>

      <div className="grid2">
        <div className="panel">
          <h3>统一六步管道</h3>
          <div className="desc">所有采集模块共用；任一源失败静默不阻塞</div>
          {STEPS.map((s, i) => (
            <div key={s.t} className="f" style={{ fontSize: 12, padding: '7px 0', borderBottom: '1px dashed var(--line)' }}>
              <b className="mono" style={{ color: 'var(--lab-deep)' }}>0{i + 1}</b> <b>{s.t}</b> — {s.log}
            </div>
          ))}
        </div>
        <div className="panel">
          <h3>ingest 契约（服务端 5 条硬规则）</h3>
          <div className="desc">POST /api/ingest · Bearer INGEST_TOKEN · 单批 ≤50</div>
          <CopyBlock title="请求体（示例）" text={INGEST_EXAMPLE} />
          <ol className="steps">
            <li>Token 常量时间比对</li>
            <li>sys:seen:{'{collection}'} 指纹判重</li>
            <li>source=manual 条目永不覆盖</li>
            <li>外部源强制 draft（自有白名单除外）</li>
            <li>每次写 logs 与 sys:pipeline:{'{name}'}:lastRun</li>
          </ol>
        </div>
      </div>

      <div className="panel">
        <h3>调度与凭据</h3>
        <div className="desc">cron：0 */6 * * * hotspots+media · 0 3 * * * resources · 0 4 * * 1 ideas · 每日 sync-static</div>
        <div className="grid3">
          {([
            ['Cloudflare vars', 'JWT_SECRET · INGEST_TOKEN'],
            ['GitHub Secrets', 'SITE_URL · INGEST_TOKEN · LLM_BASE_URL / LLM_API_KEY / LLM_MODEL'],
            ['可选', 'GH_TOKEN · RSSHUB_COOKIE · DOUYIN_COOKIE · DATAXAPI_KEY · 平台 cookie'],
          ] as [string, string][]).map((x) => (
            <div key={x[0]} className="card">
              <b style={{ fontSize: 13 }}>{x[0]}</b>
              <div className="small mono muted" style={{ marginTop: 6 }}>{x[1]}</div>
            </div>
          ))}
        </div>
      </div>
    </AdminShell>
  );
}
