# Copies a photo into photos/, turned upright, made smaller and without any metadata.
param(
  [Parameter(Mandatory)] [string] $Photo,
  [Parameter(Mandatory)] [ValidatePattern('^[a-z0-9-]+$')] [string] $RecipeId
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$source = [System.Drawing.Image]::FromFile((Resolve-Path -LiteralPath $Photo).Path)
try {
  # The camera only notes which way up it was held; apply that before the note is dropped.
  if ($source.PropertyIdList -contains 0x0112) {
    $turn = switch ($source.GetPropertyItem(0x0112).Value[0]) {
      3 { 'Rotate180FlipNone' } 6 { 'Rotate90FlipNone' } 8 { 'Rotate270FlipNone' }
    }
    if ($turn) { $source.RotateFlip($turn) }
  }

  $factor = [Math]::Min(1.0, 1200 / [Math]::Max($source.Width, $source.Height))
  # A new picture starts without metadata.
  $copy = New-Object System.Drawing.Bitmap ([int]($source.Width * $factor)), ([int]($source.Height * $factor))
  $canvas = [System.Drawing.Graphics]::FromImage($copy)
  $canvas.InterpolationMode = 'HighQualityBicubic'
  $canvas.DrawImage($source, 0, 0, $copy.Width, $copy.Height)

  $jpeg = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object MimeType -eq 'image/jpeg'
  $options = New-Object System.Drawing.Imaging.EncoderParameters 1
  $options.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter ([System.Drawing.Imaging.Encoder]::Quality), ([long]80)

  $target = Join-Path (Split-Path $PSScriptRoot) "photos\$RecipeId.jpg"
  $copy.Save($target, $jpeg, $options)
  $canvas.Dispose(); $copy.Dispose()
  Write-Host "Saved $target. Now add 'image: $RecipeId.jpg' to data\recipes\$RecipeId.yaml"
} finally {
  $source.Dispose()
}
