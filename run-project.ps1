<#
.SYNOPSIS
    Smart, offline-aware prerequisite check, cached install/build, and launcher for UrbanBite.

.DESCRIPTION
    First run: verifies Node.js & pnpm (installing if needed), checks internet access,
    downloads workspace dependencies, initializes/seeds SQLite database, builds all apps,
    starts backend & frontend, and opens the default browser automatically.

    Subsequent runs: checks network status (online/offline), verifies local dependencies &
    build timestamps, skips redundant downloads and slow rebuilds when nothing changed,
    and launches immediately.
#>
[CmdletBinding()]
param(
    [switch]$ForceInstall,
    [switch]$ForceBuild,
    [switch]$SkipInstall,
    [switch]$SkipBuild,
    [switch]$Order,
    [switch]$Prod,
    [switch]$NoBrowser,
    [switch]$DryRun
)

$ErrorActionPreference = 'Stop'

# Resolve project root dynamically from script location
$ProjectRoot = if ($PSScriptRoot) { $PSScriptRoot } else { (Get-Location).Path }
Set-Location -LiteralPath $ProjectRoot

function Write-Step {
    param([string]$Message)
    Write-Host ""
    Write-Host "==> $Message" -ForegroundColor Cyan
}

function Write-Info {
    param([string]$Message)
    Write-Host "    $Message" -ForegroundColor Gray
}

function Write-Success {
    param([string]$Message)
    Write-Host "    [OK] $Message" -ForegroundColor Green
}

function Write-Warn {
    param([string]$Message)
    Write-Host "    [WARN] $Message" -ForegroundColor Yellow
}

function Write-Err {
    param([string]$Message)
    Write-Host "    [ERROR] $Message" -ForegroundColor Red
}

function Refresh-SessionPath {
    $machinePath = [Environment]::GetEnvironmentVariable('Path', 'Machine')
    $userPath = [Environment]::GetEnvironmentVariable('Path', 'User')
    $extraPaths = @(
        (Join-Path $env:ProgramFiles 'nodejs'),
        (Join-Path $env:APPDATA 'npm'),
        (Join-Path $env:LOCALAPPDATA 'pnpm')
    )
    $combined = @()
    foreach ($segment in (($machinePath -split ';') + ($userPath -split ';') + $extraPaths)) {
        if (-not [string]::IsNullOrWhiteSpace($segment) -and ($combined -notcontains $segment)) {
            $combined += $segment
        }
    }
    $env:Path = ($combined -join ';')
}

function Test-CommandExists {
    param([string]$Name)
    return $null -ne (Get-Command $Name -ErrorAction SilentlyContinue)
}

function Test-InternetConnectivity {
    # Fast TCP 443 check (< 2s) against npm registry and public DNS resolvers
    $targets = @(
        @{ Host = 'registry.npmjs.org'; Port = 443 },
        @{ Host = '1.1.1.1'; Port = 443 },
        @{ Host = '8.8.8.8'; Port = 443 }
    )
    foreach ($t in $targets) {
        $client = $null
        try {
            $client = New-Object System.Net.Sockets.TcpClient
            $async = $client.BeginConnect($t.Host, $t.Port, $null, $null)
            if ($async.AsyncWaitHandle.WaitOne(1500, $false) -and $client.Connected) {
                $client.EndConnect($async)
                $client.Close()
                return $true
            }
            $client.Close()
        }
        catch {
            if ($client) { try { $client.Close() } catch {} }
        }
    }
    return $false
}

function Invoke-WithRetry {
    param(
        [Parameter(Mandatory = $true)][string]$StepName,
        [Parameter(Mandatory = $true)][scriptblock]$Action,
        [int]$MaxRetries = 1,
        [int]$DelaySeconds = 2,
        [scriptblock]$OnRetry = $null
    )

    $attempt = 0
    $maxAttempts = 1 + $MaxRetries

    while ($attempt -lt $maxAttempts) {
        $attempt++
        $global:LASTEXITCODE = 0
        try {
            & $Action
            if ($LASTEXITCODE -and $LASTEXITCODE -ne 0) {
                throw "$StepName exited with code $LASTEXITCODE."
            }
            return
        }
        catch {
            Write-Warn "$StepName failed (attempt $attempt of $maxAttempts): $($_.Exception.Message)"
            if ($attempt -lt $maxAttempts) {
                Write-Info "Retrying $StepName in $DelaySeconds second(s)..."
                Start-Sleep -Seconds $DelaySeconds
                if ($OnRetry) {
                    try { & $OnRetry } catch { Write-Warn "Retry prep warning: $($_.Exception.Message)" }
                }
            }
            else {
                throw "$StepName failed after $maxAttempts attempt(s): $($_.Exception.Message)"
            }
        }
    }
}

function Get-NodeVersion {
    if (-not (Test-CommandExists 'node')) { return $null }
    try {
        $raw = (& node -v 2>$null).Trim()
        if ($raw -match '^v?(\d+\.\d+\.\d+)') {
            return [version]$Matches[1]
        }
    }
    catch {}
    return $null
}

function Test-NodeVersionSupported {
    param([version]$Version)
    if ($null -eq $Version) { return $false }
    return (($Version.Major -eq 24 -and $Version -ge [version]'24.15.0') -or ($Version.Major -ge 26))
}

function Get-InstallFingerprint {
    $files = @(
        'pnpm-lock.yaml',
        'package.json',
        'apps\backend\package.json',
        'apps\web\package.json',
        'packages\types\package.json'
    )
    $sb = New-Object System.Text.StringBuilder
    foreach ($rel in $files) {
        $full = Join-Path $ProjectRoot $rel
        if (Test-Path -LiteralPath $full) {
            $h = (Get-FileHash -LiteralPath $full -Algorithm SHA256).Hash
            [void]$sb.Append("$rel`:$h;")
        }
    }
    $bytes = [System.Text.Encoding]::UTF8.GetBytes($sb.ToString())
    $sha = [System.Security.Cryptography.SHA256]::Create()
    try {
        return ([System.BitConverter]::ToString($sha.ComputeHash($bytes))).Replace('-', '').ToLowerInvariant()
    }
    finally {
        $sha.Dispose()
    }
}

function Get-BuildFingerprint {
    $dirs = @(
        'packages\types\src',
        'apps\backend\src',
        'apps\backend\prisma',
        'apps\web\app',
        'apps\web\components',
        'apps\web\hooks',
        'apps\web\lib'
    )
    $singleFiles = @(
        'packages\types\tsconfig.json',
        'apps\backend\tsconfig.json',
        'apps\backend\nest-cli.json',
        'apps\web\next.config.ts',
        'apps\web\tsconfig.json',
        'pnpm-lock.yaml'
    )
    $maxTicks = 0L
    $fileCount = 0

    foreach ($rel in $dirs) {
        $full = Join-Path $ProjectRoot $rel
        if (Test-Path -LiteralPath $full) {
            $items = Get-ChildItem -LiteralPath $full -Recurse -File -ErrorAction SilentlyContinue
            foreach ($f in $items) {
                $fileCount++
                $ticks = $f.LastWriteTimeUtc.Ticks
                if ($ticks -gt $maxTicks) { $maxTicks = $ticks }
            }
        }
    }
    foreach ($rel in $singleFiles) {
        $full = Join-Path $ProjectRoot $rel
        if (Test-Path -LiteralPath $full) {
            $item = Get-Item -LiteralPath $full
            $fileCount++
            $ticks = $item.LastWriteTimeUtc.Ticks
            if ($ticks -gt $maxTicks) { $maxTicks = $ticks }
        }
    }
    return "$fileCount`:$maxTicks"
}

function Get-RunnerStatePath {
    return (Join-Path $ProjectRoot 'node_modules\.urbanbite-runner-state.json')
}

function Read-RunnerState {
    $path = Get-RunnerStatePath
    if (-not (Test-Path -LiteralPath $path)) { return $null }
    try {
        return (Get-Content -LiteralPath $path -Raw | ConvertFrom-Json)
    }
    catch {
        return $null
    }
}

function Save-RunnerState {
    param([string]$InstallHash, [string]$BuildStamp)
    $path = Get-RunnerStatePath
    $parent = Split-Path -Path $path -Parent
    if (-not (Test-Path -LiteralPath $parent)) { return }
    $obj = [PSCustomObject]@{
        installHash = $InstallHash
        buildStamp  = $BuildStamp
        updatedAt   = (Get-Date).ToString('o')
    }
    $obj | ConvertTo-Json | Set-Content -LiteralPath $path -Encoding UTF8
}

function Test-DependenciesReady {
    $required = @(
        'node_modules',
        'apps\backend\node_modules',
        'apps\web\node_modules',
        'packages\types\node_modules'
    )
    foreach ($rel in $required) {
        if (-not (Test-Path -LiteralPath (Join-Path $ProjectRoot $rel))) {
            return $false
        }
    }
    $prismaCandidates = @(
        'node_modules\.prisma\client\index.js',
        'apps\backend\node_modules\.prisma\client\index.js'
    )
    foreach ($cand in $prismaCandidates) {
        if (Test-Path -LiteralPath (Join-Path $ProjectRoot $cand)) {
            return $true
        }
    }
    $pnpmDir = Join-Path $ProjectRoot 'node_modules\.pnpm'
    if (Test-Path -LiteralPath $pnpmDir) {
        $match = Get-ChildItem -LiteralPath $pnpmDir -Filter '@prisma+client*' -Directory -ErrorAction SilentlyContinue |
            ForEach-Object { Join-Path $_.FullName 'node_modules\.prisma\client\index.js' } |
            Where-Object { Test-Path -LiteralPath $_ } |
            Select-Object -First 1
        if ($match) { return $true }
    }
    return $false
}

function Test-BuildArtifactsReady {
    $requiredOutputs = @(
        'packages\types\dist\index.js',
        'apps\backend\dist\main.js',
        'apps\web\.next\BUILD_ID'
    )
    foreach ($rel in $requiredOutputs) {
        if (-not (Test-Path -LiteralPath (Join-Path $ProjectRoot $rel))) {
            return $false
        }
    }
    return $true
}

function Read-ProjectConfig {
    $pkgPath = Join-Path $ProjectRoot 'package.json'
    if (-not (Test-Path -LiteralPath $pkgPath)) {
        throw "package.json not found in $ProjectRoot"
    }
    $pkg = Get-Content -LiteralPath $pkgPath -Raw | ConvertFrom-Json

    $frontendUrl = 'http://localhost:3000'
    $backendPort = 4001
    $envPath = Join-Path $ProjectRoot 'apps\backend\.env'
    if (Test-Path -LiteralPath $envPath) {
        $envLines = Get-Content -LiteralPath $envPath
        foreach ($line in $envLines) {
            if ($line -match '^\s*PORT\s*=\s*"?(\d+)"?') {
                $backendPort = [int]$Matches[1]
            }
            elseif ($line -match '^\s*CORS_ORIGIN\s*=\s*"?([^"\r\n]+)"?') {
                $firstOrigin = ($Matches[1] -split ',')[0].Trim()
                if (-not [string]::IsNullOrWhiteSpace($firstOrigin)) {
                    $frontendUrl = $firstOrigin
                }
            }
        }
    }

    $frontendPort = 3000
    if ($frontendUrl -match ':(\d+)') {
        $frontendPort = [int]$Matches[1]
    }

    return [PSCustomObject]@{
        Name         = if ($pkg.name) { $pkg.name } else { Split-Path $ProjectRoot -Leaf }
        Scripts      = $pkg.scripts
        EnginesNode  = if ($pkg.engines -and $pkg.engines.node) { $pkg.engines.node } else { '>=24.15.0' }
        FrontendUrl  = $frontendUrl.TrimEnd('/')
        FrontendPort = $frontendPort
        BackendPort  = $backendPort
    }
}

function Ensure-Prerequisites {
    param($Config, [bool]$IsOnline)

    Write-Step "Checking Prerequisites (Node.js & pnpm)"

    $nodeVersionObj = Get-NodeVersion
    if (-not (Test-NodeVersionSupported -Version $nodeVersionObj)) {
        if (-not $IsOnline) {
            throw "Internet connection required: Supported Node.js ($($Config.EnginesNode)) is not installed and cannot be downloaded while offline."
        }
        if ($null -eq $nodeVersionObj) {
            Write-Warn "Node.js is not installed. Installing Node.js LTS via winget..."
        }
        else {
            Write-Warn "Node.js v$nodeVersionObj detected (project expects $($Config.EnginesNode)). Updating Node.js LTS..."
        }

        if (-not (Test-CommandExists 'winget')) {
            throw "winget is not available. Please install Node.js ($($Config.EnginesNode)) from https://nodejs.org/ and re-run."
        }

        Invoke-WithRetry -StepName "Install Node.js LTS" -Action {
            & winget install -e --id OpenJS.NodeJS.LTS --accept-package-agreements --accept-source-agreements
        } -OnRetry { Refresh-SessionPath }

        Refresh-SessionPath
        $nodeVersionObj = Get-NodeVersion
        if ($null -eq $nodeVersionObj) {
            throw "Node.js installed, but 'node' is not in PATH yet. Reopen your terminal and run again."
        }
    }

    Write-Success "Node.js $(& node -v) ready"

    if (-not (Test-CommandExists 'pnpm')) {
        if (-not $IsOnline) {
            throw "Internet connection required: 'pnpm' is missing and cannot be installed while offline."
        }
        Write-Warn "pnpm is not installed. Installing pnpm..."
        Invoke-WithRetry -StepName "Install pnpm" -Action {
            if (Test-CommandExists 'corepack') {
                try {
                    & corepack enable
                    if ($LASTEXITCODE -eq 0 -and (Test-CommandExists 'pnpm')) { return }
                }
                catch {}
            }
            & npm install -g pnpm
        } -OnRetry { Refresh-SessionPath }

        Refresh-SessionPath
        if (-not (Test-CommandExists 'pnpm')) {
            throw "pnpm installed, but not yet on PATH. Reopen your terminal and run again."
        }
    }

    Write-Success "pnpm $(& pnpm -v) ready"
}

function Get-PortProcessInfo {
    param([int]$Port)
    try {
        $conn = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
        if ($null -eq $conn) { return $null }
        $proc = Get-Process -Id $conn.OwningProcess -ErrorAction SilentlyContinue
        return [PSCustomObject]@{
            Port = $Port
            Pid  = $conn.OwningProcess
            Name = if ($proc) { $proc.ProcessName } else { 'unknown' }
        }
    }
    catch {
        return $null
    }
}

# ==============================================================================
# Main Execution Flow
# ==============================================================================
try {
    $stopwatch = [System.Diagnostics.Stopwatch]::StartNew()
    $config = Read-ProjectConfig

    Write-Host "==================================================================" -ForegroundColor Cyan
    Write-Host "  UrbanBite - Smart Project Runner (Dhaka - Rd no. 324 Dhaka)" -ForegroundColor White
    Write-Host "  Root : $ProjectRoot" -ForegroundColor Gray
    Write-Host "==================================================================" -ForegroundColor Cyan

    # 1. Online / Offline Check
    Write-Step "Checking Network Connectivity"
    $isOnline = Test-InternetConnectivity
    if ($isOnline) {
        Write-Success "Status: ONLINE (internet connection verified)"
    }
    else {
        Write-Warn "Status: OFFLINE (no internet detected - using cached local resources and offline validation)"
    }

    # 2. Node & pnpm Prerequisites
    Ensure-Prerequisites -Config $config -IsOnline $isOnline

    # 3. Smart Dependency Verification (Download only on first run or lockfile change)
    $state = Read-RunnerState
    $installHash = Get-InstallFingerprint
    $depsReady = Test-DependenciesReady
    $installStampValid = ($null -ne $state) -and ($state.installHash -eq $installHash) -and $depsReady

    if ($SkipInstall) {
        Write-Info "Skipping dependency check (-SkipInstall)"
    }
    elseif (-not $ForceInstall -and $installStampValid) {
        Write-Step "Checking Workspace Dependencies"
        Write-Success "Already downloaded and up to date - skipping 'pnpm install'"
    }
    else {
        Write-Step "Installing Workspace Dependencies"
        if (-not $isOnline) {
            if ($depsReady -and -not $ForceInstall) {
                Write-Warn "Offline mode: cannot download updates - proceeding directly with existing local dependencies."
            }
            else {
                Write-Warn "Offline mode: attempting install from local pnpm store (--offline)..."
                $global:LASTEXITCODE = 0
                & pnpm install --offline
                if ($LASTEXITCODE -ne 0) {
                    if ($depsReady) {
                        Write-Warn "Offline store sync failed, continuing directly with existing local dependencies."
                    }
                    else {
                        throw "Internet connection required: Dependencies are missing and cannot be downloaded while offline. Connect to the internet and re-run."
                    }
                }
                else {
                    Write-Success "Dependencies restored from local offline store"
                }
            }
        }
        else {
            Invoke-WithRetry -StepName "pnpm install" -MaxRetries 1 -Action {
                & pnpm install --prefer-offline
            } -OnRetry { Refresh-SessionPath }
            Write-Success "Dependencies downloaded and workspace postinstall completed"
        }
        $depsReady = Test-DependenciesReady
        Save-RunnerState -InstallHash $installHash -BuildStamp $(if ($state) { $state.buildStamp } else { '' })
        $state = Read-RunnerState
    }

    # 3b. Auto-update turbo when online if a newer 2.x release is published
    if ($isOnline -and -not $SkipInstall -and (Test-CommandExists 'npm')) {
        $turboPkgPath = Join-Path $ProjectRoot 'node_modules\turbo\package.json'
        if (Test-Path -LiteralPath $turboPkgPath) {
            try {
                $curTurboRaw = (Get-Content -LiteralPath $turboPkgPath -Raw | ConvertFrom-Json).version
                $latestTurboRaw = (& npm view turbo version 2>$null | Out-String).Trim()
                if ($curTurboRaw -match '^(\d+\.\d+\.\d+)' -and $latestTurboRaw -match '^(\d+\.\d+\.\d+)') {
                    $curVer = [version]$curTurboRaw
                    $latVer = [version]$latestTurboRaw
                    if ($latVer -gt $curVer -and $latVer.Major -eq $curVer.Major) {
                        Write-Step "Updating turbo ($curVer -> $latVer)"
                        & pnpm add -D -w "turbo@^$latVer" --prefer-offline
                        if ($LASTEXITCODE -eq 0) {
                            $installHash = Get-InstallFingerprint
                            Save-RunnerState -InstallHash $installHash -BuildStamp $(if ($state) { $state.buildStamp } else { '' })
                            Write-Success "turbo updated to v$latVer"
                        }
                    }
                }
            }
            catch {}
        }
    }

    # 4. Ensure Environment, SQLite DB & Seed (via optimized bootstrap)
    Write-Step "Validating Environment & Database"
    & node (Join-Path $ProjectRoot 'scripts\bootstrap.mjs')
    if ($LASTEXITCODE -ne 0) {
        throw "Database bootstrap failed with exit code $LASTEXITCODE."
    }
    Write-Success "Environment, SQLite database, and seed verified"

    # 5. Build Verification (always run incremental build before launch so every run is verified)
    $buildStamp = Get-BuildFingerprint
    if ($SkipBuild) {
        Write-Info "Skipping build (-SkipBuild)"
    }
    else {
        Write-Step "Building Project"
        if (-not $depsReady) {
            throw "Cannot build project: workspace dependencies are missing. Connect to the internet and re-run to download required packages first."
        }
        try {
            Invoke-WithRetry -StepName "pnpm build" -MaxRetries $(if ($isOnline) { 1 } else { 0 }) -Action {
                & pnpm exec turbo run build --ui=stream
            } -OnRetry {
                if ($isOnline) {
                    Write-Info "Checking/downloading missing packages before retry..."
                    & pnpm install --prefer-offline
                }
            }
        }
        catch {
            if (-not $isOnline) {
                throw "Build failed while OFFLINE (cannot download missing resources without internet). Connect to the internet and re-run. Details: $($_.Exception.Message)"
            }
            throw "Build failed: $($_.Exception.Message)"
        }
        Save-RunnerState -InstallHash $installHash -BuildStamp $buildStamp
        Write-Success "Build completed cleanly"
    }

    # 6. Pre-launch Port Validation & URLs
    $openPath = if ($Order) { '/customer/order' } else { '/login' }
    $targetBrowserUrl = "$($config.FrontendUrl)$openPath"

    $feOwner = Get-PortProcessInfo -Port $config.FrontendPort
    $beOwner = Get-PortProcessInfo -Port $config.BackendPort

    Write-Step "Starting UrbanBite Servers"
    Write-Info "Mode            : $(if ($Prod) { 'Production (pre-built)' } else { 'Development (hot reload)' })"
    Write-Info "Network         : $(if ($isOnline) { 'Online' } else { 'Offline' })"
    Write-Info "Staff Login     : $($config.FrontendUrl)/login"
    Write-Info "Homepage        : $($config.FrontendUrl)/"
    Write-Info "Self-Order (QR) : $($config.FrontendUrl)/customer/order"
    Write-Info "Customer Screen : $($config.FrontendUrl)/customer-display"
    Write-Info "Kitchen (KDS)   : $($config.FrontendUrl)/kds"
    Write-Info "Setup completed in $([math]::Round($stopwatch.Elapsed.TotalSeconds, 1))s"

    if ($DryRun) {
        if ($null -ne $feOwner -or $null -ne $beOwner) {
            $busy = if ($null -ne $feOwner) { $feOwner } else { $beOwner }
            Write-Warn "Port $($busy.Port) is currently occupied by '$($busy.Name)' (PID $($busy.Pid))."
        }
        Write-Success "DryRun validation passed cleanly."
        exit 0
    }

    if ($null -ne $feOwner -and $null -ne $beOwner) {
        Write-Success "Servers are already listening (Frontend PID $($feOwner.Pid), Backend PID $($beOwner.Pid))."
        if (-not $NoBrowser) {
            Write-Info "Opening default browser at $targetBrowserUrl..."
            Start-Process $targetBrowserUrl
        }
        exit 0
    }
    elseif ($null -ne $feOwner -or $null -ne $beOwner) {
        $busy = if ($null -ne $feOwner) { $feOwner } else { $beOwner }
        throw "Port $($busy.Port) is already in use by process '$($busy.Name)' (PID $($busy.Pid)). Run 'Stop-Process -Id $($busy.Pid) -Force' or close that window and try again."
    }

    Write-Info "Press Ctrl + C to stop both servers."

    $browserJob = $null
    if (-not $NoBrowser) {
        Write-Info "Default browser will open automatically at $targetBrowserUrl once ready..."
        $browserJob = Start-Job -ScriptBlock {
            param($url, $fePort, $bePort)
            $deadline = (Get-Date).AddSeconds(120)
            $feReady = $false
            $beReady = $false
            while ((Get-Date) -lt $deadline) {
                foreach ($check in @(@{ Port = $fePort; IsFe = $true }, @{ Port = $bePort; IsFe = $false })) {
                    $c = $null
                    try {
                        $c = New-Object System.Net.Sockets.TcpClient
                        $a = $c.BeginConnect('127.0.0.1', $check.Port, $null, $null)
                        if ($a.AsyncWaitHandle.WaitOne(400, $false) -and $c.Connected) {
                            $c.EndConnect($a)
                            if ($check.IsFe) { $feReady = $true } else { $beReady = $true }
                        }
                        $c.Close()
                    }
                    catch {
                        if ($c) { try { $c.Close() } catch {} }
                    }
                }
                if ($feReady -and $beReady) {
                    Start-Sleep -Milliseconds 600
                    Start-Process $url
                    break
                }
                Start-Sleep -Milliseconds 700
            }
        } -ArgumentList $targetBrowserUrl, $config.FrontendPort, $config.BackendPort
    }

    try {
        if ($Prod) {
            $backendJob = Start-Job -ScriptBlock {
                param($rootDir)
                Set-Location -LiteralPath (Join-Path $rootDir 'apps\backend')
                & node dist\main.js
            } -ArgumentList $ProjectRoot
            try {
                Set-Location -LiteralPath (Join-Path $ProjectRoot 'apps\web')
                & pnpm start
            }
            finally {
                Stop-Job -Job $backendJob -ErrorAction SilentlyContinue
                Remove-Job -Job $backendJob -Force -ErrorAction SilentlyContinue
                Set-Location -LiteralPath $ProjectRoot
            }
        }
        else {
            & pnpm exec turbo run dev --ui=stream
        }
    }
    finally {
        if ($null -ne $browserJob) {
            Stop-Job -Job $browserJob -ErrorAction SilentlyContinue
            Remove-Job -Job $browserJob -Force -ErrorAction SilentlyContinue
        }
    }
}
catch {
    Write-Host ""
    Write-Err $_.Exception.Message
    exit 1
}
