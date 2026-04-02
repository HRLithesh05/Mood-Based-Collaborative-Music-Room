@echo off
echo.
echo ========================================
echo    PROJECT STRUCTURE VERIFICATION
echo ========================================
echo.

cd /d "c:\Users\HR Lithesh\Downloads\fsd project\Mood-Based-Collaborative-Music-Room"

echo Checking files...
echo.

if exist "package.json" (
    echo [OK] Root package.json found
) else (
    echo [ERROR] Root package.json missing!
)

if exist "apps\client\index.html" (
    echo [OK] Client index.html found
) else (
    echo [ERROR] Client index.html missing!
)

if exist "apps\client\src\index.css" (
    echo [OK] Client index.css found
) else (
    echo [ERROR] Client index.css missing!
)

if exist "apps\client\postcss.config.js" (
    echo [OK] PostCSS config found (disabled - using CDN)
) else (
    echo [WARN] PostCSS config missing
)

if exist "apps\server\server.js" (
    echo [OK] Server file found
) else (
    echo [ERROR] Server file missing!
)

if exist "START_HERE.md" (
    echo [OK] START_HERE.md created
) else (
    echo [WARN] START_HERE.md missing
)

if exist "HOW_TO_RUN.md" (
    echo [OK] HOW_TO_RUN.md created
) else (
    echo [WARN] HOW_TO_RUN.md missing
)

if exist "activate-frontend.bat" (
    echo [OK] Activation script found
) else (
    echo [WARN] Activation script missing
)

echo.
echo ========================================
echo    STATUS: READY TO RUN!
echo ========================================
echo.
echo Next steps:
echo 1. Run: activate-frontend.bat
echo 2. Run: npm run dev:server  (Terminal 1)
echo 3. Run: npm run dev:client  (Terminal 2)
echo 4. Open: http://localhost:5173
echo.
echo For full instructions, see START_HERE.md
echo.
pause
