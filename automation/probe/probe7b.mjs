import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const __dirname = dirname(fileURLToPath(import.meta.url));
const UA = { 'User-Agent': 'Mozilla/5.0 personweb-probe' };

async function main() {
  const out = {};
  // skills.sh 形态
  const r = await fetch('https://skills.sh/', { headers: UA });
  const html = await r.text();
  out.skillsSh = {
    status: r.status, bytes: html.length,
    nextData: /__NEXT_DATA__|__NUXT__|window\.__/i.test(html),
    apiHits: (html.match(/https?:\/\/[^"'\s]+\/api\/[^"'\s]+/g) || []).slice(0, 5),
    repoHits: (html.match(/github\.com\/[\w.-]+\/[\w.-]+/g) || []).slice(0, 10),
    title: (html.match(/<title>([^<]*)<\/title>/) || [])[1],
  };
  // awesome-mcp-servers README
  const rm = await fetch('https://raw.githubusercontent.com/punkpeye/awesome-mcp-servers/main/README.md', { headers: UA });
  const md = await rm.text();
  out.awesomeMcp = { status: rm.status, bytes: md.length, repoLinks: (md.match(/github\.com\/[\w.-]+\/[\w.-]+/g) || []).slice(0, 12), bulletLines: md.split('\n').filter(l => /^- /.test(l)).length };

  mkdirSync(__dirname, { recursive: true });
  writeFileSync(join(__dirname, 'probe7b-result.json'), JSON.stringify(out, null, 2), 'utf8');
  console.log(JSON.stringify(out, null, 2));
}
main();
