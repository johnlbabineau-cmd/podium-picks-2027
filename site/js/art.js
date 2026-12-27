// All the drawings on the site: driver helmets, cars and flags.

function seed(s) {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}

function shade(hex, by) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.max(0, Math.min(255, Math.round(by < 0 ? v * (1 + by) : v + (255 - v) * by)));
  return `#${[n >> 16, (n >> 8) & 255, n & 255].map((v) => f(v).toString(16).padStart(2, '0')).join('')}`;
}

const luminance = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const inkOn = (hex) => (luminance(hex) > 0.36 ? '#0E1B33' : '#FFFFFF');

const SHELL = 'M60 10C33 10 20 31 19 55c-.4 13 2 25 9 33 7 7 18 9 32 9s25-2 32-9c7-8 9.400-20 9-33C100 31 87 10 60 10Z';

// Helmet paint schemes. Each one is painted inside the shell.
const PAINT = [
  (a, b, c) => `<path d="M50 8h20l3 46H47Z" fill="${b}"/><path d="M40 8h5l-3 46h-6ZM75 8h5l4 46h-6Z" fill="${c}"/>`,
  (a, b, c) => `<path d="M14 60C22 34 48 20 104 26L102 8H20Z" fill="${b}"/><path d="M15 62C24 40 52 27 104 33v-7C48 20 22 36 14 58Z" fill="${c}"/>`,
  (a, b, c) => `<path d="M60 8 14 42v14l46-32 46 32V42Z" fill="${b}"/><path d="M60 8 34 26l26-6 26 6Z" fill="${c}"/>`,
  (a, b, c) => `<path d="M10 30h100v12H10Z" fill="${b}"/><path d="M10 24h100v3H10Z" fill="${c}"/><path d="M10 78h100v22H10Z" fill="${b}"/>`,
  (a, b, c) => `<path d="M60 4h46v98H60Z" fill="${b}"/><path d="M57 4h6v98h-6Z" fill="${c}"/>`,
  (a, b, c) => `<path d="M12 48 44 8h16L14 64ZM108 48 76 8H60l46 56Z" fill="${b}"/><circle cx="60" cy="25" r="9" fill="${c}"/>`,
  (a, b, c) => `<path d="M8 46c18-4 24-14 26-38h12c-2 28-12 42-38 48ZM112 46c-18-4-24-14-26-38H74c2 28 12 42 38 48Z" fill="${b}"/><path d="M12 80h96v22H12Z" fill="${c}"/>`,
  (a, b, c) => `<path d="M12 8h96v28C84 24 36 24 12 36Z" fill="${b}"/><path d="m60 13 3.200 7 7.600.8-5.700 5 1.700 7.500L60 29.500l-6.800 3.800 1.700-7.500-5.700-5 7.600-.8Z" fill="${c}"/>`,
];

export function helmet(key, c1, c2) {
  const s = seed(key);
  const id = `h${s.toString(36)}${(Math.random() * 1e6 | 0).toString(36)}`;
  const third = Math.abs(luminance(c1) - luminance(c2)) > 0.25 ? (luminance(c1) > 0.4 ? '#14161A' : '#FFFFFF') : inkOn(c1);
  const paint = PAINT[s % PAINT.length](c1, c2, third);
  return `<svg viewBox="0 0 120 120" aria-hidden="true"><defs><clipPath id="${id}"><path d="${SHELL}"/></clipPath></defs>
<path d="M4 122c1-15 14-24 34-28h44c20 4 33 13 34 28Z" fill="${shade(c1, -0.22)}"/><path d="M24 98l12-3 9 27H31ZM96 98l-12-3-9 27h14Z" fill="${c2}"/><path d="M36 92h48l-5 14H41Z" fill="#20242C"/>
<g clip-path="url(#${id})"><path d="${SHELL}" fill="${c1}"/>${paint}<path d="M19 86h82v16H19Z" fill="${shade(c1, -0.35)}" opacity=".55"/></g>
<path d="M22 47c5-7 71-7 76 0 3 8 1 20-5 25-9 6-57 6-66 0-6-5-8-17-5-25Z" fill="#141A26"/><path d="M24 49c8-5 64-5 72 0l1 5c-12-4-62-4-74 0Z" fill="${third === '#FFFFFF' ? c2 : third}"/>
<path d="M30 58c8-2 18-3 26-3l-9 17c-7 0-13-1-17-3-2-2-2-8 0-11Z" fill="#5E7FB8" opacity=".55"/><path d="M61 55c4 0 7 0 10 .4L62 72h-9Z" fill="#8FB0E4" opacity=".4"/>
<rect x="46" y="83" width="28" height="3.600" rx="1.800" fill="#141A26" opacity=".7"/><rect x="50" y="89" width="20" height="3" rx="1.500" fill="#141A26" opacity=".55"/>
<path d="M32 24c6-6 12-9 20-10-9 5-17 13-21 26-3-5-2-12 1-16Z" fill="#fff" opacity=".28"/><path d="${SHELL}" fill="none" stroke="#0E1B33" stroke-opacity=".35" stroke-width="1.500"/></svg>`;
}

const wheel = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#14161A"/><circle cx="${x}" cy="${y}" r="${r * 0.6}" fill="#8C96A6"/><circle cx="${x}" cy="${y}" r="${r * 0.42}" fill="#2B313C"/><circle cx="${x}" cy="${y}" r="${r * 0.14}" fill="#8C96A6"/>`;

// Side views, nose to the right.
const CARS = {
  stock: { body: 'M8 62c-1-10 2-17 12-19l34-4c12-9 26-15 44-15 24 0 40 5 56 16l46 6c18 2 30 7 33 14l1 8H8Z', glass: 'M64 39c10-6 20-9 33-10v11ZM103 29c17 0 29 3 41 11h-41Z', extra: '<path d="M10 43 4 26h5l12 16Z" fill="#14161A"/>', stripe: 'M9 56h226l-1-5-48-6H14Z', wheels: [[52, 66, 16], [190, 66, 16]] },
  proto: { body: 'M6 64V50c0-4 3-6 8-6h50c16-14 30-20 48-20 20 0 32 6 46 17l44 7c20 3 33 8 34 14v4H6Z', glass: 'M96 30c5-2 10-3 16-3 14 0 23 4 33 12H100Z', extra: '<path d="M10 44V22h64v5H17v17Z" fill="#14161A"/><path d="M40 44 78 26l18 2-10 16Z" fill="#14161A" opacity=".85"/>', stripe: 'M6 60h230c-1-5-10-8-24-10H6Z', wheels: [[46, 65, 16], [192, 65, 15]] },
  gt: { body: 'M8 64c-2-9 0-17 8-20 12-3 24-5 36-6 16-10 30-15 48-15 22 0 36 6 50 17 26 2 50 6 66 12 12 4 18 8 18 13Z', glass: 'M70 38c10-6 19-9 31-9v11ZM107 29c14 0 24 4 34 11h-34Z', extra: '<path d="M6 24h40v5H34l-6 14h-6l5-14H6Z" fill="#14161A"/>', stripe: 'M8 60h226c-3-4-12-7-24-10L10 49Z', wheels: [[52, 66, 16], [188, 66, 16]] },
  rally: { body: 'M22 60c-3-14-1-24 8-34 5-6 14-8 34-8 30 0 46 4 66 20 26 2 50 6 62 12 10 5 14 8 14 14l-2 4H24Z', glass: 'M42 25c10-2 18-3 28-3l2 16H36c0-6 2-10 6-13ZM78 22c18 1 28 5 40 16H80Z', extra: '<path d="M14 14h34v6H34l-4 7h-7l5-7H14Z" fill="#14161A"/>', stripe: 'M24 56h182c-2-5-12-8-24-11L25 42Z', wheels: [[56, 65, 17], [172, 65, 17]] },
  tourer: { body: 'M8 62c-2-11 0-19 10-22l36-3c12-11 24-16 44-16 26 0 40 6 56 18 24 2 48 5 62 11 12 5 17 8 17 13l-1 4H9Z', glass: 'M64 37c9-7 18-10 32-10v12ZM102 27c18 0 29 3 42 12h-42Z', extra: '<path d="M4 18h44v5H34l-3 15h-7l4-15H4Z" fill="#14161A"/>', stripe: 'M9 58h223c-3-5-12-8-22-10L10 47Z', wheels: [[52, 66, 16], [188, 66, 16]] },
};

export function car(type, c1, c2) {
  const k = CARS[type] || CARS.gt;
  const id = `c${(Math.random() * 1e9 | 0).toString(36)}`;
  return `<svg viewBox="0 0 244 86" aria-hidden="true"><clipPath id="${id}"><path d="${k.body}"/></clipPath><ellipse cx="122" cy="80" rx="112" ry="4" fill="#0E1B33" opacity=".16"/>${k.extra}<path d="${k.body}" fill="${c1}"/><path clip-path="url(#${id})" d="${k.stripe}" fill="${c2}"/><path d="${k.glass}" fill="#1B2536"/><path d="${k.body}" fill="none" stroke="#0E1B33" stroke-opacity=".3" stroke-width="1.500"/>${k.wheels.map((w) => wheel(...w)).join('')}</svg>`;
}

const CLOTH = 'M5 3c3-1.500 5 1.500 8 0s4-1.500 6 0v9c-2-1.500-3-1.500-6 0s-5-1.500-8 0Z';
export function flag(kind) {
  const fill = { green: '#0B8F4D', yellow: '#FFD400', red: '#D3202B', done: '#fff', checking: '#fff' }[kind] || '#fff';
  const checks = kind === 'done' ? '<path d="M5 3h3.500v3H5ZM12 3.200h3.500v3H12ZM8.500 6.200H12v3H8.500ZM15.500 5.800H19v3h-3.500ZM5 9h3.500v3H5ZM12 9.200h3.500v3H12Z" fill="#0E1B33"/>' : '';
  const dash = kind === 'checking' ? ' stroke-dasharray="2 1.500"' : '';
  return `<svg class="flag" viewBox="0 0 20 20" aria-hidden="true"><path d="${CLOTH}" fill="${fill}"/>${checks}<path d="${CLOTH}" fill="none" stroke="currentColor"${dash} stroke-width="1"/><path d="M4 2v16.500" stroke="currentColor" stroke-width="1.800" stroke-linecap="round"/></svg>`;
}
