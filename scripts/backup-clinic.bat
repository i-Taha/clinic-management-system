@echo off
rem ============================================================
rem  Clinic Management System - BACKUP (encrypted)
rem  Safe wrapper around the supported path: the Admin API (POST /api/v1/backups).
rem  Asks for the administrator login and a backup passphrase; nothing is stored.
rem  The clinic must be running (scripts\start-clinic.bat). Optional: backup-clinic.bat http://127.0.0.1:4173
rem ============================================================
setlocal
cd /d "%~dp0.."

set "CLINIC_URL=%~1"
if "%CLINIC_URL%"=="" set "CLINIC_URL=http://127.0.0.1:4173"

where powershell >nul 2>nul
if errorlevel 1 (
  echo [ERROR] PowerShell was not found. Use the screen instead: start the clinic, sign in as Administrator, open Settings ^> Backup ^> Create backup.
  pause
  exit /b 1
)

powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0backup-clinic.ps1" -BaseUrl "%CLINIC_URL%"
set "RESULT=%errorlevel%"
pause
exit /b %RESULT%
