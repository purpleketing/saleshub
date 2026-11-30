// One-off asset step: the client logo wall from the PPTX is a clean 4 x 6 grid
// on a transparent background, so each logo can be cut out and trimmed into its
// own PNG. The result feeds the infinite logo marquee.
//
// Run: node scripts/slice-client-logos.js
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

// Defaults cut from the app's copy of the wall; pass a source and an output
// folder to cut from the full-resolution PPTX export instead.
const SRC = process.argv[2] || 'public/deck/client-logos.webp';
const OUT = process.argv[3] || 'public/deck/clients';
const COLS = 4;
const ROWS = 6;

// Reading order of the wall, left to right, top to bottom.
const NAMES = [
  'five', 'mama-bettys', 'the-mexi-boys', 'turned',
  'the-cohost-company', 'monogram', 'stay-conmigo', 'noviq',
  'skyrun', 'joseph-ellen', 'savvy-str-agents', 'rosy',
  'for-the-love-of-upstate', 'sfa-coaching', 'hostd-homes', 'boujee-lodge',
  'stay-coastal', 'clover-vacation-homes', 'reso-hospitality', 'the-wander-stay',
  'bird', 'sweet-treets', 'knight-reign', 'fit-empire',
];

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  // Decode once. Slicing straight from the webp makes sharp reject later cells.
  const base = await sharp(SRC).png().toBuffer();
  const meta = await sharp(base).metadata();
  const cellW = Math.floor(meta.width / COLS);
  const cellH = Math.floor(meta.height / ROWS);
  console.log(`${SRC} ${meta.width}x${meta.height} -> celdas de ${cellW}x${cellH}`);

  const manifest = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const i = r * COLS + c;
      const name = NAMES[i] ?? `client-${String(i + 1).padStart(2, '0')}`;
      const file = path.join(OUT, `${name}.png`);
      const left = c * cellW;
      const top = r * cellH;
      try {
        // Two passes on purpose: sharp runs trim before extract inside one
        // pipeline, which would shrink the wall and push the later cells out.
        const cell = await sharp(base)
          .extract({
            left,
            top,
            width: Math.min(cellW, meta.width - left),
            height: Math.min(cellH, meta.height - top),
          })
          .png()
          .toBuffer();
        // Each cell is a white box with the logo inside, so sharp's trim finds
        // nothing to cut. The bounding box is measured by hand instead: a pixel
        // counts as artwork when it is opaque and not white.
        const raw = await sharp(cell).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
        const { width: cw, height: ch } = raw.info;
        let x1 = cw, y1 = ch, x2 = -1, y2 = -1;
        for (let y = 0; y < ch; y++) {
          for (let x = 0; x < cw; x++) {
            const i = (y * cw + x) * 4;
            const ink = raw.data[i] + raw.data[i + 1] + raw.data[i + 2] < 726;
            if (raw.data[i + 3] > 48 && ink) {
              if (x < x1) x1 = x;
              if (x > x2) x2 = x;
              if (y < y1) y1 = y;
              if (y > y2) y2 = y;
            }
          }
        }
        if (x2 < 0) {
          console.log(`  ${name}: vacio, se omite`);
          continue;
        }
        const margin = 10;
        const box = {
          left: Math.max(0, x1 - margin),
          top: Math.max(0, y1 - margin),
          width: Math.min(cw, x2 + margin + 1) - Math.max(0, x1 - margin),
          height: Math.min(ch, y2 + margin + 1) - Math.max(0, y1 - margin),
        };
        // Flattened onto white: the marquee chips are white, and it also
        // keeps the dark logos legible.
        const { data, info } = await sharp(cell)
          .extract(box)
          .flatten({ background: '#ffffff' })
          .png()
          .toBuffer({ resolveWithObject: true });
        // A cell that trims to almost nothing was empty in the wall.
        if (info.width < 40 || info.height < 20) {
          console.log(`  ${name}: vacio, se omite`);
          continue;
        }
        fs.writeFileSync(file, data);
        manifest.push({ name, src: `/deck/clients/${name}.png`, width: info.width, height: info.height });
        console.log(`  ${name}: ${info.width}x${info.height}`);
      } catch (err) {
        console.log(`  ${name}: fallo (${err.message})`);
      }
    }
  }
  fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2));
  console.log(`\n${manifest.length} logos en ${OUT}`);
})();
