// Brings the generated photos from "Sales Presentation Guide/Fotos nuevas"
// into the deck: resized for the largest size the layout ever shows them at,
// converted to webp, and named the way the content file expects.
//
// Run: node scripts/import-new-photos.js
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const FROM = path.resolve(__dirname, '../../../Fotos nuevas');
const TO = path.resolve(__dirname, '../public/deck');

const MAP = [
  ['01-ready-day-one.png', 'value.webp'],
  ['02-we-manage.png', 'managed.webp'],
  ['03-what-you-receive.png', 'receive.webp'],
  ['04-time-to-hire.png', 'timeline.webp'],
  ['05-next-steps.png', 'next-steps.webp'],
];

(async () => {
  let done = 0;
  for (const [from, to] of MAP) {
    const src = path.join(FROM, from);
    if (!fs.existsSync(src)) {
      console.log(`  ${from}: todavia no esta`);
      continue;
    }
    const out = await sharp(src)
      .resize({ width: 1400, height: 1400, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 88 })
      .toBuffer();
    fs.writeFileSync(path.join(TO, to), out);
    const m = await sharp(out).metadata();
    console.log(`  ${from} -> ${to}  ${m.width}x${m.height}  ${Math.round(out.length / 1024)} KB`);
    done += 1;
  }
  console.log(`\n${done} de ${MAP.length} fotos en public/deck`);
})();
