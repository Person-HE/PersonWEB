# 渲染 PersonWEB 应用图标：每个尺寸单独出图，且在 8 倍超采样下绘制再降采样
# （小尺寸直接按 8px 字号画会因字体 hinting 变细，超采样降采样才保得住笔画粗细）
# 设计：深炭黑圆角底 + 米白粗体 P 字标 + 底部暖橙色条
param(
  [string]$OutIco = "D:\projects\PersonIP\PersonWEB\desktop\build\icon.ico",
  [string]$PreviewDir = "D:\projects\PersonIP\PersonWEB\desktop\build\_diag"
)

Add-Type -AssemblyName System.Drawing
Add-Type -AssemblyName System.Drawing.Common -ErrorAction SilentlyContinue

$sizes = @(16, 20, 24, 32, 40, 48, 64, 128, 256)
$bg = [System.Drawing.Color]::FromArgb(255, 26, 26, 26)      # #1A1A1A
$fg = [System.Drawing.Color]::FromArgb(255, 242, 237, 227)   # #F2EDE3
$ac = [System.Drawing.Color]::FromArgb(255, 232, 163, 61)    # #E8A33D

$installed = @([System.Drawing.FontFamily]::Families | ForEach-Object { $_.Name })
$family = @('Arial Black', 'Segoe UI Black', 'Impact', 'Arial') |
  Where-Object { $installed -contains $_ } | Select-Object -First 1
if (-not $family) { $family = 'Arial' }

function New-RoundedPath([single]$w, [single]$h, [single]$r) {
  $p = [System.Drawing.Drawing2D.GraphicsPath]::new()
  $d = $r * 2
  $p.AddArc(0, 0, $d, $d, 180, 90)
  $p.AddArc($w - $d, 0, $d, $d, 270, 90)
  $p.AddArc($w - $d, $h - $d, $d, $d, 0, 90)
  $p.AddArc(0, $h - $d, $d, $d, 90, 90)
  $p.CloseFigure()
  return $p
}

# 在 S×S 画布上绘制完整图标（S 为大尺寸，用于超采样）
function New-IconBig([int]$S) {
  $bmp = [System.Drawing.Bitmap]::new($S, $S, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAlias
  $g.Clear([System.Drawing.Color]::Transparent)

  $pad = [single]($S * 0.035)
  $side = [single]($S - 2 * $pad)
  $radius = [single]($side * 0.235)
  $g.TranslateTransform($pad, $pad)

  $path = New-RoundedPath $side $side $radius
  $b = [System.Drawing.SolidBrush]::new($bg)
  $g.FillPath($b, $path); $b.Dispose()

  # 底部暖橙条
  $barH = [single]($side * 0.088)
  $barW = [single]($side * 0.40)
  $barX = [single](($side - $barW) / 2)
  $barY = [single]($side * 0.775)
  $bar = New-RoundedPath $barW $barH ($barH / 2)
  $g.TranslateTransform($barX, $barY)
  $ab = [System.Drawing.SolidBrush]::new($ac)
  $g.FillPath($ab, $bar); $ab.Dispose()
  $g.TranslateTransform(-$barX, -$barY)
  $bar.Dispose()

  # 字标 P：用 GraphicsPath 取字形轮廓，再按目标框缩放，最后描边加粗
  # （纯 DrawString 在小尺寸会变细，描边加粗是最稳的做法）
  $glyph = [System.Drawing.Drawing2D.GraphicsPath]::new()
  $fmt = [System.Drawing.StringFormat]::GenericTypographic
  $glyph.AddString('P', [System.Drawing.FontFamily]::new($family), [int][System.Drawing.FontStyle]::Bold, 100, [System.Drawing.PointF]::new(0, 0), $fmt)
  $gb = $glyph.GetBounds()
  $maxW = [single]($side * 0.46)
  $maxH = [single]($side * 0.50)
  $scale = [Math]::Min($maxW / $gb.Width, $maxH / $gb.Height)
  $tw = [single]($gb.Width * $scale)
  $th = [single]($gb.Height * $scale)
  $tx = [single](($side - $tw) / 2 - $gb.X * $scale)
  $ty = [single]($side * 0.385 - $th / 2 - $gb.Y * $scale)
  $mtx = [System.Drawing.Drawing2D.Matrix]::new()
  $mtx.Translate($tx, $ty)
  $mtx.Scale($scale, $scale)
  $glyph.Transform($mtx)
  $mtx.Dispose()

  $fb = [System.Drawing.SolidBrush]::new($fg)
  $g.FillPath($fb, $glyph)
  # 描边加粗：笔画外扩约 2.4% 边长
  $pen = [System.Drawing.Pen]::new($fg, [single]($side * 0.042))
  $pen.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round
  $g.DrawPath($pen, $glyph)
  $pen.Dispose(); $fb.Dispose(); $glyph.Dispose(); $path.Dispose(); $g.Dispose()
  return $bmp
}

function New-IconBitmap([int]$s) {
  $K = 8
  [int]$canvas = $s * $K
  if ($canvas -lt 320) { $canvas = 320 }
  $big = New-IconBig $canvas
  $bmp = [System.Drawing.Bitmap]::new([int]$s, [int]$s, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $g.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
  $g.Clear([System.Drawing.Color]::Transparent)
  $g.DrawImage($big, [System.Drawing.Rectangle]::new(0, 0, [int]$s, [int]$s))
  $g.Dispose()
  $big.Dispose()
  if ($bmp.Width -ne $s) { throw "尺寸异常：期望 $s 实际 $($bmp.Width)" }
  return $bmp
}

# 生成各尺寸 PNG 字节
$entries = @()
foreach ($s in $sizes) {
  $bmp = New-IconBitmap $s
  $ms = [System.IO.MemoryStream]::new()
  $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
  $entries += [pscustomobject]@{ Size = $s; Bytes = $ms.ToArray() }
  $bmp.Dispose(); $ms.Dispose()
}

# 打包 ICO（PNG-in-ICO，Vista+ 支持所有尺寸）
$tmp = [System.IO.MemoryStream]::new()
$bw = [System.IO.BinaryWriter]::new($tmp)
$bw.Write([UInt16]0); $bw.Write([UInt16]1); $bw.Write([UInt16]$entries.Count)
$offset = 6 + 16 * $entries.Count
foreach ($e in $entries) {
  $dim = if ($e.Size -ge 256) { 0 } else { $e.Size }
  $bw.Write([Byte]$dim); $bw.Write([Byte]$dim)
  $bw.Write([Byte]0); $bw.Write([Byte]0)
  $bw.Write([UInt16]1); $bw.Write([UInt16]32)
  $bw.Write([UInt32]$e.Bytes.Length)
  $bw.Write([UInt32]$offset)
  $offset += $e.Bytes.Length
}
foreach ($e in $entries) { $bw.Write($e.Bytes) }
$bw.Flush()
[System.IO.File]::WriteAllBytes($OutIco, $tmp.ToArray())
$bw.Dispose(); $tmp.Dispose()

# 输出母图与各尺寸预览（小尺寸放大 6 倍便于肉眼检查）
New-Item -ItemType Directory -Force -Path $PreviewDir | Out-Null
foreach ($s in @(256, 48, 32, 16)) {
  $bmp = New-IconBitmap $s
  $bmp.Save((Join-Path $PreviewDir "new-$s.png"), [System.Drawing.Imaging.ImageFormat]::Png)
  if ($s -le 48) {
    $zoom = [System.Drawing.Bitmap]::new($s * 6, $s * 6)
    $gz = [System.Drawing.Graphics]::FromImage($zoom)
    $gz.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::NearestNeighbor
    $gz.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::Half
    $gz.Clear([System.Drawing.Color]::FromArgb(255, 240, 240, 240))
    $gz.DrawImage($bmp, 0, 0, $s * 6, $s * 6)
    $gz.Dispose()
    $zoom.Save((Join-Path $PreviewDir "new-$s-zoom6.png"), [System.Drawing.Imaging.ImageFormat]::Png)
    $zoom.Dispose()
  }
  $bmp.Dispose()
}

"icon.ico written: $OutIco ($([Math]::Round((Get-Item $OutIco).Length / 1KB, 1)) KB), font=$family, sizes: $($sizes -join ',')"
