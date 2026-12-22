import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const assets = join(root, 'assets');
const brand = join(assets, 'brand');
const logo = readFileSync(join(brand, 'logo.svg'), 'utf8');
const paths = logo.slice(logo.indexOf('  <path'), logo.lastIndexOf('</svg>'));
const background = '#0B1220';

function svg(size, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" fill="none">${body}</svg>\n`;
}

function render(input, output, size, opaque = false) {
  const argumentsList = ['-background', opaque ? background : 'none', input, '-resize', `${size}x${size}`];
  if (opaque) argumentsList.push('-alpha', 'remove', '-alpha', 'off', '-type', 'TrueColor');
  argumentsList.push('-depth', '8', '-strip', output);
  const result = spawnSync('magick', argumentsList, { encoding: 'utf8' });
  if (result.error) throw new Error('ImageMagick is needed to regenerate PNGs. Install it or use the checked-in assets.', { cause: result.error });
  if (result.status !== 0) throw new Error(`Unable to render ${output}: ${result.stderr}`);
}

mkdirSync(brand, { recursive: true });
const icon = join(brand, 'app-icon.svg');
const foreground = join(brand, 'adaptive-foreground.svg');
const monochrome = join(brand, 'monochrome.svg');
const artwork = `<g transform="translate(192 192) scale(2.5)">${paths}</g>`;
writeFileSync(icon, svg(1024, `<rect width="1024" height="1024" fill="${background}"/>${artwork}`));
writeFileSync(foreground, svg(1024, artwork));
writeFileSync(monochrome, svg(1024, artwork.replace(/fill="#[0-9A-Fa-f]{6}"/g, 'fill="#FFFFFF"')));
render(icon, join(assets, 'icon.png'), 1024, true);
render(foreground, join(assets, 'adaptive-icon.png'), 1024);
render(monochrome, join(assets, 'monochrome-icon.png'), 1024);
render(foreground, join(assets, 'splash-icon.png'), 512);
render(icon, join(assets, 'favicon.png'), 48);
console.log('Generated Safarnama app icon, adaptive foreground, splash mark, and favicon.');
