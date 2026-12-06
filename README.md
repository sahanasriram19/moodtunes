# moodtunes

A music mood journal that connects to your Spotify account. Log songs by how they make you feel, build mood-based playlists, track your listening history, and discover new music based on your taste.

Built as a personal portfolio project to explore full-stack development with real-world API integrations.

Live: frontend on Vercel, backend on Render, database on TiDB Cloud (MySQL-compatible).

---

## Features

### Journal
- Pick a mood (happy, sad, hype, heartbreak, nostalgic, focused, chill, or your own custom moods) and search for songs via Spotify
- Add your own moods with a name and emoji, or hide any you don't use ("manage moods")
- Log songs under that mood with an optional personal note about how you're feeling
- View your recently played tracks with timestamps and play counts
- Play counts automatically sync from Spotify when you return to the app
- "On this day" card shows what you were listening to a week, month or year ago (laptop and tablet; on phones it lives on the stats page)

### Playlists
- Songs are automatically grouped into mood-based playlists
- Sync any mood playlist to a real playlist in your Spotify account with one click
- Playlists update on Spotify every time you sync

### Sessions
- Start a listening session for a chosen mood
- Starting a session adds all its recommended songs to your Spotify queue, while Spotify plays in the background (Premium). If Spotify isn't open yet, they're added as soon as you play something there
- "Save as spotify playlist" keeps a session's songs as a private playlist: optional on Premium, and the way Free accounts listen to a session (on shuffle)
- A "how sessions work" section on the session page explains the Premium and Free flows
- Recommendations come from the **genres** of the artists in that mood's songs (Spotify genres, with Last.fm genre tags when Spotify has none)
- Optional "mix in my songs" puts your own songs from that mood between the new picks
- Log songs as you listen during the session
- End the session to see a summary of everything you listened to

### History
- Overview stats: total songs logged, total plays, and your top mood
- "Flashback" card showing what you were listening to a month ago
- Full timeline of logged songs grouped by date
- Session history with the ability to delete sessions or individual songs
- Filter the timeline by mood and by date (last 7 / 30 days, this month, or your own dates)
- A "with note" option at the top of the date dropdown shows only the songs you wrote a note on
- Search any song to see every day you listened to it

### Monthly recap
- A card on the stats page sums up each month: plays, songs, days, your main mood and how the month split between moods, your top 3 songs, when you listened most and your busiest day
- Arrows step back through earlier months
- "Save as image" makes a 1080 × 1350 picture to share (share sheet on phones, download on computers)

### Year-end wrapped
- A "wrapped" button on the stats page opens your year as full-screen story slides, in the style of Spotify Wrapped
- 12 slides: totals, your main mood, how your mood moved month by month, song of the year, top 5 songs, top artist, when you listen most, longest streak and busiest day, one of your own notes, your listener type (night owl, early bird, mood chameleon, loyalist, explorer, streaker...), and a summary card
- Tap right / left (or use the arrow keys) to move, hold to pause, swipe on phones
- "Save image" makes a 1080 × 1920 story-sized picture to share; years with data can be switched on the last slide
- Built from the same per-day data as the stats page, so it needs no extra backend

### Daily check-in
- Turn on a daily reminder in the profile menu and pick a time
- It comes every day at that time (if you've already logged songs that day, it says how many)

### Look and feel
- Four themes (default violet, warm editorial, deep ocean, clean light), saved per account
- Responsive on phones (bottom tab bar), tablets and small laptops (two-column journal from 900px)
- Soft depth on cards, album-art colour glow on song covers, count-up numbers, a drawn-in mood graph, a "saved" tick when you log a song, smooth button presses on touch, and page-to-page fades
- Respects "reduce motion" and has a clear keyboard focus ring
- Installable as an app (service worker + manifest) with an offline page

### Spotify integration
- OAuth login connects your real Spotify account
- Recently played sync, playlist creation/sync, and (for Premium users) queueing songs directly to your Spotify queue

---

## Tech stack

**Frontend**
- HTML, CSS, vanilla JavaScript (no frameworks)
- Spotify Web API (Client Credentials flow for search, OAuth for user data)
- Last.fm API for music recommendations

**Hosting**
- Frontend: Vercel (static)
- Backend: Render (free plan, sleeps after ~15 minutes idle)
- Database: TiDB Cloud Serverless

**Backend**
- Node.js + Express
- MySQL-compatible database (via mysql2): TiDB Serverless in production, MySQL locally
- JWT authentication + bcrypt password hashing
- Spotify OAuth (Authorization Code flow)

---

## Project structure

```
moodtunes-main/
├── .github/workflows/
│   └── keep-awake.yml              # every 10 min: keeps the server awake, sends due reminders
├── backend/
│   ├── .env                        # environment variables (not committed)
│   ├── index.js                    # server entry point
│   ├── configs/                    # createSchema.js, initTables.js
│   └── src/
│       ├── app.js                  # express app setup, CORS
│       ├── services/db.js          # mysql2 connection pool
│       ├── middlewares/            # jwt, bcrypt, rate limits, spotify token, responses
│       ├── models/                 # userModel, logModel (plays, loops), sessionModel
│       ├── controllers/
│       │   ├── accountController.js        # password reset, delete account
│       │   ├── customMoodController.js     # custom + hidden moods
│       │   ├── logController.js            # journal logs, play counts, loop counting
│       │   ├── playlistOrderController.js  # playlist order + removed songs
│       │   ├── reminderController.js       # daily check-in push notifications
│       │   ├── sessionController.js        # listening sessions
│       │   ├── sessionSpotifyController.js # session queue / playlist in spotify
│       │   ├── spotifyController.js        # spotify login, now playing, search
│       │   ├── spotifyExtrasController.js  # recommendations, likes, not-logged-yet
│       │   ├── spotifyPlayerController.js  # play / pause / skip
│       │   ├── spotifyPlaylistController.js# mood playlists saved to spotify
│       │   ├── beatmapController.js        # beat data for the sound waves
│       │   └── userController.js           # sign up, log in
│       └── routes/                 # one file per area, joined in mainRoutes.js
└── moodtunes/                      # frontend (static, on vercel)
    ├── index.html                  # journal
    ├── playlists.html
    ├── session.html
    ├── history.html
    ├── stats.html
    ├── login.html, reset.html
    ├── wrapped.html                # year-end wrapped story slides
    ├── offline.html                # shown when there's no connection
    ├── sw.js                       # service worker: offline copies, reminder notifications
    ├── manifest.json               # installable app
    ├── css/
    │   ├── style.css               # base styles
    │   ├── motion/                 # themes, animations and most of the current look, in 8 parts
    │   │   ├── 01-foundation.css   #   mood colours, now playing, skeletons, toasts, session ring
    │   │   ├── 02-app-shell.css    #   empty states, focus, tab bar, icons, backgrounds
    │   │   ├── 03-themes.css       #   default violet glass, album art, clean light
    │   │   ├── 04-pages.css        #   journal, sessions, playlists, notes, summary
    │   │   ├── 05-phone-layouts.css#   phone layouts for history, stats and song logs
    │   │   ├── 06-polish.css       #   hover, warm editorial, scroll hints, phone sizes, fonts
    │   │   ├── 07-features.css     #   filters, recap, check-in, accessibility, ocean, insights, on this day
    │   │   └── 08-mobile.css       #   every phone rule (<= 768px), button press feedback
    │   ├── auth.css                # login + reset
    │   ├── finish.css              # final layer: card depth, headings, art glow, page fades, graph + tick animations
    │   ├── wrapped.css             # year-end wrapped slides
    │   └── history.css, playlists.css, session.css, stats.css
    └── js/
        ├── api.js                  # backend calls, play counting, open in spotify
        ├── mood.js                 # shared: mood colours, now playing, toasts, scroll hints
        ├── profile.js              # profile menu, themes, daily check-in
        ├── help.js, intro.js       # help guide and first-visit tours
        ├── app.js                  # journal page
        ├── playlists.js, session.js, history.js, stats.js
        ├── recap.js                # monthly recap on the stats page
        ├── wrapped.js              # year-end wrapped (slides, listener type, share image)
        ├── finish.js               # art-colour glow, count-up numbers, graph draw-in
        ├── auth.js                 # login / sign up / reset
        └── config.js, index.js
```

---

## Database schema

| Table | Description |
|---|---|
| `User` | id, username, email, password (hashed), spotify_access_token, spotify_refresh_token |
| `Log` | id, user_id, song_id, title, artist, album_art, spotify_url, mood, play_count, note, context, log_date, first_logged, last_logged. One row per song, mood and day (unique on user_id + song_id + mood + log_date) |
| `Session` | id, user_id, mood, start_time, end_time, status |
| `SessionLog` | id, session_id, song_id, title, artist, album_art, spotify_url, played_at |
| `SessionPlaylist` | Spotify playlists saved from sessions |
| `SpotifyPlaylist` | id, user_id, mood, playlist_id (unique on user_id + mood) |
| `PlaylistOrder`, `PlaylistRemoved` | your drag-and-drop order and removed songs for each mood playlist |
| `CustomMood`, `HiddenMood` | moods you add (name, emoji, colour) and moods you hide |
| `PlayLaunch` | tracks songs opened in Spotify so play counts stay accurate |
| `PasswordReset` | one-time reset tokens |
| `AppSetting`, `ReminderSub` | saved push keys and each user's daily check-in subscription |

Most tables are created or upgraded automatically when the backend starts. The upgrade check is one quick query once the database is up to date, so server start-up stays fast. `CustomMood` is not created automatically, so create it once with `CREATE TABLE IF NOT EXISTS CustomMood (id INT AUTO_INCREMENT PRIMARY KEY, user_id INT NOT NULL, name VARCHAR(50) NOT NULL, emoji VARCHAR(16), color VARCHAR(7))`.

---|---|
| `User` | id, username, email, password (hashed), spotify_access_token, spotify_refresh_token |
| `Log` | id, user_id, song_id, title, artist, album_art, spotify_url, mood, play_count, note, first_logged, last_logged |
| `Session` | id, user_id, mood, start_time, end_time, status |
| `SessionLog` | id, session_id, song_id, title, artist, album_art, spotify_url, played_at |
| `SpotifyPlaylist` | id, user_id, mood, playlist_id (unique on user_id + mood) |

---

## Setup

### Prerequisites
- Node.js
- MySQL Server
- A Spotify Developer account (for API credentials)
- A Last.fm API account

### 1. Clone and install

```bash
git clone <repo-url>
cd moodtunes-main/backend
npm install
```

### 2. Set up the database

```bash
cd "C:\Program Files\MySQL\MySQL Server 8.0\bin"
.\mysql -u root -p
```

```sql
CREATE DATABASE moodtunes;
```

Then run the table creation scripts:

```bash
node configs/createSchema.js
node configs/initTables.js
```

Using a hosted database (like TiDB Serverless) instead? Create the database there, run the same scripts against it, and use its host, port, user and password in `.env`. TiDB needs TLS, which `services/db.js` turns on automatically for non-local hosts.

### 3. Configure environment variables

Create a `.env` file in `backend/`:

```env
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_DATABASE=moodtunes

JWT_SECRET_KEY=your_jwt_secret
JWT_EXPIRES_IN=7d
JWT_ALGORITHM=HS256

SPOTIFY_CLIENT_ID=your_spotify_client_id
SPOTIFY_CLIENT_SECRET=your_spotify_client_secret
SPOTIFY_REDIRECT_URI=http://127.0.0.1:3000/api/spotify/callback

# optional, but recommended: genre tags for artists Spotify has no genres for
LASTFM_API_KEY=your_lastfm_api_key

PORT=3000
```

### 4. Configure Spotify app

In your [Spotify Developer Dashboard](https://developer.spotify.com/dashboard):
- Create an app
- Add `http://127.0.0.1:3000/api/spotify/callback` as a redirect URI
- Copy the Client ID and Client Secret into `.env`

### 5. Configure frontend

`moodtunes/js/config.js` no longer holds any keys. Spotify search goes through the backend (`/api/spotify/search-tracks`), so the client secret only lives in `backend/.env`.

### 6. Daily check-in reminders (optional)

Reminders are web push notifications sent by the backend. They work with no setup: if no push keys are set, the backend makes a pair the first time it starts and keeps it in the database (`AppSetting` table). Switching reminders on sends a test notification straight away.

Optional, on Render (backend → Environment):
   - `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY`: your own key pair (`npx web-push generate-vapid-keys`), used instead of the saved one
   - `VAPID_SUBJECT`: `mailto:` followed by your email (defaults to `APP_URL`)
   - `CRON_SECRET`: any long random text, so the GitHub Action can also send due reminders
   - `APP_URL`: the frontend address, e.g. `https://moodtunes-main.vercel.app`

If you set `CRON_SECRET`, add a GitHub secret with the same name and text (repo → Settings → Secrets and variables → Actions).

The workflow in `.github/workflows/keep-awake.yml` runs every 10 minutes. It keeps the Render server awake and sends any reminders that are due. On iPhone, reminders only work after adding moodtunes to the home screen (iOS 16.4+).

### 7. Run the app

Backend:
```bash
cd backend
node index.js
```

Frontend (from `moodtunes/`):
```bash
npx live-server
```

The frontend runs on `http://127.0.0.1:8080` and the backend on `http://localhost:3000`.

---

## Deploying

- **Database:** a TiDB Cloud Serverless cluster (free). Put its host, port, user, password and database name in Render's environment variables.
- **Backend (Render):** a Web Service from the `backend/` folder, start command `node index.js`. Set the `.env` values above, plus `APP_URL` (your Vercel address) and the Spotify redirect URI for the Render address, and add that redirect URI in the Spotify dashboard.
- **Frontend (Vercel):** import the repo with `moodtunes/` as the root directory (no build step). The backend address is set once at the top of `js/api.js` (`BACKEND_URL`) and in `js/config.js` (`HEALTH_URL`).
- After changing cached files, bump `VERSION` in `moodtunes/sw.js` so installed copies refresh.

### Server wake-up

Render's free plan puts the backend to sleep after about 15 minutes with no visitors, and waking it takes 30-60 seconds. What the app does about it:
- The first request after a pause shows a "waking up the server" pill, and the app retries until the server answers
- Login and sign-up keep retrying (up to about 100 seconds) instead of failing straight away, and the login page starts waking the server as soon as it opens
- The backend's start-up database check is a single query once the schema is current
- `.github/workflows/keep-awake.yml` pings the server every 10 minutes, but GitHub often runs scheduled jobs late, so for a reliable fix also point a free uptime monitor (UptimeRobot, cron-job.org) at `/api/health` every 5 minutes, or use a paid Render instance

---

## How it works

### Authentication
Users register and log in with a username/email and password (hashed with bcrypt). A JWT is issued on login and stored in `localStorage`, then sent as a Bearer token on every API request.

### Spotify connection
After logging into moodtunes, users are redirected to Spotify to authorize the app with these scopes:

- `playlist-modify-public`
- `playlist-modify-private`
- `user-read-recently-played`
- `user-read-playback-state`
- `user-modify-playback-state`
- `user-library-read`

The resulting access and refresh tokens are stored against the user's account and refreshed automatically when they expire.

### Recommendations
During a session, moodtunes takes your most-played songs in the current mood, looks up their artists' genres (Spotify first, Last.fm tags as a backup), scores the genres by how much you play those artists, and finds songs in the top genres (Spotify genre search, topped up with Last.fm's top tracks for each genre). Songs you've already logged in that mood are left out, with at most two songs per artist. Only if no genre can be found at all does it fall back to your artists' other songs.

---

## Known limitations

- Spotify only allows adding to the queue with Premium and an active device. Free accounts save the session as a playlist instead and play it on shuffle.
- Spotify's queue can't be cleared by apps, so ending a session leaves any unplayed session songs in your queue.
- The Spotify Recommendations endpoint was deprecated for new apps in late 2024, so Last.fm is used as the recommendation source instead.

---

## Future improvements

- [x] PWA support for installing on mobile
- [x] Deploy frontend to Vercel, backend to Render, hosted database on TiDB
- [x] Year-end wrapped
- [ ] Demo mode with sample data, so visitors can try it without an account
- [ ] Mood calendar heatmap for the whole year
- [ ] Weekly mood poster to share
- [ ] Mood forecast from your weekday and time-of-day patterns
- [ ] Song memories: show your old note when you replay a song
- [ ] Screenshots and a demo walkthrough in this README

---

## Author

Built by Sahana, a Year 2 Information Technology student, as a personal portfolio project exploring full-stack development, OAuth integrations, and music APIs.