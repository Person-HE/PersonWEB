/**
 * PersonWEB 管理后台 · 桌面壳（Electron 主进程）
 *
 * 目标：双击桌面图标 → 直接进入「已登录」的 /admin，不用开浏览器、改 URL、每次输密码。
 *
 * 工作方式：
 *   1. 首次启动弹设置窗（站点地址 / 账号 / 密码）→ 调 /api/auth/login 校验
 *   2. 密码用 safeStorage(DPAPI) 加密存本地，token 连同过期时间一起存
 *   3. 打开窗口时，由 preload 在页面脚本执行前把 token 写进 localStorage，
 *      前端 useAuthStore 一读即认为已登录，跳过登录页
 *   4. token 8 小时过期：主进程在过期前静默重登（用存的密码），再推给页面
 *   5. 页面被踢回 /admin/login 时（例如改密码、token 失效），自动重登并刷新
 */
const { app, BrowserWindow, Menu, shell, ipcMain, dialog, protocol, net } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const crypto = require('node:crypto');
const store = require('./store');

const TOKEN_TTL = 28800 * 1000; // 服务端 JWT 8 小时
const REFRESH_AHEAD = 30 * 60 * 1000; // 提前 30 分钟续期

const APP_ICON = path.join(__dirname, 'icon.png');

// 把打包好的前端（站点 dist）放进 app/web，用自定义协议从本地加载。
// 为什么要这样：这台机器到 pages.dev 的链路经常卡在握手/传静态包上，
// 直接 loadURL 远端时经常白屏，用户看到的就是“点都不能点”。改成
// 本地渲染外壳 + 只有 /api/* 走远端，界面秒开，网络问题最多只影响数据。
const WEB_DIR = path.join(__dirname, 'web');
const HAS_LOCAL_WEB = fs.existsSync(path.join(WEB_DIR, 'index.html'));
const LOCAL_ORIGIN = 'app://personweb';

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'app',
    privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true },
  },
]);

// 固定 userData 目录，避免打包后按 package.json 的 name 生成 personweb-admin-desktop
// 这种看着像临时目录的路径；配置和运行日志都放在 %APPDATA%\PersonWEB后台 下。
try {
  app.setPath('userData', path.join(app.getPath('appData'), 'PersonWEB后台'));
} catch { /* 失败就退回默认 */ }
try {
  app.setAppUserModelId('com.personhe.personweb.admin'); // 任务栏图标分组正确
} catch { /* ignore */ }

// ---------- 运行日志（排查用：%APPDATA%\PersonWEB后台\runtime.log） ----------
function rlog(msg) {
  try {
    const fs = require('node:fs');
    const file = path.join(app.getPath('userData'), 'runtime.log');
    try {
      if (fs.statSync(file).size > 512 * 1024) fs.renameSync(file, file + '.1');
    } catch { /* 文件还不存在 */ }
    fs.appendFileSync(file, `${new Date().toISOString()} ${msg}\n`);
  } catch { /* 日志失败不影响主流程 */ }
  console.log(msg);
}

let mainWin = null;
let setupWin = null;
let refreshTimer = null;
let relogining = false;
// 被服务端拒绝过的 token：不再往页面里注入，否则 /admin ↔ /admin/login 会来回跳死循环
let badToken = '';

const site = (u) => String(u || store.DEFAULT_SITE).replace(/\/+$/, '');
const REMOTE_ADMIN_URL = () => `${site(store.read().siteUrl)}/admin`;
// 有本地前端就用 app:// 加载，否则退回远端
const ADMIN_URL = () => (HAS_LOCAL_WEB ? `${LOCAL_ORIGIN}/admin` : REMOTE_ADMIN_URL());

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.map': 'application/json',
  '.txt': 'text/plain; charset=utf-8',
};

/** 只转发必要的请求头：Chromium 的 Origin: app://personweb 等头对服务端无意义且可能触发额外校验 */
function pickHeaders(headers) {
  const out = {};
  const list = typeof headers?.forEach === 'function' ? null : Object.entries(headers || {});
  const get = (k) => {
    if (list) {
      const hit = list.find(([n]) => n.toLowerCase() === k);
      return hit ? hit[1] : undefined;
    }
    return headers.get(k) || undefined;
  };
  for (const k of ['authorization', 'content-type', 'accept']) {
    const v = get(k);
    if (v) out[k] = v;
  }
  if (!out.accept) out.accept = 'application/json, text/plain, */*';
  return out;
}

/**
 * GET 接口的磁盘缓存。
 * 为什么需要：这台机器到 Cloudflare 的链路会间歇性把响应体卡死（实测同一个 154KB 接口
 * 在 1s / 15s / 158s / 永远不返回 之间随机），纯靠“等”没有可用性。成功一次就落盘，
 * 下次先给你上次的数据 + 后台继续刷新，界面永远不会因为网络变成空白。
 */
const CACHE_DIR = path.join(app.getPath('userData'), 'apicache');
const CACHE_MAX_BYTES = 3 * 1024 * 1024;

function cacheFile(url) {
  const h = crypto.createHash('sha1').update(url).digest('hex');
  return path.join(CACHE_DIR, `${h}.json`);
}

async function writeCache(url, status, ct, buf) {
  if (status !== 200 || buf.length > CACHE_MAX_BYTES) return;
  try {
    await fs.promises.mkdir(CACHE_DIR, { recursive: true });
    await fs.promises.writeFile(
      cacheFile(url),
      JSON.stringify({ at: Date.now(), status, ct, body: buf.toString('base64') }),
    );
  } catch (e) {
    rlog(`[cache] 写缓存失败: ${e.message}`);
  }
}

async function readCache(url) {
  try {
    const raw = JSON.parse(await fs.promises.readFile(cacheFile(url), 'utf8'));
    if (!raw || !raw.body) return null;
    return { at: raw.at, status: raw.status, ct: raw.ct, body: Buffer.from(raw.body, 'base64') };
  } catch {
    return null;
  }
}

/** 把远端响应包成前端可用的 Response；stale 时带 x-cache 头，前端据此提示「本地缓存」 */
function makeResponse(buf, status, ct, extra = {}) {
  return new Response(buf, {
    status,
    headers: {
      'content-type': ct || 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      ...extra,
    },
  });
}

async function fetchOnce(target, request, headers, body, tag, t0) {
  const isGet = request.method === 'GET' || request.method === 'HEAD';
  const limit = isGet ? 20000 : 75000; // 写操作这条链路实测 20s+，给足时间，别掐断造成「假失败」
  try {
    const r = await fetch(target, {
      method: request.method,
      headers,
      body,
      redirect: 'follow',
      signal: AbortSignal.timeout(limit),
    });
    const buf = Buffer.from(await r.arrayBuffer());
    rlog(`[proxy] ${tag} → ${r.status} ${buf.length}B ${Date.now() - t0}ms (node)`);
    const ct = r.headers.get('content-type') || 'application/json; charset=utf-8';
    writeCache(target, r.status, ct, buf);
    return makeResponse(buf, r.status, ct);
  } catch (e) {
    rlog(`[proxy] ${tag} node 通道失败 ${Date.now() - t0}ms: ${e.message}`);
  }
  try {
    const init = { method: request.method, headers, redirect: 'follow' };
    if (body) init.body = body;
    const r = await net.fetch(target, init);
    const buf = Buffer.from(await r.arrayBuffer());
    rlog(`[proxy] ${tag} → ${r.status} ${buf.length}B ${Date.now() - t0}ms (net)`);
    const ct = r.headers.get('content-type') || 'application/json; charset=utf-8';
    writeCache(target, r.status, ct, buf);
    return makeResponse(buf, r.status, ct);
  } catch (e) {
    rlog(`[proxy] ${tag} 两条通道都失败 ${Date.now() - t0}ms: ${e.message}`);
  }
  return null;
}

/**
 * /api/* 反代到线上站点。
 * - 优先 Node 的 fetch（Electron net.fetch 在这条链路上会假死几十秒到几分钟）
 * - GET：有本地缓存时与网络抢跑，2.5 秒还没回就先给缓存，网络继续在后台刷新缓存
 */
async function proxyToSite(target, request) {
  const headers = pickHeaders(request.headers);
  let body;
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    const buf = Buffer.from(await request.arrayBuffer());
    if (buf.length) body = buf;
  }
  const tag = `${request.method} ${new URL(target).pathname}`;
  const t0 = Date.now();
  const isGet = request.method === 'GET';

  if (isGet) {
    const cached = await readCache(target);
    const netP = fetchOnce(target, request, headers, body, tag, t0); // 无论前端是否等它，都跑完并写缓存
    if (cached) {
      const winner = await Promise.race([netP, new Promise((r) => setTimeout(() => r(null), 2500))]);
      if (winner) return winner;
      const mins = Math.max(1, Math.round((Date.now() - cached.at) / 60000));
      rlog(`[proxy] ${tag} 网络未及时返回，先用本地缓存（${mins} 分钟前）`);
      return makeResponse(cached.body, cached.status, cached.ct, {
        'x-cache': 'stale',
        'x-cache-age': String(mins),
      });
    }
    const r = await netP;
    if (r) return r;
    return makeResponse(
      Buffer.from(JSON.stringify({ error: '连接站点失败（本机到 Cloudflare 的链路异常）' })),
      502,
      'application/json; charset=utf-8',
    );
  }

  const r = await fetchOnce(target, request, headers, body, tag, t0);
  if (r) return r;
  return makeResponse(
    Buffer.from(JSON.stringify({ error: '连接站点失败（本机到 Cloudflare 的链路异常）' })),
    502,
    'application/json; charset=utf-8',
  );
}

/** app:// 协议：静态文件读本地，/api/* 与 /cron 反向代理到站点 */
function registerAppProtocol() {
  protocol.handle('app', async (request) => {
    const u = new URL(request.url);
    const p = decodeURIComponent(u.pathname);

    // 数据接口走远端（鉴权头、方法、请求体原样转发）
    if (p.startsWith('/api/') || p === '/cron' || p.startsWith('/cron/')) {
      const target = site(store.read().siteUrl) + p + (u.search || '');
      return proxyToSite(target, request);
    }

    // 静态资源；路由路径（无扩展名）一律回 index.html 交给 SPA
    let rel = p === '/' ? 'index.html' : p.replace(/^\/+/, '');
    let file = path.join(WEB_DIR, rel);
    if (!file.startsWith(WEB_DIR)) return new Response('forbidden', { status: 403 });
    const knownExt = path.extname(file).toLowerCase() !== '';
    if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      if (knownExt) return new Response('not found', { status: 404 });
      file = path.join(WEB_DIR, 'index.html');
    }
    try {
      const data = await fs.promises.readFile(file);
      return new Response(data, {
        headers: { 'content-type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' },
      });
    } catch (e) {
      return new Response(`读取本地页面失败：${e.message}`, { status: 500 });
    }
  });
}

// ---------- 登录 ----------
async function apiLogin(rawSite, username, password) {
  const base = site(rawSite);
  let resp;
  try {
    resp = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
  } catch (e) {
    throw new Error(`连不上 ${base}，请检查网络或站点地址`);
  }
  const body = await resp.json().catch(() => ({}));
  if (!resp.ok) throw new Error(body.error || `登录失败 (${resp.status})`);
  if (!body.token) throw new Error('服务端未返回 token');
  return { token: body.token, user: body.user || null, expiresAt: Date.now() + TOKEN_TTL };
}

/** 用已保存的密码静默重登 */
async function silentRelogin() {
  const cfg = store.read();
  if (relogining) return false;
  const password = store.loadPassword();
  if (!cfg.username || !password) return false;
  relogining = true;
  try {
    const auth = await apiLogin(cfg.siteUrl, cfg.username, password);
    store.saveAuth(auth);
    badToken = '';
    rlog('[auth] 静默重登成功');
    broadcastAuth();
    return true;
  } catch (e) {
    rlog(`[auth] 静默重登失败: ${e.message}`);
    return false;
  } finally {
    relogining = false;
  }
}

function broadcastAuth() {
  const cfg = store.read();
  if (!mainWin || mainWin.isDestroyed()) return;
  mainWin.webContents.send('auth:update', { token: cfg.token, user: cfg.user });
}

async function ensureAuth() {
  if (store.validToken()) return true;
  return silentRelogin();
}

function scheduleRefresh() {
  if (refreshTimer) clearInterval(refreshTimer);
  refreshTimer = setInterval(async () => {
    const cfg = store.read();
    if (!cfg.token || !cfg.expiresAt) return;
    if (Date.now() < cfg.expiresAt - REFRESH_AHEAD) return;
    await silentRelogin();
  }, 5 * 60 * 1000);
}

// ---------- 窗口 ----------
function createSetupWindow(prefill = {}) {
  if (setupWin && !setupWin.isDestroyed()) {
    setupWin.focus();
    return;
  }
  const cfg = store.read();
  setupWin = new BrowserWindow({
    width: 560,
    height: 640,
    resizable: false,
    title: 'PersonWEB 后台 · 登录设置',
    icon: APP_ICON,
    autoHideMenuBar: true,
    backgroundColor: '#F7F5F0',
    webPreferences: {
      preload: path.join(__dirname, 'preload-setup.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  setupWin.setMenuBarVisibility(false);
  setupWin.loadFile(path.join(__dirname, 'setup.html'));
  setupWin.webContents.on('did-finish-load', () => {
    setupWin.webContents.send('setup:prefill', {
      siteUrl: prefill.siteUrl || cfg.siteUrl || store.DEFAULT_SITE,
      username: prefill.username ?? cfg.username ?? '',
      remember: cfg.remember !== false,
      hasSaved: !!store.loadPassword(),
    });
  });
  setupWin.on('closed', () => {
    setupWin = null;
    // 设置窗被关掉且没有任何登录态 → 退出，避免出现空壳
    if (!mainWin || mainWin.isDestroyed()) {
      if (!store.validToken()) app.quit();
    }
  });
}

function createMainWindow() {
  const cfg = store.read();
  rlog(`[window] 创建主窗口 → ${ADMIN_URL()}`);
  mainWin = new BrowserWindow({
    width: cfg.window?.width || 1440,
    height: cfg.window?.height || 900,
    minWidth: 1024,
    minHeight: 680,
    title: 'PersonWEB 管理后台',
    icon: APP_ICON,
    backgroundColor: '#F7F5F0',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload-main.js'),
      contextIsolation: true,
      nodeIntegration: false,
      // 窗口不在前台时 Chromium 会把定时器节流到 1 次/分钟，请求超时和重试都被拖住，
      // 表现出来就是“切回来才发现一直卡在加载中”。后台管理页不需要省这点电。
      backgroundThrottling: false,
    },
  });

  mainWin.once('ready-to-show', () => mainWin.show());

  // 自检模式：打印落点 URL 与页面里的登录态，确认 preload 注入生效
  if (process.env.PW_DEBUG) {
    const dbg = (line) => {
      try {
        require('node:fs').appendFileSync(
          process.env.PW_DEBUG_LOG || path.join(app.getPath('temp'), 'personweb-debug.log'),
          `${new Date().toISOString()} ${line}\n`,
        );
      } catch { /* ignore */ }
    };
    mainWin.webContents.on('did-finish-load', async () => {
      const url = mainWin.webContents.getURL();
      const ls = await mainWin.webContents
        .executeJavaScript("localStorage.getItem('personweb_admin_auth')")
        .catch(() => null);
      dbg(`loaded=${url} localStorage=${ls}`);
    });
    mainWin.webContents.on('did-fail-load', (_e, code, desc, url) => dbg(`fail ${code} ${desc} ${url}`));
    dbg('window created, target=' + ADMIN_URL());
  }

  // 外链走系统浏览器
  mainWin.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });

  // 被踢回登录页 → 先把这个 token 记为失效（不再注入），再尝试静默重登
  const onAuthPage = async (url) => {
    if (!url.includes('/admin/login')) return;
    const cfg = store.read();
    if (cfg.token) badToken = cfg.token;
    const ok = await silentRelogin();
    if (ok) {
      badToken = '';
      mainWin.loadURL(ADMIN_URL());
    }
  };

  mainWin.webContents.on('did-navigate-in-page', (_e, url) => { onAuthPage(url); });
  mainWin.webContents.on('did-navigate', (_e, url) => { rlog(`[nav] ${url}`); onAuthPage(url); });

  mainWin.webContents.on('did-fail-load', (_e, code, desc, url, isMainFrame) => {
    if (!isMainFrame) return;
    rlog(`[load-fail] ${code} ${desc} ${url}`);
    mainWin.webContents.executeJavaScript(
      `document.body.innerHTML = '<div style="font:14px/1.7 system-ui;padding:48px;color:#333">'
      + '<h2 style="margin:0 0 12px">打不开后台</h2>'
      + '<p>无法加载：${String(url).replace(/'/g, '')}</p>'
      + '<p style="color:#888">${String(desc).replace(/'/g, '')} (${code})</p>'
      + '<p>请检查网络，或从菜单「设置」里确认站点地址。</p></div>'`
    ).catch(() => {});
  });

  // 记录窗口尺寸
  mainWin.on('close', () => {
    try {
      const [w, h] = mainWin.getSize();
      store.write({ window: { width: w, height: h } });
    } catch { /* ignore */ }
  });
  mainWin.on('closed', () => { mainWin = null; });

  mainWin.loadURL(ADMIN_URL());
  return mainWin;
}

async function bootToAdmin() {
  const cfg = store.read();
  rlog(`[boot] config=${store.configPath()} user=${cfg.username || '-'} hasToken=${!!cfg.token}`);
  if (!cfg.token && !(cfg.username && store.loadPassword())) {
    rlog('[boot] 无登录态 → 打开设置窗');
    createSetupWindow();
    return;
  }
  await ensureAuth();
  if (!store.validToken()) {
    rlog('[boot] 登录取不到有效 token → 打开设置窗');
    createSetupWindow({ username: cfg.username, siteUrl: cfg.siteUrl });
    return;
  }
  if (!mainWin || mainWin.isDestroyed()) createMainWindow();
  scheduleRefresh();
}

// ---------- 菜单 ----------
function buildMenu() {
  const template = [
    {
      label: '后台',
      submenu: [
        { label: '刷新页面', accelerator: 'F5', click: () => mainWin?.webContents.reload() },
        { label: '重新登录', accelerator: 'CmdOrCtrl+L', click: async () => {
          const ok = await silentRelogin();
          if (!ok) { createSetupWindow(); return; }
          mainWin?.loadURL(ADMIN_URL());
        } },
        { type: 'separator' },
        { label: '登录设置…', accelerator: 'CmdOrCtrl+,', click: () => createSetupWindow() },
        { label: '清除已保存的账号密码', click: async () => {
          const r = await dialog.showMessageBox(mainWin, {
            type: 'warning',
            buttons: ['取消', '清除'],
            defaultId: 0,
            cancelId: 0,
            title: '清除登录信息',
            message: '将删除本机保存的账号、密码和 token。',
            detail: '下次打开需要重新输入账号密码。站点数据不受影响。',
          });
          if (r.response !== 1) return;
          store.write({ token: '', user: null, expiresAt: 0, username: '' });
          store.savePassword('');
          mainWin?.webContents.send('auth:clear');
          createSetupWindow();
        } },
        { type: 'separator' },
        { label: '退出', role: 'quit' },
      ],
    },
    {
      label: '查看',
      submenu: [
        { label: '前台站点（浏览器）', click: () => {
          const base = site(store.read().siteUrl);
          shell.openExternal(base + '/');
        } },
        { label: '回到后台', click: () => mainWin?.loadURL(ADMIN_URL()) },
        { type: 'separator' },
        { label: '放大', role: 'zoomIn' },
        { label: '缩小', role: 'zoomOut' },
        { label: '实际大小', role: 'resetZoom' },
        { type: 'separator' },
        { label: '开发者工具', accelerator: 'F12', click: () => mainWin?.webContents.toggleDevTools() },
      ],
    },
    {
      label: '帮助',
      submenu: [
        { label: '打开后台网页版（浏览器）', click: () => shell.openExternal(REMOTE_ADMIN_URL()) },
        { label: '配置文件位置', click: () => shell.showItemInFolder(store.configPath()) },
        { label: '关于', click: () => dialog.showMessageBox(mainWin, {
          type: 'info',
          title: '关于',
          message: 'PersonWEB 后台 桌面端',
          detail: `站点：${site(store.read().siteUrl)}\n账号：${store.read().username || '未设置'}\n\n密码以系统加密（DPAPI）方式仅保存在本机。`,
        }) },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

// ---------- IPC ----------
ipcMain.on('auth:get', (event) => {
  const cfg = store.read();
  const token = cfg.token && cfg.token !== badToken ? cfg.token : '';
  event.returnValue = { token, user: token ? cfg.user : null, username: cfg.username };
});

// 页面里手动登录成功后，把新 token 收回主进程，保证下次启动仍然有效
ipcMain.on('auth:capture', (_e, payload) => {
  try {
    const data = JSON.parse(payload);
    if (!data?.token) return;
    const cfg = store.read();
    if (cfg.token === data.token) return;
    badToken = '';
    store.saveAuth({ token: data.token, user: data.user || null, expiresAt: Date.now() + TOKEN_TTL });
  } catch { /* ignore */ }
});

ipcMain.handle('setup:login', async (_e, { siteUrl, username, password, remember }) => {
  const base = site(siteUrl);
  if (!/^https?:\/\//i.test(base)) return { ok: false, error: '站点地址需以 http:// 或 https:// 开头' };
  if (!username) return { ok: false, error: '请输入账号' };
  // 密码留空时复用本机已保存的密码（账号一致才复用）
  let pwd = password;
  if (!pwd) {
    const cfg = store.read();
    const saved = store.loadPassword();
    if (saved && cfg.username === username) pwd = saved;
  }
  if (!pwd) return { ok: false, error: '请输入密码' };
  try {
    const auth = await apiLogin(base, username, pwd);
    store.write({ siteUrl: base, username, remember: !!remember });
    if (remember) store.savePassword(pwd);
    else store.savePassword('');
    store.saveAuth(auth);
    if (setupWin && !setupWin.isDestroyed()) setupWin.close();
    if (mainWin && !mainWin.isDestroyed()) {
      mainWin.loadURL(ADMIN_URL());
      broadcastAuth();
    } else {
      createMainWindow();
    }
    scheduleRefresh();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e.message };
  }
});

ipcMain.handle('setup:cancel', () => {
  if (setupWin && !setupWin.isDestroyed()) setupWin.close();
  return true;
});

ipcMain.handle('app:info', () => ({
  version: app.getVersion(),
  platform: process.platform,
}));

// ---------- 生命周期 ----------
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWin && !mainWin.isDestroyed()) {
      if (mainWin.isMinimized()) mainWin.restore();
      mainWin.focus();
    } else if (setupWin && !setupWin.isDestroyed()) {
      setupWin.focus();
    } else {
      bootToAdmin();
    }
  });

  app.whenReady().then(() => {
    if (HAS_LOCAL_WEB) {
      registerAppProtocol();
      rlog(`[shell] 本地前端已挂载（${WEB_DIR}），数据走 ${site(store.read().siteUrl)}`);
    } else {
      rlog('[shell] 未找到本地前端 web/index.html，回退为直接加载远端站点');
    }
    buildMenu();
    bootToAdmin();
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) bootToAdmin();
    });
  });

  app.on('window-all-closed', () => {
    app.quit();
  });
}
