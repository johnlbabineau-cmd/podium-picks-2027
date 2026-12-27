// Gets the site ready to publish: copies site/ to _site/, shrinks any driver photos, and refreshes the email script.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { slug, whoIs, readCredits } from './lib/photos.mjs';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const site = path.join(root, 'site');
const out = path.join(root, '_site');
const season = JSON.parse(fs.readFileSync(path.join(site, 'data/season.json')));


fs.rmSync(out, { recursive: true, force: true });
fs.cpSync(site, out, { recursive: true, filter: (f) => !/[\\/](photos|logos)[\\/]/.test(f) });

// Pictures: a photo named after a driver ("Lando Norris.jpg") goes on that driver's cards,
// and a logo named after a brand or F1 team ("Porsche.png") replaces the drawing of its car.
const people = new Set(Object.values(season.drivers).map((d) => slug(d.name)));
season.categories.forEach((c) => Object.values(c.crews || {}).flat().forEach((n) => people.add(slug(n.split(', ')[0]))));
const companies = new Set([...Object.entries(season.brands), ...Object.entries(season.teams)].flatMap(([id, b]) => [id, slug(b.name)]));
let sharp = null;
try { sharp = (await import('sharp')).default; } catch { console.log('Pictures will be used at full size.'); }

const shapes = {};
async function pictures(folder, find, shape, what) {
  const found = {};
  const dir = path.join(site, folder);
  for (const file of fs.existsSync(dir) ? fs.readdirSync(dir).sort() : []) {
    const ext = path.extname(file).toLowerCase();
    if (!['.jpg', '.jpeg', '.png', '.webp', '.avif', '.svg'].includes(ext)) continue;
    const id = find(path.basename(file, path.extname(file)));
    if (!id) { console.log(`::warning::"${folder}/${file}" does not match ${what}, so it was not used.`); continue; }
    let data = fs.readFileSync(path.join(dir, file));
    let type = ext;
    if (sharp) try {
      const done = await (await shape(sharp(data, ext === '.svg' ? { density: 220 } : {}).rotate())).webp({ quality: 88 }).toBuffer({ resolveWithObject: true });
      data = done.data; type = '.webp'; shapes[id] = Math.round((done.info.width / done.info.height) * 100) / 100;
    } catch (e) { console.log(`::warning::${file}: ${e.message}`); continue; }
    const name = `${id}-${crypto.createHash('sha1').update(data).digest('hex').slice(0, 8)}${type}`;
    fs.mkdirSync(path.join(out, folder), { recursive: true });
    fs.writeFileSync(path.join(out, folder, name), data);
    found[id] = `${folder}/${name}`;
  }
  console.log(`${Object.keys(found).length} ${folder}.`);
  return found;
}
// Cuts the empty space around a logo. A border is added first, so only the background can be cut, never the logo.
const trimmed = async (s) => {
  const { data, info } = await s.png().toBuffer({ resolveWithObject: true });
  const edge = info.channels === 4 ? { r: 0, g: 0, b: 0, alpha: 0 } : '#fff';
  const framed = await sharp(data).extend({ top: 2, bottom: 2, left: 2, right: 2, background: edge }).png().toBuffer();
  return sharp(framed).trim().resize(640, 400, { fit: 'inside', withoutEnlargement: true });
};
const pages = JSON.parse(fs.readFileSync(path.join(root, 'tools/photo-pages.json')));
const photos = await pictures('photos', (f) => whoIs(f, [...people], pages), (s) => s.resize(480, 480, { fit: 'cover', position: 'top', withoutEnlargement: true }), "a driver's name");
const logos = await pictures('logos', (f) => (companies.has(slug(f)) ? slug(f) : null), trimmed, 'a brand or F1 team');
const creditFile = path.join(site, 'photos/credits.txt');
const credits = fs.existsSync(creditFile) ? readCredits(fs.readFileSync(creditFile, 'utf8')) : [];
fs.writeFileSync(path.join(out, 'data/pictures.json'), JSON.stringify({ photos, logos, credits, shapes: Object.fromEntries(Object.keys(logos).filter((k) => shapes[k]).map((k) => [k, shapes[k]])) }));

// Give scripts and styles a fresh address with each version, so nobody is stuck on an old copy.
const hash = crypto.createHash('sha1');
for (const d of ['js', 'css', 'lib']) for (const f of fs.readdirSync(path.join(out, d)).sort()) hash.update(fs.readFileSync(path.join(out, d, f)));
const v = hash.digest('hex').slice(0, 8);
for (const f of fs.readdirSync(path.join(out, 'js'))) {
  const p = path.join(out, 'js', f);
  fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace(/from '(\.\/[\w-]+\.js)'/g, `from '$1?v=${v}'`));
}
const index = path.join(out, 'index.html');
fs.writeFileSync(index, fs.readFileSync(index, 'utf8').replace(/((?:src|href)="(?:js|css|lib)\/[^"?]+)"/g, `$1?v=${v}"`));

// The email script carries its own copy of the scoring rules and the season, in case the site can't be reached.
const src = fs.readFileSync(path.join(root, 'backend/src/Code.js'), 'utf8');
const scoring = fs.readFileSync(path.join(site, 'js/scoring.js'), 'utf8').replace(/^export .*$/m, '');
const slim = { ...season, categories: season.categories.map(({ crews, source, car, market, ...c }) => c) };
fs.writeFileSync(path.join(root, 'backend/Code.gs'), src.replace('/*SCORING*/', () => scoring).replace('/*SEASON*/null', () => JSON.stringify(slim)));
console.log(`Built version ${v}.`);
