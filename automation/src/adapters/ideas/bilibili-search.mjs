import { httpGetJson } from '../../core/http.mjs';
import { decodeEntities } from '../../core/parse.mjs';
import { log } from '../../core/logger.mjs';
import { defineAdapter } from '../types.mjs';

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 ' +
  '(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
const REFERER = 'https://search.bilibili.com';

// B站 全网关键词视频搜索（无需 wbi/cookie，需带 UA + Referer + Accept:application/json 否则 412）
// 目标：捞「有人用 AI 做出了某个好效果」的创作 demo
export default defineAdapter('bilibili', async (ctx) => {
  const keywords =
    ctx.cfg?.keywords || [
      'AI创作', 'AI绘画', 'AI视频', 'comfyui', 'AI配音', '数字人',
      'suno', '即梦', '可灵', 'AI特效', 'AI换脸',
    ];

  // 预取 buvid3 cookie，提升稳定性（无 cookie 偶发 412）
  let cookie = '';
  try {
    const pre = await fetch('https://www.bilibili.com', { headers: { 'User-Agent': UA } });
    const ck = pre.headers.get('set-cookie') || '';
    const buvid = (ck.match(/buvid3=([^;]+)/) || [])[1] || '';
    if (buvid) cookie = `buvid3=${buvid}`;
  } catch {
    /* 忽略，Accept 头已足够 */
  }

  const seen = new Map();
  for (const kw of keywords) {
    const url = `https://api.bilibili.com/x/web-interface/search/type?keyword=${encodeURIComponent(
      kw,
    )}&search_type=video&page=1`;
    try {
      const data = await httpGetJson(url, {
        timeout: 15000,
        ua: UA,
        referer: REFERER,
        accept: 'application/json',
        ...(cookie ? { headers: { Cookie: cookie } } : {}),
      });
      const list = data?.data?.result || [];
      for (const v of list) {
        const id = biliId(v);
        if (!id || seen.has(id)) continue;
        seen.set(id, {
          externalId: `bilibili:${id}`,
          title: decodeEntities(v.title || ''),
          url: v.bvid ? `https://www.bilibili.com/video/${v.bvid}` : v.arcurl,
          publishedAt: v.senddate
            ? new Date(v.senddate * 1000).toISOString().slice(0, 10)
            : undefined,
          excerpt: `UP主:${v.author || ''} 关键词命中:${kw}`,
          extra: {
            bv: v.bvid || id,
            author: v.author,
            play: v.play,
            like: v.like,
            danmaku: v.danmaku,
            duration: v.duration,
            tag: v.tag,
            keyword: kw,
            sourceName: 'B站',
          },
        });
      }
    } catch (e) {
      log.warn('bilibili', `关键词「${kw}」失败: ${e.message}`);
    }
  }
  return [...seen.values()];
});

// 取 B站视频唯一标识：优先 bvid，否则从 arcurl 抠 BV 或 av 号
function biliId(v) {
  if (v?.bvid) return v.bvid;
  const u = v?.arcurl || '';
  const m = u.match(/BV[0-9A-Za-z]+/) || u.match(/av\d+/) || u.match(/\/video\/(\w+)/);
  return m ? m[0] : '';
}
