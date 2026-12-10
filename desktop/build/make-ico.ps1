# 把一张方形 PNG 打成多尺寸 Windows ICO（PNG-in-ICO，Vista 以上原生支持）
#
# 用法：pwsh -File build/make-ico.ps1 -Source build/icon-src.png -Out build/icon.ico
param(
  [string]$Source,
  [string]$Out,
  [int[]]$Sizes = @(16, 20, 24, 32, 40, 48, 64, 128, 256)
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

if (-not (Test-Path -LiteralPath $Source)) { throw "找不到源图：$Source" }

$src = [System.Drawing.Image]::FromFile((Resolve-Path -LiteralPath $Source))
$blobs = @()

foreach ($s in $Sizes) {
  $bmp = New-Object System.Drawing.Bitmap($s, $s, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
  $g.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
  $g.DrawImage($src, (New-Object System.Drawing.Rectangle(0, 0, $s, $s)))
  $g.Dispose()

  $ms = New-Object System.IO.MemoryStream
  $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
  $bmp.Dispose()
  $blobs += ,@{ Size = $s; Bytes = $ms.ToArray() }
  $ms.Dispose()
}
$src.Dispose()

$fs = [System.IO.File]::Create($Out)
$bw = New-Object System.IO.BinaryWriter($fs)

# ICONDIR
$bw.Write([UInt16]0)                # reserved
$bw.Write([UInt16]1)                # type = icon
$bw.Write([UInt16]$blobs.Count)     # count

# 先算偏移
$offset = 6 + 16 * $blobs.Count

foreach ($b in $blobs) {
  $dim = if ($b.Size -ge 256) { 0 } else { $b.Size }   # 256 及以上写 0
  $bw.Write([Byte]$dim)             # width
  $bw.Write([Byte]$dim)             # height
  $bw.Write([Byte]0)                # palette
  $bw.Write([Byte]0)                # reserved
  $bw.Write([UInt16]1)              # planes
  $bw.Write([UInt16]32)             # bpp
  $bw.Write([UInt32]$b.Bytes.Length)
  $bw.Write([UInt32]$offset)
  $offset += $b.Bytes.Length
}

foreach ($b in $blobs) { $bw.Write($b.Bytes) }

$bw.Flush(); $bw.Close(); $fs.Close()

"已生成：$Out（$($blobs.Count) 个尺寸：$($Sizes -join ', ')）"
