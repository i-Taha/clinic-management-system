@echo off
rem Runs lint, type check, dependency rules, unit/API tests and the build.
rem UI automation (Playwright) and load tests are added in later sprints.
setlocal
cd /d "%~dp0.."

call npm run lint || goto :fail
call npm run typecheck || goto :fail
call npm run deps:check || goto :fail
call npm test || goto :fail
call npm run build || goto :fail

echo.
echo ALL CHECKS PASSED
exit /b 0

:fail
echo.
echo CHECKS FAILED - see messages above.
exit /b 1
