/**
 * API key priority: Settings key  >  js/config.js key  >  none
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import './setup.js';

// Simulate js/config.js being loaded before the app (as index.html does)
globalThis.APP_CONFIG = { OPENWEATHER_API_KEY: ' 0123456789abcdef0123456789abcdef ' };
const api = await import('../js/api.js?with-config');

const keyIn = (url) => new URL(url).searchParams.get('appid');

test('key from js/config.js is used automatically (and trimmed)', () => {
  assert.equal(api.hasValidKey(), true);
  assert.equal(api.getKeySource(), 'config');
  assert.equal(keyIn(api.buildUrl('/data/2.5/weather', { q: 'Vadodara' })), '0123456789abcdef0123456789abcdef');
});

test('a key saved in Settings overrides config.js; clearing it falls back to config.js', () => {
  api.configureApi({ apiKey: 'ffffffffffffffffffffffffffffffff' });
  assert.equal(api.getKeySource(), 'settings');
  assert.equal(keyIn(api.buildUrl('/data/2.5/weather', {})), 'ffffffffffffffffffffffffffffffff');

  api.configureApi({ apiKey: '' });
  assert.equal(api.getKeySource(), 'config');
  assert.equal(keyIn(api.buildUrl('/data/2.5/weather', {})), '0123456789abcdef0123456789abcdef');
});

test('401 explains that new keys need time to activate', () => {
  const err = api.errorFromStatus(401);
  assert.equal(err.type, 'auth');
  assert.match(err.message, /2 hours to activate/);
});
