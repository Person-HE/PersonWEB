/**
 * 后台外壳 —— 一比一复刻原型 adminShell（深色侧栏 + admin-top）
 */
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { Badge } from '@/components/v2/shared';
import { useAuthStore } from '@/store/useAuthStore';

export const ADMIN_NAV: [string, string][] = [
  ['/admin', '仪表盘'],
  ['/admin/review', '采集审核'],
  ['/admin/sources', '数据源矩阵'],
  ['/admin/pipeline', '管道运行台'],
  ['/admin/crud', '内容管理'],
  ['/admin/profile', '画像配置'],
  ['/admin/logs', '操作日志'],
  ['/admin/login', '退出 / 登录'],
];

export function AdminShell({ active, title, sub, children }: {
  active: string;
  title: string;
  sub: string;
  children: React.ReactNode;
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const clear = useAuthStore((s) => s.clear);

  // 桌面壳给的是本地缓存时（网络还没回），在顶部明说，别让人以为看到的是实时数据
  const [stale, setStale] = useState<{ age: number } | null>(null);
  useEffect(() => {
    const onCache = (e: Event) => {
      const d = (e as CustomEvent).detail || {};
      setStale(d.stale ? { age: Number(d.age || 0) } : null);
    };
    window.addEventListener('personweb:cache', onCache);
    return () => window.removeEventListener('personweb:cache', onCache);
  }, []);

  const navClick = (to: string) => {
    if (to === '/admin/login') {
      clear();
      navigate('/admin/login', { replace: true });
      return;
    }
    navigate(to);
  };

  return (
    <div className="admin">
      <div className="admin-side">
        <div className="brand">阿维 <em>·</em> 后台</div>
        {ADMIN_NAV.map(([to, label]) => (
          <a
            key={to}
            className={(active === to || (to === '/admin' && location.pathname === '/admin')) ? 'on' : ''}
            onClick={(e) => { e.preventDefault(); navClick(to); }}
            href={to}
          >
            {label}
          </a>
        ))}
        <div style={{ marginTop: 22, padding: 10, fontFamily: 'var(--mono)', fontSize: 10, color: '#57534E', lineHeight: 1.7 }}>
          ADMIN / 同一 SPA 包<br />JWT 鉴权 · 与前台隔离
        </div>
      </div>
      <div className="admin-main">
        <div className="admin-top">
          <div>
            <h2>{title}</h2>
            <div className="sub">{sub}</div>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            {stale && (
              <span
                className="badge hot"
                title="桌面端自动使用了本地缓存（上一次成功拿到的数据），网络恢复后会自己刷新"
                style={{ cursor: 'help' }}
              >
                本地缓存 · {stale.age} 分钟前
              </span>
            )}
            <Badge text="数据只来自真实 KV" cls="ghost" />
            <Link className="btn line sm" to="/">看前台 →</Link>
          </div>
        </div>
        {children}
      </div>
    </div>
  );
}
