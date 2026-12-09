/**
 * 前台 · 实验看板（产品/热点/灵感/资料/内容矩阵共用骨架）
 * —— 一比一复刻原型 renderBoard + renderCards + cardMatches（搜索/chips/瀑布流/空态）
 */
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Badge, EmptyBox, SecHead, SiteFooter, SiteNav, useCards, useWxModal,
} from '@/components/v2/shared';
import { BOARD_CONF, type CardItem } from '@/data/demo';

type BoardKind = 'products' | 'hotspots' | 'ideas' | 'resources' | 'media';

const NAV_KEY: Record<BoardKind, string> = {
  products: '/products',
  hotspots: '/hot',
  ideas: '/ideas',
  resources: '/resources',
  media: '/media',
};

/** 与原型 cardMatches 完全同构 */
function cardMatches(c: CardItem, q: string, chip: string): boolean {
  const qq = q.trim().toLowerCase();
  const hitQ = !qq || (`${c.title} ${c.desc} ${c.cat} ${c.effect}`).toLowerCase().indexOf(qq) > -1;
  let hitC = chip === '全部';
  if (!hitC) {
    hitC =
      c.cat === chip ||
      c.badge === chip ||
      (chip === '实测样本' && c.sample) ||
      (chip === '人工录入' && c.badge === '人工录入') ||
      (chip === 'full' && (c.badge || '').indexOf('full') === 0) ||
      (chip === 'link' && (c.badge || '').indexOf('link') === 0);
  }
  return hitQ && hitC;
}

function Cards({ kind, q, chip, onReset }: { kind: BoardKind; q: string; chip: string; onReset: () => void }) {
  const navigate = useNavigate();
  const cards = useCards(kind);
  const list = cards.filter((c) => cardMatches(c, q, chip));
  const total = cards.length;
  if (!total) return <EmptyBox text="该板块暂无已发布内容，内容经采集 + 人工审核后上线" />;
  return (
    <>
      <div className="masonry">
        {list.map((c) => (
          <div
            key={c.id}
            className={`mcard${c.featured ? ' featured' : ''}`}
            onClick={() => navigate(`${NAV_KEY[kind]}/${c.id}`)}
          >
            <div className="row">
              <span className="num">{c.id}</span>
              <Badge text={c.cat} cls="ghost" />
              {c.badge && <Badge text={c.badge} cls={c.badgeCls} />}
            </div>
            {(kind === 'media' || kind === 'products') && (
              c.cover
                ? <img className="thumb-img" src={c.cover} alt={c.title} loading="lazy" />
                : <div className="thumb">{c.cat} · 封面待补</div>
            )}
            <h3>{c.title}</h3>
            <p>{c.desc}</p>
            <div className="eff">{c.effect}</div>
            {c.src && <div className="num" style={{ marginTop: 8 }}>{c.date} · {c.src}</div>}
          </div>
        ))}
      </div>
    </>
  );
}

export default function BoardPage({ kind }: { kind: BoardKind }) {
  const conf = BOARD_CONF[kind];
  const openWx = useWxModal();
  const [q, setQ] = useState('');
  const [chip, setChip] = useState('全部');
  const cards = useCards(kind);
  const total = cards.length;

  let extra: React.ReactNode = null;
  if (kind === 'media') {
    extra = (
      <>
        <div className="sec-head">
          <div>
            <div className="num">PLATFORM</div>
            <div className="t" style={{ fontSize: 19 }}>平台主页卡区</div>
            <div className="d">收录条数由集合计数，不需外部爬取</div>
          </div>
        </div>
        <div className="grid4">
          {([['公众号', 'official'], ['B站', 'bili'], ['抖音', 'dy'], ['小红书', 'xhs'], ['快手', 'ks'], ['GitHub', 'gh'], ['个人博客', 'blog'], ['双群', 'wechat']] as [string, string][]).map((p) => (
            <div key={p[0]} className="plat">
              <div className="ico">{p[1].slice(0, 2).toUpperCase()}</div>
              <div>
                <b style={{ fontSize: 12.5 }}>{p[0]}</b>
                <div className="small muted">阿维AI实验室</div>
                <div className="num">收录 N 条</div>
              </div>
            </div>
          ))}
        </div>
      </>
    );
  } else if (kind === 'products') {
    extra = <div className="note-box" style={{ marginBottom: 16 }}><b>在线可玩</b> · 标记 featured 的产品置顶展示，点开详情即可试用</div>;
  } else if (kind === 'ideas') {
    extra = <div className="term-box" style={{ marginBottom: 16 }}><b>硬闸口</b>：灵感详情页必须有痛点、分步做法、完整提示词、效果量化。外部源只解决「不缺选题」，跑通验证 100% 靠人工沉淀。</div>;
  } else if (kind === 'hotspots') {
    extra = <div className="data-note">热度说明：仅 Hacker News 提供真实互动量（points / comments）；其余源靠时效 + 分层权重排序，不可宣称全网热度。中文侧热度需人工复核。</div>;
  }

  const reset = () => { setQ(''); setChip('全部'); };

  return (
    <>
      <SiteNav active={NAV_KEY[kind]} />
      <div className="wrap">
        <div className="sec">
          <SecHead no={conf.no} t={conf.title} d={conf.desc} />
          <div className="searchbar">
            <span className="ic">⌕</span>
            <input
              placeholder="输入关键词，实时过滤…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            <span className="cnt">{cards.filter((c) => cardMatches(c, q, chip)).length} / {total} 条</span>
          </div>
          <div className="chips">
            {conf.chips.map((ch) => (
              <button key={ch} className={`chip${chip === ch ? ' on' : ''}`} onClick={() => setChip(ch)}>{ch}</button>
            ))}
          </div>
          {extra}
          <Cards kind={kind} q={q} chip={chip} onReset={reset} />
          <div className="note-box" style={{ marginTop: 26, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <span>{conf.tail}</span>
            {conf.tailAct === 'wx' && <button className="btn dark sm" onClick={() => openWx('group-res')}>加微信 →</button>}
          </div>
        </div>
      </div>
      <SiteFooter />
    </>
  );
}
