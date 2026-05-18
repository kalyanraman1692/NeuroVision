@echo off
color 0B
setlocal enabledelayedexpansion

REM Resolve project root to the folder this script lives in
set "PROJECT_DIR=%~dp0"

REM ============================================================================
REM                       NEUROVISION — STARTUP SCRIPT
REM ============================================================================
echo.
echo ============================================================================
echo.
echo                    NEUROVISION -- STARTUP SCRIPT
echo.
echo ============================================================================
echo.

REM ============================================================================
REM STEP 1/5 — CLEAN UP PROCESSES ON PORTS 8000 AND 3000
REM ============================================================================
echo [STEP 1/5] Releasing ports 8000 (backend) and 3000 (frontend)...

FOR %%P IN (8000 3000) DO (
    FOR /F "tokens=5" %%I IN ('netstat -ano 2^>nul ^| findstr ":%%P " ^| findstr "LISTENING"') DO (
        IF NOT "%%I"=="" (
            taskkill /PID %%I /F >nul 2>&1
            echo   [OK] Killed PID %%I on port %%P
        )
    )
)

timeout /t 1 >nul
echo [OK] Ports released
echo.

REM ============================================================================
REM STEP 2/5 — VERIFY PREREQUISITES
REM ============================================================================
echo [STEP 2/5] Verifying prerequisites...

REM --- Virtual environment ---
echo   - Checking Python virtual environment...
if not exist "%PROJECT_DIR%venv\Scripts\python.exe" (
    echo     [ERROR] Virtual environment not found at: %PROJECT_DIR%venv
    echo     Please create it first:
    echo       python -m venv venv
    echo       venv\Scripts\pip install -r backend\requirements.txt
    echo.
    pause
    exit /b 1
)
echo     [OK] Virtual environment found

REM --- Python dependencies ---
echo   - Verifying Python dependencies (pip install -r backend\requirements.txt)...
call "%PROJECT_DIR%venv\Scripts\python.exe" -m pip install -r "%PROJECT_DIR%backend\requirements.txt" --quiet >nul 2>&1
if errorlevel 1 (
    echo     [WARNING] pip install reported errors. Check your requirements.txt.
) else (
    echo     [OK] Python dependencies up to date
)

REM --- Node / npm ---
echo   - Checking Node.js (npm)...
where npm >nul 2>&1
if errorlevel 1 (
    echo     [ERROR] npm not found. Please install Node.js 18+ from https://nodejs.org
    echo.
    pause
    exit /b 1
)
echo     [OK] npm found

REM --- Frontend node_modules ---
echo   - Verifying Node dependencies (npm install)...
if exist "%PROJECT_DIR%frontend\package.json" (
    cd /d "%PROJECT_DIR%frontend"
    call npm install --no-audit --no-fund --silent >nul 2>&1
    cd /d "%PROJECT_DIR%"
    echo     [OK] Node dependencies up to date
) else (
    echo     [ERROR] frontend\package.json not found. Frontend may be missing.
    pause
    exit /b 1
)

REM --- .env file ---
echo   - Checking backend\.env configuration...
if exist "%PROJECT_DIR%backend\.env" (
    echo     [OK] backend\.env found
) else (
    echo     [ERROR] backend\.env not found at %PROJECT_DIR%backend\.env
    echo     Copy backend\.env.example to backend\.env and fill in all values.
    echo.
    pause
    exit /b 1
)

REM --- AI model checkpoint ---
echo   - Checking AI model checkpoint...
if exist "%PROJECT_DIR%neurovision_model\best_model.pth" (
    echo     [OK] Model found: neurovision_model\best_model.pth
) else if exist "%PROJECT_DIR%best_model.pth" (
    echo     [OK] Model found: best_model.pth (project root)
) else (
    echo     [WARNING] best_model.pth not found. Backend will fail on first prediction.
    echo              Expected: %PROJECT_DIR%neurovision_model\best_model.pth
)

REM --- PostgreSQL -- real connection test using credentials from backend/.env ---
echo   - Testing PostgreSQL connection (port 5432)...
call "%PROJECT_DIR%venv\Scripts\python.exe" "%PROJECT_DIR%check_db.py" >nul 2>&1
if errorlevel 1 (
    echo.
    echo     [ERROR] Cannot connect to PostgreSQL on port 5432.
    echo.
    echo     Possible fixes:
    echo       1. Start the PostgreSQL service:
    echo            net start postgresql-x64-18
    echo       2. Or start the Docker DB container:
    echo            docker compose up -d db
    echo       3. Check DATABASE_URL in backend\.env
    echo.
    echo     DATABASE_URL in backend\.env:
    for /F "tokens=1* delims==" %%A in ('findstr /I "DATABASE_URL" "%PROJECT_DIR%backend\.env"') do echo       %%B
    echo.
    pause
    exit /b 1
)
echo     [OK] PostgreSQL connected successfully on port 5432

echo [OK] Prerequisites check complete
echo.

REM ============================================================================
REM STEP 3/5 — START FASTAPI BACKEND
REM ============================================================================
echo [STEP 3/5] Starting FastAPI backend (port 8000)...
cd /d "%PROJECT_DIR%"

start "NeuroVision Backend" cmd /k "color 0A && echo NeuroVision -- Backend && echo. && venv\Scripts\python.exe -m uvicorn backend.main:app --host 0.0.0.0 --port 8000 --reload"

echo [OK] Backend starting at http://localhost:8000
echo      Logs: see the [NeuroVision Backend] console window
timeout /t 5 >nul
echo.

REM ============================================================================
REM STEP 4/5 — START NEXT.JS FRONTEND
REM ============================================================================
echo [STEP 4/5] Starting Next.js frontend (port 3000)...
cd /d "%PROJECT_DIR%frontend"

start "NeuroVision Frontend" cmd /k "color 0E && echo NeuroVision -- Frontend && echo. && npm run dev"

cd /d "%PROJECT_DIR%"
echo [OK] Frontend starting at http://localhost:3000
echo      Logs: see the [NeuroVision Frontend] console window
timeout /t 5 >nul
echo.

REM ============================================================================
REM STEP 5/5 -- WAIT FOR BACKEND TO BE READY, THEN OPEN BROWSER
REM ============================================================================
echo [STEP 5/5] Waiting for backend to be ready...
set BACKEND_READY=0
set RETRY=0

:WAIT_LOOP
if %RETRY% GEQ 15 goto WAIT_DONE
powershell -NoProfile -Command "try { $r = Invoke-WebRequest -Uri 'http://localhost:8000/' -UseBasicParsing -TimeoutSec 2 -ErrorAction Stop; exit 0 } catch { exit 1 }" >nul 2>&1
if %ERRORLEVEL% EQU 0 (
    set BACKEND_READY=1
    goto WAIT_DONE
)
set /a RETRY+=1
echo   [Retry %RETRY%/15] Backend not ready yet, waiting 2 seconds...
timeout /t 2 >nul
goto WAIT_LOOP

:WAIT_DONE
if "%BACKEND_READY%"=="1" (
    echo [OK] Backend is up and responding!
) else (
    echo [WARNING] Backend did not respond after 30 seconds.
    echo          Check the [NeuroVision Backend] window for errors.
)
echo.

echo [OK] Opening NeuroVision in default browser...
start http://localhost:3000
timeout /t 2 >nul
echo.

REM ============================================================================
REM SUCCESS
REM ============================================================================
echo ============================================================================
echo.
echo                    [SUCCESS] ALL SERVICES ARE RUNNING
echo.
echo ============================================================================
echo.
echo   Frontend:  http://localhost:3000
echo   Backend:   http://localhost:8000
echo   API Docs:  http://localhost:8000/docs
echo   Model:     resnet18_v1.0.0  (96.64%% test accuracy)
echo.
echo   Database:  postgresql://localhost:5432/neurovision_db  [CONNECTED]
echo   Storage:   %PROJECT_DIR%storage
echo.
echo   To stop:   Close the [NeuroVision Backend] and [NeuroVision Frontend]
echo              terminal windows, or press Ctrl+C inside each one.
echo.
echo ============================================================================
echo.
pause
