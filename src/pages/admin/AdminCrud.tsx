/**
 * 后台 · 内容管理 CRUD —— 一比一复刻原型 renderCrud
 * 集合 chips 切换 + 真实列表 + 发布/下架/删除 + JSON 预览编辑。
 */
import { useCallback, useEffect, useState } from 'react';
import { AdminShell } from '@/components/v2/AdminShell';
import { Badge, useToast } from '@/components/v2/shared';
import { api, apiPublic } from '@/lib/api';

const CHIPS = ['products', 'hotspots', 'ideas', 'resources', 'articles', 'videos', 'services'];

export default function AdminCrud() {
  const toast = useToast();
  const [col, setCol] = useState('hotspots');
  const [items, setItems] = useState<Record<string, any>[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [draftJson, setDraftJson] = useState('');

  const load = useCallback(async (c: string) => {
    setErr(null);
    setEditing(null);
    try {
      const r = await apiPublic<any[]>(`/api/${c}`);
      setItems(Array.isArray(r) ? r : []);
    } catch (e: any) {
      setItems([]);
      setErr(e.message);
    }
  }, []);

  useEffect(() => { load(col); }, [col, load]);

  const save = useCallback(async (it: Record<string, any>) => {
    try {
      await api(`/api/${col}/${encodeURIComponent(String(it.id))}`, {
        method: 'PUT',
        body: JSON.stringify({ ...it, id: String(it.id) }),
      });
      toast(`${it.id} 已保存`);
      setEditing(null);
      load(col);
    } catch (e: any) {
      toast(`保存失败：${e.message}`);
    }
  }, [col, load, toast]);

  const toggleStatus = useCallback(async (it: Record<string, any>) => {
    const next = it.status === 'published' ? 'draft' : 'published';
    await save({ ...it, status: next });
  }, [save]);

  const remove = useCallback(async (it: Record<string, any>) => {
    try {
      await api(`/api/${col}/${encodeURIComponent(String(it.id))}`, { method: 'DELETE' });
      toast(`${it.id} 已删除`);
      load(col);
    } catch (e: any) {
      toast(`删除失败：${e.message}`);
    }
  }, [col, load, toast]);

  return (
    <AdminShell active="/admin/crud" title="内容管理 · 通用 CRUD" sub="schema 驱动：8 集合复用同一个页面，新增字段 = 加一行 FieldDef">
      <div className="panel">
        <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', marginBottom: 12 }}>
          {CHIPS.map((c) => (
            <button key={c} className={`chip${col === c ? ' on' : ''}`} onClick={() => setCol(c)}>{c}</button>
          ))}
        </div>
        {err && <div className="gapbox" style={{ marginBottom: 10 }}>读取 /api/{col} 失败：{err}（集合可能为空或端点未部署）</div>}
        {items.length ? (
          <table>
            <thead><tr><th>id / slug</th><th>标题</th><th>分类</th><th>status</th><th>source</th><th>updatedAt</th><th>操作</th></tr></thead>
            <tbody>
              {items.map((it) => (
                <tr key={String(it.id)}>
                  <td className="mono">{String(it.id)}</td>
                  <td style={{ color: 'var(--ink)', maxWidth: 260 }}>{String(it.title || '')}</td>
                  <td>{it.cat || it.category ? <Badge text={String(it.cat || it.category)} cls="ghost" /> : '—'}</td>
                  <td><span className={`tag ${it.status === 'published' ? 'live' : 'draft'}`}>{String(it.status || 'draft')}</span></td>
                  <td><span className="tag">{String(it.source || 'manual')}</span></td>
                  <td className="num">{String(it.updatedAt || '').slice(5, 10) || '—'}</td>
                  <td>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <button className="btn line sm" onClick={() => { setEditing(String(it.id)); setDraftJson(JSON.stringify(it, null, 2)); }}>编辑</button>
                      <button className="btn line sm" onClick={() => toggleStatus(it)}>{it.status === 'published' ? '下架' : '发布'}</button>
                      <button className="btn line sm" onClick={() => remove(it)}>删除</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : !err ? <div className="empty-box">该集合暂无条目</div> : null}
        {editing && (
          <div className="term-box" style={{ marginTop: 14 }}>
            <b>编辑 {editing}（JSON）</b>
            <textarea
              className="ipt mono"
              style={{ marginTop: 8, minHeight: 220, fontFamily: 'var(--mono)', fontSize: 12 }}
              value={draftJson}
              onChange={(e) => setDraftJson(e.target.value)}
            />
            <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
              <button className="btn green sm" onClick={() => {
                try { save(JSON.parse(draftJson)); } catch { toast('JSON 解析失败'); }
              }}>保存</button>
              <button className="btn line sm" onClick={() => setEditing(null)}>取消</button>
            </div>
          </div>
        )}
      </div>

      <div className="grid2">
        <div className="panel">
          <h3>FieldDef 类型</h3>
          <div className="desc">text / textarea / md / number / select / boolean / url / tags / image / arrayOfObjects</div>
          <div className="small muted">metrics / skus / faqs / steps / groups / timeline 统一走对象数组行编辑器。</div>
        </div>
        <div className="panel">
          <h3>双写通道</h3>
          <div className="desc">后台 CRUD（admin JWT）与自动化 ingest（INGEST_TOKEN）是唯一两条入库路径</div>
          <div className="small muted">组件内禁止直接 fetch；取数只走 store / hooks；automation 不直接摸 KV。</div>
        </div>
      </div>
    </AdminShell>
  );
}
