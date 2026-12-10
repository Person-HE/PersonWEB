# PersonWEB 后台 · 桌面端

双击桌面图标直接进入「已登录」的管理后台，不用开浏览器、不用改 URL、不用每次输密码。

## 用起来

1. 双击桌面上的 **PersonWEB后台**（或 `dist/PersonWEB后台.exe`）
2. 第一次启动填一次：站点地址（默认 `https://person-web-cwf.pages.dev`）、账号、密码 → 「登录并进入后台」
3. 之后每次双击，直接落在 `/admin`，登录态自动带好

菜单里有：刷新、重新登录、登录设置、清除已保存账号密码、切前台站点、开发者工具。
快捷键：`F5` 刷新，`Ctrl+L` 重新登录，`Ctrl+,` 设置，`F12` 开发者工具。

## 登录态怎么维持的

- 打开窗口前，主进程先拿到 token，再由 `preload-main.js` 在页面脚本执行前写进
  `localStorage['personweb_admin_auth']`，前端 `useAuthStore` 一读即视为已登录
- 服务端 JWT 8 小时过期；主进程每 5 分钟检查，到期前 30 分钟用保存的密码静默重登
- 页面被踢回 `/admin/login`（token 失效、改了密码）时，主进程会重登后自动刷新
- 在页面里手动登录成功，token 也会被回收保存，下次启动直接可用

## 安全

- 密码用 Electron `safeStorage`（Windows 下是 DPAPI）加密，存在
  `%APPDATA%/PersonWEB后台/config.json`，只有当前 Windows 用户能解密，不会上传
- 不勾「记住密码」就只存 token，token 过期后需要重新输入密码

## 开发与打包

```powershell
cd desktop
npm install            # 国内网络需先设镜像，见下
npm start              # 开发模式跑起来
npm run pack           # 打包成免安装 exe → dist/PersonWEB后台.exe
npm run shortcut       # 在桌面重建快捷方式
```

国内网络下载 Electron 二进制要走镜像（否则会去 github.com 拉，被墙）：

```powershell
$env:ELECTRON_MIRROR='https://npmmirror.com/mirrors/electron/'
$env:ELECTRON_BUILDER_BINARIES_MIRROR='https://npmmirror.com/mirrors/electron-builder-binaries/'
npm install
```

打包配置里 `win.signAndEditExecutable: false` 是为了绕开 winCodeSign 解压符号链接需要管理员权限的问题。
代价是 `dist/win-unpacked/PersonWEB后台.exe`（内部真正跑的那个）保留 Electron 默认图标和版本信息；
但快捷方式指向的是外层免安装外壳 `dist/PersonWEB后台.exe`，它的图标由 NSIS 编译期用 `win.icon: build/icon.ico` 嵌入，
所以桌面上看到的是自定义图标。窗口标题栏/任务栏图标由 `BrowserWindow({ icon })` 指定 `app/icon.png`，两者一致。

**不要用 rcedit 事后改 `dist/PersonWEB后台.exe` 的图标**：那是 NSIS 外壳，被改过资源段后会校验失败，双击秒退、不写运行日志。
要换图标就改 `build/icon.ico` 后重新 `npm run pack`。

## 自检（不碰真实登录态）

```powershell
$env:PW_CONFIG="$env:TEMP\pw-selftest.json"   # 用临时配置文件
$env:PW_DEBUG='1'                             # 打印落点 URL 与页面 localStorage
$env:PW_DEBUG_LOG="$env:TEMP\pw-debug.log"
```
