/**
 * 后台 · 数据源矩阵 —— 真实启停：
 * - 仅「管道注册」源（sid 对应 automation 真实适配器）显示开关，写入 KV sys:srcs:disabled
 * - automation/src/index.mjs 每次管道启动拉取 /api/srcs，命中的源真实跳过
 * - 调研总表条目（无 sid = 尚未实现采集）不显示开关
 */
import { useEffect, useState } from 'react';
import { AdminShell } from '@/components/v2/AdminShell';
import { Badge, useToast } from '@/components/v2/shared';
import { api, apiPublic } from '@/lib/api';
import { SOURCES } from '@/data/demo';

const MODS = ['全部', '管道注册', 'AI 热点', 'AI 灵感', '资料库', '内容矩阵', '不自动模块'];

export function srcStatusTag(st: string): [string, string] {
  return ({ ok: ['ok', '已实测可用'], warn: ['warn', '需复测/有条件'], fail: ['fail', '不通/失效'], off: ['off', '不进管道'], auto: ['auto', '生成型'] } as Record<string, [string, string]>)[st] || ['off', '—'];
}

export default function AdminSources() {
  const toast = useToast();
  const [srcFilter, setSrcFilter] = useState('全部');
  // disabled：真实存 KV 的停用清单（adapter id 集合）
  const [disabled, setDisabled] = useState<Set<string>>(new Set());
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let alive = true;
    apiPublic<{ disabled: string[] }>('/api/srcs').then((r) => {
      if (!alive) return;
      setDisabled(new Set(r.disabled || []));
      setLoaded(true);
    }).catch(() => { if (alive) setLoaded(true); });
    return () => { alive = false; };
  }, []);

  const isEnabled = (s: (typeof SOURCES)[number]) => {
    if (!s.sid) return false;
    // 默认状态：源实现且非 fail/off → 启用；KV 有停用清单以 KV 为准
    const defaultOn = !(s.st === 'off' || s.st === 'fail');
    if (disabled.size || loaded) return !disabled.has(s.sid);
    return defaultOn;
  };

  const toggle = async (s: (typeof SOURCES)[number]) => {
    if (!s.sid || saving) return;
    setSaving(true);
    const isOn = isEnabled(s);
    const next = new Set(disabled);
    if (isOn) next.add(s.sid); else next.delete(s.sid);
    try {
      const r = await api<{ disabled: string[] }>('/api/srcs', {
        method: 'PUT',
        body: JSON.stringify({ disabled: [...next] }),
      });
      setDisabled(new Set(r.disabled));
      toast(isOn ? `源 ${s.sid} 已停用 · 下次定时采集真实跳过` : `源 ${s.sid} 已启用 · 下次定时采集生效`);
    } catch (e: any) {
      toast(`保存失败：${e.message}`);
    } finally {
      setSaving(false);
    }
  };

  const list = SOURCES.map((s, i) => ({ s, i })).filter(({ s }) => srcFilter === '全部' || s.m === srcFilter || (srcFilter === '管道注册' && !!s.sid));
  const groups: Record<string, { s: typeof SOURCES[number]; i: number }[]> = {};
  list.forEach(({ s, i }) => { (groups[s.m] = groups[s.m] || []).push({ s, i }); });

  return (
    <AdminShell active="/admin/sources" title="数据源矩阵" sub="逐模块：自动化等级 / 频率 / 实测状态 / 字段供给 / 缺口归属 / 发布策略 · 管道注册源开关真实生效">
      <div className="panel">
        <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', marginBottom: 6 }}>
          {MODS.map((m) => (
            <button key={m} className={`chip${srcFilter === m ? ' on' : ''}`} onClick={() => setSrcFilter(m)}>{m}</button>
          ))}
        </div>
        <div className="desc">
          状态口径：已实测可用 / 需复测（本地受限或需登录）/ 不通失效 / 不进管道。
          <b>「管道注册」tier 的源已在 automation/src/config/sources.mjs 真实实现（{SOURCES.filter((s) => s.sid).length} 个适配器），开关写入 KV 后定时采集真实跳过。</b>
          其余条目为调研总表（尚未实现采集），无开关。
        </div>
      </div>

      {Object.keys(groups).map((m) => (
        <details key={m} className="src" open>
          <summary>
            <span>{m} <span className="num">{groups[m].length} 个源</span></span>
            <span><Badge text="点击查看源明细" cls="ghost" /></span>
          </summary>
          <div className="body">
            <table>
              <thead><tr><th>启停</th><th>源 / 端点</th><th>等级 · 频率</th><th>能给到的字段</th><th>缺口归属</th><th>发布</th><th>状态</th></tr></thead>
              <tbody>
                {groups[m].map(({ s }) => {
                  const tg = srcStatusTag(s.st);
                  return (
                    <tr key={`${s.m}-${s.name}`}>
                      <td>
                        {s.sid ? (
                          <button
                            className={`switch${isEnabled(s) ? ' on' : ''}`}
                            onClick={() => toggle(s)}
                            aria-label="启停"
                            disabled={saving}
                          />
                        ) : <span className="num">—</span>}
                      </td>
                      <td>
                        <b style={{ color: 'var(--ink)' }}>{s.name}</b>
                        {s.sid && <span className="tag auto" style={{ marginLeft: 6 }}>{s.sid} · {s.pipe}</span>}
                        <div className="num mono" style={{ marginTop: 3 }}>{s.ep}</div>
                        <div className="small muted" style={{ marginTop: 3 }}>{s.note}</div>
                      </td>
                      <td>
                        <Badge text={s.level} cls={s.level.indexOf('人工') > -1 ? 'warm' : 'auto'} />
                        <div className="num" style={{ marginTop: 4 }}>{s.freq} · {s.tier}</div>
                      </td>
                      <td>{s.give}</td>
                      <td>{s.gap}</td>
                      <td><span className={`tag ${s.pub.indexOf('published') > -1 ? 'live' : 'draft'}`}>{s.pub}</span></td>
                      <td><span className={`tag ${tg[0]}`}>{tg[1]}</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </details>
      ))}

      <div className="note-box" style={{ marginTop: 14 }}>
        <b>实测口径</b>：字段均来自 2026-11-14 真实 probe（63 端点 + 19 修正复测 + 嵌套字段深挖），证据在 automation/probe/ 下 sources-v3 快照。状态「不通」含本次环境不可达，部署后需复测；B站投稿列表实测 -352 风控，只能按已知 ID 拉详情。
      </div>
    </AdminShell>
  );
}
