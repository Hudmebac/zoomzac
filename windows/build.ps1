# Builds windows/dist/ZoomZac-Setup.exe.
#
# Needs Inno Setup 6 (https://jrsoftware.org/isdl.php, or
# `winget install --id JRSoftware.InnoSetup -e`). The launcher is compiled with
# the C# compiler that comes with Windows, so no other tools are needed.
#
# Signing is automatic when CSC_LINK and CSC_KEY_PASSWORD are set
# (see windows/sign.ps1 and README.md).

$ErrorActionPreference = 'Stop'

$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$root = Split-Path -Parent $here
$version = (Get-Content (Join-Path $here 'version.txt') -Raw).Trim()

# --- tools -----------------------------------------------------------------
$csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if (-not (Test-Path $csc)) { $csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework\v4.0.30319\csc.exe' }
if (-not (Test-Path $csc)) { throw 'The .NET Framework C# compiler (csc.exe) was not found.' }

$candidates = @()
if ($env:ISCC) { $candidates += $env:ISCC }
if (${env:ProgramFiles(x86)}) { $candidates += (Join-Path ${env:ProgramFiles(x86)} 'Inno Setup 6\ISCC.exe') }
if ($env:ProgramFiles) { $candidates += (Join-Path $env:ProgramFiles 'Inno Setup 6\ISCC.exe') }
if ($env:LOCALAPPDATA) { $candidates += (Join-Path $env:LOCALAPPDATA 'Programs\Inno Setup 6\ISCC.exe') }
$onPath = Get-Command ISCC.exe -ErrorAction SilentlyContinue
if ($onPath) { $candidates += $onPath.Source }
$iscc = $candidates | Where-Object { $_ -and (Test-Path -LiteralPath $_) } | Select-Object -First 1
if (-not $iscc) {
    throw 'Inno Setup 6 was not found. Install it with: winget install --id JRSoftware.InnoSetup -e'
}
Write-Output "Using Inno Setup: $iscc"
Write-Output "Version: $version"

$buildDir = Join-Path $here 'build'
$distDir = Join-Path $here 'dist'
New-Item -ItemType Directory -Force $buildDir | Out-Null
New-Item -ItemType Directory -Force $distDir | Out-Null

# --- 1. launcher -----------------------------------------------------------
$launcher = Join-Path $buildDir 'ZoomZac.exe'
& $csc /nologo /target:winexe /optimize+ /platform:anycpu "/win32icon:$(Join-Path $root 'favicon.ico')" "/out:$launcher" (Join-Path $here 'launcher.cs')
if ($LASTEXITCODE -ne 0) { throw "Compiling the launcher failed (csc exit code $LASTEXITCODE)." }
Write-Output "Launcher: $launcher ($((Get-Item $launcher).Length) bytes)"

# --- 2. sign the launcher (when a certificate is configured) ---------------
if ($env:CSC_LINK) {
    & (Join-Path $here 'sign.ps1') -File $launcher
    if ($LASTEXITCODE -ne 0) { throw "Signing the launcher failed (exit code $LASTEXITCODE)." }
}

# --- 3. installer ----------------------------------------------------------
$setup = Join-Path $distDir 'ZoomZac-Setup.exe'
if (Test-Path $setup) { Remove-Item $setup -Force }

& $iscc "/DMyAppVersion=$version" (Join-Path $here 'installer.iss')
if ($LASTEXITCODE -ne 0) { throw "Inno Setup failed (ISCC exit code $LASTEXITCODE)." }
if (-not (Test-Path $setup)) { throw "Inno Setup did not write $setup" }

# --- 4. sign Setup.exe (when a certificate is configured) ------------------
if ($env:CSC_LINK) {
    & (Join-Path $here 'sign.ps1') -File $setup
    if ($LASTEXITCODE -ne 0) { throw "Signing the installer failed (exit code $LASTEXITCODE)." }
}
else {
    Write-Output 'Code signing: OFF - CSC_LINK is not set; ZoomZac-Setup.exe stays unsigned.'
}

$kb = [math]::Round((Get-Item $setup).Length / 1KB)
$sig = Get-AuthenticodeSignature -FilePath $setup
Write-Output "Installer: $setup ($kb KB) signature=$($sig.Status)"
