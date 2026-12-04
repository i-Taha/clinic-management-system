# Troubleshooting

| Problem | What to do |
|---|---|
| "Node.js was not found" | Install the LTS version from https://nodejs.org, then double-click the launcher again |
| First start is slow | The first run installs packages, builds, creates the database and adds demo data (a few minutes, needs internet once). Later starts take a few seconds |
| "The clinic did not start in 60 seconds" | Open the folder `data\logs` and read the newest file. Close other apps if the PC is short of memory |
| The browser shows another address than 4173 | Port 4173 was busy; the launcher uses the next free port. Use the address shown in the launcher window |
| "Too many requests" at sign-in | Login allows 5 attempts per minute. Wait one minute |
| An account is locked | 5 wrong passwords lock it for 15 minutes. Sign in as `admin` and reset that user's password |
| You are signed out suddenly | There is a 15-minute inactivity timeout |
| Want a fresh demo database | Stop the clinic, delete the folder `data\db`, double-click the launcher (it recreates and re-seeds) |
| Launcher says the clinic is already running | It reuses the running clinic and will not stop it. To stop it, run `scripts\stop-clinic.bat` |
| The automated tests cannot start the app | Stop the demo clinic first or make sure ports 4191 and 4190 are free; run `npm run build` once |
