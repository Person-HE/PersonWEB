/**
 * 后台 · 操作日志 —— 一比一复刻原型 renderLogs（真实日志优先 + 降级矩阵）
 */
import { useEffect, useState } from 'react';
import { AdminShell } from '@/components/v2/AdminShell';
import { Badge, EmptyBox } from '@/components/v2/shared';
import { logsApi } from '@/lib/api';

const DEGRADE: [string, string][] = [
  ['某数据源挂 / 被封', '其余源照常；该模块手动录入'],
  ['RSSHub / 公众号桥失效', '手动录入（必填仅 3 字段）'],
  ['LLM Key 失效', 'excerpt 兜底、heat=2，审核时人工补'],
  ['Actions 停跑', '站点照常展示存量数据'],
  ['KV 故障', '前台切 /data/*.json 静态兜底'],
  ['全站断更', 'sync-static 保证 ≤24h 新鲜度'],
];

export default function AdminLogs() {
  const [rows, setRows] = useState<[string, string, string, string, string][]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let alive = true;
    logsApi.list(100).then((list) => {
      if (!alive || !Array.isArray(list)) return;
      const mapped: [string, string, string, string, string][] = list.slice(0, 50).map((r: any) => [
        String(r.createdAt || '').slice(5, 16).replace('T', ' ') || '—',
        String(r.action || '—'),
        String(r.targetType || r.targetId || '—'),
        String(r.detail || ''),
        r.action === 'delete' ? 'warn' : 'ok',
      ]);
      setRows(mapped);
      setLoaded(true);
    }).catch(() => setLoaded(true));
    return () => { alive = false; };
  }, []);

  return (
    <AdminShell active="/admin/logs" title="操作日志" sub="人工操作 + 采集运行记录 · 分页 · 上限 500 条">
      <div className="panel">
        <h3>操作日志（真实）</h3>
        <div className="desc">人工操作 + 采集运行记录 · 上限 500 条</div>
        {rows.length ? (
          <table>
            <thead><tr><th>时间</th><th>类型</th><th>管道 / 集合</th><th>内容</th><th>结果</th></tr></thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i}>
                  <td className="mono">{r[0]}</td>
                  <td><Badge text={r[1]} cls="ghost" /></td>
                  <td className="mono">{r[2]}</td>
                  <td>{r[3]}</td>
                  <td><span className={`tag ${r[4]}`}>{r[4] === 'ok' ? '成功' : '提示'}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <EmptyBox text={loaded ? '暂无日志记录' : '加载中…'} />}
      </div>
      <div className="panel">
        <h3>降级矩阵</h3>
        <div className="desc">任何一层坏掉都不影响主站</div>
        <table>
          <thead><tr><th>故障</th><th>兜底</th></tr></thead>
          <tbody>
            {DEGRADE.map((x) => (
              <tr key={x[0]}><td>{x[0]}</td><td>{x[1]}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
}
