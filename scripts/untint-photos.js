// Four deck photos came out of the PPTX with the purple duotone baked in.
// A duotone maps every pixel to one colour ramp, so the original hues are gone
// for good: 93% of the pixels sit between 285 and 300 degrees of hue. What can
// be recovered is the luminance, and on top of it a soft split tone gives back
// a photograph that reads as colour, not as a black and white filter.
//
// Run: node scripts/untint-photos.js
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const DIR = path.resolve(__dirname, '../public/deck');
// Only the photos still waiting for a replacement. Do not add one back here
// after its new photo has been imported: this would overwrite it.
const PHOTOS = [
  ['next-steps-tinted.webp', 'next-steps.webp'],
];

/**
 * Warms the recovered luminance so it does not read as a black and white
 * filter. Be honest about the limit: a duotone collapsed every hue onto one
 * ramp, so no grade can bring real colour back. This is a stopgap until the
 * photo is replaced by a new one (see `scripts/import-new-photos.js`).
 */
const SHADOW = { r: 54, g: 48, b: 44 };
const HIGHLIGHT = { r: 255, g: 241, b: 222 };

function grade(gray) {
  const out = Buffer.alloc(gray.length * 3);
  for (let i = 0; i < gray.length; i++) {
    const l = gray[i] / 255;
    // a light S-curve so the midtones keep their body
    const t = l * l * (3 - 2 * l) * 0.82 + l * 0.18;
    const j = i * 3;
    out[j] = Math.round(SHADOW.r + (HIGHLIGHT.r - SHADOW.r) * t);
    out[j + 1] = Math.round(SHADOW.g + (HIGHLIGHT.g - SHADOW.g) * t);
    out[j + 2] = Math.round(SHADOW.b + (HIGHLIGHT.b - SHADOW.b) * t);
  }
  return out;
}

(async () => {
  for (const [from, to] of PHOTOS) {
    const src = path.join(DIR, from);
    if (!fs.existsSync(src)) {
      console.log(`  ${from}: no esta, se omite`);
      continue;
    }
    const { data, info } = await sharp(src).grayscale().normalise().raw().toBuffer({ resolveWithObject: true });
    const graded = grade(data);
    const out = await sharp(graded, { raw: { width: info.width, height: info.height, channels: 3 } })
      .modulate({ saturation: 1.3 })
      .webp({ quality: 90 })
      .toBuffer();
    fs.writeFileSync(path.join(DIR, to), out);
    const m = await sharp(out).metadata();
    console.log(`  ${from} -> ${to}  ${m.width}x${m.height}  ${Math.round(out.length / 1024)} KB`);
  }
  console.log('Listo. Las originales tintadas quedan en la carpeta por si hace falta volver atras.');

})();
