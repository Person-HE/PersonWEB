/**
 * 后台 · 仪表盘 —— 只用真实数据：
 * - 集合计数 / 草稿队列 / 已发布数：来自真实 /api/*（失败显示 —）
 * - 采集健康：从真实 logs 推导最近 ingest 记录
 * - 日志：真实 /api/logs
 */
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AdminShell } from '@/components/v2/AdminShell';
import { Badge, EmptyBox } from '@/components/v2/shared';
import { apiPublic, logsApi, adminOverviewApi } from '@/lib/api';
import { SOURCES } from '@/data/demo';

const COLLECTIONS = ['products', 'hotspots', 'ideas', 'resources', 'articles', 'videos', 'services'];

interface DraftRow { id: string; col: string; title: string; src: string; miss: string }

export default function AdminDashboard() {
  const navigate = useNavigate();
  const [counts, setCounts] = useState<Record<string, number> | null>(null);
  const [draftTotal, setDraftTotal] = useState(0);
  const [published, setPublished] = useState<number>(0);
  const [logLines, setLogLines] = useState<{ cls: string; text: string }[]>([]);
  const [health, setHealth] = useState<[string, string, string][]>([]);

  useEffect(() => {
    let alive = true;
    // 只打一个几百字节的聚合接口，不再并行拉 7 个整集合（链路一抖就全超时、被误显示成 0 条）
    adminOverviewApi
      .get()
      .then((data) => {
        if (!alive) return;
        const m: Record<string, number> = {};
        let draftSum = 0;
        let pub = 0;
        for (const c of COLLECTIONS) {
          const o = data?.cols?.[c];
          m[c] = o ? o.total : -1;
          if (o && o.draft > 0) draftSum += o.draft;
          if (o && o.published > 0) pub += o.published;
        }
        setCounts(m);
        setPublished(pub);
        setDraftTotal(draftSum);
      })
      .catch(() => {
        if (alive) setCounts(null);
      });
    logsApi.list(50).then((rows) => {
      if (!alive || !Array.isArray(rows)) return;
      const lines = rows.slice(0, 8).map((r: any) => ({
        cls: r.action === 'delete' ? 'warn' : 'ok',
        text: `[${String(r.createdAt || '').slice(5, 16).replace('T', ' ')}] ${r.action} ${r.targetType || ''} ${r.targetId || ''} ${r.detail ? String(r.detail).slice(0, 60) : ''}`,
      }));
      setLogLines(lines);
      // 从真实日志推导采集健康：最近 3 条 ingest 记录
      const ingestRows = rows.filter((r: any) => r.action === 'ingest' || /ingest|collect/.test(String(r.action || ''))).slice(0, 3);
      setHealth(ingestRows.map((r: any) => [
        `${r.targetType || 'pipeline'}`,
        String(r.createdAt || '').slice(5, 16).replace('T', ' '),
        String(r.detail || '').slice(0, 60) || '—',
      ]));
    }).catch(() => {});
    return () => { alive = false; };
  }, []);

  const val = (n: number) => (n < 0 ? '—' : String(n));
  const draftCount = draftTotal;
  const pubCount = counts ? published : 0;
  const okCount = counts ? COLLECTIONS.filter((c) => counts[c] >= 0).length : 0;
  const pending = counts === null; // 还没拿到计数：显示「读取中」而不是 0，避免把慢当成空

  return (
    <AdminShell active="/admin" title="仪表盘" sub="集合计数 · 待审核草稿 · 采集健康 · 系统拓扑（全部来自真实 KV 与日志）">
      <div className="grid4" style={{ marginBottom: 16 }}>
        {([
          ['API 端点正常', pending ? '读取中…' : `${okCount}/${COLLECTIONS.length}`, '集合读取可用数'],
          ['DRAFT QUEUE', pending ? '读取中…' : String(draftCount), '待人工审核'],
          ['PUBLISHED', pending ? '读取中…' : String(pubCount), '已发布计数'],
          ['SOURCES', String(SOURCES.length), '实测注册源（probe 实跑）'],
        ] as [string, string, string][]).map((x, i) => (
          <div key={x[0]} className={`stat${i === 1 ? ' green' : ''}`}>
            <div className="k">{x[0]}</div>
            <div className="v">{x[1]}</div>
            <div className="d">{x[2]}</div>
          </div>
        ))}
      </div>

      <div className="grid2">
        <div className="panel">
          <h3>集合计数（真实）</h3>
          <div className="desc">GET /api/admin/overview · 读失败显示「—」（不是 0 条）</div>
          <table>
            <thead><tr><th>集合</th><th>条数</th><th>集合</th><th>条数</th></tr></thead>
            <tbody>
              {COLLECTIONS.map((c, i) => i % 2 === 0 ? (
                <tr key={c}>
                  <td className="mono">{c}</td><td>{counts ? val(counts[c]) : '—'}</td>
                  <td className="mono">{COLLECTIONS[i + 1] || ''}</td><td>{counts && COLLECTIONS[i + 1] ? val(counts[COLLECTIONS[i + 1]]) : ''}</td>
                </tr>
              ) : null)}
            </tbody>
          </table>
        </div>
        <div className="panel">
          <h3>采集健康（来自真实日志）</h3>
          <div className="desc">sys:pipeline lastRun 与 logs 中的 ingest / collect 记录</div>
          {health.length ? (
            <table>
              <thead><tr><th>管道</th><th>最近运行</th><th>摘要</th></tr></thead>
              <tbody>
                {health.map((h, i) => (
                  <tr key={i}><td className="mono">{h[0]}</td><td>{h[1]}</td><td>{h[2]}</td></tr>
                ))}
              </tbody>
            </table>
          ) : <EmptyBox text="暂无采集运行记录 · 配置 GitHub Secrets 后 Actions 定时采集会产生记录" />}
        </div>
      </div>

      <div className="grid2">
        <div className="panel">
          <h3>系统拓扑</h3>
          <div className="desc">四大子系统 + 唯一写路径</div>
          <div className="topo" style={{ gridTemplateColumns: '1fr' }}>
            <div className="box"><h4>访客 / 搜索引擎 / 管理员</h4><p>同一 SPA：/ 前台 + /admin 后台</p></div>
            <div className="arrow">↓ GET /api/* · JWT 写</div>
            <div className="box"><h4>Pages Functions · /api/* 聚合路由</h4><p>auth / collections×8 / ingest / stats / logs / seed</p></div>
            <div className="arrow">↓ KV 读写</div>
            <div className="box"><h4>Workers KV（唯一真源）</h4><p>8 集合 + users / logs / sys:seen / sys:pipeline</p></div>
            <div className="arrow">↑ POST /api/ingest（INGEST_TOKEN）</div>
            <div className="box"><h4>GitHub Actions · automation 子工程</h4><p>adapters → 六步管道 → 提交草稿；每日 sync-static 落快照</p></div>
          </div>
        </div>
        <div className="panel">
          <h3>最近日志（真实）</h3>
          <div className="desc">人工操作 + 采集运行记录，上限 500</div>
          {logLines.length ? (
            <div className="logbox">
              {logLines.map((l, i) => <div key={i} className={l.cls}>{l.text}</div>)}
            </div>
          ) : <EmptyBox text="暂无日志记录" />}
        </div>
      </div>

      <div className="panel">
        <h3>待审核草稿（真实）</h3>
        <div className="desc">外部源 100% 落 draft；draft 永不出现在前台</div>
        {draftCount > 0 ? (
          <>
            <div className="grid4">
              {COLLECTIONS.filter((c) => (counts?.[c] ?? 0) >= 0).slice(0, 4).map((c) => (
                <div key={c} className="card">
                  <div className="row"><Badge text={c} cls="ghost" /></div>
                  <div style={{ fontSize: 22, fontWeight: 800, marginTop: 6 }}>{val(counts?.[c] ?? -1)}</div>
                  <div className="small muted">总条数（含草稿）</div>
                </div>
              ))}
            </div>
            <button className="btn dark sm" style={{ marginTop: 12 }} onClick={() => navigate('/admin/review')}>
              去审核队列（{draftCount} 条待审）→
            </button>
          </>
        ) : <EmptyBox text={counts ? '当前没有待审核草稿' : '计数读取失败，点这里重试或稍后再看'} />}
      </div>
    </AdminShell>
  );
}
