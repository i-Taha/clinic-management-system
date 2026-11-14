# Performance, Load and Stress Test Strategy (JMeter + NBomber)

Owner: Tester. Runs against synthetic data on `127.0.0.1` only (never real PHI, G-01). Planned for Sprint 6; scenarios can be drafted earlier.

## 1. Targets (master prompt 2.3, approved CQ-015)
| Metric | Target |
|--------|--------|
| Cold start (launcher to login page) | < 5 s |
| Idle memory (app process) | < 250 MB |
| Memory under load | < 500 MB |
| Typical API p95 | < 300 ms |
| Search / report endpoints p95 at 25 concurrent users | < 500 ms |
| Error rate under load | < 1% |
| Soak (30 min) | No upward memory trend; no error growth |
| Data volume | 50,000 patients, 500,000 visit/invoice lines without breaking the above |

Reference machine: Windows 10/11, 4 CPU cores, 8 GB RAM, no GPU. Record the actual machine specs in every report. Run on a quiet machine (close other apps); load tools run on the same machine, so results are conservative.

## 2. Scenarios (same flows in both tools)
| ID | Scenario | Steps (HTTP) | Data |
|----|----------|--------------|------|
| PF-01 | Login | `POST /api/v1/auth/login`, fetch CSRF/session, `GET /api/v1/me` | 6 demo users from CSV |
| PF-02 | Patient search | login, `GET /api/v1/patients?q=` random surnames | `patients.csv` (synthetic) |
| PF-03 | Appointment booking | login, `GET slots`, `POST /api/v1/appointments` | slots CSV (unique per VU) |
| PF-04 | Invoice creation + payment | login, `POST /api/v1/invoices`, `POST payments` | completed-visit ids from seed |
| PF-05 | Reports | login as admin, `GET /api/v1/reports/revenue` and appointments | date ranges |
| PF-06 | Mixed realistic day | 40% search, 25% booking, 15% visit read, 10% invoice, 10% reports | all |
Load profiles: **Smoke** 1 user 1 min · **Load** ramp 0->25 users over 2 min, hold 10 min · **Stress** ramp 25->200 users in steps of 25 every 2 min until errors > 5% or p95 > 2 s (record **breaking point**) · **Spike** 5 -> 100 users in 10 s, hold 1 min · **Soak** 25 users for 30 min.

## 3. Data preparation
Run `npm run seed:perf` (planned) to create 50,000 synthetic patients and related rows in a **separate** perf database; export CSV feeders into `testing/performance/data/` (gitignored if large). Never reuse the demo DB.

## 4. Install steps (Windows)
Full detail also in `docs/software-requirements.txt`.

### 4.1 Java (needed by JMeter)
1. Open https://adoptium.net/temurin/releases/ and choose **Windows x64, JDK, version 17 (or newer LTS), `.msi`**.
2. Run the `.msi`; on the "Custom Setup" page enable **"Set JAVA_HOME variable"** and **"Add to PATH"**; finish.
3. Open a **new** PowerShell window and verify: `java -version` -> prints `openjdk version "17..."`.

### 4.2 Apache JMeter
1. Open https://jmeter.apache.org/download_jmeter.cgi and download the latest **Binary `.zip`** (apache-jmeter-x.y.zip).
2. Extract to `C:\tools\apache-jmeter-x.y` (avoid spaces in the path).
3. Add `C:\tools\apache-jmeter-x.y\bin` to the user PATH (Windows search -> "Edit environment variables for your account" -> Path -> New).
4. New PowerShell: `jmeter -v` -> prints the JMeter banner and version.

### 4.3 .NET SDK (needed by NBomber)
1. Open https://dotnet.microsoft.com/download and download the **.NET SDK x64 installer** for the current LTS (8.0 or newer).
2. Run the installer with defaults.
3. New PowerShell: `dotnet --version` -> prints e.g. `8.0.x`.

### 4.4 NBomber project
```powershell
cd testing\performance\nbomber
dotnet new console -n ClinicLoadTests -f net8.0     # or the installed LTS target
cd ClinicLoadTests
dotnet add package NBomber
dotnet add package NBomber.Http
dotnet build
```
Check license terms for your usage on https://nbomber.com (see `bugs/known-issues-and-risks.md` KI-09).

## 5. Folder layout
```
testing/performance/
  jmeter/    clinic-load.jmx  clinic-stress.jmx  clinic-soak.jmx  user.properties
  nbomber/   ClinicLoadTests/  (Program.cs, scenarios in separate files per PF-xx, one file per scenario)
  data/      patients.csv  users.csv  slots.csv  (synthetic)
  reports/   jmeter/  nbomber/  summary.md
```
JMeter plans read host/port/users from `user.properties`/CSV; NBomber reads the same values from `data.json.environment` through a small JSON reader (single source of environment values).

## 6. Run steps
```powershell
# 1. start the app (perf DB)
scripts\start-clinic.bat
# 2. JMeter non-GUI with HTML dashboard
jmeter -n -t testing\performance\jmeter\clinic-load.jmx -q testing\performance\jmeter\user.properties `
  -l testing\performance\reports\jmeter\load.jtl -e -o testing\performance\reports\jmeter\load-html
# 3. NBomber
cd testing\performance\nbomber\ClinicLoadTests
dotnet run -c Release
```
(Planned convenience wrapper: `scripts\run-load-tests.bat`.) Never run the JMeter GUI for load; use it only to author plans.

## 7. Monitoring during runs
Record app process CPU and memory (`Get-Process node | Select CPU,WS` sampled every 5 s to CSV by a helper script; or Windows Performance Monitor), DB file size, event-loop lag (app exposes `/api/health` details in test env).

## 8. Reporting
`testing/performance/reports/summary.md` per run: date, commit hash, machine specs, data volume, profile, p50/p95/p99, throughput, error rate, memory curve, breaking point, pass/fail vs targets, bottlenecks and recommendations. Failures create defects (`BUG-NNN`, tag `performance`).

## 9. Entry/exit
Entry: functional regression green; perf DB seeded. Exit: all targets met or deviations approved by the human; report stored.

## 10. Related test cases
TC-PRF-001..005, TC-DEP (cold start).

## 11. Results (first pass, 2026-11-14/15; details in `planning/module-reports/PERF-1.md` and `testing/performance/reports/summary.md`)
Machine: i5-1035G1 4C/8T, 7.8 GB, Windows 11; data: 10,030 patients, 20,015 appointments, 8,006 visits, 6,002 invoices (about 20 % of the 50,000-patient target). Rate limit disabled on the test instance only via `RATE_LIMIT_ENABLED=false`.

| Check | Result |
|-------|--------|
| Cold start < 5 s | 0.64 to 2.36 s in 4 of 5 starts, one outlier 9.94 s; 32 more starts 0.55 to 4.69 s |
| Idle memory < 250 MB | 87 to 89 MB |
| Memory under load < 500 MB | 366 to 483 MB at 25 users; 562 MB at 200 users |
| Error rate < 1 % at 25 users | 0 % (PF-01..05, mixed); PF-07 front-desk wide-range appointment list 10.6 % |
| p95 typical < 300 ms | booking 47, invoice create/issue/pay 24/30/37 ms: pass; login 464 ms (PBKDF2): fail |
| p95 search/report < 500 ms at 25 users | reports 305 to 421 ms: pass; patient search 891/733/701 ms: FAIL; appointment list p95 about 8 s: FAIL |
| Mixed day, 25 users | p95 1.1 to 1.3 s (JMeter), 2.6 s (NBomber), 0 % errors: FAIL vs budget |
| Breaking point (JMeter stress, 0 to 200 users) | p95 > 2 s between 33 and 43 users; errors > 5 % at about 106 users; throughput ceiling 20 to 25 req/s |
| Soak | 30 min NOT run; 10 min at 25 users: 0.03 % errors, memory plateau 340 to 390 MB |
| TC-PRF-001..005 | 001 pass (one outlier), 002 pass at 25 users, 003 FAIL (search, mixed), 004 partly (breaking point recorded, budgets missed), 005 not run at 30 min |
First-pass runs disturbed by concurrent E2E test activity on the same machine are kept in `reports/` but not quoted; see PERF-1.md "Run quality". Findings: `bugs/known-issues-and-risks.md` "Performance findings".
