// Rigenera tutte le icone di Alfred a partire dall'A-mark (amark.svg).
// Uso (dalla radice del repository):  node res/branding/generate.mjs
//      (con playwright globale: NODE_PATH=$(npm root -g) node res/branding/generate.mjs)
// Richiede: playwright (chromium), ImageMagick (convert), python3.
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// require (e non import) per trovare anche un playwright installato globalmente (NODE_PATH)
const { chromium } = createRequire(import.meta.url)('playwright');
const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const BLACK = '#0A0A0A';
const WHITE = '#FFFFFF';

// Tracciato dell'A-mark (linea con spessore). Ingombro compreso il tratto: x 206..1012, y 154..1378.
const src = readFileSync(join(here, 'amark.svg'), 'utf8');
const d = src.match(/\sd="([^"]+)"/s)[1].replace(/\s+/g, ' ');
const strokeWidth = src.match(/stroke-width="([^"]+)"/)[1];
const BB = { x: 206, y: 154, w: 806, h: 1224 };

// A-mark centrato in un canvas quadrato `size`, alto `ratio` volte il canvas.
function mark(size, ratio, color) {
  const s = (size * ratio) / BB.h;
  const tx = (size - BB.w * s) / 2 - BB.x * s;
  const ty = (size - BB.h * s) / 2 - BB.y * s;
  return `<path transform="translate(${tx} ${ty}) scale(${s})" fill="none" stroke="${color}" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round" d="${d}"/>`;
}
const svg = (size, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${body}</svg>`;

export const designs = {
  // quadrato pieno: Windows, iOS, Android legacy
  square: svg(1024, `<rect width="1024" height="1024" fill="${BLACK}"/>${mark(1024, 0.6, WHITE)}`),
  // variante per le dimensioni piccole (fino a 48 px): simbolo più grande per restare leggibile
  squareSmall: svg(1024, `<rect width="1024" height="1024" fill="${BLACK}"/>${mark(1024, 0.8, WHITE)}`),
  roundedSmall: svg(1024, `<rect x="32" y="32" width="960" height="960" rx="200" fill="${BLACK}"/>${mark(1024, 0.72, WHITE)}`),
  // quadrato arrotondato con margine: macOS e Linux
  rounded: svg(1024, `<rect x="100" y="100" width="824" height="824" rx="185" fill="${BLACK}"/>${mark(1024, 0.48, WHITE)}`),
  round: svg(1024, `<circle cx="512" cy="512" r="512" fill="${BLACK}"/>${mark(1024, 0.52, WHITE)}`),
  // primo piano adattivo Android (zona sicura 66/108)
  foreground: svg(1024, mark(1024, 0.42, WHITE)),
  markWhite: svg(1024, mark(1024, 0.86, WHITE)),
  markBlack: svg(1024, mark(1024, 0.86, BLACK)),
};

const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 1 });
async function png(design, size, out) {
  await page.setViewportSize({ width: size, height: size });
  const src = designs[design].replace(/width="1024" height="1024"/, `width="${size}" height="${size}"`);
  await page.setContent(`<html><body style="margin:0;background:transparent">${src}</body></html>`);
  mkdirSync(dirname(join(root, out)), { recursive: true });
  await page.screenshot({ path: join(root, out), omitBackground: true });
}

const tmp = join(here, '.tmp');
mkdirSync(tmp, { recursive: true });

// --- desktop (res/) ---
await png('roundedSmall', 32, 'res/32x32.png');
await png('rounded', 64, 'res/64x64.png');
await png('rounded', 128, 'res/128x128.png');
await png('rounded', 256, 'res/128x128@2x.png');
await png('square', 1024, 'res/icon.png');
await png('rounded', 1024, 'res/mac-icon.png');
await png('markBlack', 60, 'res/mac-tray-dark-x2.png');
await png('markWhite', 48, 'res/mac-tray-light-x2.png');
for (const f of ['res/scalable.svg', 'res/design.svg', 'res/logo.svg', 'flutter/assets/icon.svg'])
  writeFileSync(join(root, f), designs.rounded + '\n');

// --- marchio nella colonna laterale dell'app (tema chiaro e tema scuro, mostrato alto 60 px) ---
await png('markBlack', 180, 'flutter/assets/logo_light.png');
await png('markWhite', 180, 'flutter/assets/logo_dark.png');

// --- pacchetto Microsoft Store (res/msix/Assets) ---
await png('square', 44, 'res/msix/Assets/Square44x44Logo.png');
await png('square', 50, 'res/msix/Assets/StoreLogo.png');
await png('square', 71, 'res/msix/Assets/SmallTile.png');
await png('square', 150, 'res/msix/Assets/Square150x150Logo.png');
{
  // riquadro largo 310x150: fondo nero, A-mark centrato
  const h = 150, w = 310, s = (h * 0.6) / BB.h;
  const tx = (w - BB.w * s) / 2 - BB.x * s, ty = (h - BB.h * s) / 2 - BB.y * s;
  await page.setViewportSize({ width: w, height: h });
  await page.setContent(`<html><body style="margin:0"><svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="${BLACK}"/><path transform="translate(${tx} ${ty}) scale(${s})" fill="none" stroke="${WHITE}" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round" d="${d}"/></svg></body></html>`);
  mkdirSync(join(root, 'res/msix/Assets'), { recursive: true });
  await page.screenshot({ path: join(root, 'res/msix/Assets/Wide310x150Logo.png') });
}

// --- .ico per Windows ---
const icoSizes = [16, 20, 24, 32, 40, 48, 64, 96, 128, 256];
const icoPngs = [];
for (const s of icoSizes) {
  await png(s <= 48 ? 'squareSmall' : 'square', s, `res/branding/.tmp/ico_${s}.png`);
  icoPngs.push(join(tmp, `ico_${s}.png`));
}
for (const f of ['res/icon.ico', 'flutter/windows/runner/resources/app_icon.ico'])
  execFileSync('convert', [...icoPngs, join(root, f)]);
execFileSync('convert', [join(tmp, 'ico_32.png'), join(root, 'res/tray-icon.ico')]);

// --- .icns per macOS ---
const icns = { ic11: 32, ic12: 64, ic07: 128, ic13: 256, ic08: 256, ic14: 512, ic09: 512, ic10: 1024 };
const parts = [];
for (const [type, s] of Object.entries(icns)) {
  await png(s <= 32 ? 'roundedSmall' : 'rounded', s, `res/branding/.tmp/icns_${s}.png`);
  const data = readFileSync(join(tmp, `icns_${s}.png`));
  const head = Buffer.alloc(8);
  head.write(type, 0, 'ascii');
  head.writeUInt32BE(data.length + 8, 4);
  parts.push(head, data);
}
const body = Buffer.concat(parts);
const top = Buffer.alloc(8);
top.write('icns', 0, 'ascii');
top.writeUInt32BE(body.length + 8, 4);
writeFileSync(join(root, 'flutter/macos/Runner/AppIcon.icns'), Buffer.concat([top, body]));

// --- Android ---
const dens = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
for (const [name, k] of Object.entries(dens)) {
  const dir = `flutter/android/app/src/main/res/mipmap-${name}`;
  await png('square', 48 * k, `${dir}/ic_launcher.png`);
  await png('round', 48 * k, `${dir}/ic_launcher_round.png`);
  await png('foreground', 108 * k, `${dir}/ic_launcher_foreground.png`);
  await png('markWhite', 24 * k, `${dir}/ic_stat_logo.png`);
}
await png('square', 256, 'fastlane/metadata/android/en-US/images/icon.png');

// --- iOS (senza trasparenza) ---
const ios = { '20x20@1x': 20, '20x20@2x': 40, '20x20@3x': 60, '29x29@1x': 29, '29x29@2x': 58, '29x29@3x': 87,
  '40x40@1x': 40, '40x40@2x': 80, '40x40@3x': 120, '60x60@2x': 120, '60x60@3x': 180, '76x76@1x': 76,
  '76x76@2x': 152, '83.5x83.5@2x': 167, '1024x1024@1x': 1024 };
for (const [name, s] of Object.entries(ios)) {
  const out = `flutter/ios/Runner/Assets.xcassets/AppIcon.appiconset/Icon-App-${name}.png`;
  await png('square', s, out);
  execFileSync('convert', [join(root, out), '-background', BLACK, '-alpha', 'remove', '-alpha', 'off', join(root, out)]);
}

await browser.close();
execFileSync('rm', ['-rf', tmp]);
console.log('Icone rigenerate.');
