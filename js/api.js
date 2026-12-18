/**
 * api.js
 * ------------------------------------------------------------
 * All communication with the OpenWeatherMap REST API.
 *
 * Endpoints used (all HTTP GET, all return JSON):
 *   /data/2.5/weather   → current weather
 *   /data/2.5/forecast  → 5-day forecast in 3-hour steps (40 items)
 *   /geo/1.0/direct     → city name → coordinates (search suggestions)
 *
 * Responsibilities:
 *   1. Build request URLs
 *   2. fetch() with async/await, timeout (AbortController) and typed errors
 *   3. Cache responses in sessionStorage to save API calls
 *   4. Transform raw API JSON into small, UI-friendly objects
 *   5. Provide a "demo mode" with realistic sample data (no key needed)
 */

import { getCached, setCached } from './storage.js';

const BASE_URL = 'https://api.openweathermap.org';
// Where the key comes from (first match wins):
//   1. the key pasted in the app's Settings panel (saved in Local Storage)
//   2. js/config.js → window.APP_CONFIG.OPENWEATHER_API_KEY  (git-ignored, so it never reaches GitHub)
// DEFAULT_API_KEY is only a placeholder meaning "no key yet".
export const DEFAULT_API_KEY = 'your_api_key_here';
const CONFIG_API_KEY = String(globalThis.APP_CONFIG?.OPENWEATHER_API_KEY ?? '').trim();
const isRealKey = (k) => Boolean(k) && k !== DEFAULT_API_KEY;
const REQUEST_TIMEOUT_MS = 10000;

/* ============================================================
 * Errors
 * ========================================================== */

/** Custom error so the UI can show a helpful message per failure type. */
export class ApiError extends Error {
  constructor(message, { status = 0, type = 'unknown' } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.type = type; // 'auth' | 'not_found' | 'rate_limit' | 'network' | 'timeout' | 'server' | 'unknown'
  }
}

/** Map an HTTP status to a friendly ApiError. */
export function errorFromStatus(status) {
  switch (status) {
    case 401:
      return new ApiError(
        'OpenWeatherMap rejected the API key (401). A NEW key can take up to 2 hours to activate – wait, then refresh. ' +
          'Otherwise check the key in Settings or js/config.js (run "npm run check-key" to test it).',
        { status, type: 'auth' }
      );
    case 404:
      return new ApiError('City not found. Check the spelling and try again.', { status, type: 'not_found' });
    case 429:
      return new ApiError('Too many requests. Please wait a minute and try again.', { status, type: 'rate_limit' });
    default:
      if (status >= 500) {
        return new ApiError('The weather service is having problems. Try again shortly.', { status, type: 'server' });
      }
      return new ApiError(`Request failed (HTTP ${status}).`, { status, type: 'unknown' });
  }
}

/* ============================================================
 * Core request helper
 * ========================================================== */

let activeApiKey = isRealKey(CONFIG_API_KEY) ? CONFIG_API_KEY : DEFAULT_API_KEY;
let keySource = isRealKey(CONFIG_API_KEY) ? 'config' : 'none';
let demoMode = false;

/**
 * apiKey: the key from Settings. An empty string means "no Settings key" → fall back to js/config.js.
 */
export function configureApi({ apiKey, demo } = {}) {
  if (typeof apiKey === 'string') {
    const settingsKey = apiKey.trim();
    if (isRealKey(settingsKey)) {
      activeApiKey = settingsKey;
      keySource = 'settings';
    } else if (isRealKey(CONFIG_API_KEY)) {
      activeApiKey = CONFIG_API_KEY;
      keySource = 'config';
    } else {
      activeApiKey = DEFAULT_API_KEY;
      keySource = 'none';
    }
  }
  if (typeof demo === 'boolean') demoMode = demo;
}

export function hasValidKey() {
  return isRealKey(activeApiKey);
}

/** 'settings' | 'config' | 'none' – shown in the Settings panel. */
export function getKeySource() {
  return keySource;
}

export function isDemoMode() {
  return demoMode;
}

/** Build a full URL with query parameters (always includes appid). */
export function buildUrl(path, params = {}) {
  const url = new URL(path, BASE_URL);
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, v);
  });
  url.searchParams.set('appid', activeApiKey);
  return url.toString();
}

/**
 * GET a JSON resource with timeout + error mapping + optional caching.
 * @param {string} path      e.g. '/data/2.5/weather'
 * @param {object} params    query params
 * @param {object} options   { signal, cache: boolean }
 */
async function getJSON(path, params, { signal, cache = true } = {}) {
  const cacheKey = `${path}?${new URLSearchParams(params).toString()}`;
  if (cache) {
    const hit = getCached(cacheKey);
    if (hit) return hit;
  }

  // Combine the caller's signal (e.g. cancelling an old search) with our timeout.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new DOMException('Timeout', 'TimeoutError')), REQUEST_TIMEOUT_MS);
  const onAbort = () => controller.abort(signal.reason);
  signal?.addEventListener('abort', onAbort, { once: true });

  try {
    const response = await fetch(buildUrl(path, params), { signal: controller.signal });
    if (!response.ok) throw errorFromStatus(response.status);
    const data = await response.json();
    if (cache) setCached(cacheKey, data);
    return data;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err.name === 'AbortError' && signal?.aborted) throw err; // caller cancelled – let it bubble silently
    if (err.name === 'TimeoutError' || controller.signal.reason?.name === 'TimeoutError') {
      throw new ApiError('The request timed out. Check your connection.', { type: 'timeout' });
    }
    throw new ApiError('Network error. Are you online?', { type: 'network' });
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

/** Turn a location into query params: { q } or { lat, lon }. */
function locationParams(location) {
  if (typeof location === 'string') return { q: location };
  if (location && location.lat != null && location.lon != null) {
    return { lat: Number(location.lat).toFixed(4), lon: Number(location.lon).toFixed(4) };
  }
  if (location?.name) return { q: location.name };
  throw new ApiError('No location provided.', { type: 'unknown' });
}

/* ============================================================
 * Public API functions
 * ========================================================== */

/**
 * Fetch current weather for a city name or {lat, lon}.
 * (Extended version of the sample code from the Week 6 brief.)
 */
export async function fetchWeatherData(location, options) {
  if (demoMode) return normalizeCurrent(await demoCurrent(location));
  const raw = await getJSON('/data/2.5/weather', { ...locationParams(location), units: 'metric' }, options);
  return normalizeCurrent(raw);
}

/** Fetch the 5-day / 3-hour forecast. */
export async function fetchForecast(location, options) {
  if (demoMode) return normalizeForecast(await demoForecast(location));
  const raw = await getJSON('/data/2.5/forecast', { ...locationParams(location), units: 'metric' }, options);
  return normalizeForecast(raw);
}

/** City search for autocomplete suggestions (Geocoding API). */
export async function searchCities(query, options) {
  const q = query.trim();
  if (q.length < 2) return [];
  if (demoMode) return demoSearch(q);
  const raw = await getJSON('/geo/1.0/direct', { q, limit: 5 }, options);
  return dedupeCities(raw.map(({ name, country, state, lat, lon }) => ({ name, country, state, lat, lon })));
}

/**
 * Fetch current weather + forecast in parallel with Promise.all.
 * Both requests start at the same time → roughly half the waiting time.
 */
export async function fetchWeatherBundle(location, options) {
  const [current, forecast] = await Promise.all([
    fetchWeatherData(location, options),
    fetchForecast(location, options),
  ]);
  return { current, forecast };
}

/* ============================================================
 * Data transformation (raw JSON → UI objects)
 * ========================================================== */

export function normalizeCurrent(data) {
  const w = data.weather?.[0] ?? {};
  return {
    city: {
      name: data.name,
      country: data.sys?.country ?? '',
      lat: data.coord?.lat,
      lon: data.coord?.lon,
    },
    dt: data.dt,
    timezone: data.timezone ?? 0, // seconds offset from UTC
    temperature: data.main.temp,
    feelsLike: data.main.feels_like,
    tempMin: data.main.temp_min,
    tempMax: data.main.temp_max,
    humidity: data.main.humidity,
    pressure: data.main.pressure,
    visibility: data.visibility ?? null, // metres
    windSpeed: data.wind?.speed ?? 0, // m/s
    windDeg: data.wind?.deg ?? 0,
    clouds: data.clouds?.all ?? 0,
    description: w.description ?? '',
    main: w.main ?? '',
    conditionId: w.id ?? 800,
    icon: w.icon ?? '01d',
    sunrise: data.sys?.sunrise ?? null,
    sunset: data.sys?.sunset ?? null,
  };
}

export function normalizeForecast(data) {
  const tz = data.city?.timezone ?? 0;
  const items = (data.list ?? []).map((it) => ({
    dt: it.dt,
    temp: it.main.temp,
    tempMin: it.main.temp_min,
    tempMax: it.main.temp_max,
    humidity: it.main.humidity,
    windSpeed: it.wind?.speed ?? 0,
    pop: it.pop ?? 0, // probability of precipitation 0..1
    conditionId: it.weather?.[0]?.id ?? 800,
    icon: it.weather?.[0]?.icon ?? '01d',
    description: it.weather?.[0]?.description ?? '',
  }));
  return {
    timezone: tz,
    hourly: items.slice(0, 8), // next 24 hours (8 × 3h)
    daily: groupByDay(items, tz).slice(0, 5),
  };
}

/**
 * Group 3-hour forecast items into days (in the city's local time),
 * computing min/max temperature, max rain chance and a representative icon.
 */
export function groupByDay(items, tzOffsetSeconds = 0) {
  const days = new Map();
  for (const item of items) {
    const local = new Date((item.dt + tzOffsetSeconds) * 1000);
    const key = local.toISOString().slice(0, 10); // YYYY-MM-DD in city time
    if (!days.has(key)) days.set(key, []);
    days.get(key).push({ ...item, localHour: local.getUTCHours() });
  }

  return [...days.entries()].map(([date, list]) => {
    // Prefer the slot closest to midday for the day's icon/description
    const rep = list.reduce((best, cur) =>
      Math.abs(cur.localHour - 13) < Math.abs(best.localHour - 13) ? cur : best
    );
    return {
      date,
      dt: list[0].dt,
      min: Math.min(...list.map((i) => i.tempMin ?? i.temp)),
      max: Math.max(...list.map((i) => i.tempMax ?? i.temp)),
      pop: Math.max(...list.map((i) => i.pop)),
      humidity: Math.round(list.reduce((s, i) => s + i.humidity, 0) / list.length),
      windSpeed: Math.max(...list.map((i) => i.windSpeed)),
      conditionId: rep.conditionId,
      icon: rep.icon.replace('n', 'd'), // daily cards always use the day icon
      description: rep.description,
    };
  });
}

/* ============================================================
 * Unit helpers (data is always fetched in metric, converted here)
 * ========================================================== */

export const cToF = (c) => (c * 9) / 5 + 32;
export const msToKmh = (ms) => ms * 3.6;
export const msToMph = (ms) => ms * 2.236936;

export function convertTemp(celsius, units) {
  return units === 'imperial' ? cToF(celsius) : celsius;
}

export function convertSpeed(ms, units) {
  return units === 'imperial' ? msToMph(ms) : msToKmh(ms);
}

export function dedupeCities(list) {
  const seen = new Set();
  return list.filter((c) => {
    const key = `${c.name}|${c.state ?? ''}|${c.country}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/* ============================================================
 * Demo mode – realistic sample data in the exact API format,
 * so the same normalize functions are exercised.
 * ========================================================== */

const DEMO_CITIES = [
  { name: 'London', country: 'GB', state: 'England', lat: 51.5073, lon: -0.1276, tz: 0, base: 7, cond: 'cloudy' },
  { name: 'Mumbai', country: 'IN', state: 'Maharashtra', lat: 19.076, lon: 72.8777, tz: 19800, base: 30, cond: 'clear' },
  { name: 'Ahmedabad', country: 'IN', state: 'Gujarat', lat: 23.0225, lon: 72.5714, tz: 19800, base: 27, cond: 'clear' },
  { name: 'Vadodara', country: 'IN', state: 'Gujarat', lat: 22.3072, lon: 73.1812, tz: 19800, base: 26, cond: 'clear' },
  { name: 'Delhi', country: 'IN', state: 'Delhi', lat: 28.6139, lon: 77.209, tz: 19800, base: 18, cond: 'mist' },
  { name: 'Bengaluru', country: 'IN', state: 'Karnataka', lat: 12.9716, lon: 77.5946, tz: 19800, base: 23, cond: 'partly' },
  { name: 'New York', country: 'US', state: 'New York', lat: 40.7128, lon: -74.006, tz: -18000, base: 2, cond: 'snow' },
  { name: 'Tokyo', country: 'JP', state: '', lat: 35.6762, lon: 139.6503, tz: 32400, base: 9, cond: 'clear' },
  { name: 'Paris', country: 'FR', state: 'Île-de-France', lat: 48.8566, lon: 2.3522, tz: 3600, base: 6, cond: 'rain' },
  { name: 'Dubai', country: 'AE', state: '', lat: 25.2048, lon: 55.2708, tz: 14400, base: 25, cond: 'clear' },
  { name: 'Sydney', country: 'AU', state: 'New South Wales', lat: -33.8688, lon: 151.2093, tz: 39600, base: 24, cond: 'partly' },
  { name: 'Singapore', country: 'SG', state: '', lat: 1.3521, lon: 103.8198, tz: 28800, base: 29, cond: 'storm' },
  { name: 'Berlin', country: 'DE', state: 'Berlin', lat: 52.52, lon: 13.405, tz: 3600, base: 3, cond: 'cloudy' },
  { name: 'Toronto', country: 'CA', state: 'Ontario', lat: 43.6532, lon: -79.3832, tz: -18000, base: -2, cond: 'snow' },
];

const COND = {
  clear: { id: 800, main: 'Clear', description: 'clear sky', icon: '01' },
  partly: { id: 802, main: 'Clouds', description: 'scattered clouds', icon: '03' },
  cloudy: { id: 804, main: 'Clouds', description: 'overcast clouds', icon: '04' },
  rain: { id: 500, main: 'Rain', description: 'light rain', icon: '10' },
  storm: { id: 211, main: 'Thunderstorm', description: 'thunderstorm', icon: '11' },
  snow: { id: 600, main: 'Snow', description: 'light snow', icon: '13' },
  mist: { id: 721, main: 'Haze', description: 'haze', icon: '50' },
};
const COND_CYCLE = ['clear', 'partly', 'cloudy', 'rain', 'partly', 'clear', 'storm', 'cloudy'];

function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
}

function seeded(seed) {
  let s = seed || 1;
  return () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) ^ Math.imul(s ^ (s >>> 13), 3266489909)) >>> 0) / 4294967296;
}

function resolveDemoCity(location) {
  if (location && typeof location === 'object' && location.lat != null) {
    const near = DEMO_CITIES.find(
      (c) => Math.abs(c.lat - location.lat) < 0.5 && Math.abs(c.lon - location.lon) < 0.5
    );
    if (near) return near;
    return makeDemoCity(location.name || 'Your Location', location.lat, location.lon, location.country);
  }
  const name = (typeof location === 'string' ? location : location?.name || '').split(',')[0].trim();
  const found = DEMO_CITIES.find((c) => c.name.toLowerCase() === name.toLowerCase());
  if (found) return found;
  if (!name || name.length < 2 || /\d/.test(name)) throw errorFromStatus(404);
  const h = hash(name.toLowerCase());
  return makeDemoCity(name.replace(/\b\w/g, (m) => m.toUpperCase()), (h % 120) - 60, ((h >> 8) % 340) - 170);
}

function makeDemoCity(name, lat, lon, country = 'XX') {
  const h = hash(`${name}${lat}${lon}`);
  return {
    name,
    country,
    state: '',
    lat: Number(lat),
    lon: Number(lon),
    tz: Math.round(Number(lon) / 15) * 3600,
    base: 28 - Math.abs(Number(lat)) * 0.45,
    cond: COND_CYCLE[h % COND_CYCLE.length],
  };
}

const delay = (ms) => new Promise((r) => setTimeout(r, ms));

function demoNow() {
  // Allows screenshots / tests to freeze time: window.__DEMO_NOW__ = <unix seconds>
  return (typeof window !== 'undefined' && window.__DEMO_NOW__) || Math.floor(Date.now() / 1000);
}

async function demoCurrent(location) {
  await delay(450); // simulate network latency so loading states are visible
  const c = resolveDemoCity(location);
  const rand = seeded(hash(c.name));
  const now = demoNow();
  const localHour = new Date((now + c.tz) * 1000).getUTCHours();
  const isDay = localHour >= 6 && localHour < 18;
  const cond = COND[c.cond];
  const temp = c.base + (isDay ? 3 : -2) + rand() * 2;
  const dayStart = Math.floor((now + c.tz) / 86400) * 86400 - c.tz;
  return {
    coord: { lat: c.lat, lon: c.lon },
    weather: [{ ...cond, icon: cond.icon + (isDay ? 'd' : 'n') }],
    main: {
      temp,
      feels_like: temp - 1.5 + rand(),
      temp_min: temp - 3,
      temp_max: temp + 3,
      pressure: Math.round(1005 + rand() * 20),
      humidity: Math.round(45 + rand() * 45),
    },
    visibility: c.cond === 'mist' ? 3500 : 10000,
    wind: { speed: 1.5 + rand() * 6, deg: Math.round(rand() * 360) },
    clouds: { all: c.cond === 'clear' ? 5 : Math.round(40 + rand() * 60) },
    dt: now,
    sys: { country: c.country, sunrise: dayStart + 6 * 3600 + 1500, sunset: dayStart + 17 * 3600 + 2400 },
    timezone: c.tz,
    name: c.name,
    cod: 200,
  };
}

async function demoForecast(location) {
  await delay(550);
  const c = resolveDemoCity(location);
  const rand = seeded(hash(c.name + 'fc'));
  const start = Math.ceil(demoNow() / 10800) * 10800; // next 3-hour boundary
  const list = [];
  for (let i = 0; i < 40; i++) {
    const dt = start + i * 10800;
    const localHour = new Date((dt + c.tz) * 1000).getUTCHours();
    const dayIdx = Math.floor(i / 8);
    const isDay = localHour >= 6 && localHour < 18;
    const diurnal = Math.sin(((localHour - 9) / 24) * Math.PI * 2) * 4;
    const condKey = dayIdx === 0 ? c.cond : COND_CYCLE[(hash(c.name) + dayIdx) % COND_CYCLE.length];
    const cond = COND[condKey];
    const temp = c.base + diurnal + (rand() - 0.5) * 2 + Math.sin(dayIdx) * 2;
    list.push({
      dt,
      main: { temp, temp_min: temp - 0.6, temp_max: temp + 0.6, humidity: Math.round(40 + rand() * 50) },
      weather: [{ ...cond, icon: cond.icon + (isDay ? 'd' : 'n') }],
      wind: { speed: 1 + rand() * 7 },
      pop: ['rain', 'storm', 'snow'].includes(condKey) ? 0.5 + rand() * 0.45 : rand() * 0.2,
    });
  }
  return { cod: '200', list, city: { name: c.name, country: c.country, timezone: c.tz } };
}

async function demoSearch(q) {
  await delay(200);
  const lower = q.toLowerCase();
  return DEMO_CITIES.filter((c) => c.name.toLowerCase().startsWith(lower))
    .concat(DEMO_CITIES.filter((c) => !c.name.toLowerCase().startsWith(lower) && c.name.toLowerCase().includes(lower)))
    .slice(0, 5)
    .map(({ name, country, state, lat, lon }) => ({ name, country, state, lat, lon }));
}
