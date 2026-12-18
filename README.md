# SkyPulse - Weather Dashboard

Week 6 project: Advanced JavaScript and APIs

SkyPulse is a weather dashboard built with plain HTML, CSS and JavaScript. It gets live weather data from the OpenWeatherMap API and shows the current weather, the next 24 hours and a 5-day forecast for any city. Settings such as units, theme, favourite cities and recent searches are saved in the browser, so they are still there the next time the app is opened.

No framework or build tool is used. The goal of the project was to practise working with a real REST API, asynchronous JavaScript and browser storage.

## What the app does

- Shows the current weather for a city: temperature, feels like, humidity, wind, pressure, visibility, sunrise and sunset.
- Shows a 24-hour trend and a 5-day forecast.
- Lets the user search for any city, with suggestions while typing.
- Can use the device location to show local weather.
- Switches between Celsius and Fahrenheit (metric and imperial units).
- Has a light theme and a dark theme.
- Lets the user save favourite cities and keeps a list of recent searches.
- Shows a loading skeleton while data is being fetched.
- Shows clear messages when something goes wrong, for example a city that does not exist, no internet, or an invalid API key.
- Has a demo mode with sample data, so the layout can be seen without an API key.
- Works on desktop, tablet and mobile.

## Topics covered

| Topic | How it is used in the project |
| --- | --- |
| Promises and async/await | All API calls use async/await. Current weather and forecast are fetched together with `Promise.all`. The browser's location API is wrapped in a Promise. |
| REST APIs and HTTP | GET requests to OpenWeatherMap. HTTP status codes are turned into readable error messages. |
| JSON handling | API responses are converted into simpler objects that the UI can use. Forecast data is grouped by day. |
| Local Storage and Session Storage | Local Storage keeps preferences, favourites and recent searches. Session Storage keeps a short cache of API results. |
| ES modules | The code is split into separate files using `import` and `export`. |
| Error handling | A custom `ApiError` class, try/catch/finally, and request timeouts using `AbortController`. |

## Project structure

```
weather-dashboard/
├── index.html
├── css/
│   └── styles.css
├── js/
│   ├── app.js
│   ├── api.js
│   ├── storage.js
│   └── icons.js
├── tests/
│   ├── setup.js
│   ├── fixtures.js
│   ├── api.test.js
│   └── storage.test.js
├── screenshots/
├── package.json
└── README.md
```

| File | Purpose |
| --- | --- |
| `index.html` | Page layout, the settings dialog and the area that screen readers announce updates from. |
| `css/styles.css` | Colours for both themes, layout, components and the responsive rules. |
| `js/app.js` | Main file. Holds the app state, handles user actions, renders the page, and runs search and location. |
| `js/api.js` | Everything to do with the API: requests, errors, caching, converting the JSON, and the demo data. |
| `js/storage.js` | Reads and writes Local Storage and Session Storage. |
| `js/icons.js` | SVG icons for the weather conditions and the interface. |
| `tests/` | Tests for the API layer and the storage layer. |

Each file has one job. `app.js` never calls the API directly, and `api.js` never touches the page. This keeps the data code separate from the UI and makes it possible to test it without a browser.

## How the data flows

1. The user searches for a city or allows location access.
2. `app.js` asks `api.js` for the weather.
3. `api.js` first checks the Session Storage cache. If there is a recent result for that city, it uses it.
4. If not, it requests the current weather and the forecast from OpenWeatherMap at the same time.
5. The JSON responses are cleaned up into a simple format and saved in the cache.
6. `app.js` renders the current weather, the 24-hour trend and the 5-day forecast.
7. The city is added to recent searches in Local Storage.

If anything fails along the way, the user sees a clear message instead of a blank screen.

## API

The app uses the OpenWeatherMap API (free plan).

| Data | Used for |
| --- | --- |
| Current weather | The main weather card |
| 5-day / 3-hour forecast | The 24-hour trend and the 5-day forecast |
| Geocoding | City suggestions while typing |

The API key can be added from the settings screen in the app, where it is saved in Local Storage, or set directly in `js/api.js`.

Because this is a front-end only app, the API key can be seen by anyone who opens the browser developer tools. That is fine for a learning project on a free key, but a real product would send requests through a small backend that keeps the key private.

## Storage

| Storage | What is saved | How long it lasts |
| --- | --- | --- |
| Local Storage | Units, theme, API key, favourite cities, recent searches | Until the user clears it |
| Session Storage | Cached API results | 10 minutes, or until the tab is closed |

The cache cuts down on repeat requests to the API and makes switching between cities faster.

## Search

City search waits until the user stops typing for a moment before it asks the API for suggestions (debouncing). This avoids sending a request on every key press. Suggestions can be chosen with the mouse or the keyboard.

## Error handling

| Situation | What the user sees |
| --- | --- |
| City not found | A message saying the city could not be found |
| Invalid or missing API key | A prompt to add or check the key |
| No internet or the request takes too long | A connection message with an option to try again |
| Location access denied | A message asking the user to search for a city instead |

## Accessibility and responsive design

- Built with semantic HTML elements.
- Every control can be used with the keyboard.
- Weather updates are announced to screen readers.
- Colours have enough contrast in both themes.
- The layout adapts to mobile, with a menu drawer on small screens.

## Tests

There are 18 automated tests:

- 12 tests for the API and data handling in `api.test.js`
- 6 tests for storage in `storage.test.js`

They check things like converting the API response, grouping the forecast by day, error handling and saving and reading preferences.

