/**
 * 后端 API 客户端 —— 统一封装 fetch，自动携带 JWT
 *
 * 后端地址通过 Vite 环境变量 VITE_API_BASE 配置，默认同源
 */
import { useAuthStore } from '@/store/useAuthStore';

export const API_BASE = import.meta.env.VITE_API_BASE || '';

/**
 * 带超时与重试的 fetch。
 * 这台机器到 Cloudflare 的链路会偶发握手/传输卡死（实测单次可达 70s），
 * 之前没有超时 → 页面一直挂在「加载中」。GET 幂等，失败换连接重试一次通常就通了；
 * POST/PUT/DELETE 不自动重试，避免重复写入。
 */
async function fetchWithRetry(url: string, opts: RequestInit = {}, timeout?: number): Promise<Response> {
  const method = String(opts.method || 'GET').toUpperCase();
  const retriable = method === 'GET' || method === 'HEAD';
  const attempts = retriable ? 3 : 1;
  // 读要快（走缓存兜底），写要慢一点：这条链路一个 PUT 实测要 20 秒以上，
  // 15 秒掐断会出现「提示失败、其实服务端已经写进去了」的错乱。
  const ms = timeout ?? (retriable ? 15000 : 60000);
  let last: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      return await fetch(url, { ...opts, signal: AbortSignal.timeout(ms) });
    } catch (e) {
      last = e;
      if (i < attempts - 1) await new Promise((r) => setTimeout(r, 400 * (i + 1)));
    }
  }
  throw last;
}

/**
 * 桌面壳的反代会带 x-cache: stale（这次给的是本地缓存，网络还在后台刷新）。
 * 页面据此在顶部提示「显示的是本地缓存」，避免把旧数据当实时数据。
 */
function noteCacheState(resp: Response) {
  if (typeof window === 'undefined') return;
  const stale = resp.headers.get('x-cache');
  if (stale === 'stale') {
    const age = Number(resp.headers.get('x-cache-age') || '0');
    window.dispatchEvent(new CustomEvent('personweb:cache', { detail: { stale: true, age } }));
  } else if (stale === null) {
    window.dispatchEvent(new CustomEvent('personweb:cache', { detail: { stale: false, age: 0 } }));
  }
}

/** 鉴权失败时清理本地状态并跳转登录 */
function handleAuthFail() {
  useAuthStore.getState().clear();
  if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/admin/login')) {
    window.location.href = '/admin/login';
  }
}

/** 统一请求封装 */
export async function api<T = any>(
  path: string,
  opts: RequestInit = {},
): Promise<T> {
  const token = useAuthStore.getState().token;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(opts.headers as Record<string, string> || {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  let resp: Response;
  try {
    resp = await fetchWithRetry(`${API_BASE}${path}`, {
      ...opts,
      headers,
    });
  } catch (e) {
    throw new Error('网络错误：连不上服务器（已重试）');
  }
  noteCacheState(resp);

  // 401 鉴权失败
  if (resp.status === 401) {
    handleAuthFail();
    throw new Error('登录已过期');
  }

  // 解析 JSON
  let data: any = null;
  const ct = resp.headers.get('content-type') || '';
  if (ct.includes('application/json')) {
    data = await resp.json();
  } else {
    data = await resp.text();
  }

  if (!resp.ok) {
    const msg = (data && typeof data === 'object' && data.error) || `请求失败 (${resp.status})`;
    throw new Error(msg);
  }

  return data as T;
}

/** 公开接口（不带 token） */
export async function apiPublic<T = any>(
  path: string,
  opts: RequestInit = {},
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(opts.headers as Record<string, string> || {}),
  };
  let resp: Response;
  try {
    resp = await fetchWithRetry(`${API_BASE}${path}`, { ...opts, headers });
  } catch (e) {
    throw new Error('网络错误：连不上服务器（已重试）');
  }
  let data: any = null;
  const ct = resp.headers.get('content-type') || '';
  if (ct.includes('application/json')) data = await resp.json();
  else data = await resp.text();
  if (!resp.ok) {
    const msg = (data && typeof data === 'object' && data.error) || `请求失败 (${resp.status})`;
    throw new Error(msg);
  }
  return data as T;
}

/** 登录 */
export const authApi = {
  login: (username: string, password: string) =>
    apiPublic<{ token: string; user: { id: number; username: string } }>(
      '/api/auth/login',
      { method: 'POST', body: JSON.stringify({ username, password }) },
    ),
  me: () => api<{ user: { id: number; username: string } }>('/api/auth/me'),
  logout: () => api<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),
  changePassword: (oldPassword: string, newPassword: string) =>
    api<{ ok: boolean }>('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ oldPassword, newPassword }),
    }),
};

/** 通用 CRUD 接口工厂 */
export function crudApi<T extends { id: string }>(basePath: string) {
  return {
    list: () => apiPublic<T[]>(basePath),
    get: (id: string) => apiPublic<T>(`${basePath}/${encodeURIComponent(String(id))}`),
    create: (item: T) =>
      api<T>(basePath, { method: 'POST', body: JSON.stringify({ ...item, id: String(item.id) }) }),
    update: (id: string, item: T) =>
      api<T>(`${basePath}/${encodeURIComponent(String(id))}`, { method: 'PUT', body: JSON.stringify({ ...item, id: String(id) }) }),
    remove: (id: string) =>
      api<{ ok: boolean; id: string }>(`${basePath}/${encodeURIComponent(String(id))}`, { method: 'DELETE' }),
    reorder: (ids: string[]) =>
      api<{ ok: boolean; count: number }>(`${basePath}/reorder`, {
        method: 'POST',
        body: JSON.stringify({ ids: ids.map(String) }),
      }),
  };
}

export const resourcesApi = crudApi<import('@/types').Resource>('/api/resources');
export const toolsApi = crudApi<import('@/types').Tool>('/api/tools');
export const servicesApi = crudApi<import('@/types').Service>('/api/services');
export const portfolioApi = crudApi<import('@/types').Portfolio>('/api/portfolio');
export const quotesApi = crudApi<import('@/types').Quote>('/api/quote');

/** 个人画像（单文档） */
export const profileApi = {
  get: () => apiPublic<import('@/types').Profile | null>('/api/profile'),
  save: (profile: import('@/types').Profile) =>
    api<import('@/types').Profile>('/api/profile', { method: 'PUT', body: JSON.stringify(profile) }),
};

/** 活数据快照（cron 写入，前端只读） */
export const liveApi = {
  github: () => apiPublic<import('@/types').GithubSnapshot>('/api/github'),
  blog: () => apiPublic<import('@/types').BlogFeed>('/api/blog'),
  refreshGithub: () => api<import('@/types').GithubSnapshot>('/api/github/refresh', { method: 'POST' }),
  refreshBlog: () => api<import('@/types').BlogFeed>('/api/blog/refresh', { method: 'POST' }),
};

/** 需求表单公开提交 */
export const quoteSubmitApi = {
  create: (payload: Record<string, string>) =>
    apiPublic<{ ok: boolean; id: string }>('/api/quote', { method: 'POST', body: JSON.stringify(payload) }),
};

export const logsApi = {
  list: (limit = 100) => api<any[]>(`/api/logs?limit=${limit}`),
};

/** 后台审核队列：一次请求拿 5 个集合的精简行（含草稿），见 functions/api/admin/queue.ts */
export interface QueueRow {
  id: string;
  title: string;
  src: string;
  status: 'draft' | 'published';
  ct: string;
  ai: boolean;
  why: string;
  hasBody: boolean;
  note: string;
}

export const adminQueueApi = {
  list: () => api<{ fetchedAt: string; cols: Record<string, QueueRow[]> }>('/api/admin/queue'),
};

/** 仪表盘聚合计数（几百字节）：见 functions/api/admin/overview.ts */
export interface OverviewCount {
  total: number;
  draft: number;
  published: number;
  latestAt: string;
}

export const adminOverviewApi = {
  get: () => api<{ fetchedAt: string; cols: Record<string, OverviewCount> }>('/api/admin/overview'),
};
