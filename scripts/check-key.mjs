/**
 * npm run check-key            → tests the key in js/config.js
 * npm run check-key -- <KEY>   → tests a specific key
 *
 * Calls the same 3 endpoints the dashboard uses and explains the result.
 */
import { readFile } from 'node:fs/promises';

const GREEN = '\x1b[32m', RED = '\x1b[31m', YELLOW = '\x1b[33m', RESET = '\x1b[0m';

async function readConfigKey() {
  try {
    const src = await readFile(new URL('../js/config.js', import.meta.url), 'utf8');
    return src.match(/OPENWEATHER_API_KEY\s*:\s*['"]([^'"]*)['"]/)?.[1]?.trim() ?? '';
  } catch {
    return '';
  }
}

const key = (process.argv[2] || (await readConfigKey())).trim();
if (!key || key === 'your_api_key_here') {
  console.log(`${RED}✖ No key found.${RESET} Copy js/config.example.js to js/config.js and paste your key, or run: npm run check-key -- YOUR_KEY`);
  process.exit(1);
}
if (!/^[a-f0-9]{32}$/i.test(key)) {
  console.log(`${YELLOW}⚠ The key doesn't look like an OpenWeatherMap key (they are 32 letters/numbers, 0-9 a-f). Check for missing or extra characters.${RESET}`);
}

console.log(`\n🔑 Testing key ${key.slice(0, 4)}…${key.slice(-4)}\n`);
const tests = [
  ['Current weather', `/data/2.5/weather?q=London&units=metric`],
  ['5-day forecast ', `/data/2.5/forecast?q=London&units=metric&cnt=1`],
  ['City search    ', `/geo/1.0/direct?q=London&limit=1`],
];

let failed = 0;
for (const [name, path] of tests) {
  try {
    const res = await fetch(`https://api.openweathermap.org${path}&appid=${key}`, { signal: AbortSignal.timeout(10000) });
    const body = await res.json().catch(() => ({}));
    if (res.ok) {
      const extra = body.main ? ` – London is ${Math.round(body.main.temp)}°C, ${body.weather?.[0]?.description}` : '';
      console.log(`  ${GREEN}✔ ${name}${RESET} OK${extra}`);
    } else {
      failed++;
      console.log(`  ${RED}✖ ${name}${RESET} HTTP ${res.status}: ${body.message ?? res.statusText}`);
    }
  } catch (err) {
    failed++;
    console.log(`  ${RED}✖ ${name}${RESET} ${err.name === 'TimeoutError' ? 'timed out' : `network error: ${err.message}`}`);
  }
}

if (!failed) {
  console.log(`\n${GREEN}🎉 Your key works! Start the app with: npm start  → http://localhost:5500${RESET}\n`);
} else {
  console.log(`\n${YELLOW}What to do:${RESET}
  • HTTP 401 "Invalid API key": a NEW key needs time to activate (usually under 1 hour, up to 2 hours).
    Wait and run this again. Also confirm your email address – OpenWeatherMap sends a confirmation link.
    Make sure the key shows as "Active" at https://home.openweathermap.org/api_keys
  • HTTP 429: too many calls – wait a minute.
  • Network error: check your internet / firewall.\n`);
  process.exit(1);
}
