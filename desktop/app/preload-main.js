/**
 * 主窗口 preload —— 在页面脚本执行前把登录态写进 localStorage
 *
 * 前端读取的键是 src/store/useAuthStore.ts 里的 `personweb_admin_auth`，
 * 结构 { token, user }。这里在 document-start 写入，React 启动时即视为已登录。
 */
const { ipcRenderer } = require('electron');

const KEY = 'personweb_admin_auth';

function put(auth) {
  if (!auth || !auth.token) return;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const cur = JSON.parse(raw);
      if (cur && cur.token === auth.token) return; // 已有同样的 token，不动
    }
    localStorage.setItem(KEY, JSON.stringify({ token: auth.token, user: auth.user || null }));
  } catch (e) {
    console.error('[preload] 写入登录态失败', e);
  }
}

// 同步取一次：保证页面首屏渲染时登录态已就位
try {
  put(ipcRenderer.sendSync('auth:get'));
} catch (e) {
  console.error('[preload] 读取登录态失败', e);
}

// 主进程静默续期后推过来
ipcRenderer.on('auth:update', (_e, auth) => put(auth));

ipcRenderer.on('auth:clear', () => {
  try {
    localStorage.removeItem(KEY);
  } catch { /* ignore */ }
});

// 页面里手动登录成功（例如自动登录失效、用户自己输了一次）→ 回传主进程持久化
window.addEventListener('DOMContentLoaded', () => {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) ipcRenderer.send('auth:capture', raw);
  } catch { /* ignore */ }
});
