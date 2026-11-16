/**
 * 后台 · 采集审核（草稿队列）—— 只用真实数据：
 * 5 个集合取真实条目（draft + published），发布 = PUT status=published；删除 = DELETE。
 */
import { useCallback, useEffect, useState } from 'react';
import { AdminShell } from '@/components/v2/AdminShell';
import { Badge, useToast } from '@/components/v2/shared';
import { api, apiPublic } from '@/lib/api';

const COLS = ['hotspots', 'ideas', 'resources', 'articles', 'videos'];
const FILTERS = ['全部', '待审核', '已发布', 'hotspots', 'ideas', 'resources', 'articles'];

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
  raw?: Record<string, any>;
}

const HAVE_KEYS = ['title', 'url', 'publishedAt', 'excerpt', 'points', 'comments', 'why', 'sourceName', 'stars'];

/** 从真实条目推导审核行字段 */
function toReview(col: string, it: Record<string, any>): ReviewRow | null {
  if (!it || !it.id || !it.title) return null;
  const have = HAVE_KEYS.filter((k) => it[k] !== undefined && it[k] !== null && it[k] !== '').join(' / ');
  const missParts: string[] = [];
  if (!it.why) missParts.push('why 定稿');
  if (!it.contentMd && !it.body) missParts.push('观点正文');
  if (col === 'ideas') missParts.push('跑通验证 · 效果量化');
  if (col === 'resources') missParts.push('国内可用性 · 亲测理由');
  if (!missParts.length) missParts.push('人工复核');
  const ai = it.aiGenerated === true || /miner/i.test(String(it.source || it.sourceName || ''));
  return {
    id: String(it.id),
    col,
    title: String(it.title),
    src: String(it.sourceName || it.source || ''),
    ct: it.contentLevel || 'full',
    ai,
    have: have || 'title',
    miss: missParts.join(' · '),
    note: it.excerpt ? String(it.excerpt).slice(0, 60) : '',
    status: it.status === 'published' ? 'published' : 'draft',
    raw: it,
  };
}

export default function AdminReview() {
  const toast = useToast();
  const [rows, setRows] = useState<ReviewRow[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [filter, setFilter] = useState('全部');
  const [preview, setPreview] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    Promise.all(
      COLS.map((c) => apiPublic<any[]>(`/api/${c}`).then((r) => ({ c, r: Array.isArray(r) ? r : null })).catch(() => ({ c, r: null }))),
    ).then((results) => {
      if (!alive) return;
      const list: ReviewRow[] = [];
      for (const { c, r } of results) {
        if (!r) continue; // 端点异常的集合跳过，不造假数据
        for (const it of r) {
          const row = toReview(c, it);
          if (row) list.push(row);
        }
      }
      setRows(list);
      setLoaded(true);
    });
    return () => { alive = false; };
  }, []);

  const act = useCallback(async (row: ReviewRow, op: 'publish' | 'drop') => {
    try {
      if (op === 'publish') {
        await api(`/api/${row.col}/${encodeURIComponent(row.id)}`, {
          method: 'PUT',
          body: JSON.stringify({ ...row.raw, id: row.id, status: 'published' }),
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
    }
  }, [toast]);

  const list = rows.filter((d) =>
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
        </div>
        <div className="desc">每条草稿显示「已具备字段 / 待人工补字段」；AI 生成内容与 link 级条目发布前必须人工验证。</div>
        {list.length ? list.map((d) => (
          <div key={d.id} className="review-item">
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
                  <>
                    <button className="btn green sm" onClick={() => act(d, 'publish')}>编辑 → 发布</button>
                    <button className="btn line sm" onClick={() => act(d, 'drop')}>删除</button>
                  </>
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
        )) : <div className="empty-box">{loaded ? '当前没有符合条件的条目（集合可能为空或尚未采集）' : '加载中…'}</div>}
      </div>
    </AdminShell>
  );
}
