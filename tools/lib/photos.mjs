// Works out whose photo a file is, and reads the photo credits.
export const slug = (s) => s.replace(/ø/g, 'o').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/['’.,]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// `people` is a list of driver slugs. `pages` is { driver: name on Wikimedia Commons }, which is sometimes spelled differently.
export function whoIs(text, people, pages = {}) {
  const words = `-${slug(text)}-`;
  const names = people.map((id) => [id, id]);
  for (const [driver, page] of Object.entries(pages)) if (page) names.push([slug(page.replace(/\s*\(.*\)$/, '')), slug(driver)]);
  const hits = names.filter(([n, id]) => words.includes(`-${n}-`) && people.includes(id)).sort((a, b) => b[0].length - a[0].length);
  const found = new Set(hits.map((h) => h[1]));
  return found.size === 1 ? hits[0][1] : null; // Two drivers in one file name: don't guess.
}

// "Lando Norris: Jane Doe, CC BY-SA 4.0 <https://…>, via Wikimedia Commons" becomes ['Lando Norris', 'Jane Doe, …'].
export function readCredits(text) {
  return text.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#')).map((l) => { const i = l.indexOf(':'); return i > 0 ? [l.slice(0, i).trim(), l.slice(i + 1).trim()] : null; }).filter((r) => r && r[1]);
}
