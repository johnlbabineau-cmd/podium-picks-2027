// Gets the site ready to publish: copies site/ to _site/, shrinks any driver photos, and refreshes the email script.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const site = path.join(root, 'site');
const out = path.join(root, '_site');
const season = JSON.parse(fs.readFileSync(path.join(site, 'data/season.json')));

export const slug = (s) => s.replace(/ø/g, 'o').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/['’.]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

fs.rmSync(out, { recursive: true, force: true });
fs.cpSync(site, out, { recursive: true, filter: (f) => !f.includes(`${path.sep}photos${path.sep}`) });

// Photos: any picture named after a driver ("Lando Norris.jpg", "lando-norris.png") is used on that driver's card.
const names = new Set(Object.values(season.drivers).map((d) => slug(d.name)));
season.categories.forEach((c) => Object.values(c.crews || {}).flat().forEach((n) => names.add(slug(n.split(', ')[0]))));
const photos = {};
const unknown = [];
let sharp = null;
try { sharp = (await import('sharp')).default; } catch { console.log('Photos will be used at full size.'); }
const dir = path.join(site, 'photos');
for (const file of fs.existsSync(dir) ? fs.readdirSync(dir).sort() : []) {
  const ext = path.extname(file).toLowerCase();
  if (!['.jpg', '.jpeg', '.png', '.webp', '.avif'].includes(ext)) continue;
  const id = slug(path.basename(file, path.extname(file)));
  if (!names.has(id)) { unknown.push(file); continue; }
  let data = fs.readFileSync(path.join(dir, file));
  let type = ext;
  if (sharp) try { data = await sharp(data).rotate().resize(480, 480, { fit: 'cover', position: 'top', withoutEnlargement: true }).webp({ quality: 80 }).toBuffer(); type = '.webp'; } catch (e) { console.log(`${file}: ${e.message}`); continue; }
  const name = `${id}-${crypto.createHash('sha1').update(data).digest('hex').slice(0, 8)}${type}`;
  fs.mkdirSync(path.join(out, 'photos'), { recursive: true });
  fs.writeFileSync(path.join(out, 'photos', name), data);
  photos[id] = `photos/${name}`;
}
fs.writeFileSync(path.join(out, 'data/photos.json'), JSON.stringify(photos));
console.log(`${Object.keys(photos).length} driver photos.`);
unknown.forEach((f) => console.log(`::warning::"${f}" does not match a driver's name, so it was not used.`));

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
const slim = { ...season, categories: season.categories.map(({ crews, source, car, ...c }) => c) };
fs.writeFileSync(path.join(root, 'backend/Code.gs'), src.replace('/*SCORING*/', () => scoring).replace('/*SEASON*/null', () => JSON.stringify(slim)));
console.log(`Built version ${v}.`);
