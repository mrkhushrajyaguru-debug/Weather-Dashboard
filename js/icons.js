/**
 * icons.js
 * ------------------------------------------------------------
 * Hand-drawn inline SVG weather icons (no external images needed).
 * OpenWeatherMap condition codes: https://openweathermap.org/weather-conditions
 */

const SUN = `
  <g class="i-sun">
    <circle cx="32" cy="32" r="11" fill="#FDB813"/>
    <g stroke="#FDB813" stroke-width="3.5" stroke-linecap="round">
      <line x1="32" y1="8" x2="32" y2="14"/><line x1="32" y1="50" x2="32" y2="56"/>
      <line x1="8" y1="32" x2="14" y2="32"/><line x1="50" y1="32" x2="56" y2="32"/>
      <line x1="15" y1="15" x2="19.2" y2="19.2"/><line x1="44.8" y1="44.8" x2="49" y2="49"/>
      <line x1="15" y1="49" x2="19.2" y2="44.8"/><line x1="44.8" y1="19.2" x2="49" y2="15"/>
    </g>
  </g>`;

const MOON = `<path d="M40 12a20 20 0 1 0 12 30A16 16 0 0 1 40 12z" fill="#C7D2FE"/>`;

const SMALL_SUN = `
  <g transform="translate(-6 -8) scale(.78)">
    <circle cx="32" cy="32" r="10" fill="#FDB813"/>
    <g stroke="#FDB813" stroke-width="3.5" stroke-linecap="round">
      <line x1="32" y1="11" x2="32" y2="16"/><line x1="11" y1="32" x2="16" y2="32"/>
      <line x1="17" y1="17" x2="20.5" y2="20.5"/><line x1="43.5" y1="20.5" x2="47" y2="17"/>
    </g>
  </g>`;

const SMALL_MOON = `<path d="M26 8a13 13 0 1 0 9 21A11 11 0 0 1 26 8z" fill="#C7D2FE" transform="translate(-4 -1)"/>`;

const cloud = (fill = '#E2E8F0', y = 0) => `
  <path transform="translate(0 ${y})" d="M20 50h26a10 10 0 0 0 1.5-19.9A14 14 0 0 0 20.6 27 11.5 11.5 0 0 0 20 50z"
        fill="${fill}"/>`;

const DARK_CLOUD = cloud('#94A3B8', -4);

const rain = `
  <g stroke="#38BDF8" stroke-width="3" stroke-linecap="round">
    <line x1="24" y1="50" x2="21" y2="58"/><line x1="33" y1="50" x2="30" y2="58"/><line x1="42" y1="50" x2="39" y2="58"/>
  </g>`;

const snow = `
  <g fill="#F1F5F9">
    <circle cx="23" cy="54" r="2.6"/><circle cx="32" cy="58" r="2.6"/><circle cx="41" cy="54" r="2.6"/>
  </g>`;

const bolt = `<path d="M34 44l-7 11h6l-3 9 10-13h-6l4-7z" fill="#FACC15"/>`;

const mist = `
  <g stroke="#CBD5E1" stroke-width="3.5" stroke-linecap="round">
    <line x1="12" y1="26" x2="44" y2="26"/><line x1="18" y1="34" x2="52" y2="34"/>
    <line x1="12" y1="42" x2="46" y2="42"/><line x1="22" y1="50" x2="50" y2="50"/>
  </g>`;

/** Convert an OWM condition id into a simple category. */
export function conditionCategory(id) {
  if (id >= 200 && id < 300) return 'storm';
  if (id >= 300 && id < 400) return 'rain';
  if (id === 511) return 'snow';
  if (id >= 500 && id < 600) return 'rain';
  if (id >= 600 && id < 700) return 'snow';
  if (id >= 700 && id < 800) return 'mist';
  if (id === 800) return 'clear';
  if (id === 801 || id === 802) return 'partly';
  return 'cloudy';
}

/**
 * Return an inline SVG string.
 * @param {number} id     OWM condition id
 * @param {string} icon   OWM icon code like "10n" (used for day/night)
 * @param {string} label  accessible label
 */
export function weatherIcon(id, icon = '01d', label = '') {
  const night = icon.endsWith('n');
  const cat = conditionCategory(id);
  let body;
  switch (cat) {
    case 'clear':
      body = night ? MOON : SUN;
      break;
    case 'partly':
      body = (night ? SMALL_MOON : SMALL_SUN) + cloud('#E2E8F0', 2);
      break;
    case 'cloudy':
      body = cloud('#94A3B8', -8) + cloud('#E2E8F0', 2);
      break;
    case 'rain':
      body = DARK_CLOUD + rain;
      break;
    case 'storm':
      body = cloud('#64748B', -4) + bolt;
      break;
    case 'snow':
      body = cloud('#CBD5E1', -4) + snow;
      break;
    case 'mist':
      body = mist;
      break;
    default:
      body = SUN;
  }
  const a11y = label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"';
  return `<svg class="wx-icon wx-${cat}" viewBox="0 0 64 64" ${a11y} focusable="false">${body}</svg>`;
}

/* Small UI icons (stroke style, inherit currentColor) */
const ui = (d) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${d}</svg>`;

export const UI_ICONS = {
  search: ui('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>'),
  pin: ui('<path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/>'),
  star: ui('<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>'),
  clock: ui('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  sun: ui('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
  moon: ui('<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>'),
  settings: ui('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
  refresh: ui('<path d="M21 12a9 9 0 1 1-2.6-6.4L21 8"/><path d="M21 3v5h-5"/>'),
  locate: ui('<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="8"/><path d="M12 1v3M12 20v3M1 12h3M20 12h3"/>'),
  x: ui('<path d="M18 6 6 18M6 6l12 12"/>'),
  menu: ui('<path d="M3 6h18M3 12h18M3 18h18"/>'),
  droplet: ui('<path d="M12 2.7s6 6.6 6 11.3a6 6 0 0 1-12 0c0-4.7 6-11.3 6-11.3z"/>'),
  wind: ui('<path d="M3 8h11a3 3 0 1 0-3-3M3 12h16a3 3 0 1 1-3 3M3 16h8"/>'),
  thermo: ui('<path d="M14 14.8V4a2 2 0 0 0-4 0v10.8a4 4 0 1 0 4 0z"/>'),
  gauge: ui('<path d="M12 14 16 9"/><path d="M3.5 18a9 9 0 1 1 17 0"/>'),
  eye: ui('<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
  cloud: ui('<path d="M17.5 19H7a5 5 0 1 1 1.1-9.9A6 6 0 0 1 19.5 11 4 4 0 0 1 17.5 19z"/>'),
  sunrise: ui('<path d="M17 18a5 5 0 0 0-10 0M12 2v7M4.2 10.2l1.4 1.4M1 18h2M21 18h2M18.4 11.6l1.4-1.4M23 22H1M8 6l4-4 4 4"/>'),
  sunset: ui('<path d="M17 18a5 5 0 0 0-10 0M12 9V2M4.2 10.2l1.4 1.4M1 18h2M21 18h2M18.4 11.6l1.4-1.4M23 22H1M16 5l-4 4-4-4"/>'),
  alert: ui('<circle cx="12" cy="12" r="9"/><path d="M12 8v4M12 16h.01"/>'),
  key: ui('<circle cx="7.5" cy="15.5" r="4.5"/><path d="m10.7 12.3 9.8-9.8M17 6l3 3M14 9l2 2"/>'),
  trash: ui('<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>'),
};
