# MoodWall AI
Mood + interest based wallpaper app for Windows (Electron, vanilla JS, local JSON, no paid APIs).

## Getting the portable ZIP (no installer, no Node needed on your PC)
The ZIP must be built on Windows. Easiest free way:
1. Create a GitHub repo and upload this folder (including `.github/`).
2. Open the **Actions** tab, choose **Build Windows ZIP**, press **Run workflow**.
3. Download the artifact **MoodWallAI-Windows** (contains `MoodWallAI-Windows.zip`).
4. Extract, open `MoodWallAI`, double-click **MoodWall AI.exe**.

Or on any Windows PC with Node 18+: `npm install`, `npm run dist`, `npm run zip`.
To just run from source: `npm install` then `npm start`.

## API keys
- **Wikimedia Commons**: no key needed (works out of the box, only 1920px+ landscape images are kept).
- **Unsplash** (free): create an app at https://unsplash.com/developers, copy the Access Key and paste it in
  **Settings** (or put `UNSPLASH_ACCESS_KEY=...` in a `.env` next to the exe). Free tier = 50 requests/hour;
  the app uses at most 3 searches per click.

## Features
Moods, interests, custom terms, scoring using likes/dislikes, influencer allow/blocklist (Settings),
preview, download, favorites, history, Fill/Fit/Stretch/Center, restore previous wallpaper, source attribution.
Wallpapers apply via `powershell.exe` launched with `execFile` and an argument array (no shell, no injection).
Data is stored in `%APPDATA%\moodwall-ai\moodwall-data.json`; downloads in `%APPDATA%\moodwall-ai\wallpapers`.
