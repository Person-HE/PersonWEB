import { httpGetJson, httpGetText, pace } from '../../core/http.mjs';
import { parseFrontmatter } from '../../core/parse.mjs';
import { log } from '../../core/logger.mjs';
import { defineAdapter } from '../types.mjs';

// Anthropic 官方 skills 仓库：git/trees 列 SKILL.md → raw 拉取 → 解析 frontmatter
export default defineAdapter('anthropic-skills', async (ctx) => {
  const headers = {};
  if (ctx.env?.GH_TOKEN) headers.Authorization = `Bearer ${ctx.env.GH_TOKEN}`;
  let tree;
  try {
    const treeUrl = 'https://api.github.com/repos/anthropics/skills/git/trees/main?recursive=1';
    tree = await httpGetJson(treeUrl, { timeout: 15000, headers });
  } catch (e) {
    log.warn('anthropic-skills', `trees 失败: ${e.message}`);
    return [];
  }
  const paths = (tree?.tree || []).map((t) => t.path).filter((p) => /SKILL\.md$/i.test(p));
  const out = [];
  for (const p of paths.slice(0, 40)) {
    try {
      const raw = await httpGetText(
        `https://raw.githubusercontent.com/anthropics/skills/main/${p}`,
        { timeout: 15000 },
      );
      const { data: fm } = parseFrontmatter(raw);
      const dir = p.replace(/\/SKILL\.md$/i, '').replace(/^skills\//, '');
      const name = fm.name || dir;
      out.push({
        externalId: `anthropic-skill:${dir}`,
        title: name,
        url: `https://github.com/anthropics/skills/tree/main/${dir}`,
        publishedAt: undefined,
        excerpt: fm.description || '',
        extra: { repo: 'anthropics/skills', path: p, sourceName: 'Anthropic Skills' },
      });
      await pace(300);
    } catch (e) {
      log.warn('anthropic-skills', `${p} 失败: ${e.message}`);
    }
  }
  return out;
});
