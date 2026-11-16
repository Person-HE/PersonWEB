import { createHash } from 'node:crypto';

// 指纹 = sha1(source :: externalId)
// 用于跨运行 / 跨源去重（对应线上 KV 的 sys:seen:{collection}）
export function fingerprint(source, externalId) {
  const s = String(source || '?');
  const e = String(externalId ?? '');
  return createHash('sha1').update(`${s}::${e}`).digest('hex');
}
