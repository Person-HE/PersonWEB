/**
 * 配置与登录态持久化
 *
 * - 账号密码用 Electron safeStorage（Windows 下为 DPAPI，绑定当前系统用户）加密后落盘
 * - token 与过期时间一并保存，重启后能直接复用，不必每次重新登录
 * - 文件位置：%APPDATA%/PersonWEB后台/config.json
 */
const { app, safeStorage } = require('electron');
const path = require('node:path');
const fs = require('node:fs');

const DEFAULT_SITE = 'https://person-web-cwf.pages.dev';

function configPath() {
  // PW_CONFIG 仅用于自动化自检，指定一个临时配置文件，避免动到真实登录态
  if (process.env.PW_CONFIG) return process.env.PW_CONFIG;
  return path.join(app.getPath('userData'), 'config.json');
}

const empty = () => ({
  siteUrl: DEFAULT_SITE,
  username: '',
  remember: true,
  // 加密后的密码（base64），仅在 remember=true 时存在
  passwordEnc: '',
  // 当前登录态
  token: '',
  user: null,
  expiresAt: 0,
  // 窗口位置
  window: { width: 1440, height: 900 },
});

let cache = null;

function read() {
  if (cache) return cache;
  const base = empty();
  try {
    const raw = JSON.parse(fs.readFileSync(configPath(), 'utf8'));
    cache = { ...base, ...raw, window: { ...base.window, ...(raw.window || {}) } };
  } catch {
    cache = base;
  }
  return cache;
}

function write(patch) {
  cache = { ...read(), ...patch };
  try {
    fs.mkdirSync(path.dirname(configPath()), { recursive: true });
    fs.writeFileSync(configPath(), JSON.stringify(cache, null, 2), 'utf8');
  } catch (e) {
    console.error('[store] 写入失败', e);
  }
  return cache;
}

/** 保存密码（加密）。safeStorage 不可用时降级为不保存密码。 */
function savePassword(plain) {
  if (!plain) return write({ passwordEnc: '' });
  if (!safeStorage.isEncryptionAvailable()) {
    console.warn('[store] 系统加密不可用，密码不会被保存');
    return write({ passwordEnc: '' });
  }
  const enc = safeStorage.encryptString(plain).toString('base64');
  return write({ passwordEnc: enc });
}

function loadPassword() {
  const { passwordEnc } = read();
  if (!passwordEnc || !safeStorage.isEncryptionAvailable()) return '';
  try {
    return safeStorage.decryptString(Buffer.from(passwordEnc, 'base64'));
  } catch {
    return '';
  }
}

function saveAuth({ token, user, expiresAt }) {
  return write({ token, user, expiresAt });
}

/** 取可用的 token（未过期），否则返回空 */
function validToken() {
  const { token, expiresAt } = read();
  if (!token) return '';
  if (expiresAt && Date.now() > expiresAt - 60 * 1000) return '';
  return token;
}

module.exports = {
  DEFAULT_SITE,
  read,
  write,
  savePassword,
  loadPassword,
  saveAuth,
  validToken,
  configPath,
};
