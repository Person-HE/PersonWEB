// 零依赖解析：RSS/Atom 订阅源 + YAML frontmatter + XML 实体解码

export function decodeEntities(str = '') {
  return String(str)
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
    // 去除残留 HTML 标签（摘要里经常夹带）
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function pick(block, tag) {
  const m = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, 'i'));
  if (m) return decodeEntities(m[1]);
  // Atom 自闭合 <link href="..."/>
  const self = block.match(new RegExp(`<${tag}[^>]*href="([^"]+)"[^>]*/?>`, 'i'));
  if (self) return self[1];
  return '';
}

function pickAttr(block, tag, attr) {
  const m = block.match(new RegExp(`<${tag}[^>]*\\b${attr}="([^"]+)"[^>]*/?>`, 'i'));
  return m ? m[1] : '';
}

/**
 * 解析 RSS(<item>) 或 Atom(<entry>) 为统一结构
 * @returns {Array<{title,link,pubDate,description,guid}>}
 */
export function parseFeed(xml = '') {
  if (!xml) return [];
  const out = [];
  const blocks = xml.match(/<(item|entry)[\s\S]*?<\/\1>/gi) || [];
  for (const b of blocks) {
    const title = pick(b, 'title');
    let link = pick(b, 'link') || pickAttr(b, 'link', 'href');
    const pubDate =
      pick(b, 'pubDate') || pick(b, 'published') || pick(b, 'updated') || pick(b, 'dc:date');
    const description =
      pick(b, 'description') ||
      pick(b, 'summary') ||
      pick(b, 'content') ||
      pick(b, 'content:encoded') ||
      pick(b, 'encoded');
    const id = pick(b, 'id');
    const guid = pick(b, 'guid') || id || link;
    if (!title) continue;
    out.push({ title, link, pubDate, description, guid, id });
  }
  return out;
}

/**
 * 解析 YAML frontmatter（--- ... ---）+ 正文
 * 仅支持简单标量（key: value）、单引号/双引号字符串、列表项 "- item"
 */
export function parseFrontmatter(text = '') {
  const m = text.match(/^---\s*\n([\s\S]*?)\n---\s*\n?([\s\S]*)$/);
  if (!m) return { data: {}, content: text.trim() };
  const fm = m[1];
  const content = m[2].trim();
  const data = {};
  const lines = fm.split('\n');
  let curKey = null;
  for (const raw of lines) {
    if (!raw.trim() || raw.trim().startsWith('#')) continue;
    const listMatch = raw.match(/^\s*-\s+(.*)$/);
    if (listMatch && curKey) {
      (data[curKey] = data[curKey] || []).push(listMatch[1].trim().replace(/^["']|["']$/g, ''));
      continue;
    }
    const kv = raw.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (kv) {
      curKey = kv[1];
      let v = kv[2].trim();
      if (v === '') {
        data[curKey] = [];
      } else {
        data[curKey] = v.replace(/^["']|["']$/g, '');
      }
    }
  }
  return { data, content };
}

// 从 bilibili arcurl 之类的链接里抠 BV 号
export function extractBv(str = '') {
  const m = String(str).match(/BV[0-9A-Za-z]+/);
  return m ? m[0] : '';
}
