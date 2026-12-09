/**
 * 前台 · 首页 —— 只渲染真实数据：
 * - 数字来自真实集合计数（products / resources / hotspots / ideas）
 * - 热点速递 / 灵感墙 / 资料精选任一集合为空 → 整个区块隐藏
 * - hero 右侧展示真实最新产品卡与最新灵感卡，无数据则隐藏
 */
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Badge, LeadCommunity, SecHead, SiteFooter, SiteNav, useCards, useWxModal } from '@/components/v2/shared';
import { apiPublic } from '@/lib/api';

export default function HomePage() {
  const openWx = useWxModal();
  const navigate = useNavigate();
  const hotspots = useCards('hotspots');
  const ideas = useCards('ideas');
  const resources = useCards('resources');
  const products = useCards('products');
  const [counts, setCounts] = useState<Record<string, number> | null>(null);

  useEffect(() => {
    let alive = true;
    Promise.all(
      [['products', '/api/portfolio'], ['resources', '/api/resources'], ['hotspots', '/api/hotspots'], ['ideas', '/api/ideas']].map(([c, ep]) =>
        apiPublic<any[]>(ep)
          .then((r) => ({ c, n: Array.isArray(r) ? (c === 'products' ? r.filter((x: any) => x && x.demoUrl).length : r.length) : 0 }))
          .catch(() => ({ c, n: 0 })),
      ),
    ).then((rs) => {
      if (!alive) return;
      const m: Record<string, number> = {};
      rs.forEach(({ c, n }) => { m[c] = n; });
      setCounts(m);
    });
    return () => { alive = false; };
  }, []);

  const latestProduct = products[0];
  const latestIdea = ideas[0];
  const hotList = hotspots.slice(0, 4);

  return (
    <>
      <SiteNav active="/" />
      <div className="wrap">
        {/* Hero */}
        <div className="hero">
          <div className="hero-grid">
            <div>
              <div className="num mono">AI 实验手账 · 持续更新中</div>
              <h1>教普通人把 <em>AI</em><br />真正用起来</h1>
              <p className="muted">产品能直接玩、灵感能抄作业、资料免费领、热点每周盘。<br />每个方法都亲测跑通，拒绝画饼和套壳。</p>
              <div className="stats">
                <div><div className="v">{counts ? counts.products : '—'}</div><div className="l">在线产品与作品</div></div>
                <div><div className="v">{counts ? counts.resources : '—'}</div><div className="l">份真实资料</div></div>
                <div><div className="v">{counts ? counts.hotspots + counts.ideas : '—'}</div><div className="l">条热点与灵感</div></div>
              </div>
              <div style={{ display: 'flex', gap: 9, flexWrap: 'wrap' }}>
                <button className="btn primary" onClick={() => openWx('qa')}>免费答疑咨询</button>
                <Link className="btn line" to="/ideas">看看 AI 能干嘛 →</Link>
              </div>
            </div>
            {(latestProduct || latestIdea) ? (
              <div className="stack">
                {latestProduct && (
                  <div className="stackcard a" style={{ cursor: 'pointer' }} onClick={() => navigate(`/products/${latestProduct.id}`)}>
                    {latestProduct.cover
                      ? <img className="thumb-img" src={latestProduct.cover} alt={latestProduct.title} loading="lazy" />
                      : <div className="thumb">{latestProduct.cat} · 截图待补</div>}
                    <div className="num">{latestProduct.id}</div>
                    <b>{latestProduct.title}</b>
                    <div className="small muted">{latestProduct.badge || ''}{latestProduct.url ? ' · 有在线地址' : ''}</div>
                  </div>
                )}
                {latestIdea && (
                  <div className="stackcard b" style={{ cursor: 'pointer' }} onClick={() => navigate(`/ideas/${latestIdea.id}`)}>
                    <div className="num mono">● 最新灵感</div>
                    <b style={{ display: 'block', marginTop: 6, fontSize: 13.5 }}>{latestIdea.title}</b>
                    <div className="small muted" style={{ marginTop: 4, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{latestIdea.desc}</div>
                    <button className="btn line sm" style={{ marginTop: 10 }} onClick={(e) => { e.stopPropagation(); navigate(`/ideas/${latestIdea.id}`); }}>查看详情 →</button>
                  </div>
                )}
              </div>
            ) : null}
          </div>
        </div>

        {/* Marquee */}
        <div className="marquee">
          <span>只发亲测有效的 ✦ 资料全部免费领 ✦ 拒绝画饼和套壳 ✦ 说人话不吹牛 ✦ 只发亲测有效的 ✦ 资料全部免费领 ✦ 拒绝画饼和套壳 ✦ 说人话不吹牛</span>
        </div>

        {/* EXP-001 热点速递（空则隐藏） */}
        {hotList.length > 0 && (
          <div className="sec">
            <SecHead no="EXP-001 · 热点速递" t="最近值得跟的 AI 话题" d="自动采集选题 · 人工改写观点与最小实验" link="全部热点" linkTo="/hot" />
            <div className="grid4">
              {hotList.map((c) => (
                <div key={c.id} className="card click topline" onClick={() => navigate(`/hot/${c.id}`)}>
                  <div className="row">
                    {c.heat !== undefined && <Badge text={`热度 ${c.heat}`} cls="hot" />}
                    <Badge text={c.cat} cls="ghost" />
                  </div>
                  <h3 style={{ fontSize: 14, fontWeight: 800, margin: '9px 0 6px', lineHeight: 1.45 }}>{c.title}</h3>
                  <p className="small muted">{c.desc}</p>
                  <div className="num" style={{ marginTop: 9 }}>{c.date ? `${c.date} · ` : ''}{c.src || ''}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* EXP-002 痛点导航 */}
        <div className="sec">
          <SecHead no="EXP-002 · 痛点导航" t="你卡在哪一步？" d="四个入口，直接对号入座" />
          <div className="grid4">
            {([
              ['不知道 AI 能干嘛？', '按身份和任务找能抄的场景', '/ideas'],
              ['工具太多不会选？', '亲测在用的才放进来', '/resources'],
              ['热点太多跟不上？', '说人话的每周盘点', '/hot'],
              ['想用 AI 搞点副业？', '明码标价，不画饼', '/services'],
            ] as [string, string, string][]).map((x, i) => (
              <div key={i} className="card click paincard" onClick={() => navigate(x[2])}>
                <div className="num">0{i + 1}</div>
                <div className="q">{x[0]}</div>
                <p className="small muted">{x[1]}</p>
                <div className="mono small" style={{ color: 'var(--lab-deep)', marginTop: 10 }}>进入模块 →</div>
              </div>
            ))}
          </div>
        </div>

        {/* EXP-003 灵感墙（空则隐藏） */}
        {ideas.length > 0 && (
          <div className="sec">
            <SecHead no="EXP-003 · 灵感墙" t="能直接抄作业的场景" d="步骤 + 提示词 + 效果，缺一不发" link="全部灵感" linkTo="/ideas" />
            <div className="grid3">
              {ideas.slice(0, 3).map((c) => (
                <div key={c.id} className="card click" onClick={() => navigate(`/ideas/${c.id}`)}>
                  <Badge text={c.cat} cls="warm" /> {c.badge && <Badge text={c.badge} cls={c.badgeCls} />}
                  <h3 style={{ fontSize: 14.5, fontWeight: 800, margin: '9px 0 6px' }}>{c.title}</h3>
                  <p className="small muted">{c.desc}</p>
                  {c.effect && <div className="eff">{c.effect}</div>}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* EXP-004 资料精选（空则隐藏） */}
        {resources.length > 0 && (
          <div className="sec">
            <SecHead no="EXP-004 · 资料精选" t="打破信息差" d="开源 / Skills 自动采集，提示词与工具站人工核验" link="去资料库" linkTo="/resources" />
            <div className="grid4">
              {resources.slice(0, 4).map((c) => (
                <div key={c.id} className="card click" onClick={() => navigate(`/resources/${c.id}`)}>
                  <Badge text={c.cat} cls="ghost" />
                  <h3 style={{ fontSize: 13.5, fontWeight: 800, margin: '9px 0 5px' }}>{c.title}</h3>
                  <p className="small muted">{c.desc}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* EXP-005 大引流区 */}
        <div className="sec">
          <SecHead no="EXP-005 · 大引流区" t="有问题？直接问" d="免费答疑 + 私域双群，无手册口令机制" />
          <LeadCommunity />
        </div>
      </div>
      <SiteFooter />
    </>
  );
}
