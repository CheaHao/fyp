<#
.SYNOPSIS
    PC-only MyKasih API capture - Android emulator + mitmproxy.

.DESCRIPTION
    This script:
    1. Starts mitmdump with the capture add-on
    2. Boots an Android emulator with HTTP proxy pointed at mitmdump
    3. Installs the mitmproxy CA certificate into the emulator
    4. Installs the MyKasih APK (if provided)

    All traffic from the MyKasih app is captured to:
        apps/api/scripts/mykasih-captured-apis.json

.NOTES
    Prerequisites:
    - Android Studio SDK (emulator + adb)
    - mitmproxy (pip install mitmproxy)
    - MyKasih APK file (download from APKMirror/APKPure)
      Download: https://apkpure.com/mykasih/com.dialog.mykasih
      Place as: apps/api/scripts/mykasih.apk

.EXAMPLE
    .\scripts\mykasih-capture-pc.ps1
    .\scripts\mykasih-capture-pc.ps1 -AvdName "Pixel_7_API_34"
    .\scripts\mykasih-capture-pc.ps1 -ApkPath "C:\Downloads\mykasih.apk"
#>

param(
    [string]$AvdName = "",
    [string]$ApkPath = "",
    [int]$ProxyPort = 8080
)

$ErrorActionPreference = "Stop"

# -- Paths -----------------------------------------------------------------
$SdkPath   = "$env:LOCALAPPDATA\Android\Sdk"
$Emulator  = "$SdkPath\emulator\emulator.exe"
$Adb       = "$SdkPath\platform-tools\adb.exe"
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$CaptureScript = Join-Path $ScriptDir "mykasih-capture.py"
$CaptureJson   = Join-Path $ScriptDir "mykasih-captured-apis.json"
$MitmCertDir   = "$env:USERPROFILE\.mitmproxy"

# -- Preflight checks ------------------------------------------------------
if (-not (Test-Path $Emulator)) {
    Write-Error "Android emulator not found at $Emulator. Install Android Studio."
}
if (-not (Test-Path $Adb)) {
    Write-Error "ADB not found at $Adb. Install Android SDK platform-tools."
}
if (-not (Get-Command mitmdump -ErrorAction SilentlyContinue)) {
    Write-Error "mitmdump not found. Run: pip install mitmproxy"
}
if (-not (Test-Path $CaptureScript)) {
    Write-Error "Capture script not found at $CaptureScript"
}

# -- Pick AVD --------------------------------------------------------------
if (-not $AvdName) {
    $avds = & $Emulator -list-avds 2>$null | Where-Object { $_ -match '\S' -and $_ -notmatch '^INFO' -and $_ -notmatch '^WARNING' -and $_ -notmatch '^ERROR' }
    if ($avds.Count -eq 0) {
        Write-Error "No AVDs found. Create one in Android Studio > Device Manager."
    }
    Write-Host ""
    Write-Host "=== Available AVDs ===" -ForegroundColor Cyan
    for ($i = 0; $i -lt $avds.Count; $i++) {
        Write-Host "  [$($i+1)] $($avds[$i])"
    }
    $pick = Read-Host "`nSelect AVD number (default: 1)"
    if (-not $pick) { $pick = 1 }
    $AvdName = $avds[[int]$pick - 1]
}
Write-Host ""
Write-Host "Using AVD: $AvdName" -ForegroundColor Green

# -- Find MyKasih APK ------------------------------------------------------
if (-not $ApkPath) {
    $defaultApk = Join-Path $ScriptDir "mykasih.apk"
    if (Test-Path $defaultApk) {
        $ApkPath = $defaultApk
    }
}
if ($ApkPath -and (Test-Path $ApkPath)) {
    Write-Host "MyKasih APK: $ApkPath" -ForegroundColor Green
} else {
    Write-Host ""
    Write-Host "  MyKasih APK not found." -ForegroundColor Yellow
    Write-Host "  Download from: https://apkpure.com/mykasih/com.dialog.mykasih" -ForegroundColor Yellow
    Write-Host "  Place as: apps\api\scripts\mykasih.apk" -ForegroundColor Yellow
    Write-Host "  Or install it manually via Play Store in the emulator." -ForegroundColor Yellow
    $ApkPath = ""
}

# -- Step 1: Generate mitmproxy CA cert (first-run) ------------------------
Write-Host ""
Write-Host "[1/5] Generating mitmproxy CA certificate..." -ForegroundColor Cyan
if (-not (Test-Path "$MitmCertDir\mitmproxy-ca-cert.cer")) {
    $proc = Start-Process mitmdump -ArgumentList "--listen-port $ProxyPort" -PassThru -WindowStyle Hidden
    Start-Sleep -Seconds 6
    Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue
    Start-Sleep -Seconds 1
}
$CaCert = "$MitmCertDir\mitmproxy-ca-cert.cer"
$CaCertPemCheck = "$MitmCertDir\mitmproxy-ca-cert.pem"
if ((Test-Path $CaCert) -or (Test-Path $CaCertPemCheck)) {
    Write-Host "  CA cert ready: $MitmCertDir" -ForegroundColor Green
} else {
    Write-Host "  WARNING: CA cert not found at $MitmCertDir" -ForegroundColor Yellow
    Write-Host "  Try running 'mitmdump' once manually, then Ctrl+C, to generate certs." -ForegroundColor Yellow
}

$CaCertPem = "$MitmCertDir\mitmproxy-ca-cert.pem"

# -- Step 2: Start emulator with proxy ------------------------------------
Write-Host ""
Write-Host "[2/5] Starting emulator with HTTP proxy on port $ProxyPort..." -ForegroundColor Cyan
$emulatorArgs = "-avd `"$AvdName`" -http-proxy http://127.0.0.1:$ProxyPort -no-snapshot-load -gpu swiftshader_indirect"
Start-Process $Emulator -ArgumentList $emulatorArgs -WindowStyle Normal
Write-Host "  Waiting for emulator to boot (this takes 30-90 seconds)..."

# Wait for device to be online
$timeout = 120
$elapsed = 0
$ErrorActionPreference = "Continue"
do {
    Start-Sleep -Seconds 5
    $elapsed += 5
    $state = $null
    try { $state = (& $Adb get-state 2>&1 | Where-Object { $_ -match '^(device|offline|unknown)$' } | Select-Object -First 1) } catch {}
    if ($elapsed % 15 -eq 0) { Write-Host "  ... waiting ($elapsed s)" }
} while ($state -ne "device" -and $elapsed -lt $timeout)
$ErrorActionPreference = "Stop"

if ($state -ne "device") {
    Write-Error "Emulator did not boot within $timeout seconds"
}

# Wait for boot animation to finish
Write-Host "  Device online, waiting for boot to complete..."
$ErrorActionPreference = "Continue"
& $Adb wait-for-device 2>$null
$bootTimeout = 60
$bootElapsed = 0
do {
    Start-Sleep -Seconds 3
    $bootElapsed += 3
    $booted = $null
    try { $booted = (& $Adb shell getprop sys.boot_completed 2>&1 | Where-Object { $_ -match '^1$' } | Select-Object -First 1) } catch {}
} while ($booted -ne "1" -and $bootElapsed -lt $bootTimeout)
$ErrorActionPreference = "Stop"

Write-Host "  Emulator booted!" -ForegroundColor Green

# -- Step 3: Install CA certificate ----------------------------------------
Write-Host "" 
Write-Host "[3/5] Installing mitmproxy CA certificate..." -ForegroundColor Cyan
$ErrorActionPreference = "Continue"
& $Adb push $CaCertPem "/sdcard/mitmproxy-ca-cert.pem" 2>$null

Write-Host "  Certificate pushed to /sdcard/. To install:" -ForegroundColor Yellow
Write-Host "    Settings > Security > Encryption & credentials" -ForegroundColor Yellow
Write-Host "    > Install a certificate > CA certificate" -ForegroundColor Yellow
Write-Host "    > Select mitmproxy-ca-cert.pem from internal storage" -ForegroundColor Yellow
Write-Host ""
Write-Host "  (On API 33+ you may need to allow 'Install anyway' for unknown certs)" -ForegroundColor Yellow

# -- Step 4: Install MyKasih APK ------------------------------------------
Write-Host ""
Write-Host "[4/5] Installing MyKasih app..." -ForegroundColor Cyan
if ($ApkPath) {
    & $Adb install -r $ApkPath 2>$null
    Write-Host "  MyKasih installed!" -ForegroundColor Green
} else {
    Write-Host "  No APK provided - install MyKasih from Play Store in the emulator." -ForegroundColor Yellow
    Write-Host "  Or download APK and run:  adb install mykasih.apk" -ForegroundColor Yellow
}
$ErrorActionPreference = "Stop"

# -- Step 5: Start mitmdump capture ----------------------------------------
Write-Host ""
Write-Host "[5/5] Starting mitmdump capture..." -ForegroundColor Cyan
Write-Host ""
Write-Host "  mitmdump is running on port $ProxyPort" -ForegroundColor Green
Write-Host "  All MyKasih API traffic -> mykasih-captured-apis.json" -ForegroundColor Green
Write-Host ""
Write-Host "  NOW:" -ForegroundColor Green
Write-Host "  1. Install the CA cert (see instructions above)" -ForegroundColor Green
Write-Host "  2. Open MyKasih app in the emulator" -ForegroundColor Green
Write-Host "  3. Browse 'Senarai Barangan', scan barcodes, etc." -ForegroundColor Green
Write-Host "  4. Press Ctrl+C here when done capturing" -ForegroundColor Green
Write-Host ""
Write-Host "  AFTER: node scripts/mykasih-analyze.js" -ForegroundColor Green
Write-Host ""

# Run mitmdump in foreground (blocks until Ctrl+C)
mitmdump -s $CaptureScript --listen-port $ProxyPort --set block_global=false
