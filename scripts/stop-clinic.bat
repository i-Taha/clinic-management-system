@echo off
rem ============================================================
rem  Clinic Management System - STOP (graceful)
rem  Creates data\stop.flag; the app notices within ~1 second, finishes
rem  its work, closes the database and releases its lock.
rem ============================================================
setlocal
cd /d "%~dp0.."

if not exist "data\runtime.json" (
  echo The clinic application does not appear to be running.
  exit /b 0
)

type nul > "data\stop.flag"
echo Stopping the clinic application...

set /a tries=0
:wait
if not exist "data\runtime.json" goto :stopped
set /a tries+=1
if %tries% GTR 15 goto :force
rem ping is used as a 1-second sleep because it behaves identically in every shell
ping -n 2 127.0.0.1 >nul
goto :wait

:force
echo The application did not stop in time. Forcing shutdown...
for /f "tokens=2 delims=:, " %%p in ('findstr /i "\"pid\"" "data\runtime.json"') do taskkill /PID %%p /F >nul 2>nul
del "data\runtime.json" >nul 2>nul
del "data\app.lock" >nul 2>nul
del "data\stop.flag" >nul 2>nul

:stopped
echo Stopped.
