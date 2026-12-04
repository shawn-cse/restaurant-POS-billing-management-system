<#
.SYNOPSIS
    Automated prerequisite check, install, build, and startup script for Urban Bite.

.DESCRIPTION
    Dynamically inspects package.json and environment configuration, verifies or
    installs Node.js and pnpm on Windows, installs workspace dependencies,
    builds the project, and starts the development servers. Each major step
    automatically retries once on failure.
#>
[CmdletBinding()]
param(
    [switch]$SkipInstall,
    [switch]$SkipBuild,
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
                    try {
                        & $OnRetry
                    }
                    catch {
                        Write-Warn "Retry preparation warning: $($_.Exception.Message)"
                    }
                }
            }
            else {
                throw "$StepName failed after $maxAttempts attempt(s): $($_.Exception.Message)"
            }
        }
    }
}

function Test-CommandExists {
    param([string]$Name)
    return $null -ne (Get-Command $Name -ErrorAction SilentlyContinue)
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
    # Matches package.json engines.node: "^24.15.0 || >=26.0.0"
    return (($Version.Major -eq 24 -and $Version -ge [version]'24.15.0') -or ($Version.Major -ge 26))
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
        EnginesNode  = if ($pkg.engines -and $pkg.engines.node) { $pkg.engines.node } else { '>=22' }
        PkgManager   = if ($pkg.packageManager) { $pkg.packageManager } else { 'pnpm' }
        FrontendUrl  = $frontendUrl
        FrontendPort = $frontendPort
        BackendPort  = $backendPort
    }
}

function Ensure-Prerequisites {
    param($Config)

    Write-Step "Checking Prerequisites (Node.js & pnpm)"

    $nodeVersionObj = Get-NodeVersion
    if (-not (Test-NodeVersionSupported -Version $nodeVersionObj)) {
        if ($null -eq $nodeVersionObj) {
            Write-Warn "Node.js is not installed. Installing Node.js LTS via winget..."
        }
        else {
            Write-Warn "Node.js v$nodeVersionObj detected (project expects $($Config.EnginesNode)). Installing/updating Node.js LTS via winget..."
        }

        if (-not (Test-CommandExists 'winget')) {
            throw "winget is not available. Please install Node.js ($($Config.EnginesNode)) manually from https://nodejs.org/ and re-run this script."
        }

        Invoke-WithRetry -StepName "Install Node.js LTS" -Action {
            & winget install -e --id OpenJS.NodeJS.LTS --accept-package-agreements --accept-source-agreements
        } -OnRetry {
            Refresh-SessionPath
        }

        Refresh-SessionPath
        $nodeVersionObj = Get-NodeVersion
        if ($null -eq $nodeVersionObj) {
            throw "Node.js installation completed, but 'node' is still not on PATH. Please reopen your terminal and run this script again."
        }
    }

    $nodeVersion = (& node -v).Trim()
    Write-Success "Node.js $nodeVersion detected"

    if (-not (Test-CommandExists 'pnpm')) {
        Write-Warn "pnpm is not installed. Installing pnpm..."
        Invoke-WithRetry -StepName "Install pnpm" -Action {
            if (Test-CommandExists 'corepack') {
                try {
                    & corepack enable
                    if ($LASTEXITCODE -eq 0 -and (Test-CommandExists 'pnpm')) {
                        return
                    }
                }
                catch {}
            }
            if (-not (Test-CommandExists 'npm')) {
                throw "npm is not available to install pnpm."
            }
            & npm install -g pnpm
        } -OnRetry {
            Refresh-SessionPath
        }

        Refresh-SessionPath
        if (-not (Test-CommandExists 'pnpm')) {
            throw "pnpm installation completed, but 'pnpm' is still not on PATH. Please reopen your terminal and run this script again."
        }
    }

    $pnpmVersion = (& pnpm -v).Trim()
    Write-Success "pnpm $pnpmVersion detected"
}

function Test-PortInUse {
    param([int]$Port)
    try {
        $conn = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
        return $null -ne $conn
    }
    catch {
        return $false
    }
}

# ==============================================================================
# Main Execution Flow
# ==============================================================================
try {
    $config = Read-ProjectConfig

    Write-Host "============================================================" -ForegroundColor Cyan
    Write-Host "  $($config.Name) - Automated Project Runner" -ForegroundColor White
    Write-Host "  Root: $ProjectRoot" -ForegroundColor Gray
    Write-Host "============================================================" -ForegroundColor Cyan

    # 1. Prerequisites
    Ensure-Prerequisites -Config $config

    # 2. Install dependencies
    if (-not $SkipInstall) {
        Write-Step "Installing Project Dependencies (pnpm install)"
        Invoke-WithRetry -StepName "pnpm install" -Action {
            & pnpm install
        } -OnRetry {
            Refresh-SessionPath
        }
        Write-Success "Dependencies installed and workspace postinstall completed"
    }
    else {
        Write-Info "Skipping dependency installation (-SkipInstall)"
    }

    # 3. Build project
    if (-not $SkipBuild -and $config.Scripts.PSObject.Properties['build']) {
        Write-Step "Building Project (pnpm build)"
        Invoke-WithRetry -StepName "pnpm build" -Action {
            & pnpm build
        }
        Write-Success "Project built successfully"
    }
    elseif ($SkipBuild) {
        Write-Info "Skipping build (-SkipBuild)"
    }

    # 4. Run project
    if (-not $config.Scripts.PSObject.Properties['dev']) {
        throw "No 'dev' script found in package.json."
    }

    Write-Step "Starting Project (pnpm dev)"
    if (Test-PortInUse -Port $config.FrontendPort) {
        Write-Warn "Port $($config.FrontendPort) is already in use. Another frontend instance may be running."
    }
    if (Test-PortInUse -Port $config.BackendPort) {
        Write-Warn "Port $($config.BackendPort) is already in use. Another backend instance may be running."
    }

    Write-Info "Frontend URL : $($config.FrontendUrl)"
    Write-Info "Backend Port : $($config.BackendPort)"
    Write-Info "Press Ctrl + C to stop the servers."

    if ($DryRun) {
        Write-Success "DryRun completed. Skipping 'pnpm dev' startup."
        exit 0
    }

    $browserJob = $null
    if (-not $NoBrowser) {
        Write-Info "Browser will open automatically at $($config.FrontendUrl) once the frontend is ready."
        $browserJob = Start-Job -ScriptBlock {
            param($url, $port)
            $deadline = (Get-Date).AddSeconds(120)
            $ready = $false
            while ((Get-Date) -lt $deadline) {
                try {
                    $client = New-Object System.Net.Sockets.TcpClient
                    $async = $client.BeginConnect('127.0.0.1', $port, $null, $null)
                    if ($async.AsyncWaitHandle.WaitOne(500, $false) -and $client.Connected) {
                        $client.EndConnect($async)
                        $client.Close()
                        $ready = $true
                        break
                    }
                    $client.Close()
                }
                catch {}
                Start-Sleep -Seconds 1
            }
            if ($ready) {
                Start-Process $url
            }
        } -ArgumentList $config.FrontendUrl, $config.FrontendPort
    }

    # Retry dev startup once only if it fails immediately (e.g., < 15 seconds)
    try {
        $devAttempt = 0
        while ($devAttempt -lt 2) {
            $devAttempt++
            $global:LASTEXITCODE = 0
            $startedAt = Get-Date
            & pnpm dev
            $exitCode = $LASTEXITCODE
            $elapsed = (Get-Date) - $startedAt

            if ($exitCode -eq 0) {
                break
            }

            if ($devAttempt -lt 2 -and $elapsed.TotalSeconds -lt 15) {
                Write-Warn "Development server exited early with code $exitCode. Retrying once in 2 seconds..."
                Start-Sleep -Seconds 2
            }
            else {
                throw "pnpm dev exited with code $exitCode."
            }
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
    Write-Err $_.Exception.Message
    exit 1
}
