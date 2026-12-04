@echo off
rem ============================================================================
rem  CLINIC MANAGEMENT SYSTEM - ONE-CLICK DEMO LAUNCHER
rem  Double-click this file. It will:
rem    1. do the first-time setup if needed (packages, build, database, demo data)
rem    2. start the clinic application (one process, runs only on this PC)
rem    3. open the application in your browser
rem    4. open CLINIC-LOGIN-CREDENTIALS.txt (all usernames and passwords)
rem  Press any key in this window to stop the clinic when you are done.
rem  Test mode (no browser or notepad, no pause): set CLINIC_DEMO_NO_UI=1
rem ============================================================================
setlocal EnableExtensions
title Clinic Management System - Demo Launcher
cd /d "%~dp0"

echo.
echo  ============================================================
echo   Clinic Management System - one-click demo
echo  ============================================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo  [ERROR] Node.js was not found.
  echo          Install the LTS version from https://nodejs.org , then double-click this file again.
  echo          Step-by-step help: docs\software-requirements.txt
  goto :fail
)

rem ---- 1. first-time setup (only runs when something is missing) ----
if not exist "node_modules" (
  echo  [setup] Installing packages ^(first time only, needs internet^)...
  call npm ci
  if errorlevel 1 goto :fail
)
if not exist "dist\server\launcher.cjs" (
  echo  [setup] Building the application ^(first time only^)...
  call npm run build
  if errorlevel 1 goto :fail
)
if not exist "data\db\clinic.db" (
  echo  [setup] Creating the database...
  call node dist\server\migrate.cjs
  if errorlevel 1 goto :fail
  echo  [setup] Adding synthetic demo data...
  call npm run seed
  if errorlevel 1 goto :fail
)

rem ---- 1b. add the showcase demo account once (idempotent seed) ----
if not exist "data\showcase-seeded.flag" (
  echo  [setup] Adding the showcase demo account...
  call npm run seed
  if errorlevel 1 goto :fail
  echo done> "data\showcase-seeded.flag"
)

rem ---- 2. already running? reuse it ----
set "URL="
for /f "usebackq delims=" %%U in (`powershell -NoProfile -Command "try{$r=Get-Content 'data\runtime.json' -Raw -ErrorAction Stop|ConvertFrom-Json; Get-Process -Id $r.pid -ErrorAction Stop|Out-Null; Invoke-RestMethod ($r.url+'/api/health') -TimeoutSec 3|Out-Null; $r.url}catch{}"`) do set "URL=%%U"
if defined URL (
  echo  [ok] The clinic is already running at %URL%
  set "ALREADY=1"
  goto :open
)

rem ---- 3. start the clinic (hidden in a minimised window) ----
echo  [start] Starting the clinic application...
if exist "data\runtime.json" del "data\runtime.json" >nul 2>nul
set "DEMO_SHOWCASE_ENABLED=true"
start "Clinic Management System server - leave open" /min node dist\server\launcher.cjs --no-open

echo  [start] Waiting until it is ready ^(up to 60 seconds^)...
for /f "usebackq delims=" %%U in (`powershell -NoProfile -Command "$u=$null; for($i=0;$i -lt 60 -and -not $u;$i++){ Start-Sleep 1; try{ $r=Get-Content 'data\runtime.json' -Raw -ErrorAction Stop|ConvertFrom-Json; Invoke-RestMethod ($r.url+'/api/health') -TimeoutSec 2|Out-Null; $u=$r.url }catch{} }; $u"`) do set "URL=%%U"
if not defined URL (
  echo  [ERROR] The clinic did not start in 60 seconds. Look in the folder data\logs for details.
  goto :fail
)

:open
echo.
echo  ------------------------------------------------------------
echo   The clinic is running at:  %URL%
echo   Logins are in:             CLINIC-LOGIN-CREDENTIALS.txt
echo  ------------------------------------------------------------
echo.
if "%CLINIC_DEMO_NO_UI%"=="1" (
  echo  [test mode] Not opening the browser or the credentials file.
  exit /b 0
)
start "" "%URL%"
start "" notepad "%~dp0CLINIC-LOGIN-CREDENTIALS.txt"

if defined ALREADY (
  echo  The clinic was already running before this launch, so it will keep running.
  echo  Press any key to close this window.
  pause >nul
  exit /b 0
)

echo  Press any key in this window to STOP the clinic and close it.
pause >nul

rem ---- 4. stop the clinic ----
echo  Stopping the clinic...
powershell -NoProfile -Command "try{ $r=Get-Content 'data\runtime.json' -Raw -ErrorAction Stop|ConvertFrom-Json; Stop-Process -Id $r.pid -Force -ErrorAction Stop }catch{}"
if exist "data\runtime.json" del "data\runtime.json" >nul 2>nul
echo  Stopped. You can close this window.
timeout /t 3 >nul
exit /b 0

:fail
echo.
echo  The launcher could not finish. Read the message above.
pause
exit /b 1
