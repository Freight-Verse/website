// Crops the Vecto v0.1.0 screenshots and writes AVIF + WebP at each width. Run: npm run assets:images
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';

const out = 'src/assets/img';
// Crop offsets are the exact ones used in the approved Home v6 mockup.
const crops = [
  { name: 'hero', src: 'search', box: [72, 48, 2160, 1348], widths: [1008, 1512, 2160] },
  { name: 'hero-phone', src: 'search', box: [734, 244, 836, 470], widths: [360, 700, 836] },
  { name: 'attention', src: 'home', box: [420, 392, 1036, 282], widths: [420, 720, 1036] },
  { name: 'carriers', src: 'tender', box: [420, 354, 1340, 334], widths: [670, 1340] },
  { name: 'carriers-phone', src: 'tender', box: [420, 354, 880, 334], widths: [440, 880] },
];

await mkdir(out, { recursive: true });
await Promise.all(
  crops.flatMap(({ name, src, box: [left, top, width, height], widths }) =>
    widths.flatMap((w) => {
      const base = () =>
        sharp(`assets-src/screenshot-${src}.png`)
          .flatten({ background: '#fff' })
          .extract({ left, top, width, height })
          .resize(w);
      return [
        base().avif({ quality: 58, effort: 6 }).toFile(`${out}/${name}-${w}.avif`),
        base().webp({ quality: 82, effort: 6 }).toFile(`${out}/${name}-${w}.webp`),
      ];
    }),
  ),
);
