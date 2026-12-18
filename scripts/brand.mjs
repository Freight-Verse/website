// Writes the favicon set and the 1200x630 share image into public/. Run: npm run assets:brand
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const mark = readFileSync('assets-src/freightverse-mark.svg', 'utf8');
const render = (px) => sharp(Buffer.from(mark), { density: 1200 }).resize(px, px, { fit: 'contain', background: '#0000' }).png().toBuffer();
const tile = async (size, inner, file) =>
  sharp({ create: { width: size, height: size, channels: 4, background: '#fff' } }).composite([{ input: await render(inner) }]).png().toFile(file);

writeFileSync('public/favicon.svg', mark.replace('<mask', '<style>@media(prefers-color-scheme:dark){circle{stroke:#F2F2F0}}</style><mask'));
await Promise.all([tile(180, 116, 'public/apple-touch-icon.png'), tile(192, 124, 'public/icon-192.png'), tile(512, 330, 'public/icon-512.png')]);
// .ico holding one 32px PNG
const png = await render(32);
const head = Buffer.alloc(22);
head.writeUInt16LE(1, 2); head.writeUInt16LE(1, 4); head[6] = 32; head[7] = 32;
head.writeUInt16LE(1, 10); head.writeUInt16LE(32, 12); head.writeUInt32LE(png.length, 14); head.writeUInt32LE(22, 18);
writeFileSync('public/favicon.ico', Buffer.concat([head, png]));

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.goto(pathToFileURL('assets-src/share.html').href, { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: 'public/og.png' });
await browser.close();
await sharp('public/og.png').png({ palette: true, quality: 90, effort: 10 }).toBuffer().then((b) => writeFileSync('public/og.png', b));
