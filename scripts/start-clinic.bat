@echo off
rem ============================================================
rem  Clinic Management System - START (one click, one process)
rem  Starts the app, waits until it is healthy, opens your browser.
rem  Close this window or run stop-clinic.bat to stop.
rem ============================================================
setlocal
cd /d "%~dp0.."

if not exist "dist\server\launcher.cjs" (
  echo [ERROR] The application is not built yet. Run scripts\setup-clinic.bat first.
  pause
  exit /b 1
)

node dist\server\launcher.cjs
if errorlevel 1 (
  echo.
  echo [ERROR] The clinic application stopped with an error. See data\logs for details.
  pause
  exit /b 1
)
