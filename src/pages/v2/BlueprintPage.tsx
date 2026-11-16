/**
 * 蓝图速览 —— 一比一复刻原型 renderBlueprint（features / architecture / collection 三 tab）
 */
import { useState } from 'react';
import { Badge, SecHead, SiteFooter, SiteNav } from '@/components/v2/shared';
import { FEATURES, SOURCES } from '@/data/demo';

function srcStatusTag(st: string): [string, string] {
  return ({ ok: ['ok', '已实测可用'], warn: ['warn', '需复测/有条件'], fail: ['fail', '不通/失效'], off: ['off', '不进管道'], auto: ['auto', '生成型'] } as Record<string, [string, string]>)[st] || ['off', '—'];
}

export default function BlueprintPage() {
  const [tab, setTab] = useState<'features' | 'architecture' | 'collection'>('features');

  let inner: React.ReactNode = null;
  if (tab === 'features') {
    inner = (
      <>
        <div className="bp-grid">
          {FEATURES.map((g) => (
            <div key={g.g} className="bp-col">
              <h4>{g.g} <span className="num">{g.items.length} 项</span></h4>
              {g.items.map((x) => (
                <div key={x[0]} className="f"><b>{x[0]}</b><span>{x[1]}</span></div>
              ))}
            </div>
          ))}
        </div>
        <div className="note-box" style={{ marginTop: 16 }}>功能编号与 V2-BLUEPRINT.md §4 一一对应。</div>
      </>
    );
  } else if (tab === 'architecture') {
    inner = (
      <>
        <div className="grid2">
          <div className="panel">
            <h3>四大子系统</h3>
            <div className="desc">唯一对外接口即唯一写路径</div>
            {([
              ['① UI 前端 src/', '访客页面 / 看板 / 引流 / SEO → lib/api.ts'],
              ['② Functions API functions/', '鉴权 / CRUD / ingest / stats / logs → HTTP + Bearer'],
              ['③ 后台管理 src/admin/', '8 集合 CRUD / 采集审核 / 数据源 / 管道 → JWT'],
              ['④ 自动化采集 automation/', 'adapters → 六步管道 → POST /api/ingest'],
            ] as [string, string][]).map((x) => (
              <div key={x[0]} className="card" style={{ marginBottom: 9 }}>
                <b style={{ fontSize: 13 }}>{x[0]}</b>
                <div className="small muted">{x[1]}</div>
              </div>
            ))}
          </div>
          <div className="panel">
            <h3>数据流</h3>
            <div className="desc">双通道写入 + 审核发布 + 三级读兜底</div>
            <div className="topo" style={{ gridTemplateColumns: '1fr' }}>
              <div className="box"><h4>写 A：后台 CRUD（JWT · published）</h4><p>写 B：外部源采集 → 六步管道 → ingest → draft</p></div>
              <div className="arrow">↓</div>
              <div className="box"><h4>KV 集合（唯一真源）</h4><p>draft 永不出现在前台；manual 条目永不被脚本覆盖</p></div>
              <div className="arrow">↓</div>
              <div className="box"><h4>后台 ReviewPage 审核队列</h4><p>补齐字段 → 发布 / 删除</p></div>
              <div className="arrow">↓</div>
              <div className="box"><h4>前台读：内存 → API → /data/*.json 快照 → 空态</h4><p>每日 sync-static 回流，触发 Pages 重建</p></div>
            </div>
          </div>
        </div>
        <div className="panel">
          <h3>技术选型 / 硬约束</h3>
          <div className="grid3">
            {([
              ['前端', 'React 18 + TS + Vite 6 + Tailwind 3 + zustand 5'],
              ['托管', 'Cloudflare Pages + Functions（/api/* 聚合）'],
              ['存储', 'Workers KV + public/data/*.json 快照'],
              ['鉴权', 'PBKDF2 + JWT；采集用独立 INGEST_TOKEN'],
              ['采集', 'GitHub Actions cron + 独立 automation 子工程'],
              ['验收', 'npm run check + build + 路由走查 + dry-run 判据'],
            ] as [string, string][]).map((x) => (
              <div key={x[0]} className="card">
                <b style={{ fontSize: 13 }}>{x[0]}</b>
                <div className="small muted">{x[1]}</div>
              </div>
            ))}
          </div>
        </div>
      </>
    );
  } else {
    const mods = ['AI 热点', 'AI 灵感', '资料库', '内容矩阵', '不自动模块'];
    inner = (
      <>
        <div className="grid4" style={{ marginBottom: 16 }}>
          {mods.map((m) => {
            const n = SOURCES.filter((s) => s.m === m).length;
            const auto = SOURCES.filter((s) => s.m === m && s.level.indexOf('全自动') > -1).length;
            return (
              <div key={m} className="stat">
                <div className="k">{m}</div>
                <div className="v">{auto}<span style={{ fontSize: 13, color: 'var(--ink-mute)' }}> / {n}</span></div>
                <div className="d">全自动源 / 注册源</div>
              </div>
            );
          })}
        </div>
        {mods.map((m) => (
          <details key={m} className="src" open>
            <summary><span>{m}</span><span><Badge text={`${SOURCES.filter((s) => s.m === m).length} 个源`} cls="ghost" /></span></summary>
            <div className="body">
              <table>
                <thead><tr><th>源</th><th>等级</th><th>频率</th><th>发布策略</th><th>状态</th></tr></thead>
                <tbody>
                  {SOURCES.filter((s) => s.m === m).map((s) => {
                    const tg = srcStatusTag(s.st);
                    return (
                      <tr key={`${s.m}-${s.name}`}>
                        <td><b style={{ color: 'var(--ink)' }}>{s.name}</b><div className="num mono">{s.ep}</div></td>
                        <td><Badge text={s.level} cls={s.level.indexOf('人工') > -1 ? 'warm' : 'auto'} /></td>
                        <td>{s.freq}</td>
                        <td>{s.pub}</td>
                        <td><span className={`tag ${tg[0]}`}>{tg[1]}</span></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </details>
        ))}
        <div className="note-box" style={{ marginTop: 14 }}><b>最重要的一条</b>：自动化只产出「选题 + 卡片骨架」。观点、步骤、提示词、效果量化、定价与可用性判断由人工闸口补齐；外部源强制 draft，自有白名单源才可直发。</div>
      </>
    );
  }

  return (
    <>
      <SiteNav active="" />
      <div className="wrap">
        <div className="sec">
          <SecHead no="BLUEPRINT" t="新版蓝图速览" d="功能清单 / 架构设计 / 采集总表 · 对应 V2-BLUEPRINT.md" />
          <div className="chips">
            {([['features', '功能清单'], ['architecture', '架构设计'], ['collection', '采集总表']] as [typeof tab, string][]).map((t) => (
              <button key={t[0]} className={`chip${tab === t[0] ? ' on' : ''}`} onClick={() => setTab(t[0])}>{t[1]}</button>
            ))}
          </div>
          {inner}
        </div>
      </div>
      <SiteFooter />
    </>
  );
}
