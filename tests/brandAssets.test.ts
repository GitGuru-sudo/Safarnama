import { readFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const config = JSON.parse(readFileSync(new URL('app.json', root), 'utf8')) as {
  expo: {
    icon: string;
    android: { adaptiveIcon: { foregroundImage: string; monochromeImage: string } };
    web: { favicon: string };
    plugins: Array<string | [string, { image: string }]>;
  };
};

function checkPng(path: string, expectedSize: number, opaque = false) {
  const file = readFileSync(new URL(path, root));
  if (file.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') throw new Error(`Invalid PNG: ${path}`);
  if (file.readUInt32BE(16) !== expectedSize || file.readUInt32BE(20) !== expectedSize) {
    throw new Error(`Unexpected icon dimensions: ${path}`);
  }
  if (file[24] !== 8) throw new Error(`Expected 8-bit PNG: ${path}`);
  if (opaque && file[25] !== 2) throw new Error(`App icon must be opaque RGB: ${path}`);
}

checkPng(config.expo.icon, 1024, true);
checkPng(config.expo.android.adaptiveIcon.foregroundImage, 1024);
checkPng(config.expo.android.adaptiveIcon.monochromeImage, 1024);
checkPng(config.expo.web.favicon, 48);
const splash = config.expo.plugins.find((plugin) => Array.isArray(plugin) && plugin[0] === 'expo-splash-screen');
if (!splash || typeof splash === 'string') throw new Error('Missing branded splash configuration');
checkPng(splash[1].image, 512);
const source = readFileSync(new URL('assets/brand/logo.svg', root), 'utf8');
if (!source.includes('viewBox="0 0 256 256"') || !source.includes('fill-rule="evenodd"')) {
  throw new Error('Logo must retain its scalable viewBox and transparent trail');
}
if (!readFileSync(new URL('README.md', root), 'utf8').includes('assets/brand/app-icon.svg')) {
  throw new Error('README must display the Safarnama brand icon');
}
console.log('Passed Safarnama icon dimensions, format, splash configuration, and README checks.');
