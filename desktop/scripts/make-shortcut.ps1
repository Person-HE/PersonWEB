# 在桌面创建「PersonWEB后台」快捷方式
# 用法：pwsh -File scripts/make-shortcut.ps1
$ErrorActionPreference = 'Stop'

$dist = Join-Path $PSScriptRoot '..\dist'
$exe = Get-ChildItem -LiteralPath $dist -Filter *.exe -ErrorAction SilentlyContinue |
  Sort-Object Length -Descending | Select-Object -First 1
if (-not $exe) {
  throw "dist 里没有 exe，请先运行 npm run pack"
}

$desktop = [Environment]::GetFolderPath('Desktop')
$lnk = Join-Path $desktop 'PersonWEB后台.lnk'

$ws = New-Object -ComObject WScript.Shell
$sc = $ws.CreateShortcut($lnk)
$sc.TargetPath = $exe.FullName
$sc.WorkingDirectory = $exe.DirectoryName
$sc.IconLocation = $exe.FullName
$sc.Description = 'PersonWEB 管理后台（双击直达，免登录）'
$sc.Save()

Write-Output "已创建：$lnk"
