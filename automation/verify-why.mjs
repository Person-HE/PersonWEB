// 验证：各源 mapEntry 后 why 字段是否由真实信号派生（非空、非编造）
import douyin from './src/adapters/ideas/douyin-hotsearch.mjs';
import bilibili from './src/adapters/ideas/bilibili-search.mjs';
import showHn from './src/adapters/ideas/show-hn.mjs';
import * as ideas from './src/pipelines/ideas.mjs';

async function check(name, adapter) {
  try {
    const raw = await adapter.collect({ env: {}, cfg: {} });
    const mapped = raw.slice(0, 3).map((r) => ideas.mapEntry(r));
    console.log(`\n===== ${name}（原始 ${raw.length} 条，取前 3）=====`);
    for (const m of mapped) {
      console.log(`· 标题: ${m.title}`);
      console.log(`  来源: ${m.sourceName} | heat: ${m.heat}`);
      console.log(`  why : ${m.why}`);
      console.log(`  why非空: ${m.why && m.why.length > 0}`);
    }
  } catch (e) {
    console.log(`\n===== ${name} 失败: ${e.message} =====`);
  }
}

await check('抖音热搜', douyin);
await check('B站', bilibili);
await check('Show HN', showHn);
