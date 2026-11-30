// Third pass: promotes the candidates picked by eye into the client folders,
// and for the four sites still missing a logo it dumps every image on the page
// so the file can be found by hand.
//
// Run: node scripts/fetch-client-logos-3.js
const fs = require('fs');
const path = require('path');
const { chromium } = require('../../../../Designs/carousel-guest-communications/node_modules/playwright');

const BASE = path.resolve(__dirname, '../../../Logos clientes/03 de las webs');
const CAND = path.join(BASE, '_candidatos');

// client, business type, candidate file, note
const PICKS = [
  ['boujee-lodge', 'STR', 'boujee-lodge/03-BL-rev-4-_Monogram-logo-version-3-copy-3.jpg', 'logo oscuro sobre blanco'],
  ['clover-vacation-homes', 'STR', 'clover-vacation-homes/01-width_200_dpr_2_format_avif.png', 'logo a color'],
  ['knight-and-reign', 'STR', 'knight-and-reign/03-logo-white-bg-768x487.png', 'logo a color, 768 px'],
  ['noviq', 'STR', 'noviq/01-Cropped_edited.png', 'logo a color'],
  ['the-cohost-company', 'STR', 'the-cohost-company/13-cohost-logo-dark.png', 'version oscura'],
  ['mama-bettys', 'Food y Restaurant', 'mama-bettys/01-logo-white.svg', 'SVG en blanco, se puede recolorear'],
  ['stay-coastal', 'STR', 'stay-coastal/03-69290a22478cabdb1fc597c4.png', 'solo existe la version blanca'],
  ['the-wander-stay', 'STR', 'the-wander-stay/03-120246-logoUrl-NZgpwjxKXKAtv84WwSbJkZFnZ.webp', 'solo existe la version blanca'],
];

// sites whose logo is still missing: dump everything the page loads
const SWEEP = [
  ['savvy-realty', 'https://www.savvy.realty/'],
  ['turned', 'https://tryturned.com/'],
  ['sfa-coaching', 'https://sfa-coaching.com/'],
  ['the-boathouse', 'https://www.theboathouse.com/'],
];

function promote() {
  const done = [];
  for (const [name, type, rel, note] of PICKS) {
    const src = path.join(CAND, rel);
    if (!fs.existsSync(src)) {
      done.push(`${name}: NO ESTA el candidato ${rel}`);
      continue;
    }
    const dir = path.join(BASE, type);
    fs.mkdirSync(dir, { recursive: true });
    // drop whatever the first pass left for this client
    for (const f of fs.readdirSync(dir)) {
      if (f.replace(/\.[^.]+$/, '') === name) fs.unlinkSync(path.join(dir, f));
    }
    const ext = path.extname(rel);
    fs.copyFileSync(src, path.join(dir, `${name}${ext}`));
    done.push(`${name}${ext} -> ${type} (${note})`);
  }
  return done;
}

async function sweep(context, [name, url]) {
  const dir = path.join(CAND, `${name}-todo`);
  fs.mkdirSync(dir, { recursive: true });
  const page = await context.newPage();
  const saved = new Set();
  let i = 0;
  // catch every image the page requests, whatever the markup looks like
  page.on('response', async (res) => {
    try {
      const type = res.headers()['content-type'] || '';
      if (!/^image\//.test(type)) return;
      const u = res.url();
      if (saved.has(u) || /gif$/i.test(u)) return;
      const buf = await res.body();
      if (buf.length < 800 || buf.length > 3_000_000) return;
      saved.add(u);
      i += 1;
      const base = (u.split('/').pop() || 'img').split('?')[0].slice(0, 44).replace(/[^\w.-]/g, '_');
      const ext = path.extname(base) || (/svg/.test(type) ? '.svg' : /png/.test(type) ? '.png' : /webp/.test(type) ? '.webp' : '.jpg');
      fs.writeFileSync(path.join(dir, `${String(i).padStart(2, '0')}-${base}${path.extname(base) ? '' : ext}`), buf);
    } catch {}
  });
  try {
    await page.goto(url, { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForTimeout(2500);
    // any inline svg in the top of the page
    const svgs = await page.evaluate(() => {
      const out = [];
      document.querySelectorAll('svg').forEach((s) => {
        const r = s.getBoundingClientRect();
        if (r.width < 30 || r.height < 15 || r.top > 900) return;
        if (s.outerHTML.length > 300000) return;
        out.push({ markup: s.outerHTML, w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top) });
      });
      return out.slice(0, 10);
    });
    svgs.forEach((s, n) => {
      let m = s.markup;
      if (!/xmlns=/.test(m)) m = m.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
      fs.writeFileSync(path.join(dir, `svg-${String(n + 1).padStart(2, '0')}-${s.w}x${s.h}-top${s.top}.svg`), m, 'utf8');
    });
    // and a plain screenshot of the header band, as a last resort
    await page.screenshot({ path: path.join(dir, 'zz-encabezado.png'), clip: { x: 0, y: 0, width: 1600, height: 220 } });
    console.log(`${name}: ${fs.readdirSync(dir).length} archivos`);
  } catch (err) {
    console.log(`${name}: FALLO ${err.message.split('\n')[0]}`);
  }
  await page.close();
}

(async () => {
  promote().forEach((l) => console.log(l));
  console.log('');
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: 1600, height: 1000 },
    deviceScaleFactor: 2,
    userAgent:
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/127.0.0.0 Safari/537.36',
  });
  for (const site of SWEEP) await sweep(context, site);
  await browser.close();
})();
