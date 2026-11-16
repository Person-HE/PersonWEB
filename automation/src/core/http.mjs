// HTTP 封装：超时 / 重试 / UA / Referer / 限流友好 / curl 兜底
// 零依赖，主路径用 Node 内置 fetch；fetch 失败时用 curl 兜底（两者出口不同，可互抓可达窗口）。
// 专治沙箱 / 部署环境对部分域名的间歇性 egress 屏蔽：网络错一律重试 + 跨出口重试。

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const execFileP = promisify(execFile);

const DEFAULT_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 ' +
  '(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

// 可重试的网络层错误码（间歇性 egress 的典型表现）
const RETRYABLE_CODES = new Set([
  'ENOTFOUND',          // DNS 解析失败（出口偶发）
  'EAI_AGAIN',          // DNS 临时不可用
  'ECONNREFUSED',       // 连接被拒
  'ECONNRESET',         // 连接重置
  'UND_ERR_CONNECT_TIMEOUT',
  'UND_ERR_HEADERS_TIMEOUT',
  'UND_ERR_BODY_TIMEOUT',
  'UND_ERR_SOCKET',
  'UNABLE_TO_VERIFY_LEAF_SIGNATURE',
  'DEPTH_ZERO_SELF_SIGNED_CERT',
  'ERR_TLS_CERT_ALTNAME_INVALID',
  'ETIMEDOUT',
]);

function isRetryable(err) {
  if (!err) return false;
  if (err.name === 'AbortError') return true;          // 超时
  if (err.status === 429) return true;                 // 限流
  if (RETRYABLE_CODES.has(err.code)) return true;
  if (err.cause && RETRYABLE_CODES.has(err.cause.code)) return true;
  // 4xx（非 429）视为「源本身拒绝」，不重试
  if (typeof err.status === 'number' && err.status >= 400 && err.status < 500) return false;
  return false;
}

function buildHeaders(opts) {
  const headers = {
    'User-Agent': opts.ua || DEFAULT_UA,
    Accept: opts.accept || '*/*',
    ...(opts.headers || {}),
  };
  if (opts.referer) headers['Referer'] = opts.referer;
  return headers;
}

async function tryFetch(url, opts, timeout) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const resp = await fetch(url, {
      headers: buildHeaders(opts),
      signal: controller.signal,
      redirect: 'follow',
    });
    const ct = resp.headers.get('content-type') || '';
    const text = await resp.text();
    return { resp, ct, text };
  } finally {
    clearTimeout(timer);
  }
}

// curl 兜底：把请求交给系统 curl，绕过 node fetch 的出口限制
async function tryCurl(url, opts, timeout) {
  const tmp = path.join(os.tmpdir(), `http-curl-${Date.now()}-${Math.random().toString(36).slice(2)}.tmp`);
  const args = [
    '-sSL',
    '-m', String(Math.ceil(timeout / 1000)),
    '-A', opts.ua || DEFAULT_UA,
    '-o', tmp,
    '-w', '%{http_code}',
  ];
  if (opts.accept) args.push('-H', `Accept: ${opts.accept}`);
  if (opts.referer) args.push('-H', `Referer: ${opts.referer}`);
  for (const [k, v] of Object.entries(opts.headers || {})) args.push('-H', `${k}: ${v}`);
  const proxy = process.env.HTTPS_PROXY || process.env.HTTP_PROXY || process.env.ALL_PROXY;
  if (proxy) args.push('-x', proxy);
  args.push(url);
  const { stdout } = await execFileP('curl', args, { maxBuffer: 32 * 1024 * 1024 });
  const status = parseInt(String(stdout).trim(), 10);
  let text = '';
  try { text = fs.readFileSync(tmp, 'utf8'); } catch { /* empty */ }
  try { fs.unlinkSync(tmp); } catch { /* ignore */ }
  if (!status || Number.isNaN(status)) {
    const e = new Error(`curl 无有效状态码 ${url}`);
    e.code = 'CURL_NO_STATUS';
    throw e;
  }
  return {
    resp: { ok: status >= 200 && status < 300, status, headers: { get: () => '' } },
    ct: opts.accept && opts.accept.includes('json') ? 'application/json' : '',
    text,
  };
}

function decideReturn(res, opts) {
  const ct = res.ct || '';
  if (opts.as === 'text' || ct.includes('xml') || ct.includes('html') || ct.includes('rss')) {
    return res.text;
  }
  if (opts.as === 'json' || ct.includes('json')) {
    try { return JSON.parse(res.text); }
    catch { return res.text; } // 调用方按需处理
  }
  return res.text;
}

/**
 * @param {string} url
 * @param {object} opts { timeout, retries, ua, referer, accept, as:'json'|'text', headers, curlFallback=true }
 */
export async function httpGet(url, opts = {}) {
  const timeout = opts.timeout ?? 12000;          // 单次尝试超时
  const retries = opts.retries ?? 3;              // 单次尝试的重试
  const budgetMs = opts.budgetMs ?? 45000;        // 整源总预算：防止被屏蔽源拖垮整条管道
  const useCurlFallback = opts.curlFallback !== false;
  const deadline = Date.now() + budgetMs;
  let lastErr;

  for (let attempt = 0; attempt <= retries; attempt++) {
    if (Date.now() >= deadline) break;
    // 剩余预算不足一次尝试则收敛
    const attemptTimeout = Math.min(timeout, Math.max(1000, deadline - Date.now()));
    let res = null;
    let fetchErr = null;
    // 1) 主路径：node fetch
    try {
      res = await tryFetch(url, opts, attemptTimeout);
    } catch (e) {
      fetchErr = e;
    }
    // 2) fetch 失败且允许兜底 → curl 走另一出口重试
    if (!res && useCurlFallback && Date.now() < deadline) {
      const curlTimeout = Math.min(attemptTimeout, Math.max(1000, deadline - Date.now()));
      try {
        res = await tryCurl(url, opts, curlTimeout);
      } catch (e) {
        lastErr = e;
      }
    }
    if (res) {
      if (!res.resp.ok) {
        const body = (res.text || '').slice(0, 300);
        const err = new Error(`HTTP ${res.resp.status} ${url}`);
        err.status = res.resp.status;
        err.body = body;
        // 4xx（除 429）不重试
        if (res.resp.status >= 400 && res.resp.status < 500 && res.resp.status !== 429) throw err;
        lastErr = err;
      } else {
        return decideReturn(res, opts);
      }
    } else {
      lastErr = fetchErr || lastErr;
    }
    // 是否可重试
    if (!isRetryable(lastErr) || attempt === retries) break;
    const backoff = Math.min(600 * Math.pow(1.6, attempt), 2000);
    if (Date.now() + backoff >= deadline) break;
    await sleep(backoff);
  }
  throw lastErr || new Error(`请求失败 ${url}`);
}

export const httpGetJson = (url, opts = {}) => httpGet(url, { ...opts, as: 'json' });
export const httpGetText = (url, opts = {}) => httpGet(url, { ...opts, as: 'text' });

export function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

// 简单限流：串行调用间至少间隔 minGapMs
let _last = 0;
export async function pace(minGapMs = 300) {
  const now = Date.now();
  const wait = _last + minGapMs - now;
  if (wait > 0) await sleep(wait);
  _last = Date.now();
}
