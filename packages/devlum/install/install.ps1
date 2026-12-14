# Devlum Code installer for Windows (PowerShell 5.1 or later).
#   irm https://github.com/Devlum/devlumcode/releases/latest/download/install.ps1 | iex
# Optional: $env:DEVLUM_VERSION = "0.1.0" before running; $env:DEVLUM_INSTALL_DIR to change the folder.
$ErrorActionPreference = "Stop"
$repo = if ($env:DEVLUM_RELEASES) { $env:DEVLUM_RELEASES } else { "https://github.com/Devlum/devlumcode/releases" }
$dir = if ($env:DEVLUM_INSTALL_DIR) { $env:DEVLUM_INSTALL_DIR } else { Join-Path $env:LOCALAPPDATA "Devlum\bin" }
$base = if ($env:DEVLUM_VERSION) { "$repo/download/v$($env:DEVLUM_VERSION.TrimStart('v'))" } else { "$repo/latest/download" }

$arch = if ($env:PROCESSOR_ARCHITECTURE -eq "ARM64") { "arm64" } else { "x64" }
$target = "windows-$arch"
if ($arch -eq "x64") {
  Add-Type -Namespace Devlum -Name Cpu -MemberDefinition '[DllImport("kernel32.dll")] public static extern bool IsProcessorFeaturePresent(int f);'
  # 40 = PF_AVX2_INSTRUCTIONS_AVAILABLE
  if (-not [Devlum.Cpu]::IsProcessorFeaturePresent(40)) { $target = "$target-baseline" }
}
$asset = "devlum-$target.zip"
$tmp = Join-Path ([IO.Path]::GetTempPath()) ("devlum-" + [guid]::NewGuid())
New-Item -ItemType Directory -Force -Path $tmp | Out-Null
try {
  Write-Host "Descargando Devlum Code ($target)..."
  [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
  Invoke-WebRequest -UseBasicParsing "$base/$asset" -OutFile (Join-Path $tmp $asset)
  Invoke-WebRequest -UseBasicParsing "$base/SHA256SUMS" -OutFile (Join-Path $tmp "SHA256SUMS")
  $line = Get-Content (Join-Path $tmp "SHA256SUMS") | Where-Object { $_ -match " $([regex]::Escape($asset))$" }
  $expected = ($line -split ' ')[0]
  $actual = (Get-FileHash (Join-Path $tmp $asset) -Algorithm SHA256).Hash.ToLower()
  if (-not $expected -or $expected -ne $actual) { throw "La descarga no coincide con SHA256SUMS; no se instaló." }
  New-Item -ItemType Directory -Force -Path $dir | Out-Null
  Expand-Archive -Force -Path (Join-Path $tmp $asset) -DestinationPath $dir
} finally {
  Remove-Item -Recurse -Force $tmp -ErrorAction SilentlyContinue
}
$userPath = [Environment]::GetEnvironmentVariable("Path", "User")
if (-not ($userPath -split ';' | Where-Object { $_ -eq $dir })) {
  [Environment]::SetEnvironmentVariable("Path", "$dir;$userPath", "User")
  Write-Host "Agregado a PATH (abre una terminal nueva)."
}
Write-Host "Listo: $dir\devlum.exe. Ejecuta 'devlum' en la carpeta de tu proyecto e inicia sesion con Devlum AI."
