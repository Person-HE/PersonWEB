/**
 * 前台 · 详情页 —— 只渲染真实条目字段（excerpt / why / url / 来源 / 日期）。
 * 没有的内容（提示词、效果量化、观点正文）显式标注「待人工补齐」，不编造。
 * 条目不存在或未发布 → 空态。
 */
import { useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Badge, CopyBlock, EmptyBox, LeadCommunity, SiteFooter, SiteNav, useCards, useWxModal,
} from '@/components/v2/shared';

type BoardKind = 'products' | 'hotspots' | 'ideas' | 'resources' | 'media';

const NAV_KEY: Record<BoardKind, string> = {
  products: '/products',
  hotspots: '/hot',
  ideas: '/ideas',
  resources: '/resources',
  media: '/media',
};

export default function DetailPage({ kind }: { kind: BoardKind }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const openWx = useWxModal();
  const cards = useCards(kind);
  const card = useMemo(() => (id ? cards.find((c) => c.id === id) : undefined), [cards, id]);

  if (cards.length && !card) {
    return (
      <>
        <SiteNav active={NAV_KEY[kind]} />
        <div className="wrap">
          <div className="sec">
            <EmptyBox text="条目不存在或未发布 · 前台只展示已审核发布的真实内容" />
            <button className="btn line sm" style={{ marginTop: 14 }} onClick={() => navigate(NAV_KEY[kind])}>← 返回列表</button>
          </div>
        </div>
        <SiteFooter />
      </>
    );
  }
  if (!card) return null;
  const back = NAV_KEY[kind];
  const promptText = card.prompt;
  const hasEffect = !!card.effect;

  let body: React.ReactNode;
  if (kind === 'ideas') {
    body = (
      <>
        {hasEffect && (
          <div className="note-box"><b>为什么值得做</b><br /><span className="small">{card.effect}</span></div>
        )}
        <div className="md" style={{ marginTop: 14 }}><h2>场景说明</h2><p>{card.desc || '（描述待人工补齐）'}</p></div>
        <div className="gapbox" style={{ marginTop: 6 }}><b>硬闸口</b>：分步做法、完整提示词、效果量化需本人跑通验证后由人工补齐，未补齐不发布完整版。</div>
        {promptText ? (
          <CopyBlock title="完整提示词 · 点击复制" text={promptText} />
        ) : (
          <div className="term-box" style={{ marginTop: 14 }}><b>提示词</b> · 待人工跑通验证后补齐（不提供未经验证的提示词）</div>
        )}
      </>
    );
  } else if (kind === 'hotspots') {
    body = (
      <>
        {hasEffect && (
          <div className="note-box"><b>为什么值得关注</b><br /><span className="small">{card.effect}</span></div>
        )}
        <div className="md" style={{ marginTop: 14 }}><h2>内容摘要</h2><p>{card.desc || '（摘要待人工补齐）'}</p></div>
        <div className="gapbox" style={{ marginTop: 6 }}><b>人工闸口</b>：观点正文与最小实验由人工改写补齐；自动采集只提供选题与事实骨架，不冒充亲测。</div>
      </>
    );
  } else if (kind === 'resources') {
    body = (
      <>
        {hasEffect && (
          <div className="note-box"><b>收录理由</b><br /><span className="small">{card.effect}</span></div>
        )}
        <div className="md" style={{ marginTop: 14 }}><h2>是什么</h2><p>{card.desc || '（描述待人工补齐）'}</p></div>
        {card.url && (
          <div className="action-box">
            <div><b>直达链接</b><div className="small muted">自动采集自 {card.src || 'GitHub'}，可用性以人工核验为准</div></div>
            <a className="btn primary sm" href={card.url} target="_blank" rel="noreferrer">查看原地址 ↗</a>
          </div>
        )}
        <div className="gapbox" style={{ marginTop: 6 }}><b>待人工核验</b>：国内可用性 · 维护状态 · 亲测理由 —— 核验通过后更新卡片标注。</div>
        <div className="action-box">
          <div><b>进群领取资料包</b><div className="small muted">资料全部免费，无口令无套路</div></div>
          <button className="btn primary sm" onClick={() => openWx('group-res')}>进群领取</button>
        </div>
      </>
    );
  } else if (kind === 'products') {
    body = (
      <>
        {card.cover
          ? <img className="thumb-img" src={card.cover} alt={card.title}
              style={{ width: '100%', aspectRatio: '16/8', height: 'auto', objectFit: 'cover', objectPosition: 'top center', borderRadius: 12 }} />
          : <div className="thumb" style={{ aspectRatio: '16/8' }}>{card.cat} · 截图待补</div>}
        <div className="md" style={{ marginTop: 14 }}><h2>产品说明</h2><p>{card.desc || '（描述待人工补齐）'}</p></div>
        {card.url && (
          <div className="action-box">
            <div><b>在线地址</b><div className="small muted">可直接访问</div></div>
            <a className="btn primary sm" href={card.url} target="_blank" rel="noreferrer">立即打开 ↗</a>
          </div>
        )}
      </>
    );
  } else {
    body = (
      <>
        <div className="md" style={{ marginTop: 14 }}><h2>内容摘要</h2><p>{card.desc || '（摘要待人工补齐）'}</p></div>
        {card.url && (
          <div className="action-box">
            <div><b>原文入口</b><div className="small muted">{card.src || '原平台'}</div></div>
            <a className="btn primary sm" href={card.url} target="_blank" rel="noreferrer">去原平台 ↗</a>
          </div>
        )}
        <div className="gapbox" style={{ marginTop: 6 }}><b>桥页说明</b>：公众号文章桥页正文由人工维护；桥不可用时手动录入 3 字段。</div>
      </>
    );
  }

  return (
    <>
      <SiteNav active={back} />
      <div className="wrap">
        <div className="detail">
          <div className="crumb">
            <b style={{ cursor: 'pointer' }} onClick={() => navigate(back)}>← 返回列表</b> · {card.id}
          </div>
          <div className="row">
            <Badge text={card.cat} cls="ghost" />
            {card.badge && <Badge text={card.badge} cls={card.badgeCls} />}
          </div>
          <h1>{card.title}</h1>
          <div className="metric-strip">
            <div className="m"><div className="v" style={{ fontSize: 13 }}>{card.src || '—'}</div><div className="small muted">来源</div></div>
            <div className="m"><div className="v" style={{ fontSize: 13 }}>{card.date || '—'}</div><div className="small muted">发布时间</div></div>
            <div className="m"><div className="v" style={{ fontSize: 13 }}>{card.badge || '—'}</div><div className="small muted">状态</div></div>
          </div>
          {body}
          <div className="sec" style={{ padding: '28px 0' }}><LeadCommunity /></div>
        </div>
      </div>
      <SiteFooter />
    </>
  );
}
