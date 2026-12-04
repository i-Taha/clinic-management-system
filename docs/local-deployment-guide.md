# Local Deployment Guide

Status: **CURRENT** (corrected 2026-12-04, BUG-008). Every script and npm command named here exists; the static check is `src/app/tests/tooling-checks.test.ts` (TC-DEP-004). Do not claim success unless the application really starts and the health check passes.

Shortest way for a demo: double-click `START-CLINIC-DEMO.bat` in the project folder. It prepares everything on the first run and starts the clinic. The sections below are the step-by-step route.

Everything runs on one Windows 10/11 computer. No cloud, no separate database server, no multiple terminals.

## 1. Install required software
Follow `docs/software-requirements.txt`. For running the app you need only: Node.js LTS, Git, and a browser (Chrome or Edge). For tests add Playwright browsers; for load tests add Java, JMeter, .NET SDK, NBomber.

Quick check (PowerShell):
```powershell
node --version
npm --version
git --version
```

## 2. Get the project (first time)
Open PowerShell in the folder where you keep projects (example `C:\Projects`):
```powershell
cd C:\Projects
git clone https://github.com/<your-account>/clinic-management-system.git
cd clinic-management-system
```
(Or copy the project folder here.) Always run later commands from the project folder.

## 3. First-time setup (once) - script `scripts\setup-clinic.bat`
```powershell
scripts\setup-clinic.bat
```
It will: check Node/npm, run `npm ci`, build the user interface, create `.env` from `.env.example` if missing, create the encryption key (stored in `data\keys\`), run database migrations, and load **synthetic** demo data. Expected last line: `Setup complete.`

Manual equivalent (if you prefer commands):
```powershell
npm ci
npm run build
copy .env.example .env
npm run migrate
npm run seed
```

## 4. Start the application - script `scripts\start-clinic.bat`
Double-click `scripts\start-clinic.bat` (or `START-CLINIC-DEMO.bat`, which also prepares a first run) **or** in PowerShell:
```powershell
scripts\start-clinic.bat
```
It starts everything in **one process**, waits until `/api/health` is OK, then opens your browser at `http://127.0.0.1:4173`. If port 4173 is busy it picks a free port and prints the real URL.

## 5. Log in
Use the demo accounts in `docs/credentials.md` (for example `admin` / `Admin@123456`). Demo only; synthetic data only.

## 6. Verify the deployment (checklist)
1. Health: open `http://127.0.0.1:4173/api/health` -> shows status OK and each module "up".
2. Log in as each role.
3. Register a patient, book an appointment, check in.
4. Doctor visit, note, prescription, sign.
5. Invoice and cash payment.
6. Pharmacist dispenses; stock decreases.
7. Admin: audit log and "Verify integrity" -> OK.
8. Backup and restore round trip.
Record actual results in `testing/test-execution-report.md`.

## 7. Run the automated tests - script `scripts\run-tests.bat`
```powershell
scripts\run-tests.bat
```
Manual: unit and API: `npm test`; UI: `cd testing\automation; npx playwright test; npx playwright show-report`.

## 8. Run load tests - script `scripts\run-load-tests.bat`
Install Java, JMeter, .NET SDK first (see `docs/software-requirements.txt` sections 7-10 and `testing/performance-test-strategy.md`). The wrapper checks that Java and JMeter are present and prints a clear message if not; all arguments go to `testing\performance\run-load-tests.ps1` (see `testing/performance/README.md`):
```powershell
scripts\run-load-tests.bat -Action Prepare
scripts\run-load-tests.bat -Action JMeterSmoke
```
Manual equivalent:
```powershell
jmeter -n -t testing\performance\jmeter\clinic-load.jmx -q testing\performance\jmeter\user.properties -l testing\performance\reports\jmeter\load.jtl -e -o testing\performance\reports\jmeter\load-html
cd testing\performance\nbomber\ClinicLoadTests
dotnet run -c Release
```

## 9. Backup - script `scripts\backup-clinic.bat`
The clinic must be running. The script asks for an Administrator user name and password and a backup passphrase (12 characters or more), calls the Admin API (`POST /api/v1/backups`) and prints the file created. Nothing is stored. If the clinic is not running or the login fails it prints the manual steps. Also available in the application: Settings -> Backup. Backups are encrypted and saved in the configured folder (default `Documents\ClinicBackups`). See `docs/backup-restore-guide.md`.
```powershell
scripts\backup-clinic.bat
```

## 10. Stop - script `scripts\stop-clinic.bat`
```powershell
scripts\stop-clinic.bat
```
Or close the application window / press Ctrl+C in its console. Always stop before copying or inspecting the database file.

## 11. Update to a newer version
```powershell
git pull
scripts\setup-clinic.bat
```
Back up first (section 9).

## 12. Troubleshooting
| Symptom | Likely cause | Fix |
|---------|--------------|-----|
| `node is not recognized` | PATH not refreshed | Reopen PowerShell; reinstall Node with "Add to PATH" |
| `npm.ps1 cannot be loaded` | PowerShell script policy | `Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned` |
| Setup fails on `better-sqlite3` | Native module could not download/build | Use Node LTS; retry `npm ci`; install "Tools for Native Modules" (Node installer option) |
| Port already in use | Another app uses 4173 | The launcher auto-picks another port; or set `PORT` in `.env`; find user: `Get-NetTCPConnection -LocalPort 4173` |
| Browser does not open | Default browser setting | Open the printed URL manually |
| "Encryption key not found" | `data\keys\clinic.key` missing/moved | Restore key from your key backup (see backup guide); the app refuses to start without it (by design) |
| "database is locked" | Another program has the DB open | Stop the app and close DB Browser, retry |
| Login says account locked | Too many failed attempts | Wait for lockout to expire or ask Admin to unlock |
| Antivirus blocks node/playwright | False positive | Add exclusion for project folder and `%USERPROFILE%\AppData\Local\ms-playwright` |
| Slow start (> 5 s) | Low resources / antivirus scanning | Close other apps; add project folder exclusion; check `data` folder on SSD |
| Tests fail with timeouts | App not running or wrong URL | Start app; check `testing\automation\testdata\data.json` -> `environment.baseUrl` |

## 13. Uninstall / reset
Stop the app. To reset demo data: delete the `data\` folder (this removes the database, key and backups) and run setup again. **Never do this with real data.**
