# TestSprite Setup Guide for Halal Map

This repository does not currently include an automated test framework or existing TestSprite configuration. Use this guide to run TestSprite against the local Halal Map app.

## 1. Start the local app

From the project root, run one of these:

- macOS / Linux / WSL:
  ```bash
  php -S localhost:8000 -t .
  ```
- Windows (native):
  ```bat
  start-server.bat
  ```

Then open `http://localhost:8000/map.php` to verify the app is reachable.

## 2. Use the PRD as your spec

A PRD file already exists at `PRD.md`. TestSprite works best when you upload a product spec, so use this file as the project specification.

## 3. Configure TestSprite

### In the TestSprite Web Portal
1. Create a new project.
2. Upload `PRD.md` as the spec.
3. Set the app URL to `http://localhost:8000` and the main page to `http://localhost:8000/map.php`.
4. Choose both UI and API testing if available.

### Credentials
If TestSprite needs credentials for authenticated paths, provide a test account. This app uses local JSON and session auth, so you can create a test user via standard registration flows in the app.

## 4. What to test first

Start with these key flows:

- `http://localhost:8000/map.php` — map loading, marker display, search, filters
- `submit.php` — business/event submission form validation
- `access.php` / `register.php` / `verify.php` — login, registration, email verification flows
- `user.php` / `dashboard.php` — authenticated user dashboard
- `admin.php` — admin dashboard pages and tab navigation
- API endpoints under `http://localhost:8000/api/` for business CRUD, analytics, compliance, stories, and uploads

## 5. Optional API configuration

TestSprite can also test APIs directly. Use `http://localhost:8000/api/` as the base URL and add endpoints such as:

- `/api/businesses.php`
- `/api/auth.php`
- `/api/analytics.php`
- `/api/compliance.php`
- `/api/stories.php`

If you have a test user or admin account, include the corresponding auth details.

## 6. Notes for this repo

- `package.json` now includes a local Playwright test harness with `@playwright/test`.
- Run `npm install` from the project root to install the test dependencies.
- After that, use `npm test` or `npm run test:local` to execute the local smoke tests.
- The app is PHP-driven with JSON data in `data/` and SQLite for analytics/compliance/story storage.
- `start-server.bat` exists and launches PHP on `localhost:8000`.

## 7. Next step

After you create the TestSprite project and upload `PRD.md`, run the initial discovery/exploration pass and then review the generated test plan. If you want, I can also add a minimal Playwright / local test skeleton to the repo so TestSprite can compare against a local test harness.
