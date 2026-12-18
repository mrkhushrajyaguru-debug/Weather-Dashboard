# 🌤️ SkyPulse – Weather Dashboard Application

> **Week 6 Project · Advanced JavaScript & APIs**
> A responsive, accessible weather dashboard that fetches live data from the **OpenWeatherMap REST API** using **async/await**, shows current conditions, a 24-hour trend and a **5-day forecast**, and remembers user preferences with **Local Storage**.

![Dashboard – dark theme](screenshots/01-dashboard-dark.png)

---

## 📑 Table of Contents

1. [Project Overview](#-project-overview)
2. [Features](#-features)
3. [Setup Instructions](#-setup-instructions)
4. [Code Structure](#-code-structure)
5. [Visual Documentation](#-visual-documentation)
6. [Technical Details](#-technical-details)
   - [API Integration](#61-api-integration)
   - [Async JavaScript Usage](#62-async-javascript-usage)
   - [Data Handling](#63-data-handling)
   - [Local Storage Implementation](#64-local-storage--session-storage)
   - [Search with Debouncing](#65-search-with-debouncing)
   - [Error Handling & Loading States](#66-error-handling--loading-states)
   - [Accessibility & Responsiveness](#67-accessibility--responsiveness)
7. [Testing Evidence](#-testing-evidence)
8. [API Documentation](#-api-documentation)
9. [Week 6 Requirements Checklist](#-week-6-requirements-checklist)
10. [Deployment](#-deployment)
11. [Future Improvements](#-future-improvements)

---

## 🎯 Project Overview

**Goal:** build a weather dashboard that fetches data from a weather API, displays current weather and a forecast, and saves user preferences in the browser.

**Learning objectives covered**

| Week 6 theory concept | Where it is used in this project |
|---|---|
| Asynchronous JavaScript (Promises, async/await) | `api.js` → `fetchWeatherData`, `fetchWeatherBundle` (uses `Promise.all`), `app.js` → `loadWeather`, `getPosition` (wraps a callback API in a Promise) |
| REST APIs & HTTP methods | `GET` requests to 3 OpenWeatherMap endpoints, HTTP status → error mapping |
| JSON data handling & manipulation | `response.json()`, `normalizeCurrent`, `normalizeForecast`, `groupByDay` |
| Local Storage & Session Storage | `storage.js` – preferences, favourites, recent searches (local) and a 10-minute API cache (session) |
| JavaScript modules & code organisation | Native ES modules (`import` / `export`) split by responsibility |
| Error handling & debugging | Custom `ApiError` class, `try/catch/finally`, timeouts with `AbortController`, friendly UI states |

The app is written in **plain HTML, CSS and JavaScript** – no frameworks and no build step.

---

## ✨ Features

- 🌡️ **Current weather** – temperature, feels-like, today's high/low, rain chance, condition-based colour theme
- 📊 **Today's highlights** – humidity meter, wind speed + compass, pressure, visibility, cloud cover, sunrise/sunset arc
- 📈 **Next 24 hours** – smooth temperature line chart with icons and rain probability
- 📅 **5-day forecast** – daily min/max with a temperature range bar
- 🔍 **City search with autocomplete** – debounced (350 ms), cancels outdated requests, full keyboard support
- 📍 **Geolocation** – “Use my current location”
- ⭐ **Favourites** and 🕘 **recent searches** – saved in Local Storage
- 🌗 **Light / dark theme** and **°C / °F** toggle – remembered between visits
- ⚙️ **Settings panel** – paste your API key, set default city, units, theme
- ⏳ **Skeleton loading states**, ❗ **friendly error screens**, 🔔 toast notifications
- 🧪 **Demo mode** – realistic sample data so the app works even before your API key is active
- 📱 **Responsive** (desktop → tablet → mobile drawer) and ♿ **accessible** (ARIA, keyboard, screen-reader announcements, reduced motion)

---

## 🚀 Setup Instructions

### 1. Prerequisites
- A modern browser (Chrome, Edge, Firefox, Safari)
- A free OpenWeatherMap account → <https://home.openweathermap.org/users/sign_up>
- *(Optional)* Node.js 18+ to run the tests or the `npm start` server

### 2. Get your API key
1. Sign up / log in at openweathermap.org
2. Open **My API keys** → copy the default key (or create a new one)
3. ⚠️ New keys can take **up to 2 hours** to activate. Until then use **Demo mode**.

### 3. Download / clone
```bash
git clone https://github.com/<your-username>/weather-dashboard.git
cd weather-dashboard
```

### 4. Run a local server
ES modules **do not load from `file://`**, so open the project through a local server – choose one:

| Option | Command |
|---|---|
| VS Code | Install **Live Server** → right-click `index.html` → *Open with Live Server* |
| Node | `npm start` (or `npx serve .`) → open <http://localhost:5500> |
| Python | `python -m http.server 5500` → open <http://localhost:5500> |

### 5. Add your API key
Your key is already set in **`js/config.js`** (this zip includes it). For a fresh clone:

```powershell
Copy-Item js\config.example.js js\config.js     # macOS/Linux: cp js/config.example.js js/config.js
```
Then open `js/config.js` and paste your key:
```js
window.APP_CONFIG = { OPENWEATHER_API_KEY: 'your 32-character key' };
```

`js/config.js` is in **`.gitignore`**, so the real key never reaches GitHub. Only the template `config.example.js` is committed.

**Alternative:** paste the key in ⚙️ **Settings**. It's saved in this browser's Local Storage and **overrides** `config.js`. Clear the box to go back to `config.js`. Settings always shows which key is in use.

**Key priority:** Settings key → `js/config.js` → none (welcome screen with "Try demo mode").

### 6. Check that the key works
```bash
npm run check-key
```
Example output when the key works:
```
🔑 Testing key 77b0…5e97
  ✔ Current weather  OK – London is 7°C, light rain
  ✔ 5-day forecast   OK
  ✔ City search      OK
🎉 Your key works!
```
If you see **HTTP 401 "Invalid API key"**, the key is usually just **not activated yet**. New OpenWeatherMap keys take up to ~2 hours (also confirm your email address). Wait and run it again. Use demo mode meanwhile.

### 7. Run the tests *(optional)*
```bash
npm test
```

### 🩺 Troubleshooting

| Symptom | Cause → fix |
|---|---|
| Page loads but nothing happens / yellow "Run with a local server" bar | You opened `index.html` by double-clicking (`file://`). Use **Live Server** or `npm start` → <http://localhost:5500> |
| "API key problem" (401) | New key not active yet. Wait up to 2 hours, then **Try again**. Check it shows "Active" at <https://home.openweathermap.org/api_keys>. Run `npm run check-key` |
| Shows sample data with a **DEMO** badge | Demo mode is on. ⚙️ Settings → untick **Demo mode** → Save |
| Old/wrong key still used | A key saved in Settings overrides `config.js`. Clear the Settings box → Save |
| "Too many requests" (429) | Free plan limit (60 calls/min). Wait a minute. Results are cached for 10 minutes |
| Changes to `config.js` not picked up | Hard refresh: **Ctrl + F5** |

---

## 🗂️ Code Structure

```
weather-dashboard/
├── index.html            # Semantic page layout, dialog, ARIA live region
├── css/
│   └── styles.css        # Design tokens (light/dark), layout, components, responsive rules
├── js/
│   ├── config.example.js # Template for your API key (committed)
│   ├── config.js         # YOUR API key – git-ignored, never pushed
│   ├── app.js            # Entry point: state, DOM events, rendering, search, geolocation
│   ├── api.js            # REST calls, async/await, errors, caching, JSON transformation, demo data
│   ├── storage.js        # Local Storage (prefs, favourites, recents) + Session Storage cache
│   └── icons.js          # Inline SVG weather + UI icons
├── tests/
│   ├── setup.js          # Browser shims (localStorage, fetch) for Node
│   ├── fixtures.js       # Sample API responses
│   ├── api.test.js       # 12 API / data-handling tests
│   ├── storage.test.js   # 6 storage tests
│   └── config.test.js    # 3 API-key configuration tests
├── scripts/
│   └── check-key.mjs     # npm run check-key – tests your key against the live API
├── screenshots/          # Visual documentation
├── .gitignore            # node_modules, .env, js/config.js
├── package.json          # npm start / npm test / npm run check-key
└── README.md
```

**Module dependency graph**

```
            ┌──────────┐
            │  app.js  │  (UI + state)
            └────┬─────┘
       ┌─────────┼──────────┐
       ▼         ▼          ▼
  ┌────────┐ ┌──────────┐ ┌──────────┐
  │ api.js │ │storage.js│ │ icons.js │
  └───┬────┘ └──────────┘ └──────────┘
      │ uses cache helpers
      └──────────► storage.js
```

Each module has **one responsibility**: `app.js` never calls `fetch` directly, and `api.js` never touches the DOM. This makes the data layer testable in Node without a browser.

---

## 🖼️ Visual Documentation

| | |
|---|---|
| **Dark theme dashboard**<br>![](screenshots/01-dashboard-dark.png) | **Light theme dashboard**<br>![](screenshots/02-dashboard-light.png) |
| **City search with autocomplete**<br>![](screenshots/03-city-search.png) | **Imperial units (°F, mph)**<br>![](screenshots/04-fahrenheit.png) |
| **Onboarding (no API key yet)**<br>![](screenshots/05-onboarding.png) | **Loading skeleton**<br>![](screenshots/06-loading-skeleton.png) |
| **Error state – city not found**<br>![](screenshots/07-error-state.png) | **Settings dialog**<br>![](screenshots/08-settings.png) |
| **Mobile layout**<br><img src="screenshots/09-mobile.png" width="260"> | **Mobile menu drawer**<br><img src="screenshots/10-mobile-menu.png" width="260"> |

> Screenshots were captured in demo mode. Replace them with screenshots of your own live data before submission if your mentor requires it.

---

## 🛠️ Technical Details

### 6.1 API Integration

All network code lives in `js/api.js`. A single helper, `getJSON()`, is reused by every endpoint:

```js
async function getJSON(path, params, { signal, cache = true } = {}) {
  const cacheKey = `${path}?${new URLSearchParams(params)}`;
  if (cache) {
    const hit = getCached(cacheKey);        // 1. try sessionStorage first
    if (hit) return hit;
  }
  const controller = new AbortController(); // 2. 10-second timeout
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(buildUrl(path, params), { signal: controller.signal });
    if (!response.ok) throw errorFromStatus(response.status); // 3. HTTP errors → ApiError
    const data = await response.json();     // 4. parse JSON
    if (cache) setCached(cacheKey, data);   // 5. store for next time
    return data;
  } finally {
    clearTimeout(timer);
  }
}
```

The app always requests **metric** data and converts to imperial on the client (`convertTemp`, `convertSpeed`). Switching °C/°F is therefore **instant and costs no extra API calls**.

### 6.2 Async JavaScript Usage

| Technique | Example |
|---|---|
| `async` / `await` | Every fetch function, `loadWeather()` |
| `Promise.all` (parallel requests) | `fetchWeatherBundle()` starts current-weather **and** forecast requests at the same time, roughly halving the wait |
| Wrapping a callback API in a Promise | `getPosition()` turns `navigator.geolocation.getCurrentPosition` into an awaitable Promise |
| Cancelling requests | `AbortController` cancels the previous search / weather request when a new one starts, preventing “race conditions” where an old slow response overwrites a newer one |
| `try / catch / finally` | `finally` always switches off the loading spinner, even after an error |

```js
export async function fetchWeatherBundle(location, options) {
  const [current, forecast] = await Promise.all([
    fetchWeatherData(location, options),
    fetchForecast(location, options),
  ]);
  return { current, forecast };
}
```

### 6.3 Data Handling

Raw API JSON is large and deeply nested. It is converted into small, flat objects so the UI code stays simple:

```js
// raw: data.main.temp, data.weather[0].description, data.wind.speed …
// normalised:
{ city: { name, country, lat, lon }, temperature, feelsLike, humidity,
  windSpeed, windDeg, description, conditionId, icon, sunrise, sunset, timezone }
```

**Algorithm – grouping the forecast into days (`groupByDay`)**

The forecast endpoint returns **40 items in 3-hour steps** (UTC). To build the 5-day view:

1. Shift each timestamp by the **city's timezone offset** so days split at *local* midnight (e.g. 20:00 UTC is already the next day in India, UTC+5:30).
2. Put items into a `Map` keyed by `YYYY-MM-DD` (a `Map` keeps insertion order → days stay sorted).
3. For each day calculate `min(temp_min)`, `max(temp_max)`, `max(pop)` (rain chance) and average humidity.
4. Choose the item **closest to 13:00 local time** as the day's icon/description (most representative of daytime weather).
5. Return the first 5 days.

Complexity: **O(n)** time, one pass over 40 items.

**Data structures used**
- `Map` – grouping forecast items by day
- `Set` – removing duplicate cities in search results
- Arrays of plain objects – favourites / recent searches (easy to `JSON.stringify`)
- A single `state` object in `app.js` – the one source of truth for the UI

**Hourly chart:** the 8 temperatures are scaled to a 0–100 coordinate system and joined with a **Catmull-Rom spline** converted to cubic Bézier curves (`smoothPath`) to draw a smooth SVG line.

### 6.4 Local Storage & Session Storage

`js/storage.js` wraps the Web Storage API. Every read uses `try/catch`, so corrupted JSON or disabled storage (private mode) never crashes the app.

| Key | Storage | Content |
|---|---|---|
| `weatherPreferences` | localStorage | `{ defaultCity, units, theme, apiKey, demoMode, lastCity }` |
| `weatherFavorites` | localStorage | Array of up to 10 cities |
| `weatherRecentSearches` | localStorage | Array of up to 6 cities, newest first, no duplicates |
| `weatherCache:<url>` | sessionStorage | `{ time, data }` – API responses reused for 10 minutes |

```js
export function loadUserPreferences() {
  const stored = safeGet(localStorage, STORAGE_KEYS.PREFS, {});
  return { ...DEFAULT_PREFS, ...stored }; // defaults fill in any new keys
}
```

- Preferences are **merged** with defaults, so adding a new setting later does not break returning users.
- Cities are identified by rounded coordinates (`cityId`) so “London” from search and “London” from geolocation are recognised as the same place.
- An inline script in `<head>` applies the saved theme **before first paint** to avoid a light/dark flash.

### 6.5 Search with Debouncing

```js
export function debounce(fn, wait = 350) {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), wait);
  };
}
```

Typing “Mumbai” would normally fire 6 requests; with debouncing only **one** request is sent after the user pauses for 350 ms. Any older in-flight request is cancelled with `AbortController`.

The search box follows the **WAI-ARIA combobox pattern**: `↑ / ↓` move through suggestions, `Enter` selects, `Esc` closes, and `/` focuses the search from anywhere.

### 6.6 Error Handling & Loading States

| Situation | What the user sees |
|---|---|
| Waiting for data | Shimmering skeleton cards, spinning refresh icon, `aria-busy="true"` |
| `401` invalid key | “API key problem” screen with a **Settings** button |
| `404` city not found | Error screen – or just a toast if a dashboard is already showing |
| `429` rate limit | “Slow down a little” message |
| No internet / timeout | “You're offline” / “Request timed out” with **Try again** |
| Geolocation denied | Toast: “Location permission denied. Search for a city instead.” |
| Going back online | Data refreshes automatically (`online` event) |

### 6.7 Accessibility & Responsiveness

- Semantic landmarks (`header`, `main`, `aside`, `section`, `dl`), a **skip link**, and one `h1`
- `aria-live` region announces “Showing weather for Mumbai: 30°C, clear sky”
- Icon-only buttons have `aria-label`; favourites button uses `aria-pressed`; unit toggle is a `radiogroup`
- Meters use `role="meter"` with `aria-valuenow`; forecast rows have descriptive `aria-label`s
- Visible `:focus-visible` outlines; native `<dialog>` traps focus in Settings
- `prefers-reduced-motion` disables animations
- Breakpoints: **1280 px** (cards stack), **1024 px** (sidebar becomes a slide-out drawer), **760 px** (2-column tiles, scrollable hourly chart), **420 px** (compact phone layout)

---

## 🧪 Testing Evidence

### Automated tests (Node built-in test runner)

The data layer (`api.js`, `storage.js`) is tested in Node using a mocked `fetch` and an in-memory `localStorage`.

```bash
$ npm test

ok 1 - TC-A1 buildUrl adds query params and appid
ok 2 - TC-A2 fetchWeatherData returns a normalised object
ok 3 - TC-A3 HTTP 404 becomes a "not_found" ApiError
ok 4 - TC-A4 HTTP 401 becomes an "auth" ApiError
ok 5 - TC-A5 network failure becomes a "network" ApiError
ok 6 - TC-A6 second identical request is served from sessionStorage cache
ok 7 - TC-A7 forecast is grouped into 5 days with correct min/max
ok 8 - TC-A8 groupByDay respects the city timezone
ok 9 - TC-A9 searchCities ignores queries shorter than 2 characters
ok 10 - TC-A10 unit conversion
ok 11 - TC-A11 normalizeCurrent tolerates missing optional fields
ok 12 - TC-A12 demo mode works without an API key
ok 13 - TC-S1 returns default preferences when nothing is stored
ok 14 - TC-S2 saves and reloads preferences (merging with defaults)
ok 15 - TC-S3 survives corrupted JSON in Local Storage
ok 16 - TC-S4 toggleFavorite adds then removes a city
ok 17 - TC-S5 recent searches are de-duplicated, newest first, max 6
ok 18 - TC-S6 session cache returns data within TTL and expires after
ok 19 - key from js/config.js is used automatically (and trimmed)
ok 20 - a key saved in Settings overrides config.js; clearing it falls back to config.js
ok 21 - 401 explains that new keys need time to activate
# tests 21
# pass 21
# fail 0
```

### Manual test cases

Run these in the browser with your live API key and tick each one (☐ → ✅) before you submit.

| ID | Steps | Expected result | Status |
|---|---|---|---|
| M1 | Open app with no API key | Onboarding card with “Add API key” / “Try demo mode” | ☐ |
| M2 | Settings → paste valid key → Save | Live weather for default city loads | ☐ |
| M3 | Enter an invalid key | “API key problem” error screen | ☐ |
| M4 | Type “Lon” in search | After a short pause, suggestions appear; only 1 request in DevTools → Network | ☐ |
| M5 | Use ↓ ↓ Enter in suggestions | Second suggestion loads | ☐ |
| M6 | Search “Xyzabc” + Enter | Toast “City not found”, previous city stays visible | ☐ |
| M7 | Click ☆ on hero card | City appears in Favourites; persists after reload | ☐ |
| M8 | Toggle °C → °F | All temperatures, wind (mph), pressure (inHg), visibility (mi) update instantly | ☐ |
| M9 | Toggle theme, reload | Theme is remembered, no flash on load | ☐ |
| M10 | Click “Use my current location” → Allow | Weather for current position loads | ☐ |
| M11 | Same, but Block permission | Toast explains permission was denied | ☐ |
| M12 | DevTools → Network → Offline → Refresh | “You're offline” screen with Try again | ☐ |
| M13 | DevTools → Network → Slow 3G | Skeleton loading cards visible | ☐ |
| M14 | Resize to 390 px | Sidebar becomes drawer, layout stacks, no horizontal page scroll | ☐ |
| M15 | Navigate with Tab only | All controls reachable with visible focus ring | ☐ |
| M16 | Lighthouse → Accessibility | Score 90+ | ☐ |

---

## 📡 API Documentation

**Base URL:** `https://api.openweathermap.org` · **Method:** `GET` · **Auth:** `appid` query parameter · **Format:** JSON
Official docs: <https://openweathermap.org/api>

### 1. Current Weather

```
GET /data/2.5/weather?q={city}&units=metric&appid={API_KEY}
GET /data/2.5/weather?lat={lat}&lon={lon}&units=metric&appid={API_KEY}
```

| Parameter | Required | Description |
|---|---|---|
| `q` | one of `q` / `lat+lon` | City name, optionally `City,CountryCode` (e.g. `London,GB`) |
| `lat`, `lon` | one of `q` / `lat+lon` | Coordinates |
| `units` | no | `metric` (°C, m/s) · `imperial` (°F, mph) · default Kelvin |
| `appid` | yes | Your API key |

**Example response (trimmed)**
```json
{
  "coord": { "lon": -0.1257, "lat": 51.5085 },
  "weather": [{ "id": 500, "main": "Rain", "description": "light rain", "icon": "10d" }],
  "main": { "temp": 8.4, "feels_like": 5.9, "temp_min": 7.2, "temp_max": 9.5, "pressure": 1012, "humidity": 81 },
  "visibility": 10000,
  "wind": { "speed": 4.6, "deg": 230 },
  "clouds": { "all": 75 },
  "dt": 1797508800,
  "sys": { "country": "GB", "sunrise": 1797494400, "sunset": 1797522600 },
  "timezone": 0,
  "name": "London",
  "cod": 200
}
```
**Used by:** `fetchWeatherData()` → `normalizeCurrent()`

### 2. 5-Day / 3-Hour Forecast

```
GET /data/2.5/forecast?q={city}&units=metric&appid={API_KEY}
```
Same parameters as above (plus optional `cnt` to limit items).

**Example response (trimmed)**
```json
{
  "cod": "200",
  "cnt": 40,
  "list": [
    {
      "dt": 1797508800,
      "main": { "temp": 6.2, "temp_min": 5.8, "temp_max": 6.9, "humidity": 78 },
      "weather": [{ "id": 803, "main": "Clouds", "description": "broken clouds", "icon": "04d" }],
      "wind": { "speed": 3.9 },
      "pop": 0.2,
      "dt_txt": "2026-12-17 12:00:00"
    }
  ],
  "city": { "name": "London", "country": "GB", "timezone": 0 }
}
```
**Used by:** `fetchForecast()` → `normalizeForecast()` → `groupByDay()`

### 3. Geocoding (city search)

```
GET /geo/1.0/direct?q={query}&limit=5&appid={API_KEY}
```

| Parameter | Required | Description |
|---|---|---|
| `q` | yes | City name (partial names work) |
| `limit` | no | Max results (up to 5) |

**Example response**
```json
[
  { "name": "London", "lat": 51.5073, "lon": -0.1276, "country": "GB", "state": "England" },
  { "name": "London", "lat": 42.9832, "lon": -81.2433, "country": "CA", "state": "Ontario" }
]
```
**Used by:** `searchCities()`

### Error responses

| HTTP status | Meaning | `ApiError.type` | Message shown |
|---|---|---|---|
| 401 | Invalid / not-yet-activated API key | `auth` | “OpenWeatherMap rejected the API key (401). A NEW key can take up to 2 hours to activate…” |
| 404 | City not found | `not_found` | “City not found. Check the spelling and try again.” |
| 429 | Too many requests (free plan: 60/min) | `rate_limit` | “Too many requests. Please wait a minute…” |
| 5xx | Server problem | `server` | “The weather service is having problems…” |
| — | No connection | `network` | “Network error. Are you online?” |
| — | > 10 s | `timeout` | “The request timed out…” |

### Condition codes → icons
| `weather[0].id` | Category | Icon |
|---|---|---|
| 200–299 | Thunderstorm | ⛈️ |
| 300–599 | Drizzle / Rain | 🌧️ |
| 600–699 | Snow | 🌨️ |
| 700–799 | Mist / Haze / Fog | 🌫️ |
| 800 | Clear | ☀️ / 🌙 |
| 801–802 | Partly cloudy | ⛅ |
| 803–804 | Cloudy | ☁️ |

---

## ✅ Week 6 Requirements Checklist

| Requirement | Done | Implementation |
|---|---|---|
| Fetch data from weather API using async/await | ✅ | `api.js` |
| Display current weather and 5-day forecast | ✅ | Hero card + 5-day list (+ 24 h chart bonus) |
| Implement city search functionality | ✅ | Debounced autocomplete via Geocoding API |
| Save user preferences in Local Storage | ✅ | Units, theme, default city, last city, favourites, recents |
| Add loading states and error handling | ✅ | Skeletons, `ApiError`, error screens, toasts |
| Make responsive and accessible | ✅ | 4 breakpoints, ARIA, keyboard, reduced motion |
| Day 6 – search, favourites, geolocation | ✅ | All three |
| GitHub structure (`index.html`, `css/styles.css`, `js/app.js`, `js/api.js`, `js/storage.js`, `README.md`, `screenshots/`) | ✅ | Plus `js/icons.js` and `tests/` |

---

## 🌐 Deployment

**GitHub Pages**
1. Push the project to a GitHub repository.
2. Repo → **Settings → Pages** → Source: *Deploy from a branch* → `main` / root → **Save**.
3. Open `https://<username>.github.io/<repo>/` and add your API key in ⚙️ Settings (`js/config.js` is git-ignored, so the live site has no key until you paste it).

**Netlify:** drag-and-drop the folder at <https://app.netlify.com/drop>.

> 🔐 **Security note:** any key used in front-end code is visible to visitors. For a class project this is acceptable (the free key is rate-limited); in production you would proxy requests through a small backend or serverless function that keeps the key secret.

---

## 🔮 Future Improvements

- Hourly forecast for more than 24 hours with a scrollable timeline
- Air-quality index (OpenWeatherMap Air Pollution API)
- Weather alerts and a PWA offline mode with a Service Worker
- Multi-language support with `Intl` formatting

---

**Author:** _Your Name_ · Week 6 – Advanced JavaScript & APIs
