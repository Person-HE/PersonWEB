/**
 * 前台 · 服务列表 + 服务详情 + 关于 —— 一比一复刻原型 renderServices / renderAbout / 服务详情模板
 */
import { useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Badge, EmptyBox, LeadCommunity, SecHead, SiteFooter, SiteNav, useCards, useWxModal } from '@/components/v2/shared';

export function ServicesPage() {
  const openWx = useWxModal();
  const navigate = useNavigate();
  const services = useCards('services');
  return (
    <>
      <SiteNav active="/services" />
      <div className="wrap">
        <div className="sec">
          <SecHead no="SERVICE" t="不想自己折腾？我来帮你" d="明码标价，微信直达" />
          <div className="grid3">
            {services.map((c) => (
              <div key={c.id} className="card click" onClick={() => navigate(`/services/${c.id}`)}>
                <div className="num">{c.id}</div>
                {c.cat && <Badge text={c.cat} cls="warm" />}
                <h3 style={{ fontSize: 16, fontWeight: 900, margin: '10px 0 6px' }}>{c.title}</h3>
                <p className="small muted">{c.desc}</p>
                <div className="eff" style={{ color: 'var(--flare)', fontFamily: 'var(--mono)', fontSize: 12, marginTop: 10 }}>{c.effect}</div>
                <button className="btn dark sm" style={{ marginTop: 12 }} onClick={(e) => { e.stopPropagation(); openWx('qa'); }}>微信咨询</button>
              </div>
            ))}
          </div>
          <div className="term-box" style={{ marginTop: 20 }}><b>信任条</b> · 验收不通过不收尾款 · 全程透明报价（人工维护）</div>
          <div style={{ marginTop: 28 }}><LeadCommunity /></div>
        </div>
      </div>
      <SiteFooter />
    </>
  );
}

export function ServiceDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const services = useCards('services');
  const card = useMemo(() => (id ? services.find((c) => c.id === id) : undefined), [services, id]);

  if (services.length && !card) {
    return (
      <>
        <SiteNav active="/services" />
        <div className="wrap">
          <div className="sec">
            <EmptyBox text="服务不存在或未发布" />
            <button className="btn line sm" style={{ marginTop: 14 }} onClick={() => navigate('/services')}>← 返回服务列表</button>
          </div>
        </div>
        <SiteFooter />
      </>
    );
  }
  if (!card) return null;

  return (
    <>
      <SiteNav active="/services" />
      <div className="wrap">
        <div className="detail">
          <div className="crumb">
            <b style={{ cursor: 'pointer' }} onClick={() => navigate('/services')}>← 返回服务列表</b> · {card.id}
          </div>
          <h1>{card.title}</h1>
          <p className="muted">{card.desc}</p>
          {card.effect && <div className="note-box" style={{ marginTop: 12 }}><b>交付说明</b><br /><span className="small">{card.effect}</span></div>}
          <div className="gapbox" style={{ marginTop: 12 }}><b>定价与交付承诺</b> · 由人工维护；报价、流程、保障均人工确认后填写，不自动生成。</div>
          <div style={{ marginTop: 16 }}>
            <details className="faq"><summary>交付周期多久？</summary><p>按服务类型与档位不同，微信沟通确认。</p></details>
            <details className="faq"><summary>不满意能改吗？</summary><p>验收不通过不收尾款（人工承诺，非自动生成）。</p></details>
          </div>
          <div className="sec" style={{ padding: '28px 0' }}><LeadCommunity /></div>
        </div>
      </div>
      <SiteFooter />
    </>
  );
}

export function AboutPage() {
  return (
    <>
      <SiteNav active="/about" />
      <div className="wrap">
        <div className="sec">
          <SecHead no="ABOUT" t="关于阿维" d="AI 实践者 · 全栈开发者 · 大三" />
          <div className="grid2">
            <div className="card">
              <div className="thumb" style={{ aspectRatio: '1/1', maxWidth: 180 }}>头像 · 待上传</div>
              <h2 style={{ fontSize: 24, fontWeight: 900 }}>阿维</h2>
              <p className="muted">教普通人把 AI 真正用起来</p>
              <div className="num" style={{ marginTop: 10 }}>Person JSON-LD · sameAs = 全平台链接</div>
            </div>
            <div>
              <div className="card" style={{ marginBottom: 13 }}>
                <b>我在做什么</b>
                <p className="small muted">AI 提效场景 / AI 热点解读 / 提示词与工具 / AI 副业路径</p>
              </div>
              <div className="card" style={{ marginBottom: 13 }}>
                <b>为什么可以听我的</b>
                <p className="small muted">只发亲测有效的、资料全部免费领、拒绝画饼和套壳。承认还在学，不吹牛。</p>
              </div>
              <div className="card">
                <b>成长时间线</b>
                <p className="small muted">timeline 由后台 arrayOfObjects 维护</p>
              </div>
            </div>
          </div>
          <div className="sec-head" style={{ marginTop: 30 }}>
            <div>
              <div className="num">SOCIALS</div>
              <div className="t" style={{ fontSize: 19 }}>全平台矩阵</div>
            </div>
          </div>
          <div className="grid4">
            {['公众号', '抖音', '小红书', '快手', 'B站', 'GitHub', '博客', '微信群'].map((x) => (
              <div key={x} className="plat">
                <div className="ico">{x.slice(0, 1)}</div>
                <div>
                  <b style={{ fontSize: 12.5 }}>{x}</b>
                  <div className="small muted">阿维AI实验室</div>
                </div>
              </div>
            ))}
          </div>
          <div style={{ marginTop: 30 }}><LeadCommunity /></div>
        </div>
      </div>
      <SiteFooter />
    </>
  );
}
