@echo off
rem ============================================================
rem  Clinic Management System - one-time setup (run once)
rem  1) checks Node.js  2) installs packages  3) builds  4) creates the database
rem ============================================================
setlocal
cd /d "%~dp0.."

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js was not found. Install the LTS version from https://nodejs.org and run this script again.
  echo         See docs\software-requirements.txt for step-by-step instructions.
  pause
  exit /b 1
)

for /f "tokens=1 delims=." %%v in ('node -p "process.versions.node"') do set NODE_MAJOR=%%v
if %NODE_MAJOR% LSS 20 (
  echo [ERROR] Node.js 20 or newer is required. Found major version %NODE_MAJOR%.
  pause
  exit /b 1
)

echo [1/4] Installing packages...
if exist package-lock.json (
  call npm ci
) else (
  call npm install
)
if errorlevel 1 goto :fail

echo [2/4] Building the application...
call npm run build
if errorlevel 1 goto :fail

echo [3/4] Creating the database...
call node dist\server\migrate.cjs
if errorlevel 1 goto :fail

echo [4/4] Adding demo data (synthetic only)...
call npm run seed
if errorlevel 1 goto :fail

echo.
echo Setup finished. Start the clinic with scripts\start-clinic.bat
pause
exit /b 0

:fail
echo.
echo [ERROR] Setup failed. Read the messages above, fix the problem and run this script again.
pause
exit /b 1
