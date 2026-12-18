import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { mockFetch, resetStorage } from './setup.js';
import {
  configureApi,
  fetchWeatherData,
  fetchForecast,
  fetchWeatherBundle,
  searchCities,
  normalizeCurrent,
  groupByDay,
  buildUrl,
  convertTemp,
  convertSpeed,
  ApiError,
} from '../js/api.js';
import { sampleCurrent, sampleForecast } from './fixtures.js';

beforeEach(() => {
  resetStorage();
  configureApi({ apiKey: 'TEST_KEY', demo: false });
});

test('TC-A1 buildUrl adds query params and appid', () => {
  const url = new URL(buildUrl('/data/2.5/weather', { q: 'New York', units: 'metric' }));
  assert.equal(url.origin, 'https://api.openweathermap.org');
  assert.equal(url.searchParams.get('q'), 'New York');
  assert.equal(url.searchParams.get('units'), 'metric');
  assert.equal(url.searchParams.get('appid'), 'TEST_KEY');
});

test('TC-A2 fetchWeatherData returns a normalised object', async () => {
  mockFetch(200, sampleCurrent);
  const w = await fetchWeatherData('London');
  assert.equal(w.city.name, 'London');
  assert.equal(w.temperature, 8.4);
  assert.equal(w.humidity, 81);
  assert.equal(w.description, 'light rain');
  assert.equal(w.icon, '10d');
});

test('TC-A3 HTTP 404 becomes a "not_found" ApiError', async () => {
  mockFetch(404, { cod: '404', message: 'city not found' });
  await assert.rejects(fetchWeatherData('Atlantis'), (err) => err instanceof ApiError && err.type === 'not_found');
});

test('TC-A4 HTTP 401 becomes an "auth" ApiError', async () => {
  mockFetch(401, { cod: 401 });
  await assert.rejects(fetchWeatherData('London'), (err) => err.type === 'auth');
});

test('TC-A5 network failure becomes a "network" ApiError', async () => {
  globalThis.fetch = async () => { throw new TypeError('Failed to fetch'); };
  await assert.rejects(fetchWeatherData('London'), (err) => err.type === 'network');
});

test('TC-A6 second identical request is served from sessionStorage cache', async () => {
  const calls = mockFetch(200, sampleCurrent);
  await fetchWeatherData('London');
  await fetchWeatherData('London');
  assert.equal(calls.length, 1);
});

test('TC-A7 forecast is grouped into 5 days with correct min/max', async () => {
  mockFetch(200, sampleForecast);
  const f = await fetchForecast('London');
  assert.equal(f.hourly.length, 8);
  assert.equal(f.daily.length, 5);
  const d0 = f.daily[0];
  assert.ok(d0.min <= d0.max);
  assert.ok(f.daily.every((d) => /^\d{4}-\d{2}-\d{2}$/.test(d.date)));
});

test('TC-A8 groupByDay respects the city timezone', () => {
  // 2026-12-17 20:00 UTC is already 18 Dec in India (UTC+5:30)
  const dt = Date.UTC(2026, 11, 17, 20, 0) / 1000;
  const item = { dt, temp: 20, tempMin: 20, tempMax: 20, humidity: 50, windSpeed: 1, pop: 0, conditionId: 800, icon: '01n', description: 'clear' };
  assert.equal(groupByDay([item], 0)[0].date, '2026-12-17');
  assert.equal(groupByDay([item], 19800)[0].date, '2026-12-18');
});

test('TC-A9 searchCities ignores queries shorter than 2 characters', async () => {
  const calls = mockFetch(200, []);
  assert.deepEqual(await searchCities('a'), []);
  assert.equal(calls.length, 0);
});

test('TC-A10 unit conversion', () => {
  assert.equal(convertTemp(0, 'imperial'), 32);
  assert.equal(convertTemp(100, 'imperial'), 212);
  assert.equal(convertTemp(21, 'metric'), 21);
  assert.equal(Math.round(convertSpeed(10, 'metric')), 36); // m/s → km/h
  assert.equal(Math.round(convertSpeed(10, 'imperial')), 22); // m/s → mph
});

test('TC-A11 normalizeCurrent tolerates missing optional fields', () => {
  const minimal = { name: 'X', main: { temp: 1, feels_like: 1, temp_min: 1, temp_max: 1, humidity: 1, pressure: 1000 } };
  const w = normalizeCurrent(minimal);
  assert.equal(w.windSpeed, 0);
  assert.equal(w.icon, '01d');
  assert.equal(w.visibility, null);
});

test('TC-A12 demo mode works without an API key', async () => {
  configureApi({ demo: true });
  const { current, forecast } = await fetchWeatherBundle('Mumbai');
  assert.equal(current.city.name, 'Mumbai');
  assert.equal(forecast.daily.length, 5);
  await assert.rejects(fetchWeatherData('123'), (err) => err.type === 'not_found');
  configureApi({ demo: false });
});
