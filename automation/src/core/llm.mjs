// 可选 LLM 加工：摘要 / why / 标签 / 热度评分
// 无 Key 时 enrich() 返回 null，调用方用「原文摘要 + 信号启发式」兜底（绝不编造）

import { env } from '../config/env.mjs';
import { log } from './logger.mjs';
import { httpGetJson } from './http.mjs';

const PROMPT = `你是「阿维AI实验室」的内容编辑，人设：说人话、不吹牛、给结论。
对下面这条 AI 内容，输出 JSON：
{
  "summary": "≤40字，一句话说清它是什么",
  "why": "≤60字，为什么值得关注，说人话，不要营销腔",
  "tags": ["2-4个中文标签"],
  "heat": 1-4 的整数（4最热）
}
只输出 JSON，不要解释。

标题：{{title}}
来源：{{source}}
摘要/正文片段：{{excerpt}}`;

function buildMessages(item) {
  const text = PROMPT.replace('{{title}}', item.title || '')
    .replace('{{source}}', item.sourceName || '')
    .replace('{{excerpt}}', (item.excerpt || item.summary || '').slice(0, 800));
  return [{ role: 'user', content: text }];
}

/**
 * 批量加工。返回 Array<{summary,why,tags,heat}> 或 null（无 Key / 失败）
 */
export async function enrichBatch(kind, items) {
  if (!env.LLM_API_KEY || !env.LLM_BASE_URL) {
    log.debug('llm', '无 LLM 凭据，跳过加工，走兜底');
    return null;
  }
  const results = [];
  for (const it of items) {
    try {
      const data = await httpGetJson(`${env.LLM_BASE_URL.replace(/\/$/, '')}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${env.LLM_API_KEY}`,
        },
        body: JSON.stringify({
          model: env.LLM_MODEL || 'gpt-4o-mini',
          messages: buildMessages(it),
          temperature: 0.3,
          response_format: { type: 'json_object' },
        }),
        as: 'json',
        timeout: 20000,
      });
      const content = data?.choices?.[0]?.message?.content || '{}';
      const parsed = JSON.parse(content);
      results.push({
        summary: parsed.summary || it.excerpt?.slice(0, 40) || '',
        why: parsed.why || '',
        tags: Array.isArray(parsed.tags) ? parsed.tags : [],
        heat: Number(parsed.heat) || 2,
      });
    } catch (e) {
      log.warn('llm', `加工失败(${it.title?.slice(0, 20)}): ${e.message}`);
      results.push(null);
    }
  }
  return results;
}
