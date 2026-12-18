/**
 * storage.js
 * ------------------------------------------------------------
 * Everything related to the browser's Web Storage APIs.
 *
 *  - localStorage   → long-lived user preferences, favourites, recent searches
 *  - sessionStorage → short-lived API response cache (cleared when tab closes)
 *
 * All reads are wrapped in try/catch because storage can be disabled
 * (private mode, browser settings) or contain corrupted JSON.
 */

export const STORAGE_KEYS = Object.freeze({
  PREFS: 'weatherPreferences',
  FAVORITES: 'weatherFavorites',
  RECENT: 'weatherRecentSearches',
  CACHE_PREFIX: 'weatherCache:',
});

export const DEFAULT_PREFS = Object.freeze({
  defaultCity: 'London',
  units: 'metric', // 'metric' | 'imperial'
  theme: 'dark', // 'light' | 'dark'
  apiKey: '', // user can paste their key in Settings instead of editing code
  demoMode: false, // use built-in sample data (no API key needed)
  lastCity: null, // last successfully loaded city object
});

const MAX_RECENT = 6;
const MAX_FAVORITES = 10;
const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes

/* ---------- low-level safe helpers ---------- */

function safeGet(store, key, fallback) {
  try {
    const raw = store.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch (err) {
    console.warn(`[storage] Could not read "${key}", using fallback.`, err);
    return fallback;
  }
}

function safeSet(store, key, value) {
  try {
    store.setItem(key, JSON.stringify(value));
    return true;
  } catch (err) {
    // QuotaExceededError or storage disabled
    console.warn(`[storage] Could not write "${key}".`, err);
    return false;
  }
}

/* ---------- user preferences ---------- */

/** Save user preferences to Local Storage (merged with existing ones). */
export function saveUserPreferences(prefs) {
  const merged = { ...loadUserPreferences(), ...prefs };
  safeSet(localStorage, STORAGE_KEYS.PREFS, merged);
  return merged;
}

/** Load user preferences from Local Storage, filling in any missing defaults. */
export function loadUserPreferences() {
  const stored = safeGet(localStorage, STORAGE_KEYS.PREFS, {});
  // Spread defaults first so new preference keys work for returning users
  return { ...DEFAULT_PREFS, ...(stored && typeof stored === 'object' ? stored : {}) };
}

export function resetUserPreferences() {
  localStorage.removeItem(STORAGE_KEYS.PREFS);
  return { ...DEFAULT_PREFS };
}

/* ---------- city identity ---------- */

/** A stable id for a city so we can de-duplicate favourites / recents. */
export function cityId(city) {
  const lat = Number(city.lat).toFixed(2);
  const lon = Number(city.lon).toFixed(2);
  return `${lat},${lon}`;
}

/* ---------- favourites ---------- */

export function getFavorites() {
  const list = safeGet(localStorage, STORAGE_KEYS.FAVORITES, []);
  return Array.isArray(list) ? list : [];
}

export function isFavorite(city) {
  const id = cityId(city);
  return getFavorites().some((c) => cityId(c) === id);
}

/** Adds the city if missing, removes it if present. Returns the new state. */
export function toggleFavorite(city) {
  const id = cityId(city);
  let list = getFavorites();
  const exists = list.some((c) => cityId(c) === id);
  if (exists) {
    list = list.filter((c) => cityId(c) !== id);
  } else {
    list = [pickCityFields(city), ...list].slice(0, MAX_FAVORITES);
  }
  safeSet(localStorage, STORAGE_KEYS.FAVORITES, list);
  return !exists;
}

export function removeFavorite(city) {
  const id = cityId(city);
  const list = getFavorites().filter((c) => cityId(c) !== id);
  safeSet(localStorage, STORAGE_KEYS.FAVORITES, list);
  return list;
}

/* ---------- recent searches ---------- */

export function getRecentSearches() {
  const list = safeGet(localStorage, STORAGE_KEYS.RECENT, []);
  return Array.isArray(list) ? list : [];
}

/** Most recent first, no duplicates, capped at MAX_RECENT. */
export function addRecentSearch(city) {
  const id = cityId(city);
  const list = [pickCityFields(city), ...getRecentSearches().filter((c) => cityId(c) !== id)].slice(
    0,
    MAX_RECENT
  );
  safeSet(localStorage, STORAGE_KEYS.RECENT, list);
  return list;
}

export function clearRecentSearches() {
  localStorage.removeItem(STORAGE_KEYS.RECENT);
}

/* ---------- session cache (sessionStorage) ---------- */

/** Return cached data if it exists and is younger than the TTL. */
export function getCached(key, ttl = CACHE_TTL_MS) {
  const entry = safeGet(sessionStorage, STORAGE_KEYS.CACHE_PREFIX + key, null);
  if (!entry || typeof entry.time !== 'number') return null;
  if (Date.now() - entry.time > ttl) {
    sessionStorage.removeItem(STORAGE_KEYS.CACHE_PREFIX + key);
    return null;
  }
  return entry.data;
}

export function setCached(key, data) {
  return safeSet(sessionStorage, STORAGE_KEYS.CACHE_PREFIX + key, { time: Date.now(), data });
}

/* ---------- helpers ---------- */

function pickCityFields({ name, country, state, lat, lon }) {
  return { name, country: country || '', state: state || '', lat: Number(lat), lon: Number(lon) };
}
