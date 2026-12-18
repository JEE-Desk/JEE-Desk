# JEE DESK

Private, offline-first JEE 2028 study tracker (PWA): syllabus, ALLEN mock tests with screenshots and optional OCR, study timer and Focus Mode, rule-based coach, My State check-ins, mistake book, spaced-repetition revision and analytics. Your data stays on your device (IndexedDB).

**Live app:** https://YOUR-USERNAME.github.io/YOUR-REPO/


A single-user, offline-first Progressive Web App. Plain HTML/CSS/JavaScript with no build step and no dependencies.
All data lives in IndexedDB on your device. There are no accounts and no servers.

## Run locally (to try it)
    cd jee-desk
    python3 -m http.server 8000      # then open http://localhost:8000

## Deploy so it installs on your iPhone (needs HTTPS)
Service workers and "Add to Home Screen" need HTTPS. Any static host works, and the free options below take about 2 minutes:
- **Netlify Drop**: go to app.netlify.com/drop and drag the `jee-desk` folder in. You get an https URL.
- **GitHub Pages**: push the folder to a repo, then Settings → Pages → deploy from the `main` branch.
- **Cloudflare Pages / Vercel**: create a project from the folder with no build command.
Use the same URL for good. IndexedDB data is tied to the site address, so changing the URL means starting from an empty database (restore a backup to move your data).

## Install on iPhone
1. Open the https URL in **Safari** (not Chrome).
2. Tap Share → **Add to Home Screen** → Add.
3. Open JEE DESK from the home screen icon. It now runs full-screen.
4. Open it once while online and let it finish loading. After that it works offline (More → Settings shows "Offline mode ready").
Android: Chrome menu → Install app.

## Updating without losing data
Replace the files on your host. Your data is in the browser database and is never touched by a file update.
If an old version appears after an update, edit `VER` in `sw.js` (e.g. `jd-v2`), redeploy, and close and reopen the app.

## Backup and restore (do this regularly)
- More → Settings → **Export everything (with screenshots)** gives one .json file. Use the iOS share sheet to save it to Files or iCloud.
- **Export data only** gives a small file without images.
- **Restore** → choose the file → Merge or Replace all.
- iOS can clear storage for web apps that go unused for a long time, so export a backup at least weekly, and always before changing phones or hosting URLs.

## Optional internet features
- **OCR of screenshots**: downloads Tesseract.js from a CDN the first time (needs internet). If it can't load, you enter the numbers by hand. Screenshots are always stored.
- **Online AI coach**: you provide a URL for a backend you host. It receives a stats summary and returns `{"reply":"..."}`. No API key is stored in the app.

## Important notes
- The syllabus list follows the standard NTA JEE Main chapter structure plus common Advanced-only topics. It is **not** the official 2028 syllabus (not yet published). Everything is editable, so check it against official notices.
- Exam dates are placeholders until you edit them.
- The AIR predictor only uses reference data in More → AIR Predictor → Reference data. It is seeded with the official JEE Advanced 2026 candidate count and the JEE Main 2026 Session 1 candidate count. Add official marks→rank tables to enable marks-based estimates. An ALLEN rank is never treated as an AIR.
