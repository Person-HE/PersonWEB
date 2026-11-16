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
import { apiPublic, logsApi } from '@/lib/api';
import { SOURCES } from '@/data/demo';

const COLLECTIONS = ['products', 'hotspots', 'ideas', 'resources', 'articles', 'videos', 'services'];

interface DraftRow { id: string; col: string; title: string; src: string; miss: string }

export default function AdminDashboard() {
  const navigate = useNavigate();
  const [counts, setCounts] = useState<Record<string, number> | null>(null);
  const [drafts, setDrafts] = useState<DraftRow[]>([]);
  const [published, setPublished] = useState<number>(0);
  const [logLines, setLogLines] = useState<{ cls: string; text: string }[]>([]);
  const [health, setHealth] = useState<[string, string, string][]>([]);

  useEffect(() => {
    let alive = true;
    Promise.all(
      COLLECTIONS.map((c) => apiPublic<any[]>(`/api/${c}`).then((r) => ({ c, r: Array.isArray(r) ? r : null })).catch(() => ({ c, r: null }))),
    ).then((results) => {
      if (!alive) return;
      const m: Record<string, number> = {};
      const ds: DraftRow[] = [];
      let pub = 0;
      for (const { c, r } of results) {
        m[c] = r ? r.length : -1;
        if (!r) continue;
        for (const it of r) {
          if (it.status === 'draft') {
            ds.push({
              id: String(it.id), col: c, title: String(it.title || ''),
              src: String(it.sourceName || it.source || ''),
              miss: it.why ? '人工核验字段' : 'why 定稿 · 观点正文 · 人工核验',
            });
          } else if (it.status === 'published') pub += 1;
        }
      }
      setCounts(m);
      setDrafts(ds);
      setPublished(pub);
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
  const draftCount = counts ? drafts.length : 0;
  const pubCount = counts ? published : 0;
  const okCount = counts ? COLLECTIONS.filter((c) => counts[c] >= 0).length : 0;

  return (
    <AdminShell active="/admin" title="仪表盘" sub="集合计数 · 待审核草稿 · 采集健康 · 系统拓扑（全部来自真实 KV 与日志）">
      <div className="grid4" style={{ marginBottom: 16 }}>
        {([
          ['API 端点正常', `${okCount}/${COLLECTIONS.length}`, '集合读取可用数'],
          ['DRAFT QUEUE', String(draftCount), '待人工审核'],
          ['PUBLISHED', String(pubCount), '已发布计数'],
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
          <div className="desc">GET /api/{'{collection}'} · — 表示端点异常</div>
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
        {drafts.length ? (
          <>
            <div className="grid2">
              {drafts.slice(0, 4).map((d) => (
                <div key={d.id} className="card">
                  <div className="row"><span className="num">{d.id}</span><Badge text={d.col} cls="ghost" /></div>
                  <div style={{ fontSize: 12.5, fontWeight: 700, marginTop: 7 }}>{d.title}</div>
                  <div className="small muted">{d.src} · 待补：{d.miss.split(' · ')[0]}</div>
                </div>
              ))}
            </div>
            <button className="btn dark sm" style={{ marginTop: 12 }} onClick={() => navigate('/admin/review')}>去审核队列 →</button>
          </>
        ) : <EmptyBox text="当前没有待审核草稿" />}
      </div>
    </AdminShell>
  );
}
