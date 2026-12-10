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
const { app, BrowserWindow, Menu, shell, ipcMain, dialog } = require('electron');
const path = require('node:path');
const store = require('./store');

const TOKEN_TTL = 28800 * 1000; // 服务端 JWT 8 小时
const REFRESH_AHEAD = 30 * 60 * 1000; // 提前 30 分钟续期

const APP_ICON = path.join(__dirname, 'icon.png');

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
const ADMIN_URL = () => `${site(store.read().siteUrl)}/admin`;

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
        { label: '前台站点', click: () => {
          const base = site(store.read().siteUrl);
          if (mainWin && !mainWin.isDestroyed()) mainWin.loadURL(base + '/');
          else shell.openExternal(base + '/');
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
        { label: '打开后台网页版（浏览器）', click: () => shell.openExternal(ADMIN_URL()) },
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
