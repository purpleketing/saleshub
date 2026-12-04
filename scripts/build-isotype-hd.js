// Builds a sharp full-colour isotype for the draft's slide 2.
//
//   node scripts/build-isotype-hd.js
//
// The only full-colour isotype on file is 929 px tall and its edges are soft
// when it fills half a screen. The one-colour isotype exists at 2000 px with
// clean edges and is the same drawing. So: the shape (alpha) comes from the
// large one-colour file, the colours come from the full-colour file scaled up
// (a gradient scales without loss, an edge does not). Nothing is redrawn.
// Prints how well the two silhouettes agree before writing anything.
const path = require('path');
const sharp = require('sharp');

const KIT = path.resolve(__dirname, '../../../../PURPLE Brand Kit/01 Logo/Isotype');
const SHAPE = path.join(KIT, 'PURPLE-isotype_purple_2000px.png');
const COLOUR = path.join(KIT, 'PURPLE-isotype_full-color_929px.png');
const OUT = path.resolve(__dirname, '../public/brand/logo-isotype-color-hd.webp');
const H = 2000; // output height

(async () => {
  // Both files trimmed to their artwork, so they line up whatever padding each one has.
  const shape = await sharp(SHAPE).trim({ threshold: 1 }).toBuffer();
  const sm = await sharp(shape).metadata();
  const W = Math.round((H * sm.width) / sm.height);
  const colourTrim = await sharp(COLOUR).trim({ threshold: 1 }).toBuffer();
  const cm = await sharp(colourTrim).metadata();
  console.log(`shape ${sm.width}x${sm.height} (${(sm.width / sm.height).toFixed(4)}), colour ${cm.width}x${cm.height} (${(cm.width / cm.height).toFixed(4)})`);

  const alpha = await sharp(shape).resize(W, H, { fit: 'fill', kernel: 'lanczos3' }).ensureAlpha().extractChannel(3).raw().toBuffer();
  const colour = await sharp(colourTrim).resize(W, H, { fit: 'fill', kernel: 'cubic' }).ensureAlpha().raw().toBuffer();

  // How much the two silhouettes agree, and the colour of the old file where the new shape is solid.
  let both = 0;
  let either = 0;
  for (let i = 0; i < W * H; i++) {
    const a = alpha[i] > 127;
    const b = colour[i * 4 + 3] > 127;
    if (a && b) both++;
    if (a || b) either++;
  }
  const iou = both / either;
  console.log(`silhouettes agree on ${(iou * 100).toFixed(2)}% of their area`);
  // They differ by a hairline along the edges (the small file's soft edge) and by the fold, see below.
  if (iou < 0.955) throw new Error('the two files are not the same drawing closely enough; nothing written');

  // The fold at the bottom left is the one place the two drawings differ: the
  // one-colour mark cuts a notch and a see-through band there, the full-colour mark paints both.
  // Inside that box the full-colour file keeps its own shape.
  const fold = { x0: 0, x1: Math.round(W * 0.34), y0: Math.round(H * 0.66), y1: Math.round(H * 0.84) };
  for (let y = fold.y0; y < fold.y1; y++) {
    for (let x = fold.x0; x < fold.x1; x++) {
      const i = y * W + x;
      alpha[i] = Math.max(alpha[i], colour[i * 4 + 3]);
    }
  }

  // Colours bleed to transparent black at the old file's soft edge. Fill those
  // pixels from the nearest solid colour, so the new, tighter edge has no dark fringe.
  const rgb = Buffer.alloc(W * H * 3);
  const solid = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) {
    if (colour[i * 4 + 3] >= 250) {
      solid[i] = 1;
      rgb[i * 3] = colour[i * 4];
      rgb[i * 3 + 1] = colour[i * 4 + 1];
      rgb[i * 3 + 2] = colour[i * 4 + 2];
    }
  }
  for (let pass = 0; pass < 24; pass++) {
    const next = [];
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        if (solid[i]) continue;
        let r = 0, g = 0, b = 0, n = 0;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
          const xx = x + dx;
          const yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
          const j = yy * W + xx;
          if (!solid[j]) continue;
          r += rgb[j * 3];
          g += rgb[j * 3 + 1];
          b += rgb[j * 3 + 2];
          n++;
        }
        if (n) next.push([i, Math.round(r / n), Math.round(g / n), Math.round(b / n)]);
      }
    }
    if (!next.length) break;
    for (const [i, r, g, b] of next) {
      solid[i] = 1;
      rgb[i * 3] = r;
      rgb[i * 3 + 1] = g;
      rgb[i * 3 + 2] = b;
    }
  }

  const out = Buffer.alloc(W * H * 4);
  for (let i = 0; i < W * H; i++) {
    out[i * 4] = rgb[i * 3];
    out[i * 4 + 1] = rgb[i * 3 + 1];
    out[i * 4 + 2] = rgb[i * 3 + 2];
    out[i * 4 + 3] = solid[i] ? alpha[i] : 0;
  }
  await sharp(out, { raw: { width: W, height: H, channels: 4 } }).webp({ quality: 96, alphaQuality: 100, effort: 6 }).toFile(OUT);
  const done = await sharp(OUT).metadata();
  console.log(`written ${path.relative(path.resolve(__dirname, '..'), OUT)} ${done.width}x${done.height}, ${Math.round(require('fs').statSync(OUT).size / 1024)} KB`);
})().catch((err) => {
  console.error('FALLO', err.message);
  process.exit(1);
});
