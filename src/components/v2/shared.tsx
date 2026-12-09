/**
 * v2 共享组件层 —— 一比一复刻 docs/v2-prototype.html 渲染函数
 * siteNav / footer / badge / copyBlock / leadCommunity / dataNote / showWx / toast
 */
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { CardItem } from '@/data/demo';
import { apiPublic } from '@/lib/api';

/* ============================== Toast ============================== */
const ToastCtx = createContext<(msg: string) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [msg, setMsg] = useState('');
  const [on, setOn] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toast = useCallback((m: string) => {
    setMsg(m);
    setOn(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setOn(false), 1900);
  }, []);
  return (
    <ToastCtx.Provider value={toast}>
      {children}
      <div className={`toast${on ? ' on' : ''}`}>{msg}</div>
    </ToastCtx.Provider>
  );
}

/* ============================== 微信弹窗 ============================== */
type WxScene = 'qa' | 'group-res' | 'group-chat' | 'follow';
const WX_CONF: Record<string, [string, string]> = {
  qa: ['免费答疑咨询', '答疑 · 有个问题想问'],
  'group-res': ['进前沿资料分享群', '来自网站 · 想进『前沿资料分享群』'],
  'group-chat': ['进 AI 交流群', '来自网站 · 想进『AI 交流群』'],
  follow: ['关注公众号', '关注后每周收到更新'],
};
const WECHAT_ID = 'awei_ai_lab';

const WxModalCtx = createContext<(scene?: WxScene) => void>(() => {});
export const useWxModal = () => useContext(WxModalCtx);

export function WxModalProvider({ children }: { children: React.ReactNode }) {
  const [scene, setScene] = useState<WxScene | null>(null);
  const toast = useToast();
  const open = useCallback((s: WxScene = 'qa') => setScene(s), []);
  const close = useCallback(() => setScene(null), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [close]);

  const copy = (text: string) => {
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).catch(() => {});
    toast('已复制到剪贴板');
  };

  const conf = (scene && WX_CONF[scene]) || ['加微信', ''];
  return (
    <WxModalCtx.Provider value={open}>
      {children}
      {scene && (
        <div className="modal-root" onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
          <div className="modal">
            <h3>{conf[0]}</h3>
            <div className="sub">加微信自动带上备注场景，不用回退改口</div>
            <div style={{ display: 'flex', gap: 14, alignItems: 'center', margin: '12px 0' }}>
              <div className="qr">个人微信<br />二维码</div>
              <div>
                <div className="num">WECHAT ID</div>
                <b className="mono">{WECHAT_ID}</b>
                <div className="small muted" style={{ marginTop: 6 }}>点击复制微信号</div>
                <button className="btn line sm" style={{ marginTop: 8 }} onClick={() => copy(WECHAT_ID)}>复制</button>
              </div>
            </div>
            <div className="small muted" style={{ marginBottom: 7 }}>备注场景（点击切换文案）</div>
            <div className="chips" style={{ margin: '0 0 12px' }}>
              {([['qa', '答疑'], ['group-res', '资料群'], ['group-chat', '交流群']] as [WxScene, string][]).map(([k, label]) => (
                <button key={k} className={`chip${scene === k ? ' on' : ''}`} onClick={() => setScene(k)}>{label}</button>
              ))}
            </div>
            <div className="note-box small">当前备注：{conf[1]}</div>
            <button className="btn dark" style={{ width: '100%', justifyContent: 'center', marginTop: 14 }} onClick={close}>关闭</button>
          </div>
        </div>
      )}
    </WxModalCtx.Provider>
  );
}

/* ============================== 复制块 ============================== */
export function CopyBlock({ title, text }: { title: string; text: string }) {
  const toast = useToast();
  const [copied, setCopied] = useState(false);
  const doCopy = () => {
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
    toast('已复制到剪贴板');
  };
  return (
    <div className="copy-block">
      <div className="copy-head">
        <span>● {title}</span>
        <button className="copy-btn" onClick={doCopy}>{copied ? '已复制 ✓' : '点击复制'}</button>
      </div>
      <div className="copy-body">{text}</div>
    </div>
  );
}

/* ============================== Badge / SecHead 等 ============================== */
export function Badge({ text, cls }: { text: string; cls?: string }) {
  return <span className={`badge ${cls || ''}`}>{text}</span>;
}

export function SecHead({ no, t, d, link, linkTo }: { no: string; t: string; d?: string; link?: string; linkTo?: string }) {
  return (
    <div className="sec-head">
      <div>
        <div className="num">{no}</div>
        <div className="t">{t}</div>
        {d && <div className="d">{d}</div>}
      </div>
      {link && linkTo && <Link className="btn ghost sm" to={linkTo}>{link} →</Link>}
    </div>
  );
}

export function EmptyBox({ onReset, text }: { onReset?: () => void; text?: string }) {
  return (
    <div className="empty-box">
      <div className="num">EMPTY-01</div>
      <p style={{ margin: '8px 0 12px' }}>{text || '换个关键词试试，或者清掉筛选条件'}</p>
      {onReset && <button className="btn line sm" onClick={onReset}>清除筛选</button>}
    </div>
  );
}

/* ============================== 引流区 ============================== */
export function LeadCommunity() {
  const openWx = useWxModal();
  return (
    <div className="leadzone">
      <div>
        <div className="num">LEAD · 免费答疑 + 私域双群</div>
        <h3 style={{ fontSize: 22, fontWeight: 900, margin: '6px 0 8px' }}>有问题直接问，别自己憋着</h3>
        <div className="checkline"><i>✓</i> 免费 AI 答疑，不推销</div>
        <div className="checkline"><i>✓</i> 资料包进群领，无口令无套路</div>
        <div className="checkline"><i>✓</i> 每周整理的工具 / 提示词第一时间发群里</div>
        <div style={{ marginTop: 14, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn primary sm" onClick={() => openWx('qa')}>免费答疑</button>
          <button className="btn line sm" onClick={() => openWx('group-res')}>进资料群</button>
          <button className="btn line sm" onClick={() => openWx('group-chat')}>进交流群</button>
        </div>
      </div>
      <div style={{ display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap' }}>
        <div className="qr">个人微信<br />二维码</div>
        <div className="small muted">场景 chips 自动改备注<br />qa / group-res / group-chat</div>
      </div>
    </div>
  );
}

/* ============================== 导航 ============================== */
const NAV_ITEMS: [string, string][] = [
  ['/', '首页'],
  ['/products', '产品'],
  ['/hot', 'AI热点'],
  ['/ideas', '灵感库'],
  ['/resources', '资料库'],
  ['/media', '内容矩阵'],
  ['/services', '服务'],
  ['/about', '关于'],
];

export function SiteNav({ active }: { active: string }) {
  const openWx = useWxModal();
  return (
    <div id="site-nav">
      <div className="wrap in">
        <Link className="logo" to="/">阿维 <em>·</em> AI实验室</Link>
        <nav>
          {NAV_ITEMS.map(([to, label]) => (
            <Link key={to} to={to} className={active === to ? 'on' : ''}>{label}</Link>
          ))}
        </nav>
        <button className="btn primary sm" onClick={() => openWx('qa')}>咨询</button>
      </div>
    </div>
  );
}

/* ============================== Footer ============================== */
export function SiteFooter() {
  const openWx = useWxModal();
  return (
    <footer>
      <div className="wrap">
        <div className="cols">
          <div>
            <h5>阿维 · AI实验室</h5>
            <p className="small muted">教普通人把 AI 真正用起来。<br />只发亲测有效的，资料全部免费领。</p>
          </div>
          <div>
            <h5>站内导航</h5>
            <Link to="/ideas">灵感库</Link>
            <Link to="/resources">资料库</Link>
            <Link to="/hot">AI 热点</Link>
            <Link to="/media">内容矩阵</Link>
          </div>
          <div>
            <h5>全平台</h5>
            <a>公众号 · 阿维AI实验室</a>
            <a>B站 / 抖音 / 小红书</a>
            <a>GitHub / 个人博客</a>
          </div>
          <div>
            <h5>免费答疑 · 进群</h5>
            <p className="small muted">加微信备注场景，一对一答疑不收费。</p>
            <button className="btn line sm" onClick={() => openWx('group-res')}>加微信进资料群</button>
          </div>
        </div>
        <div className="copy">© 阿维 · AI实验室 · 只发亲测有效的真实内容</div>
      </div>
    </footer>
  );
}

/* ============================== 数据钩子 ============================== */
type BoardKind = 'products' | 'hotspots' | 'ideas' | 'resources' | 'media' | 'services';

const KIND_API: Record<BoardKind, string | null> = {
  products: '/api/portfolio',
  hotspots: '/api/hotspots',
  ideas: '/api/ideas',
  resources: '/api/resources',
  media: '/api/articles',
  services: '/api/services',
};

function toCard(raw: Record<string, any>): CardItem | null {
  // 兼容三种真实 schema：portfolio（name/tagline/demoUrl/repo/techStack）、
  // ingest 管道契约（title/excerpt/why）、旧 manual 数据（name/description/price）
  if (!raw) return null;
  const title = raw.title || raw.name;
  if (!title) return null;
  // 只挡真正的草稿态；portfolio 用的是「已上线 / 已完成」这类中文状态，不能当 draft 丢掉
  const st = typeof raw.status === 'string' ? raw.status.toLowerCase() : '';
  if (raw.status && (st === 'draft' || st === 'pending' || st === '草稿' || st === '待审')) return null;
  const demoUrl = typeof raw.demoUrl === 'string' && raw.demoUrl ? raw.demoUrl : undefined;
  const repo = typeof raw.repo === 'string' && raw.repo ? raw.repo : undefined;
  const manual = raw.source === 'manual' || !raw.source;
  const tech = Array.isArray(raw.techStack) ? raw.techStack.slice(0, 3).join(' / ') : '';
  const isProduct = !!(demoUrl || repo);
  return {
    id: String(raw.id || raw.slug || title),
    url: demoUrl || (typeof raw.url === 'string' ? raw.url : undefined),
    prompt: typeof raw.prompt === 'string' ? raw.prompt : undefined,
    cat: raw.cat || raw.type || (isProduct ? '自研产品' : raw.category || (manual ? '人工录入' : '自动采集')),
    title: String(title),
    desc: raw.tagline || raw.excerpt || raw.description || raw.desc || raw.why || '',
    badge: raw.badge || (demoUrl ? '在线Demo' : repo ? '开源项目' : manual ? '人工录入' : '自动采集'),
    badgeCls: isProduct || manual ? 'warm' : 'new',
    src: raw.sourceName || (repo ? 'GitHub' : raw.source) || undefined,
    date: typeof raw.publishedAt === 'string' && raw.publishedAt.length >= 10 ? raw.publishedAt.slice(5, 10) : undefined,
    effect: raw.why || raw.effect || raw.price || tech || '',
    sample: false,
    demo: !!demoUrl,
    featured: !!raw.featured,
    cover: (typeof raw.coverImage === 'string' && raw.coverImage)
      || (typeof raw.cover === 'string' && raw.cover)
      || (typeof raw.image === 'string' && raw.image)
      || undefined,
    heat: typeof raw.heat === 'number' ? raw.heat : undefined,
  };
}

/**
 * 看板数据钩子：只渲染真实集合数据（status=published）。
 * 集合为空或请求失败 → 返回空数组，页面显示空态；绝不回退演示占位数据。
 * media 集合聚合 articles + videos。
 */
export function useCards(kind: BoardKind): CardItem[] {
  const [cards, setCards] = useState<CardItem[]>([]);
  useEffect(() => {
    let alive = true;
    const eps = kind === 'media' ? ['/api/articles', '/api/videos'] : KIND_API[kind] ? [KIND_API[kind]!] : [];
    if (!eps.length) return;
    Promise.all(
      eps.map((ep) => apiPublic<any[]>(ep).catch(() => null)),
    ).then((results) => {
      if (!alive) return;
      const mapped: CardItem[] = [];
      for (const r of results) {
        if (!Array.isArray(r)) continue; // 失败的端点跳过，不造假数据
        for (const it of r) {
          const c = toCard(it);
          if (c) mapped.push(c);
        }
      }
      // 产品板块只上前台「点开就能用」的：必须有在线部署地址
      setCards(kind === 'products' ? mapped.filter((c) => c.demo) : mapped);
    });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind]);
  return cards;
}
