# How to run the automation

## Prerequisites
Node.js 20 or newer (Node 24 used), the project's packages (`npm ci`), Playwright Chromium (already installed on this PC). This PC has little free RAM: close other apps first (about 1 GB free is comfortable).

## Run the end-to-end suite
```bash
npm run build        # once: builds the app that the tests start
npm run test:ui      # about 6 minutes, one worker
npm run test:ui:report   # opens the HTML report (testing/automation/playwright-report)
```
The setup creates its own temporary database and starts the app on port 4191, then stops it. It does not need the demo app to be running.

## Run a smaller part
```bash
npx playwright test --config testing/automation/playwright.config.ts tests/auth.spec.ts
npx playwright test --config testing/automation/playwright.config.ts --grep "@smoke"
```

## Unit and API tests (not browser tests)
```bash
npm test             # Vitest: 98 files, 1,209 tests
```

## Demo application only
Double-click `START-CLINIC-DEMO.bat` in the project root. It starts the application for people; it does not run tests.
