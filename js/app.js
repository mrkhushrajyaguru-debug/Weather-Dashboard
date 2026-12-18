/**
 * app.js
 * ------------------------------------------------------------
 * Entry point. Owns application state, wires DOM events and renders data.
 *
 *   api.js     → fetching + transforming weather data
 *   storage.js → Local Storage / Session Storage
 *   icons.js   → SVG icons
 */

import {
  fetchWeatherBundle,
  searchCities,
  configureApi,
  hasValidKey,
  getKeySource,
  isDemoMode,
  convertTemp,
  convertSpeed,
  ApiError,
} from './api.js';
import {
  loadUserPreferences,
  saveUserPreferences,
  resetUserPreferences,
  getFavorites,
  toggleFavorite,
  removeFavorite,
  isFavorite,
  getRecentSearches,
  addRecentSearch,
  clearRecentSearches,
  cityId,
} from './storage.js';
import { weatherIcon, conditionCategory, UI_ICONS } from './icons.js';

/* ============================================================
 * State
 * ========================================================== */

const state = {
  prefs: loadUserPreferences(),
  location: null, // what we asked for (string or city object)
  data: null, // { current, forecast }
  loadController: null, // AbortController for the active weather request
  searchController: null, // AbortController for the active search request
  suggestions: [],
  activeIndex: -1,
  clockTimer: null,
};

/* ============================================================
 * DOM helpers
 * ========================================================== */

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const el = {
  dashboard: $('#dashboard'),
  onboarding: $('#onboarding'),
  errorView: $('#error-view'),
  errMessage: $('#err-message'),
  errTitle: $('#err-title'),
  live: $('#live-region'),
  todayLabel: $('#today-label'),
  hero: $('#hero'),
  favBtn: $('#fav-btn'),
  searchForm: $('#search-form'),
  searchInput: $('#search-input'),
  searchResults: $('#search-results'),
  searchSpinner: $('#search-spinner'),
  favList: $('#favorites-list'),
  recentList: $('#recent-list'),
  themeBtn: $('#theme-btn'),
  refreshBtn: $('#refresh-btn'),
  geoBtn: $('#geo-btn'),
  sidebar: $('#sidebar'),
  scrim: $('#scrim'),
  menuBtn: $('#menu-btn'),
  dialog: $('#settings-dialog'),
  settingsForm: $('#settings-form'),
  modeBadge: $('#mode-badge'),
  keyHint: $('#api-key-hint'),
  toasts: $('#toasts'),
};

/** Inject SVGs into every [data-icon] placeholder. */
function hydrateIcons(root = document) {
  $$('[data-icon]', root).forEach((node) => {
    const svg = UI_ICONS[node.dataset.icon];
    if (svg && !node.querySelector('svg')) node.insertAdjacentHTML('afterbegin', svg);
  });
}

/** Escape user/API text before putting it in innerHTML. */
function esc(str = '') {
  return String(str).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

function announce(msg) {
  el.live.textContent = '';
  // small delay so screen readers notice the change
  requestAnimationFrame(() => (el.live.textContent = msg));
}

/** Delay a function until the user stops calling it for `wait` ms. */
export function debounce(fn, wait = 350) {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), wait);
  };
}

/* ============================================================
 * Formatting
 * ========================================================== */

const unitSymbol = () => (state.prefs.units === 'imperial' ? '°F' : '°C');
const fmtTemp = (c, withUnit = false) => `${Math.round(convertTemp(c, state.prefs.units))}°${withUnit ? unitSymbol().slice(1) : ''}`;

/** Format a unix timestamp in the city's local time (tz = offset seconds). */
function fmtLocal(dt, tz, opts) {
  return new Date((dt + tz) * 1000).toLocaleString('en-US', { ...opts, timeZone: 'UTC' });
}

const flag = (cc = '') =>
  cc.length === 2 ? String.fromCodePoint(...[...cc.toUpperCase()].map((c) => 127397 + c.charCodeAt(0))) : '📍';

const regionNames = typeof Intl.DisplayNames === 'function' ? new Intl.DisplayNames(['en'], { type: 'region' }) : null;
const countryName = (cc) => {
  try {
    return (cc && regionNames?.of(cc)) || cc || '';
  } catch {
    return cc;
  }
};

function windDirection(deg) {
  const dirs = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  return dirs[Math.round(deg / 22.5) % 16];
}

function beaufortLabel(ms) {
  if (ms < 0.5) return 'Calm';
  if (ms < 3.4) return 'Light breeze';
  if (ms < 8) return 'Moderate breeze';
  if (ms < 13.9) return 'Strong breeze';
  if (ms < 20.8) return 'Gale';
  return 'Storm-force winds';
}

/* ============================================================
 * View switching
 * ========================================================== */

function showView(name) {
  el.onboarding.hidden = name !== 'onboarding';
  el.errorView.hidden = name !== 'error';
  el.dashboard.hidden = name !== 'dashboard';
}

function setLoading(isLoading) {
  el.dashboard.classList.toggle('is-loading', isLoading);
  el.dashboard.setAttribute('aria-busy', String(isLoading));
  el.refreshBtn.classList.toggle('spinning', isLoading);
}

/* ============================================================
 * Loading weather
 * ========================================================== */

/**
 * Load weather for a city name or { name, lat, lon } object.
 * Uses async/await, cancels any previous in-flight request,
 * shows a skeleton while waiting and a friendly error on failure.
 */
async function loadWeather(location, { fresh = false, silent = false } = {}) {
  if (!hasValidKey() && !isDemoMode()) {
    showView('onboarding');
    return;
  }

  state.loadController?.abort();
  const controller = new AbortController();
  state.loadController = controller;
  const previousLocation = state.location;
  state.location = location;

  showView('dashboard');
  setLoading(true);
  if (!silent) announce('Loading weather…');

  try {
    const data = await fetchWeatherBundle(location, { signal: controller.signal, cache: !fresh });
    if (controller.signal.aborted) return;

    state.data = data;
    const city = { ...data.current.city, state: location?.state || '' };
    if (typeof location === 'object' && location?.name) city.name = location.name; // keep the geocoded name

    state.data.current.city = city;
    saveUserPreferences({ lastCity: city });
    state.prefs.lastCity = city;
    addRecentSearch(city);

    render();
    renderSidebarLists();
    announce(`Showing weather for ${city.name}: ${fmtTemp(data.current.temperature, true)}, ${data.current.description}.`);
  } catch (err) {
    if (err.name === 'AbortError') return; // a newer request replaced this one
    console.error(err);
    if (state.data && err.type === 'not_found') state.location = previousLocation;
    showError(err);
  } finally {
    if (state.loadController === controller) setLoading(false);
  }
}

function showError(err) {
  const titles = {
    auth: 'API key problem',
    not_found: 'City not found',
    network: "You're offline",
    timeout: 'Request timed out',
    rate_limit: 'Slow down a little',
  };
  el.errTitle.textContent = titles[err.type] || 'Something went wrong';
  el.errMessage.textContent = err instanceof ApiError ? err.message : 'Unexpected error. Please try again.';

  // If we already have data on screen (e.g. a bad search), keep it and just toast.
  if (state.data && err.type === 'not_found') {
    toast(err.message, 'error');
    showView('dashboard');
    return;
  }
  showView('error');
  announce(`Error: ${el.errMessage.textContent}`);
}

/* ============================================================
 * Rendering
 * ========================================================== */

function render() {
  if (!state.data) return;
  renderCurrent();
  renderHighlights();
  renderHourly();
  renderDaily();
  updateClock();
}

function renderCurrent() {
  const { current: c, forecast } = state.data;
  const night = c.icon.endsWith('n');
  const cat = conditionCategory(c.conditionId);
  el.hero.dataset.condition = `${cat}-${night ? 'night' : 'day'}`;

  const place = [c.city.name, c.city.state, countryName(c.city.country)].filter(Boolean);
  $('#hero-city').textContent = place.length > 2 ? `${place[0]}, ${place[2]}` : place.join(', ');
  $('#hero-icon').innerHTML = weatherIcon(c.conditionId, c.icon, c.description);
  $('#hero-temp').textContent = Math.round(convertTemp(c.temperature, state.prefs.units));
  $('#hero-unit').textContent = unitSymbol();
  $('#hero-desc').textContent = c.description;
  $('#hero-feels').textContent = fmtTemp(c.feelsLike);

  // Today's real high/low comes from the forecast (current endpoint gives only city-wide spread)
  const today = forecast.daily[0];
  $('#hero-high').textContent = fmtTemp(Math.max(today?.max ?? c.tempMax, c.temperature));
  $('#hero-low').textContent = fmtTemp(Math.min(today?.min ?? c.tempMin, c.temperature));
  $('#hero-pop').textContent = `${Math.round((forecast.hourly[0]?.pop ?? 0) * 100)}%`;
  $('#hero-updated').textContent = `Updated ${new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}${isDemoMode() ? ' · demo data' : ''}`;

  const fav = isFavorite(c.city);
  el.favBtn.setAttribute('aria-pressed', String(fav));
  el.favBtn.setAttribute('aria-label', fav ? `Remove ${c.city.name} from favourites` : `Add ${c.city.name} to favourites`);
}

function renderHighlights() {
  const c = state.data.current;
  const imperial = state.prefs.units === 'imperial';

  // Humidity
  $('#hl-humidity').textContent = c.humidity;
  setMeter('#hl-humidity-meter', c.humidity);
  $('#hl-humidity-note').textContent = c.humidity < 30 ? 'Dry air' : c.humidity <= 60 ? 'Comfortable' : 'Humid, feels sticky';

  // Wind
  $('#hl-wind').textContent = Math.round(convertSpeed(c.windSpeed, state.prefs.units));
  $('#hl-wind-unit').textContent = imperial ? 'mph' : 'km/h';
  $('#hl-compass').style.transform = `rotate(${(c.windDeg + 180) % 360}deg)`; // arrow points where wind blows TO
  $('#hl-wind-note').textContent = `${beaufortLabel(c.windSpeed)} · from ${windDirection(c.windDeg)}`;

  // Pressure
  $('#hl-pressure').textContent = imperial ? (c.pressure * 0.02953).toFixed(2) : c.pressure;
  $('#hl-pressure-unit').textContent = imperial ? 'inHg' : 'hPa';
  $('#hl-pressure-note').textContent = c.pressure < 1009 ? 'Low – unsettled weather' : c.pressure > 1022 ? 'High – settled weather' : 'Normal';

  // Visibility
  const km = c.visibility != null ? c.visibility / 1000 : null;
  $('#hl-visibility').textContent = km == null ? '--' : imperial ? (km * 0.621371).toFixed(1) : km.toFixed(1);
  $('#hl-visibility-unit').textContent = imperial ? 'mi' : 'km';
  $('#hl-visibility-note').textContent = km == null ? 'Not reported' : km >= 10 ? 'Perfectly clear' : km >= 5 ? 'Good' : km >= 2 ? 'Moderate – haze' : 'Poor – fog';

  // Clouds
  $('#hl-clouds').textContent = c.clouds;
  setMeter('#hl-clouds-meter', c.clouds);
  $('#hl-clouds-note').textContent = c.clouds < 20 ? 'Mostly clear skies' : c.clouds < 60 ? 'Partly cloudy' : 'Mostly cloudy';

  // Sun
  if (c.sunrise && c.sunset) {
    const opts = { hour: 'numeric', minute: '2-digit' };
    $('#hl-sunrise').textContent = fmtLocal(c.sunrise, c.timezone, opts);
    $('#hl-sunset').textContent = fmtLocal(c.sunset, c.timezone, opts);
    const progress = Math.min(1, Math.max(0, (c.dt - c.sunrise) / (c.sunset - c.sunrise)));
    $('#sun-progress').style.strokeDasharray = `${progress * 100} 100`;
    const angle = Math.PI * (1 - progress); // 180° → 0°
    const dot = $('#sun-dot');
    dot.setAttribute('cx', (100 + 90 * Math.cos(angle)).toFixed(1));
    dot.setAttribute('cy', (85 - 78 * Math.sin(angle)).toFixed(1));
    dot.style.opacity = progress <= 0 || progress >= 1 ? 0.35 : 1;
  }
}

function setMeter(sel, value) {
  const meter = $(sel);
  meter.setAttribute('aria-valuenow', value);
  meter.firstElementChild.style.width = `${value}%`;
}

function renderHourly() {
  const { hourly, timezone } = state.data.forecast;
  const temps = hourly.map((h) => convertTemp(h.temp, state.prefs.units));
  const min = Math.min(...temps);
  const max = Math.max(...temps);
  const span = Math.max(max - min, 1);
  const n = hourly.length;

  // Points: x = centre of each column (0..100), y = 0 (top) .. 100 (bottom)
  const pts = temps.map((t, i) => [((i + 0.5) / n) * 100, 100 - ((t - min) / span) * 100]);
  const line = smoothPath(pts);
  const area = `${line} L ${pts[n - 1][0]} 130 L ${pts[0][0]} 130 Z`;

  const labels = pts
    .map(
      ([x, y], i) => `
      <span class="hourly-temp" style="left:${x}%;top:calc(34px + ${y * 0.9}px)">${Math.round(temps[i])}°</span>
      <span class="hourly-dot" style="left:${x}%;top:calc(34px + ${y * 0.9}px)"></span>`
    )
    .join('');

  const cols = hourly
    .map((h, i) => {
      const popPct = Math.round(h.pop * 100);
      const time = i === 0 ? 'Now' : fmtLocal(h.dt, timezone, { hour: 'numeric' });
      return `
      <div class="hourly-col" role="listitem" aria-label="${time}: ${Math.round(temps[i])} degrees, ${esc(h.description)}, ${popPct}% chance of rain">
        <span class="hourly-pop ${popPct < 10 ? 'is-zero' : ''}">${UI_ICONS.droplet}${popPct}%</span>
        ${weatherIcon(h.conditionId, h.icon)}
        <span class="hourly-time">${time}</span>
      </div>`;
    })
    .join('');

  $('#hourly-chart').innerHTML = `
    <div class="hourly-inner">
      <svg class="hourly-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="hourlyFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="var(--accent)" stop-opacity=".35"/>
            <stop offset="100%" stop-color="var(--accent)" stop-opacity="0"/>
          </linearGradient>
        </defs>
        <path class="hourly-area" d="${area}"/>
        <path class="hourly-line" d="${line}"/>
      </svg>
      ${labels}
      <div class="hourly-cols" role="list">${cols}</div>
    </div>`;
}

/** Catmull-Rom → cubic Bézier for a smooth temperature line. */
function smoothPath(pts) {
  if (pts.length < 2) return '';
  let d = `M ${pts[0][0]} ${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] || p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C ${c1[0].toFixed(2)} ${c1[1].toFixed(2)}, ${c2[0].toFixed(2)} ${c2[1].toFixed(2)}, ${p2[0].toFixed(2)} ${p2[1].toFixed(2)}`;
  }
  return d;
}

function renderDaily() {
  const { daily, timezone } = state.data.forecast;
  const lo = Math.min(...daily.map((d) => d.min));
  const hi = Math.max(...daily.map((d) => d.max));
  const span = Math.max(hi - lo, 1);

  $('#daily-list').innerHTML = daily
    .map((d, i) => {
      const dayName = i === 0 ? 'Today' : fmtLocal(d.dt, timezone, { weekday: 'short' });
      const dateStr = fmtLocal(d.dt, timezone, { month: 'short', day: 'numeric' });
      const left = ((d.min - lo) / span) * 100;
      const width = Math.max(((d.max - d.min) / span) * 100, 6);
      const popPct = Math.round(d.pop * 100);
      return `
      <li class="daily-row" aria-label="${dayName} ${dateStr}: ${esc(d.description)}, low ${fmtTemp(d.min)}, high ${fmtTemp(d.max)}, ${popPct}% chance of rain">
        <span class="daily-day">${dayName}<small>${dateStr}</small></span>
        ${weatherIcon(d.conditionId, d.icon)}
        <span class="daily-pop ${popPct < 10 ? 'is-zero' : ''}">${popPct}%</span>
        <span class="daily-min">${fmtTemp(d.min)}</span>
        <span class="range" aria-hidden="true"><span style="left:${left}%;width:${width}%"></span></span>
        <span class="daily-max">${fmtTemp(d.max)}</span>
      </li>`;
    })
    .join('');
}

/** Keep the "local time" label in the hero ticking. */
function updateClock() {
  const now = Math.floor(Date.now() / 1000);
  el.todayLabel.textContent = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  if (state.data) {
    const tz = state.data.current.timezone;
    $('#hero-local-time').textContent = `Local time ${fmtLocal(now, tz, { weekday: 'short', hour: 'numeric', minute: '2-digit' })}`;
  }
}

/* ============================================================
 * Sidebar lists (favourites + recent)
 * ========================================================== */

function placeItemHTML(city, { removable }) {
  const active = state.data && cityId(state.data.current.city) === cityId(city);
  const meta = [city.state, countryName(city.country)].filter(Boolean).join(', ');
  return `
    <li class="place-item">
      <button class="place-btn ${active ? 'is-active' : ''}" type="button" data-city='${esc(JSON.stringify(city))}' ${active ? 'aria-current="true"' : ''}>
        <span class="sr-flag" aria-hidden="true">${flag(city.country)}</span>
        <span class="place-text"><span class="place-name">${esc(city.name)}</span><span class="place-meta">${esc(meta)}</span></span>
      </button>
      ${removable ? `<button class="place-remove" type="button" data-remove='${esc(JSON.stringify(city))}' aria-label="Remove ${esc(city.name)} from favourites">${UI_ICONS.x}</button>` : ''}
    </li>`;
}

function renderSidebarLists() {
  const favs = getFavorites();
  el.favList.innerHTML = favs.length
    ? favs.map((c) => placeItemHTML(c, { removable: true })).join('')
    : `<li class="place-empty">Tap the ☆ on a city to pin it here.</li>`;

  const recent = getRecentSearches();
  el.recentList.innerHTML = recent.length
    ? recent.map((c) => placeItemHTML(c, { removable: false })).join('')
    : `<li class="place-empty">Your searches will appear here.</li>`;
  $('#clear-recent').hidden = !recent.length;
}

function onPlaceListClick(e) {
  const remove = e.target.closest('[data-remove]');
  if (remove) {
    const city = JSON.parse(remove.dataset.remove);
    removeFavorite(city);
    renderSidebarLists();
    if (state.data) renderCurrent();
    toast(`${city.name} removed from favourites`);
    return;
  }
  const btn = e.target.closest('[data-city]');
  if (btn) {
    loadWeather(JSON.parse(btn.dataset.city));
    closeSidebar();
  }
}

/* ============================================================
 * Search with debouncing + ARIA combobox keyboard support
 * ========================================================== */

const runSearch = debounce(async (query) => {
  state.searchController?.abort();
  if (query.trim().length < 2) return closeSuggestions();

  const controller = new AbortController();
  state.searchController = controller;
  el.searchSpinner.hidden = false;
  try {
    const results = await searchCities(query, { signal: controller.signal });
    if (controller.signal.aborted) return;
    renderSuggestions(results, query);
  } catch (err) {
    if (err.name !== 'AbortError') renderSuggestions([], query, err.message);
  } finally {
    if (state.searchController === controller) el.searchSpinner.hidden = true;
  }
}, 350);

function renderSuggestions(list, query, errorMsg) {
  state.suggestions = list;
  state.activeIndex = -1;
  el.searchResults.innerHTML = list.length
    ? list
        .map(
          (c, i) => `
        <li role="option" id="sr-${i}" aria-selected="false" data-index="${i}">
          <span class="sr-flag" aria-hidden="true">${flag(c.country)}</span>
          <span><span class="sr-name">${highlight(c.name, query)}</span><br><span class="sr-meta">${esc([c.state, countryName(c.country)].filter(Boolean).join(', '))}</span></span>
        </li>`
        )
        .join('')
    : `<li class="sr-empty" role="option" aria-disabled="true">${esc(errorMsg || `No cities match “${query}”`)}</li>`;
  el.searchResults.hidden = false;
  el.searchInput.setAttribute('aria-expanded', 'true');
}

function highlight(name, query) {
  const i = name.toLowerCase().indexOf(query.trim().toLowerCase());
  if (i < 0) return esc(name);
  const q = query.trim();
  return `${esc(name.slice(0, i))}<mark style="background:none;color:var(--accent)">${esc(name.slice(i, i + q.length))}</mark>${esc(name.slice(i + q.length))}`;
}

function closeSuggestions() {
  el.searchResults.hidden = true;
  el.searchResults.innerHTML = '';
  el.searchInput.setAttribute('aria-expanded', 'false');
  el.searchInput.removeAttribute('aria-activedescendant');
  state.suggestions = [];
  state.activeIndex = -1;
}

function setActive(index) {
  const items = $$('[role="option"][data-index]', el.searchResults);
  if (!items.length) return;
  state.activeIndex = (index + items.length) % items.length;
  items.forEach((li, i) => li.setAttribute('aria-selected', String(i === state.activeIndex)));
  el.searchInput.setAttribute('aria-activedescendant', items[state.activeIndex].id);
  items[state.activeIndex].scrollIntoView({ block: 'nearest' });
}

function chooseSuggestion(index) {
  const city = state.suggestions[index];
  if (!city) return;
  el.searchInput.value = '';
  closeSuggestions();
  el.searchInput.blur();
  closeSidebar();
  loadWeather(city);
}

function bindSearch() {
  el.searchInput.addEventListener('input', (e) => runSearch(e.target.value));

  el.searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive(state.activeIndex + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(state.activeIndex - 1); }
    else if (e.key === 'Escape') { closeSuggestions(); }
  });

  el.searchForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (state.activeIndex >= 0) return chooseSuggestion(state.activeIndex);
    if (state.suggestions.length) return chooseSuggestion(0);
    const q = el.searchInput.value.trim();
    if (q.length >= 2) {
      el.searchInput.value = '';
      closeSuggestions();
      closeSidebar();
      loadWeather(q);
    }
  });

  el.searchResults.addEventListener('mousedown', (e) => {
    const li = e.target.closest('[data-index]');
    if (li) { e.preventDefault(); chooseSuggestion(Number(li.dataset.index)); }
  });

  el.searchInput.addEventListener('blur', () => setTimeout(closeSuggestions, 120));

  // "/" focuses the search box from anywhere
  document.addEventListener('keydown', (e) => {
    if (e.key === '/' && !['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName) && !el.dialog.open) {
      e.preventDefault();
      openSidebar();
      el.searchInput.focus();
    }
  });
}

/* ============================================================
 * Geolocation
 * ========================================================== */

function getPosition() {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) return reject(new Error('Geolocation is not supported by this browser.'));
    navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 });
  });
}

async function useMyLocation() {
  el.geoBtn.disabled = true;
  try {
    const pos = await getPosition();
    closeSidebar();
    await loadWeather({ lat: pos.coords.latitude, lon: pos.coords.longitude });
  } catch (err) {
    const msg =
      err.code === 1 ? 'Location permission denied. Search for a city instead.'
      : err.code === 3 ? 'Finding your location took too long.'
      : err.message || 'Could not get your location.';
    toast(msg, 'error');
  } finally {
    el.geoBtn.disabled = false;
  }
}

/* ============================================================
 * Preferences: units, theme, settings dialog
 * ========================================================== */

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  const next = theme === 'dark' ? 'light' : 'dark';
  el.themeBtn.innerHTML = theme === 'dark' ? UI_ICONS.sun : UI_ICONS.moon;
  el.themeBtn.setAttribute('aria-label', `Switch to ${next} theme`);
  $('meta[name="theme-color"]').setAttribute('content', theme === 'dark' ? '#0B1120' : '#EEF3F9');
}

function applyUnits(units) {
  $$('.segmented [data-units]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.units === units)));
}

function setPrefs(patch) {
  state.prefs = saveUserPreferences(patch);
}

function updateModeBadge() {
  el.modeBadge.hidden = !isDemoMode();
}

function openSettings() {
  const f = el.settingsForm;
  f.apiKey.value = state.prefs.apiKey || '';
  const hints = {
    settings: 'Using the key saved here (Local Storage). Clear the box to use js/config.js instead.',
    config: '✓ Using the key from js/config.js. Paste a key here only to override it.',
    none: 'No key yet – paste one here, or put it in js/config.js.',
  };
  el.keyHint.textContent = hints[getKeySource()];
  f.defaultCity.value = state.prefs.defaultCity;
  f.querySelector(`[name="units"][value="${state.prefs.units}"]`).checked = true;
  f.querySelector(`[name="theme"][value="${state.prefs.theme}"]`).checked = true;
  f.demoMode.checked = state.prefs.demoMode;
  el.dialog.showModal();
}

function onSettingsClose() {
  if (el.dialog.returnValue !== 'save') return;
  const f = el.settingsForm;
  const prev = state.prefs;
  const next = {
    apiKey: f.apiKey.value.trim(),
    defaultCity: f.defaultCity.value.trim() || 'London',
    units: f.units.value,
    theme: f.theme.value,
    demoMode: f.demoMode.checked,
  };
  // Entering a key implies the user wants live data
  if (next.apiKey && next.apiKey !== prev.apiKey) next.demoMode = false;

  setPrefs(next);
  configureApi({ apiKey: next.apiKey, demo: next.demoMode });
  applyTheme(next.theme);
  applyUnits(next.units);
  updateModeBadge();
  toast('Settings saved');

  const sourceChanged = next.apiKey !== prev.apiKey || next.demoMode !== prev.demoMode;
  if (sourceChanged || !state.data) {
    sessionStorage.clear(); // cached data belongs to the old source
    loadWeather(state.prefs.lastCity || next.defaultCity, { fresh: true });
  } else {
    render();
    renderSidebarLists();
  }
}

/* ============================================================
 * Mobile sidebar
 * ========================================================== */

function openSidebar() {
  if (window.matchMedia('(max-width: 1024px)').matches) {
    el.sidebar.classList.add('is-open');
    el.scrim.hidden = false;
    el.menuBtn.setAttribute('aria-expanded', 'true');
  }
}
function closeSidebar() {
  el.sidebar.classList.remove('is-open');
  el.scrim.hidden = true;
  el.menuBtn.setAttribute('aria-expanded', 'false');
}

/* ============================================================
 * Toasts
 * ========================================================== */

function toast(message, type = 'info') {
  const node = document.createElement('div');
  node.className = `toast ${type === 'error' ? 'is-error' : ''}`;
  node.setAttribute('role', type === 'error' ? 'alert' : 'status');
  node.textContent = message;
  el.toasts.append(node);
  setTimeout(() => {
    node.classList.add('is-leaving');
    node.addEventListener('animationend', () => node.remove(), { once: true });
  }, 3200);
}

/* ============================================================
 * Event wiring + init
 * ========================================================== */

function bindEvents() {
  bindSearch();

  el.favList.addEventListener('click', onPlaceListClick);
  el.recentList.addEventListener('click', onPlaceListClick);
  $('#clear-recent').addEventListener('click', () => {
    clearRecentSearches();
    renderSidebarLists();
  });

  el.favBtn.addEventListener('click', () => {
    if (!state.data) return;
    const city = { ...state.data.current.city };
    const added = toggleFavorite(city);
    el.favBtn.classList.remove('pop');
    void el.favBtn.offsetWidth; // restart animation
    el.favBtn.classList.add('pop');
    renderCurrent();
    renderSidebarLists();
    toast(added ? `${city.name} added to favourites` : `${city.name} removed from favourites`);
  });

  $$('.segmented [data-units]').forEach((btn) =>
    btn.addEventListener('click', () => {
      setPrefs({ units: btn.dataset.units });
      applyUnits(state.prefs.units);
      render();
      renderSidebarLists();
    })
  );

  el.themeBtn.addEventListener('click', () => {
    setPrefs({ theme: state.prefs.theme === 'dark' ? 'light' : 'dark' });
    applyTheme(state.prefs.theme);
  });

  el.refreshBtn.addEventListener('click', () => {
    if (state.location) loadWeather(state.location, { fresh: true });
  });

  el.geoBtn.addEventListener('click', useMyLocation);
  $('#settings-btn').addEventListener('click', openSettings);
  el.dialog.addEventListener('close', onSettingsClose);

  $('#reset-btn').addEventListener('click', () => {
    if (!confirm('Reset all saved preferences, favourites and recent searches?')) return;
    localStorage.clear();
    sessionStorage.clear();
    location.reload();
  });

  // Buttons inside onboarding / error cards
  document.addEventListener('click', (e) => {
    const action = e.target.closest('[data-action]')?.dataset.action;
    if (action === 'open-settings') openSettings();
    if (action === 'demo') {
      setPrefs({ demoMode: true });
      configureApi({ demo: true });
      updateModeBadge();
      loadWeather(state.prefs.lastCity || state.prefs.defaultCity);
    }
    if (action === 'retry') loadWeather(state.location || state.prefs.defaultCity, { fresh: true });
  });

  el.menuBtn.addEventListener('click', openSidebar);
  $('#sidebar-close').addEventListener('click', closeSidebar);
  el.scrim.addEventListener('click', closeSidebar);
  document.addEventListener('keydown', (e) => e.key === 'Escape' && closeSidebar());

  // Re-fetch when coming back online
  window.addEventListener('online', () => state.location && loadWeather(state.location, { fresh: true, silent: true }));
  window.addEventListener('offline', () => toast("You're offline – showing last loaded data", 'error'));
}

function init() {
  hydrateIcons();
  applyTheme(state.prefs.theme);
  applyUnits(state.prefs.units);
  configureApi({ apiKey: state.prefs.apiKey || '', demo: state.prefs.demoMode });
  updateModeBadge();
  renderSidebarLists();
  bindEvents();
  updateClock();
  state.clockTimer = setInterval(updateClock, 30000);

  if (!hasValidKey() && !isDemoMode()) {
    showView('onboarding');
  } else {
    // A real key is available but demo mode was switched on earlier → remind the user
    if (hasValidKey() && isDemoMode()) {
      setTimeout(() => toast('Demo mode is on – turn it off in Settings to see live weather'), 800);
    }
    loadWeather(state.prefs.lastCity || state.prefs.defaultCity);
  }
}

init();
