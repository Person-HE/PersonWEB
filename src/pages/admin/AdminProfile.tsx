/**
 * 后台 · 画像配置 —— 显示真实 profile 单文档（GET /api/profile），分区展示真实值；
 * 缺失分区标注「待填写」。已废除手册口令机制。
 */
import { useEffect, useState } from 'react';
import { AdminShell } from '@/components/v2/AdminShell';
import { Badge, EmptyBox } from '@/components/v2/shared';
import { apiPublic } from '@/lib/api';

const PARTS: [string, string[], string][] = [
  ['基础', ['name', 'brand', 'title', 'slogan', 'identity'], 'name / brand / title / slogan / avatar / identity'],
  ['微信与答疑', ['wechatId', 'wechatScenes', 'qa'], 'wechatId / 二维码 / wechatScenes / qa 卡'],
  ['双群', ['groups'], '前沿资料分享群 / AI 交流群'],
  ['时间线', ['timeline'], '成长时间线（arrayOfObjects）'],
  ['社交矩阵', ['socials'], '公众号 / 抖音 / 小红书 / 快手 / B站 / GitHub / 博客'],
];

export default function AdminProfile() {
  const [profile, setProfile] = useState<Record<string, any> | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let alive = true;
    apiPublic<Record<string, any> | null>('/api/profile').then((r) => {
      if (!alive) return;
      setProfile(r && typeof r === 'object' ? r : null);
      setLoaded(true);
    }).catch(() => { if (alive) setLoaded(true); });
    return () => { alive = false; };
  }, []);

  const val = (k: string): string => {
    if (!profile) return '—';
    const v = (profile as any)[k];
    if (v === undefined || v === null) return '（待填写）';
    if (typeof v === 'object') return JSON.stringify(v).slice(0, 80) + (JSON.stringify(v).length > 80 ? '…' : '');
    return String(v).slice(0, 100);
  };

  return (
    <AdminShell active="/admin/profile" title="画像配置" sub="单文档 profile（GET /api/profile 真实读取）· 分区展示 · 全站引流钩子的唯一配置源">
      {!loaded ? (
        <EmptyBox text="加载中…" />
      ) : !profile ? (
        <EmptyBox text="profile 文档为空 · 后台 CRUD 保存 /api/profile 后此处显示真实值" />
      ) : (
        <div className="grid2">
          {PARTS.map(([label, keys, hint]) => (
            <div key={label} className="card">
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <b style={{ fontSize: 13.5 }}>{label}</b>
                <Badge text={keys.every((k) => profile[k] !== undefined) ? '已填写' : '部分缺失'} cls={keys.every((k) => profile[k] !== undefined) ? 'lab' : 'warn'} />
              </div>
              <div className="small muted" style={{ margin: '6px 0' }}>{hint}</div>
              {keys.map((k) => (
                <div key={k} style={{ fontSize: 12, padding: '3px 0', borderBottom: '1px dashed var(--line)' }}>
                  <b className="mono" style={{ color: 'var(--lab-deep)' }}>{k}</b>：{val(k)}
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
      <div className="note-box" style={{ marginTop: 16 }}>
        <b>已废除</b>：手册口令机制（profile.handbook / claimRequired / claimCode）。资料包统一「进群领取」，导航 CTA 文案为「咨询」。编辑走内容管理（JSON）或 /api/profile PUT。
      </div>
    </AdminShell>
  );
}
