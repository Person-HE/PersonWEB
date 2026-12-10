# 保存/更新 Cloudflare API Token（DPAPI 加密，仅当前 Windows 用户可解密）
#
# 用法：pwsh -File automation/set-cf-token.ps1
#       （回车后粘贴 token，输入不回显）
#
# 需要的权限：Workers KV Storage:Edit（本地靠它把 live:github / live:blog 写进 Pages 的 KV）

$ErrorActionPreference = 'Stop'
$out = Join-Path $PSScriptRoot '.cf-token.enc'

$sec = Read-Host -AsSecureString '粘贴 Cloudflare API Token'
if (-not $sec -or $sec.Length -eq 0) { throw '没有输入内容' }

$sec | ConvertFrom-SecureString | Set-Content -LiteralPath $out -Encoding ascii
Write-Output "已保存（DPAPI 加密）：$out"
Write-Output '提示：token 换新后重新跑一次本脚本即可。'
