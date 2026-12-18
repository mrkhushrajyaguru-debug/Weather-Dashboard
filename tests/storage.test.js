import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { resetStorage } from './setup.js';
import {
  loadUserPreferences,
  saveUserPreferences,
  DEFAULT_PREFS,
  toggleFavorite,
  getFavorites,
  isFavorite,
  addRecentSearch,
  getRecentSearches,
  getCached,
  setCached,
  STORAGE_KEYS,
} from '../js/storage.js';

const london = { name: 'London', country: 'GB', lat: 51.5073, lon: -0.1276 };
const mumbai = { name: 'Mumbai', country: 'IN', lat: 19.076, lon: 72.8777 };

beforeEach(resetStorage);

test('TC-S1 returns default preferences when nothing is stored', () => {
  assert.deepEqual(loadUserPreferences(), { ...DEFAULT_PREFS });
});

test('TC-S2 saves and reloads preferences (merging with defaults)', () => {
  saveUserPreferences({ units: 'imperial', theme: 'light' });
  const prefs = loadUserPreferences();
  assert.equal(prefs.units, 'imperial');
  assert.equal(prefs.theme, 'light');
  assert.equal(prefs.defaultCity, 'London'); // default kept
});

test('TC-S3 survives corrupted JSON in Local Storage', () => {
  localStorage.setItem(STORAGE_KEYS.PREFS, '{not valid json');
  assert.deepEqual(loadUserPreferences(), { ...DEFAULT_PREFS });
});

test('TC-S4 toggleFavorite adds then removes a city', () => {
  assert.equal(toggleFavorite(london), true);
  assert.equal(isFavorite(london), true);
  assert.equal(getFavorites().length, 1);
  assert.equal(toggleFavorite(london), false);
  assert.equal(getFavorites().length, 0);
});

test('TC-S5 recent searches are de-duplicated, newest first, max 6', () => {
  addRecentSearch(london);
  addRecentSearch(mumbai);
  addRecentSearch(london); // duplicate moves to top
  let list = getRecentSearches();
  assert.deepEqual(list.map((c) => c.name), ['London', 'Mumbai']);

  for (let i = 0; i < 10; i++) addRecentSearch({ name: `City${i}`, country: 'XX', lat: i, lon: i });
  list = getRecentSearches();
  assert.equal(list.length, 6);
  assert.equal(list[0].name, 'City9');
});

test('TC-S6 session cache returns data within TTL and expires after', () => {
  setCached('k', { a: 1 });
  assert.deepEqual(getCached('k'), { a: 1 });
  assert.equal(getCached('k', -1), null); // negative TTL → already expired
  assert.equal(getCached('k'), null); // expired entry was removed
});
