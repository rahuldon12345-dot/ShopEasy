# Comprehensive startup script for the ShopEasy 3-tier platform.
# Starts:
# - React frontend on port 3000
# - Node.js backend on port 5000
# - Python chatbot service on port 5001

$ErrorActionPreference = "Stop"

$portsToClean = @(3000, 5000, 5001)
$frontendUrl = "http://localhost:3000"
$backendHealthUrl = "http://localhost:5000/api/health"
$chatbotHealthUrl = "http://localhost:5001/health"
$scriptRoot = $PSScriptRoot
$serverDir = Join-Path $scriptRoot "server"
$clientDir = Join-Path $scriptRoot "client"
$chatbotDir = Join-Path $scriptRoot "chatbot-service"
$venvDir = Join-Path $chatbotDir ".venv"
$venvPython = Join-Path $venvDir "Scripts\python.exe"

function Write-Step {
    param([string]$Message)
    Write-Host ""
    Write-Host $Message -ForegroundColor Cyan
}

function Stop-PortProcesses {
    param([int[]]$Ports)

    foreach ($port in $Ports) {
        $connections = Get-NetTCPConnection -LocalPort $port -ErrorAction SilentlyContinue |
            Select-Object -ExpandProperty OwningProcess -Unique

        if (-not $connections) {
            Write-Host "  -> No active process found on port $port."
            continue
        }

        foreach ($procId in $connections) {
            $process = Get-Process -Id $procId -ErrorAction SilentlyContinue
            $procName = if ($process) { $process.ProcessName } else { "unknown" }
            Write-Host "  -> Stopping '$procName' (PID: $procId) on port $port"
            Stop-Process -Id $procId -Force -ErrorAction SilentlyContinue
        }
    }
}

function Find-PythonExecutable {
    $pythonCmd = Get-Command python -ErrorAction SilentlyContinue
    if ($pythonCmd) {
        return $pythonCmd.Source
    }

    $python3Cmd = Get-Command python3 -ErrorAction SilentlyContinue
    if ($python3Cmd) {
        return $python3Cmd.Source
    }

    $possiblePaths = @(
        "$env:LOCALAPPDATA\Programs\Python\Python*\python.exe",
        "$env:ProgramFiles\Python*\python.exe",
        "C:\Python*\python.exe",
        "$env:LOCALAPPDATA\Microsoft\WindowsApps\python3.exe",
        "$env:LOCALAPPDATA\Microsoft\WindowsApps\python.exe"
    )

    foreach ($pattern in $possiblePaths) {
        $match = Resolve-Path $pattern -ErrorAction SilentlyContinue | Select-Object -First 1
        if ($match) {
            return $match.Path
        }
    }

    return $null
}

function Wait-ForHttp {
    param(
        [string]$Url,
        [string]$FriendlyName,
        [int]$MaxWaitSeconds = 60
    )

    $startTime = Get-Date

    while (((Get-Date) - $startTime).TotalSeconds -lt $MaxWaitSeconds) {
        try {
            $response = Invoke-WebRequest -Uri $Url -UseBasicParsing -TimeoutSec 3 -ErrorAction Stop
            if ($response.StatusCode -ge 200 -and $response.StatusCode -lt 500) {
                Write-Host "  -> $FriendlyName is ready at $Url" -ForegroundColor Green
                return $true
            }
        } catch {
            Start-Sleep -Seconds 2
        }
    }

    Write-Host "  -> Timed out waiting for $FriendlyName at $Url" -ForegroundColor Yellow
    return $false
}

function Ensure-NpmAvailable {
    $npmCmd = Get-Command npm -ErrorAction SilentlyContinue
    if (-not $npmCmd) {
        throw "npm command not found. Please install Node.js and ensure npm is on PATH."
    }
    Write-Host "npm found at: $($npmCmd.Source)"
}

function Ensure-PythonEnvironment {
    $pythonPath = Find-PythonExecutable
    if (-not $pythonPath) {
        throw "Python was not found. Please install Python and ensure it is available on PATH."
    }

    Write-Host "Python found at: $pythonPath"

    if (-not (Test-Path $venvPython)) {
        Write-Host "Creating chatbot virtual environment..."
        & $pythonPath -m venv $venvDir
        if ($LASTEXITCODE -ne 0) {
            throw "Failed to create chatbot virtual environment."
        }
    }

    Write-Host "Validating chatbot dependencies..."
    & $venvPython -c "import flask, flask_cors, dotenv, requests" 2>$null
    if ($LASTEXITCODE -ne 0) {
        Write-Host "Installing chatbot dependencies..."
        & $venvPython -m pip install -r (Join-Path $chatbotDir "requirements.txt")
        if ($LASTEXITCODE -ne 0) {
            throw "Failed to install chatbot dependencies."
        }
    }
}

function Start-ServiceWindow {
    param(
        [string]$Title,
        [string]$WorkingDirectory,
        [string]$Command
    )

    Start-Process powershell -WorkingDirectory $WorkingDirectory -ArgumentList @(
        "-NoExit",
        "-Command",
        "`$Host.UI.RawUI.WindowTitle = '$Title'; $Command"
    ) | Out-Null
}

Write-Host "Starting all ShopEasy services from: $scriptRoot"
Write-Host "================================================="

Write-Step "Cleaning up old processes on ports: $($portsToClean -join ', ')"
Stop-PortProcesses -Ports $portsToClean

Write-Step "Checking local prerequisites"
Ensure-NpmAvailable
Ensure-PythonEnvironment

Write-Step "Starting ShopEasy backend"
Start-ServiceWindow -Title "ShopEasy Backend" -WorkingDirectory $serverDir -Command "npm start"

Write-Step "Starting ShopEasy frontend"
Start-ServiceWindow -Title "ShopEasy Frontend" -WorkingDirectory $clientDir -Command "`$env:BROWSER='none'; npm start"

Write-Step "Starting ShopEasy chatbot service"
Start-ServiceWindow -Title "ShopEasy Chatbot" -WorkingDirectory $chatbotDir -Command "& '$venvPython' server.py"

Write-Step "Waiting for services to become responsive"
$backendReady = Wait-ForHttp -Url $backendHealthUrl -FriendlyName "Backend API" -MaxWaitSeconds 45
$frontendReady = Wait-ForHttp -Url $frontendUrl -FriendlyName "Frontend" -MaxWaitSeconds 90
$chatbotReady = Wait-ForHttp -Url $chatbotHealthUrl -FriendlyName "Chatbot API" -MaxWaitSeconds 45

Write-Step "Opening ShopEasy in the browser"
Start-Process $frontendUrl

Write-Host ""
Write-Host "Startup summary"
Write-Host "  Frontend: $(if ($frontendReady) { 'READY' } else { 'CHECK WINDOW' }) - $frontendUrl"
Write-Host "  Backend:  $(if ($backendReady) { 'READY' } else { 'CHECK WINDOW' }) - http://localhost:5000"
Write-Host "  Chatbot:  $(if ($chatbotReady) { 'READY' } else { 'CHECK WINDOW' }) - http://localhost:5001"
Write-Host "================================================="
