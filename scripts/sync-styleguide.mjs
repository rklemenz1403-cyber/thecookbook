// Holt den aktuellen Stand des Style Guides ins Projekt (src/styleguide/).
// Das Style-Guide-Repo ist privat, deshalb liegen die benötigten Dateien im Kochbuch selbst
// und der Build auf GitHub braucht keinen Zugriff darauf.
// Aufruf: npm run styleguide   (Quelle: ../40_StyleGuide oder STYLEGUIDE=/pfad)
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const src = resolve(process.env.STYLEGUIDE ?? join(root, '..', '40_StyleGuide'));
const out = join(root, 'src', 'styleguide');

const CSS = ['fonts.css', 'tokens.css', 'typography.css', 'layout.css', 'komponenten.css', 'icons.css'];
const DIRS = ['assets/fonts', 'assets/formen', 'assets/icons'];
// Nur die Elemente, die das Kochbuch zeigt (alle 55 wären ca. 8 MB)
const ELEMENTE = ['steine-turm', 'steine-mond'];

rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, 'dist'), { recursive: true });
for (const f of CSS) cpSync(join(src, 'dist', f), join(out, 'dist', f));
for (const d of DIRS) cpSync(join(src, d), join(out, d), { recursive: true });
mkdirSync(join(out, 'assets/elemente'), { recursive: true });
let elemente = '/* Auszug aus elemente.css des Style Guides */\n';
const full = readFileSync(join(src, 'dist', 'elemente.css'), 'utf8');
elemente += full.slice(0, full.indexOf('.element-')) ;
for (const e of ELEMENTE) {
  cpSync(join(src, 'assets/elemente', e + '.png'), join(out, 'assets/elemente', e + '.png'));
  elemente += `.element-${e} { --element: url("../assets/elemente/${e}.png"); }\n`;
}
writeFileSync(join(out, 'dist', 'elemente.css'), elemente);
const pkg = JSON.parse(readFileSync(join(src, 'package.json'), 'utf8'));
writeFileSync(join(out, 'VERSION'), pkg.version + '\n');
console.log(`Style Guide ${pkg.version} übernommen nach src/styleguide/`);
