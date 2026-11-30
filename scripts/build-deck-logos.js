// Builds the client logo set the deck uses.
//
// Sources, in order of preference: the logo downloaded from the client's own
// site ("Logos clientes/03 de las webs"), and the cutout from the deck's logo
// wall for the ones whose site had nothing usable.
//
// Every logo ends up on the same canvas, trimmed to its artwork and scaled by
// how much ink it actually has, so a wide wordmark and a square badge carry the
// same weight in the marquee. White artwork is recolored to ink, otherwise it
// would vanish on the white chip.
//
// Run: node scripts/build-deck-logos.js
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const WEB = path.resolve(__dirname, '../../../Logos clientes/03 de las webs');
const WALL = path.resolve(__dirname, '../../../Logos clientes/01 del muro del PPTX (24)');
const OUT = path.resolve(__dirname, '../public/deck/clients');

const BOX = { w: 520, h: 200, pad: 10 };
const INK = { r: 20, g: 5, b: 28 };

// The clients on the deck's wall, each pointing at the best file we have.
// `wall` means the site had no usable logo and the cutout is the fallback.
// Savvy STR Agents is out: its only artwork is white text on a cyan box that
// reads as an empty square (Tarek, 2026-09-12). Add it back when they send a
// usable file.
const LOGOS = [
  ['carrier-5-hospitality', 'Carrier 5 Hospitality', `${WEB}/Food y Restaurant/carrier-5-hospitality.svg`],
  ['mama-bettys', "Mama Betty's", `${WEB}/Food y Restaurant/mama-bettys.svg`],
  ['the-mexi-boys', 'The Mexi-Boys', `${WEB}/Food y Restaurant/the-mexi-boys.webp`],
  ['sweet-treets', 'Sweet Treets', `${WEB}/Food y Restaurant/sweet-treets.png`],
  ['fit-empire', 'Fit Empire', `${WEB}/Coaching/fit-empire.png`],
  ['the-cohost-company', 'The Cohost Company', `${WEB}/STR/the-cohost-company.png`],
  ['true-north', 'True North Property Management', `${WEB}/STR/true-north-property.png`],
  ['stay-conmigo', 'Stay Conmigo', `${WEB}/STR/stay-conmigo.png`],
  ['noviq', 'NOVIQ', `${WEB}/STR/noviq.png`],
  ['skyrun', 'SkyRun', `${WEB}/STR/skyrun.svg`],
  ['joseph-ellen', 'Joseph Ellen', `${WEB}/STR/joseph-ellen.webp`],
  ['rosy-stays', 'Rosy Stays', `${WEB}/STR/rosy-stays.png`],
  ['for-the-love-of-upstate', 'For the Love of Upstate', `${WEB}/STR/for-the-love-of-upstate.png`],
  ['hostd-homes', "Host'd Homes", `${WEB}/STR/hostd-homes.png`],
  ['boujee-lodge', 'Boujee Lodge', `${WEB}/STR/boujee-lodge.jpg`],
  ['clover-vacation-homes', 'Clover Vacation Homes', `${WEB}/STR/clover-vacation-homes.png`],
  ['the-wander-stay', 'The Wander Stay', `${WEB}/STR/the-wander-stay.webp`],
  ['knight-reign', 'Knight & Reign', `${WEB}/STR/knight-and-reign.png`],
  ['stay-coastal', 'Stay Coastal', `${WALL}/stay-coastal.png`],
  ['reso-hospitality', 'Reso Hospitality', `${WALL}/reso-hospitality.png`],
  ['sfa-coaching', 'SFA Coaching', `${WALL}/sfa-coaching.png`],
  ['turned', 'Turned', `${WALL}/turned.png`],
  ['bird', 'Holding it All', `${WALL}/bird.png`],
];

/** Alpha-aware bounding box of the artwork, ignoring white or transparent edges. */
function inkBox(data, info) {
  const { width: w, height: h, channels: c } = info;
  let x1 = w, y1 = h, x2 = -1, y2 = -1, ink = 0, sum = 0, opaque = 0, clear = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * c;
      const a = c === 4 ? data[i + 3] : 255;
      if (a < 24) { clear += 1; continue; }
      opaque += 1;
      const lum = (data[i] + data[i + 1] + data[i + 2]) / 3;
      // JPEG noise leaves faint speckles around a logo, so the threshold for
      // flat images has to be well clear of white.
      const isInk = c === 4 ? a > 60 : lum < 232;
      if (!isInk) continue;
      ink += 1;
      sum += lum;
      if (x < x1) x1 = x;
      if (x > x2) x2 = x;
      if (y < y1) y1 = y;
      if (y > y2) y2 = y;
    }
  }
  return { x1, y1, x2, y2, ink, avgLum: ink ? sum / ink : 255, clearRatio: clear / (w * h), opaque };
}

/**
 * Clears the white background of a flattened logo by flooding in from the
 * edges, so the artwork can be measured and centred properly. White that sits
 * inside the mark, like the sky in the Cohost triangle or the text on a dark
 * badge, is left alone because the flood never reaches it.
 */
function stripBackground(data, w, h) {
  const near = (i) => (data[i] + data[i + 1] + data[i + 2]) / 3 > 242;
  const stack = [];
  const seen = new Uint8Array(w * h);
  const push = (x, y) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const p = y * w + x;
    if (seen[p]) return;
    seen[p] = 1;
    stack.push(p);
  };
  for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
  for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
  let cleared = 0;
  while (stack.length) {
    const p = stack.pop();
    const i = p * 4;
    if (!near(i)) continue; // reached the artwork, stop on this branch
    data[i + 3] = 0;
    cleared += 1;
    const x = p % w;
    const y = (p - x) / w;
    push(x + 1, y); push(x - 1, y); push(x, y + 1); push(x, y - 1);
  }
  return cleared;
}

/** Repaints white artwork in the brand ink, keeping the original alpha. */
async function recolor(buf) {
  const { data, info } = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const out = Buffer.alloc(data.length);
  for (let i = 0; i < data.length; i += 4) {
    out[i] = INK.r;
    out[i + 1] = INK.g;
    out[i + 2] = INK.b;
    out[i + 3] = data[i + 3];
  }
  return sharp(out, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toBuffer();
}

async function load(file) {
  // SVGs render at a generous density so the trim has real pixels to measure.
  const raw = await sharp(file, { density: 400 })
    .ensureAlpha()
    .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { data, info } = raw;
  // How much of the file is already transparent tells the two families apart:
  // artwork on transparency, or artwork flattened onto a white rectangle.
  let clear = 0;
  for (let i = 3; i < data.length; i += 4) if (data[i] < 24) clear += 1;
  const clearRatio = clear / (info.width * info.height);
  if (clearRatio < 0.05) stripBackground(data, info.width, info.height);
  const big = await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toBuffer();
  // The box is measured on a slightly blurred copy so compression speckles do
  // not stretch it, then applied to the sharp original.
  const probe = await sharp(big).blur(1.2).raw().toBuffer({ resolveWithObject: true });
  const box = inkBox(probe.data, probe.info);
  if (box.x2 < 0) throw new Error('la imagen esta vacia');
  let trimmed = await sharp(big)
    .extract({ left: box.x1, top: box.y1, width: box.x2 - box.x1 + 1, height: box.y2 - box.y1 + 1 })
    .png()
    .toBuffer();
  // white on transparent would disappear on the white chip
  const white = clearRatio > 0.12 && box.avgLum > 225;
  if (white) trimmed = await recolor(trimmed);
  return { buf: trimmed, white };
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  for (const f of fs.readdirSync(OUT)) fs.unlinkSync(path.join(OUT, f));

  const inner = { w: BOX.w - BOX.pad * 2, h: BOX.h - BOX.pad * 2 };
  const staged = [];
  for (const [name, label, file] of LOGOS) {
    if (!fs.existsSync(file)) {
      console.log(`  ${name}: NO EXISTE ${file}`);
      continue;
    }
    const { buf, white } = await load(file);
    // first fit, to measure how much ink each logo really has at the same size
    const fitted = await sharp(buf).resize(inner.w, inner.h, { fit: 'inside', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
    const raw = await sharp(fitted).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const box = inkBox(raw.data, raw.info);
    staged.push({ name, label, buf, white, ink: box.ink, source: file.includes('01 del muro') ? 'muro' : 'web' });
  }

  const median = [...staged].sort((a, b) => a.ink - b.ink)[Math.floor(staged.length / 2)].ink;
  const manifest = [];
  for (const s of staged) {
    // sparse marks grow a little, heavy blocks shrink a little
    const k = Math.min(1.3, Math.max(0.78, Math.sqrt(median / s.ink)));
    // growing a sparse mark may eat into the padding, never past the canvas
    const canvas = await sharp(s.buf)
      .resize(Math.min(BOX.w, Math.round(inner.w * k)), Math.min(BOX.h, Math.round(inner.h * k)), {
        fit: 'inside',
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      })
      .toBuffer();
    const out = await sharp({ create: { width: BOX.w, height: BOX.h, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
      .composite([{ input: canvas, gravity: 'center' }])
      .png({ compressionLevel: 9 })
      .toBuffer();
    fs.writeFileSync(path.join(OUT, `${s.name}.png`), out);
    manifest.push({ name: s.name, label: s.label, src: `/deck/clients/${s.name}.png`, width: BOX.w, height: BOX.h });
    console.log(`  ${s.name.padEnd(26)} ${s.source.padEnd(4)} escala ${k.toFixed(2)}${s.white ? '  (blanco recoloreado)' : ''}`);
  }
  fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2));
  console.log(`\n${manifest.length} logos en ${OUT}`);
})();
