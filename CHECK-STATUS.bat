@echo off
cls
echo.
echo ╔════════════════════════════════════════════════════════════════════╗
echo ║              QUICK DIAGNOSTIC - MOOD ROOM PROJECT                  ║
echo ╚════════════════════════════════════════════════════════════════════╝
echo.

cd /d "c:\Users\HR Lithesh\Downloads\fsd project\Mood-Based-Collaborative-Music-Room"

echo [1] Checking Node.js installation...
node --version >nul 2>&1
if errorlevel 1 (
    echo    [X] Node.js NOT found! Install from nodejs.org
) else (
    for /f "tokens=*" %%i in ('node --version') do echo    [✓] Node.js %%i installed
)
echo.

echo [2] Checking npm installation...
npm --version >nul 2>&1
if errorlevel 1 (
    echo    [X] npm NOT found!
) else (
    for /f "tokens=*" %%i in ('npm --version') do echo    [✓] npm v%%i installed
)
echo.

echo [3] Checking MongoDB...
echo db.stats() | mongo mood-room --quiet >nul 2>&1
if errorlevel 1 (
    echo    [X] MongoDB is NOT running
    echo        Start with: net start MongoDB
) else (
    echo    [✓] MongoDB is running
)
echo.

echo [4] Checking project files...
if exist "package.json" (
    echo    [✓] Root package.json found
) else (
    echo    [X] Root package.json MISSING
)

if exist "apps\server\src\index.js" (
    echo    [✓] Server code found
) else (
    echo    [X] Server code MISSING
)

if exist "apps\client\src\main.jsx" (
    echo    [✓] Client code found
) else (
    echo    [X] Client code MISSING
)

if exist "apps\server\.env" (
    echo    [✓] Server .env found
) else (
    echo    [X] Server .env MISSING
)

if exist "apps\client\.env" (
    echo    [✓] Client .env found
) else (
    echo    [X] Client .env MISSING
)
echo.

echo [5] Checking dependencies...
if exist "node_modules" (
    echo    [✓] Root dependencies installed
) else (
    echo    [X] Root dependencies NOT installed
    echo        Run: npm install
)

if exist "apps\server\node_modules" (
    echo    [✓] Server dependencies installed
) else (
    echo    [X] Server dependencies NOT installed
    echo        Run: npm install
)

if exist "apps\client\node_modules" (
    echo    [✓] Client dependencies installed
) else (
    echo    [X] Client dependencies NOT installed
    echo        Run: npm install
)
echo.

echo [6] Checking React components...
if exist "apps\client\src\components\shared\TopAppBar.jsx" (
    echo    [✓] New React components found
) else (
    echo    [X] React components MISSING
)

if exist "apps\client\src\pages\JoinCreatePage.jsx" (
    echo    [✓] JoinCreatePage.jsx activated
) else (
    echo    [!] JoinCreatePage.jsx not activated
    echo        Run: activate-frontend.bat
)
echo.

echo ════════════════════════════════════════════════════════════════════
echo.
echo [SUMMARY]
echo.
echo If all checks pass, you can start the project:
echo   Option 1: Double-click START-PROJECT.bat
echo   Option 2: Run these commands in ROOT folder:
echo             Terminal 1: npm run dev:server
echo             Terminal 2: npm run dev:client
echo.
echo If checks failed:
echo   - Install missing dependencies: npm install
echo   - Start MongoDB: net start MongoDB
echo   - Check .env files are configured
echo.
echo ════════════════════════════════════════════════════════════════════
echo.
pause
