# Helper startup script for the chatbot service
# Copy this file content and modify paths based on your system

# On Windows PowerShell:
# =====================

# Step 1a: Start Ollama (if using Ollama)
Write-Host "Starting Ollama... (open in new terminal to keep running)"
# Start-Process "C:\Program Files\Ollama\ollama.exe" -ArgumentList "serve"

# Cleanup existing processes on used ports (to allow for a true restart)
Write-Host "Cleaning up old processes on ports 3000, 5000, 5001..."
foreach ($port in @(3000, 5000, 5001)) {
    $processes = Get-NetTCPConnection -LocalPort $port -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess -Unique
    foreach ($procId in $processes) {
        Write-Host "Killing process $procId on port $port"
        Stop-Process -Id $procId -Force -ErrorAction SilentlyContinue
    }
}

# Step 1b: Start the frontend and backend concurrently (from main project directory)
Write-Host "Starting frontend and backend servers..."
cd "C:\Users\RahulDas\OneDrive - IBM\Desktop\INDIA\Learning\ShopEasy"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "npm start"

# Step 2: Start the chatbot service
Write-Host "Searching for Python executable..."
$pythonPath = $null

# 1. Check if 'python' or 'python3' is in the PATH
$pythonCmd = Get-Command python, python3 -ErrorAction SilentlyContinue | Select-Object -First 1
if ($pythonCmd) {
    $pythonPath = $pythonCmd.Source
}

# 2. If not in PATH, search common installation directories
if (-not $pythonPath) {
    Write-Host "Python not found in PATH. Searching common locations..."
    $possiblePaths = @(
        "$env:LOCALAPPDATA\Programs\Python\Python*\python.exe",
        "$env:ProgramFiles\Python*\python.exe",
        "C:\Python*\python.exe",
        "$env:LOCALAPPDATA\Microsoft\WindowsApps\python3.exe",
        "$env:LOCALAPPDATA\Microsoft\WindowsApps\python.exe"
    )
    foreach ($p in $possiblePaths) {
        $found = Resolve-Path $p -ErrorAction SilentlyContinue | Select-Object -First 1
        if ($found) { $pythonPath = $found.Path; break }
    }
}

# 3. If Python is found, start the service. Otherwise, show an error.
if ($pythonPath) {
    Write-Host "Using Python executable: $pythonPath"
    $chatbotDir = "C:\Users\RahulDas\OneDrive - IBM\Desktop\INDIA\Learning\ShopEasy\chatbot-service"
    cd $chatbotDir

    # Set up and use a Python virtual environment for reliability
    $venvDir = Join-Path $chatbotDir ".venv"
    $venvPythonPath = Join-Path $venvDir "Scripts\python.exe"

    if (-not (Test-Path $venvDir)) {
        Write-Host "Creating Python virtual environment..."
        & $pythonPath -m venv $venvDir
        if ($LASTEXITCODE -ne 0) {
            Write-Host -ForegroundColor Red "ERROR: Failed to create virtual environment."; Read-Host "Press Enter to exit"; exit 1
        }
    }

    Write-Host "Installing/updating Python dependencies in virtual environment..."
    & $venvPythonPath -m pip install -r requirements.txt
    if ($LASTEXITCODE -ne 0) {
        Write-Host -ForegroundColor Red "ERROR: Failed to install Python dependencies. Please check your internet connection."; Read-Host "Press Enter to exit"; exit 1
    }

    Write-Host "Starting chatbot service..."
    Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$chatbotDir'; & '$venvPythonPath' server.py"
} else {
    Write-Host -ForegroundColor Red "ERROR: Python executable not found."
    Write-Host -ForegroundColor Yellow "Please install Python from python.org or the Microsoft Store and ensure it's added to your PATH."
}

# Step 3: Open browser
Write-Host "Opening browser..."
Start-Process "http://localhost:3000"

Write-Host "All services started!"
Write-Host "- Frontend: http://localhost:3000"
Write-Host "- Backend: http://localhost:5000"  
Write-Host "- Chatbot API: http://localhost:5001"
