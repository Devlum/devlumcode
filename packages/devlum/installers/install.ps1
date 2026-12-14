# Devlum Code installer for Windows (PowerShell 5.1+). Downloads the release zip from GitHub, checks its SHA-256 and
# puts devlum.exe in %USERPROFILE%\.devlum\bin. See docs/devlum/distribucion.md.
#   irm https://github.com/Devlum/devlumcode/releases/latest/download/install.ps1 | iex
param(
  [string]$Version = $env:VERSION,
  [switch]$NoModifyPath
)
$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue"

$Repo = if ($env:DEVLUM_REPO) { $env:DEVLUM_REPO } else { "Devlum/devlumcode" }
$InstallDir = if ($env:DEVLUM_INSTALL_DIR) { $env:DEVLUM_INSTALL_DIR } else { Join-Path $env:USERPROFILE ".devlum\bin" }

$arch = if ($env:PROCESSOR_ARCHITEW6432) { $env:PROCESSOR_ARCHITEW6432 } else { $env:PROCESSOR_ARCHITECTURE }
$cpu = switch ($arch) {
  "AMD64" { "x64" }
  "ARM64" { "arm64" }
  default { throw "Unsupported architecture: $arch" }
}
$target = "windows-$cpu"
if ($cpu -eq "x64") {
  # The default x64 build needs AVX2 (processor feature 40); older CPUs get the baseline build.
  Add-Type -MemberDefinition '[DllImport("kernel32.dll")] public static extern bool IsProcessorFeaturePresent(int f);' -Name K32 -Namespace Devlum
  if (-not [Devlum.K32]::IsProcessorFeaturePresent(40)) { $target = "$target-baseline" }
}

$base = if ($Version) { "https://github.com/$Repo/releases/download/v$($Version.TrimStart('v'))" } else { "https://github.com/$Repo/releases/latest/download" }
$archive = "devlum-$target.zip"
$tmp = Join-Path ([IO.Path]::GetTempPath()) ("devlum-" + [Guid]::NewGuid())
New-Item -ItemType Directory -Path $tmp | Out-Null
try {
  Write-Host "Downloading Devlum Code ($target)..."
  Invoke-WebRequest -Uri "$base/$archive" -OutFile (Join-Path $tmp $archive)
  Invoke-WebRequest -Uri "$base/SHA256SUMS" -OutFile (Join-Path $tmp "SHA256SUMS")

  $line = Get-Content (Join-Path $tmp "SHA256SUMS") | Where-Object { ($_ -split "\s+")[1] -in @($archive, "*$archive") } | Select-Object -First 1
  if (-not $line) { throw "$archive is not in SHA256SUMS" }
  $expected = ($line -split "\s+")[0].ToLower()
  $actual = (Get-FileHash (Join-Path $tmp $archive) -Algorithm SHA256).Hash.ToLower()
  if ($expected -ne $actual) { throw "Checksum mismatch, not installing" }

  Expand-Archive -Path (Join-Path $tmp $archive) -DestinationPath $tmp -Force
  New-Item -ItemType Directory -Path $InstallDir -Force | Out-Null
  Copy-Item (Join-Path $tmp "devlum.exe") (Join-Path $InstallDir "devlum.exe") -Force
  Write-Host "Installed: $InstallDir\devlum.exe"
} finally {
  Remove-Item -Recurse -Force $tmp -ErrorAction SilentlyContinue
}

if (-not $NoModifyPath) {
  $userPath = [Environment]::GetEnvironmentVariable("Path", "User")
  if (($userPath -split ";") -notcontains $InstallDir) {
    [Environment]::SetEnvironmentVariable("Path", "$InstallDir;$userPath", "User")
    Write-Host "Added $InstallDir to your PATH. Open a new terminal."
  }
}
Write-Host "Run: devlum"
