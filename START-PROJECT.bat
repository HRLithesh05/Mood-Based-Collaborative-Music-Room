@echo off
cls
echo.
echo ╔════════════════════════════════════════════════════════════════════╗
echo ║         MOOD-BASED COLLABORATIVE MUSIC ROOM - STARTUP              ║
echo ╚════════════════════════════════════════════════════════════════════╝
echo.

REM Change to project root
cd /d "c:\Users\HR Lithesh\Downloads\fsd project\Mood-Based-Collaborative-Music-Room"

echo [STEP 1/3] Checking MongoDB connection...
echo.

REM Test if MongoDB is running
echo db.stats() | mongo mood-room --quiet >nul 2>&1
if errorlevel 1 (
    echo [!] MongoDB is NOT running!
    echo.
    echo Please start MongoDB first:
    echo   Option 1: net start MongoDB
    echo   Option 2: Open MongoDB Compass
    echo.
    pause
    exit /b 1
) else (
    echo [✓] MongoDB is running
)

echo.
echo [STEP 2/3] Starting Backend Server...
echo.
echo Opening Terminal 1 for Backend...
echo Running: npm run dev:server
echo.

REM Start backend in new window
start "Mood Room - Backend" cmd /k "cd /d "%CD%" && echo [BACKEND SERVER] Starting... && npm run dev:server"

REM Wait a bit for backend to start
timeout /t 5 /nobreak >nul

echo.
echo [STEP 3/3] Starting Frontend...
echo.
echo Opening Terminal 2 for Frontend...
echo Running: npm run dev:client
echo.

REM Start frontend in new window
start "Mood Room - Frontend" cmd /k "cd /d "%CD%" && echo [FRONTEND] Starting... && npm run dev:client"

echo.
echo ════════════════════════════════════════════════════════════════════
echo.
echo [✓] Both servers are starting!
echo.
echo Backend:  http://localhost:5000
echo Frontend: http://localhost:5173
echo.
echo Wait 10-15 seconds for both to start, then open:
echo   → http://localhost:5173
echo.
echo To stop: Close both terminal windows
echo.
echo ════════════════════════════════════════════════════════════════════
echo.
pause
