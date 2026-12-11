/**
 * 后台 · 采集审核（草稿队列）—— 只用真实数据：
 * 一次 GET /api/admin/queue 拿 5 个集合的精简行（draft + published）；
 * 发布 = 先 GET 完整条目，再 PUT status=published；删除 = DELETE。
 *
 * 为什么不逐集合请求：原来并行打 5 个 /api/{collection}，每个都回整条记录（含正文），
 * 合计 400KB+；本机到 Cloudflare 的链路偶发卡死时，5 个请求里任何一个挂住，
 * 整页就永远停在「加载中」，看着像“点不动”。现在单请求 + 精简字段 + 超时重试 + 手动重试按钮。
 */
import { useCallback, useEffect, useState } from 'react';
import { AdminShell } from '@/components/v2/AdminShell';
import { Badge, useToast } from '@/components/v2/shared';
import { adminQueueApi, api } from '@/lib/api';
import type { QueueRow } from '@/lib/api';

const FILTERS = ['全部', '待审核', '已发布', 'hotspots', 'ideas', 'resources', 'articles'];

// 上次成功拉的队列缓存：链路抽风时先渲染缓存，再把刷新结果盖上去，避免整页空等
const CACHE_KEY = 'personweb_admin_queue_v1';

function readCache(): ReviewRow[] | null {
  try {
    const raw = sessionStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const arr = JSON.parse(raw);
    return Array.isArray(arr) && arr.length ? arr : null;
  } catch {
    return null;
  }
}

function writeCache(rows: ReviewRow[]) {
  try {
    sessionStorage.setItem(CACHE_KEY, JSON.stringify(rows));
  } catch {
    /* 配额满了就算了 */
  }
}

interface ReviewRow {
  id: string;
  col: string;
  title: string;
  src: string;
  ct: string;
  ai: boolean;
  have: string;
  miss: string;
  note: string;
  status: 'draft' | 'published';
}

/** 服务端精简行 → 审核行（字段齐缺在服务端判定：why / hasBody） */
function fromQueue(col: string, r: QueueRow): ReviewRow {
  const have = ['title'];
  if (r.note) have.push('excerpt');
  if (r.why) have.push('why 定稿');
  if (r.hasBody) have.push('观点正文');

  const missParts: string[] = [];
  if (!r.why) missParts.push('why 定稿');
  if (!r.hasBody) missParts.push('观点正文');
  if (col === 'ideas') missParts.push('跑通验证 · 效果量化');
  if (col === 'resources') missParts.push('国内可用性 · 亲测理由');
  if (!missParts.length) missParts.push('人工复核');

  return {
    id: r.id,
    col,
    title: r.title,
    src: r.src,
    ct: r.ct || 'full',
    ai: !!r.ai,
    have: have.join(' / '),
    miss: missParts.join(' · '),
    note: r.note || '',
    status: r.status === 'published' ? 'published' : 'draft',
  };
}

export default function AdminReview() {
  const toast = useToast();
  const [rows, setRows] = useState<ReviewRow[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [err, setErr] = useState('');
  const [tick, setTick] = useState(0);
  const [filter, setFilter] = useState('全部');
  const [preview, setPreview] = useState<string | null>(null);
  // 发布前二次确认：点「发布」先变「确认发布 / 取消」，避免一键误发到前台
  const [confirming, setConfirming] = useState<string>('');
  const [busy, setBusy] = useState<string>('');
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    let alive = true;
    // 有缓存先上屏，界面立刻可用；随后再静默刷新
    const cached = readCache();
    if (cached) {
      setRows(cached);
      setLoaded(true);
    } else {
      setLoaded(false);
    }
    setErr('');
    setRefreshing(true);
    adminQueueApi
      .list()
      .then((data) => {
        if (!alive) return;
        const list: ReviewRow[] = [];
        for (const [c, arr] of Object.entries(data?.cols || {})) {
          for (const r of arr || []) {
            if (r && r.id && r.title) list.push(fromQueue(c, r));
          }
        }
        setRows(list);
        writeCache(list);
        setLoaded(true);
      })
      .catch((e: any) => {
        if (!alive) return;
        // 有缓存就不算失败，只提示这次刷新没成功
        setErr(e?.message || '加载失败');
        setLoaded(true);
      })
      .finally(() => {
        if (alive) setRefreshing(false);
      });
    return () => {
      alive = false;
    };
  }, [tick]);

  const act = useCallback(
    async (row: ReviewRow, op: 'publish' | 'drop') => {
      const key = `${row.col}/${row.id}`;
      if (busy) return;
      setBusy(key);
      try {
        if (op === 'publish') {
          // 先拿完整条目，避免用精简行覆盖掉正文/长摘要
          const full = await api<any>(`/api/${row.col}/${encodeURIComponent(row.id)}`);
          await api(`/api/${row.col}/${encodeURIComponent(row.id)}`, {
            method: 'PUT',
            body: JSON.stringify({ ...full, id: row.id, status: 'published' }),
          });
          setRows((rs) => rs.map((r) => (r.id === row.id ? { ...r, status: 'published' } : r)));
          toast(`${row.id} 已发布 · 前台下次读取可见`);
        } else {
          await api(`/api/${row.col}/${encodeURIComponent(row.id)}`, { method: 'DELETE' });
          setRows((rs) => rs.filter((r) => r.id !== row.id));
          toast('草稿已删除');
        }
      } catch (e: any) {
        toast(`操作失败：${e.message}`);
      } finally {
        setBusy('');
      }
    },
    [busy, toast],
  );

  const list = rows.filter(
    (d) =>
      filter === '全部' ||
      (filter === '待审核' && d.status === 'draft') ||
      (filter === '已发布' && d.status === 'published') ||
      d.col === filter,
  );
  const pending = rows.filter((d) => d.status === 'draft').length;

  return (
    <AdminShell active="/admin/review" title="采集审核 · 草稿队列" sub="status=draft 条目 · 字段缺口显式提示 · 未补齐不发布">
      <div className="grid4" style={{ marginBottom: 16 }}>
        {([
          ['待审核', String(pending), '外部源采集草稿'],
          ['已发布', String(rows.length - pending), '人工确认后发布'],
          ['AI 生成稿', String(rows.filter((d) => d.ai).length), 'aiGenerated:true 高亮'],
          ['contentLevel=link', String(rows.filter((d) => d.ct === 'link').length), '需人工补正文'],
        ] as [string, string, string][]).map((x, i) => (
          <div key={x[0]} className={`stat${i === 2 ? ' green' : ''}`}>
            <div className="k">{x[0]}</div>
            <div className="v">{x[1]}</div>
            <div className="d">{x[2]}</div>
          </div>
        ))}
      </div>

      <div className="panel">
        <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', marginBottom: 12 }}>
          {FILTERS.map((f) => (
            <button key={f} className={`chip${filter === f ? ' on' : ''}`} onClick={() => setFilter(f)}>{f}</button>
          ))}
          <button
            className="chip"
            onClick={() => setTick((t) => t + 1)}
            title="重新拉取队列"
            style={{ marginLeft: 'auto' }}
          >
            {loaded ? '刷新' : '重新拉取'}
          </button>
        </div>
        <div className="desc">每条草稿显示「已具备字段 / 待人工补字段」；AI 生成内容与 link 级条目发布前必须人工验证。</div>
        {err && !rows.length ? (
          <div className="empty-box">
            加载失败：{err}
            <div style={{ marginTop: 10 }}>
              <button className="btn line sm" onClick={() => setTick((t) => t + 1)}>重试</button>
            </div>
          </div>
        ) : list.length ? (
          <>
            {err ? (
              <div className="desc" style={{ color: '#b45309', marginBottom: 10 }}>
                这次刷新没成功（{err}），下面显示的是上次拉到的缓存；点右上「刷新」可重试。
              </div>
            ) : null}
            {list.map((d) => (
            <div key={`${d.col}/${d.id}`} className="review-item">
              <div className="head">
                <div style={{ flex: 1, minWidth: 220 }}>
                  <div className="row">
                    <span className="num">{d.id}</span>
                    <Badge text={d.col} cls="ghost" />
                    <Badge text={`contentLevel: ${d.ct}`} cls={d.ct === 'full' ? 'lab' : 'warn'} />
                    {d.ai && <Badge text="AI 生成 · 发布前人工验证" cls="hot" />}
                    <span className={`tag ${d.status === 'published' ? 'live' : 'draft'}`}>{d.status === 'published' ? '已发布' : '待审核'}</span>
                  </div>
                  <h4>{d.title}</h4>
                  <div className="small muted">来源：{d.src} · {d.note}</div>
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <button className="btn line sm" onClick={() => setPreview(preview === d.id ? null : d.id)}>预览</button>
                  {d.status === 'draft' ? (
                    confirming.startsWith(`${d.col}/${d.id}`) ? (
                      <>
                        <button
                          className={confirming.endsWith(':drop') ? 'btn red sm' : 'btn green sm'}
                          onClick={() => {
                            const op = confirming.endsWith(':drop') ? 'drop' : 'publish';
                            setConfirming('');
                            act(d, op);
                          }}
                        >
                          {confirming.endsWith(':drop') ? '确认删除' : '确认发布'}
                        </button>
                        <button className="btn line sm" onClick={() => setConfirming('')}>取消</button>
                      </>
                    ) : (
                      <>
                        <button
                          className="btn green sm"
                          disabled={busy === `${d.col}/${d.id}`}
                          onClick={() => setConfirming(`${d.col}/${d.id}:publish`)}
                        >
                          {busy === `${d.col}/${d.id}` ? '处理中…' : '发布'}
                        </button>
                        <button
                          className="btn line sm"
                          disabled={busy === `${d.col}/${d.id}`}
                          onClick={() => setConfirming(`${d.col}/${d.id}:drop`)}
                        >
                          删除
                        </button>
                      </>
                    )
                  ) : (
                    <button className="btn line sm" disabled>已发布</button>
                  )}
                </div>
              </div>
              <div className="havebox"><b>已具备：</b><span className="mono">{d.have}</span></div>
              <div className="gapbox"><b>待人工补：</b>{d.miss}</div>
              {preview === d.id && (
                <div className="term-box" style={{ marginTop: 10 }}>
                  <b>预览</b>
                  <div className="small muted" style={{ marginTop: 6 }}>
                    已具备：{d.have}<br />待补：{d.miss}<br />来源备注：{d.note || '—'}
                  </div>
                </div>
              )}
            </div>
          ))}
          </>
        ) : (
          <div className="empty-box">
            {loaded ? '当前没有符合条件的条目（集合可能为空或尚未采集）' : '加载中…（链路慢时可能要十几秒）'}
          </div>
        )}
      </div>
    </AdminShell>
  );
}
