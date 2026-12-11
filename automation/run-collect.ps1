# 本地采集执行器（给 Windows 计划任务用）
#
# 作用：读 automation\.env 里的 SITE_URL / INGEST_TOKEN，跑三条采集管道并写入线上 KV。
# 日志：automation\logs\collect-YYYYMMDD-HHmmss.log，保留最近 30 份。
#
# 手动跑一次：pwsh -File automation\run-collect.ps1

$ErrorActionPreference = 'Stop'
# 让 node 的中文输出按 UTF-8 落地，日志不乱码；同时关掉 ANSI 颜色码
try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch { }
$OutputEncoding = [System.Text.UTF8Encoding]::new($false)
$env:NO_COLOR = '1'
$env:FORCE_COLOR = '0'
$root = Split-Path $PSScriptRoot -Parent          # 仓库根目录
$automation = Join-Path $root 'automation'
$envFile = Join-Path $automation '.env'
$logDir = Join-Path $automation 'logs'

if (-not (Test-Path -LiteralPath $envFile)) {
  Write-Error "缺少 $envFile（需要 SITE_URL 与 INGEST_TOKEN）"
  exit 2
}

# 解析 .env（KEY=VALUE，忽略注释）
$cfg = @{}
foreach ($line in Get-Content -LiteralPath $envFile) {
  if ($line -match '^\s*#' -or $line -notmatch '=') { continue }
  $k, $v = $line -split '=', 2
  $k = $k.Trim(); $v = $v.Trim().Trim('"').Trim("'")
  if ($k) { $cfg[$k] = $v }
}

if (-not $cfg['INGEST_TOKEN']) {
  Write-Error 'INGEST_TOKEN 为空，采集会被服务端拒绝'
  exit 3
}

New-Item -ItemType Directory -Force -Path $logDir | Out-Null
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$logFile = Join-Path $logDir "collect-$stamp.log"

Push-Location $automation
try {
  $env:SITE_URL = $cfg['SITE_URL']
  $env:INGEST_TOKEN = $cfg['INGEST_TOKEN']
  $env:GH_TOKEN = $cfg['GH_TOKEN']
  $env:DATAXAPI_KEY = $cfg['DATAXAPI_KEY']
  $env:LLM_BASE_URL = $cfg['LLM_BASE_URL']
  $env:LLM_API_KEY = $cfg['LLM_API_KEY']
  $env:LLM_MODEL = $cfg['LLM_MODEL']
  $env:GH_USER = $cfg['GH_USER']
  $env:BLOG_REPO = $cfg['BLOG_REPO']
  $env:BLOG_BASE = $cfg['BLOG_BASE']
  $env:CF_ACCOUNT_ID = $cfg['CF_ACCOUNT_ID']
  $env:CF_KV_NAMESPACE_ID = $cfg['CF_KV_NAMESPACE_ID']
  $env:AUTOMATION_NO_ENV_LOG = '1'

  # Cloudflare token 走 DPAPI 加密文件，只在进程内解密，不落明文
  $encFile = Join-Path $automation '.cf-token.enc'
  if (Test-Path -LiteralPath $encFile) {
    try {
      $blob = [System.IO.File]::ReadAllText($encFile).Trim()
      $sec = ConvertTo-SecureString $blob
      $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)
      try { $env:CF_API_TOKEN = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) }
      finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
    } catch {
      "警告：无法解密 .cf-token.enc，跳过 live 刷新（$($_.Exception.Message)）" | Tee-Object -FilePath $logFile -Append -Encoding utf8
    }
  }

  "===== 采集开始 $(Get-Date -Format o) =====" | Tee-Object -FilePath $logFile -Encoding utf8

  # 1) 刷新「GitHub 仓库快照 + 博客目录」（本机取数，直写 Pages KV）
  $liveCode = 0
  if ($env:CF_API_TOKEN) {
    node src/refresh-live.mjs 2>&1 | Tee-Object -FilePath $logFile -Append -Encoding utf8
    $liveCode = $LASTEXITCODE
  } else {
    "[live] 未配置 CF token，跳过 GitHub/博客快照刷新" | Tee-Object -FilePath $logFile -Append -Encoding utf8
  }

  # 2) 三条采集管道
  node src/index.mjs --pipeline=all 2>&1 | Tee-Object -FilePath $logFile -Append -Encoding utf8
  $code = $LASTEXITCODE
  if ($code -eq 0 -and $liveCode -ne 0) { $code = $liveCode }

  "===== 采集结束 exit=$code $(Get-Date -Format o) =====" | Tee-Object -FilePath $logFile -Append -Encoding utf8

  # 有补传队列说明这轮没写全，单独在汇总里点出来
  $spoolDir = Join-Path $automation '.cache\spool'
  if (Test-Path -LiteralPath $spoolDir) {
    $pending = 0
    Get-ChildItem -LiteralPath $spoolDir -Filter '*.json' -ErrorAction SilentlyContinue | ForEach-Object {
      try { $pending += @(Get-Content -LiteralPath $_.FullName -Raw | ConvertFrom-Json).Count } catch { }
    }
    if ($pending -gt 0) {
      "提示：待补传队列还有 $pending 条，下次运行会自动重试" | Tee-Object -FilePath $logFile -Append -Encoding utf8
    }
  }
} finally {
  Pop-Location
}

# 只留最近 30 份日志
Get-ChildItem -LiteralPath $logDir -Filter 'collect-*.log' |
  Sort-Object LastWriteTime -Descending | Select-Object -Skip 30 |
  Remove-Item -Force -ErrorAction SilentlyContinue

exit $code
