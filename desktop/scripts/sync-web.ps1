# 把仓库根目录构建好的前端（dist）同步到 desktop/app/web，供 Electron 用 app:// 本地加载
# 用法：pwsh -File scripts/sync-web.ps1
# 打包（npm run pack）会先自动跑这个脚本。

$ErrorActionPreference = 'Stop'
$desktop = Split-Path $PSScriptRoot -Parent
$root = Split-Path $desktop -Parent
$src = Join-Path $root 'dist'
$dst = Join-Path $desktop 'app\web'

if (-not (Test-Path -LiteralPath (Join-Path $src 'index.html'))) {
  throw "找不到 $src\index.html，请先在仓库根目录跑 npm run build"
}

if (Test-Path -LiteralPath $dst) { Remove-Item -LiteralPath $dst -Recurse -Force }
New-Item -ItemType Directory -Force -Path $dst | Out-Null
Copy-Item -Path (Join-Path $src '*') -Destination $dst -Recurse -Force

$count = (Get-ChildItem -LiteralPath $dst -Recurse -File | Measure-Object).Count
$kb = [Math]::Round(((Get-ChildItem -LiteralPath $dst -Recurse -File | Measure-Object Length -Sum).Sum / 1KB), 0)
"同步完成：$dst（$count 个文件，$kb KB）"
