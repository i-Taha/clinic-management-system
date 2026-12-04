@echo off
rem ============================================================
rem  Clinic Management System - LOAD TESTS (wrapper)
rem  Calls testing\performance\run-load-tests.ps1 with the same arguments, for example:
rem    scripts\run-load-tests.bat -Action Prepare
rem    scripts\run-load-tests.bat -Action JMeterSmoke
rem  Needs Java and Apache JMeter (see docs\software-requirements.txt and testing\performance\README.md).
rem ============================================================
setlocal
cd /d "%~dp0.."

where powershell >nul 2>nul
if errorlevel 1 (
  echo [ERROR] PowerShell was not found. It is part of Windows 10/11; repair it or run testing\performance\run-load-tests.ps1 by hand.
  exit /b 1
)

where java >nul 2>nul
if errorlevel 1 (
  if not exist "C:\Program Files\Eclipse Adoptium\jdk-17.0.21.9-hotspot\bin\java.exe" (
    echo [ERROR] Java was not found. Install a JDK 17 ^(for example Eclipse Temurin^), then run this script again.
    echo         See docs\software-requirements.txt and testing\performance\README.md.
    exit /b 1
  )
)

set "JMETER_FOUND="
where jmeter >nul 2>nul
if not errorlevel 1 set "JMETER_FOUND=1"
if exist "%USERPROFILE%\tools\apache-jmeter-5.6.3\bin\jmeter.bat" set "JMETER_FOUND=1"
if defined JMETER_HOME if exist "%JMETER_HOME%\bin\jmeter.bat" set "JMETER_FOUND=1"
if not defined JMETER_FOUND (
  echo [ERROR] Apache JMeter was not found. Install JMeter 5.6.x, then pass -JMeterHome ^<folder^> to this script or add it to PATH.
  echo         See docs\software-requirements.txt and testing\performance\README.md.
  exit /b 1
)

powershell -NoProfile -ExecutionPolicy Bypass -File "%CD%\testing\performance\run-load-tests.ps1" %*
exit /b %errorlevel%
