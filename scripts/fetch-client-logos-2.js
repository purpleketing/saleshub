// Second pass for the sites the first run got wrong: it collects every logo
// candidate on the page (header, footer, anything whose name says logo, plus
// the social preview image) and drops them all in _candidatos/<client>/ so the
// right one can be picked by eye.
//
// Run: node scripts/fetch-client-logos-2.js
const fs = require('fs');
const path = require('path');
const { chromium } = require('../../../../Designs/carousel-guest-communications/node_modules/playwright');

const OUT = path.resolve(__dirname, '../../../Logos clientes/03 de las webs/_candidatos');

const SITES = [
  ['savvy-realty', 'https://www.savvy.realty/'],
  ['sfa-coaching', 'https://sfa-coaching.com/'],
  ['holding-it-all', 'https://holdingitallanddroppinghalf.substack.com/'],
  ['the-boathouse', 'https://www.theboathouse.com/'],
  ['noviq', 'https://www.noviq.com/'],
  ['clover-vacation-homes', 'https://www.clovervacationhomes.com/'],
  ['knight-and-reign', 'https://knightandreign.com/about/'],
  // these came back white on transparent, worth looking for a dark version
  ['mama-bettys', 'https://ilovemamabettys.com/'],
  ['turned', 'https://tryturned.com/'],
  ['boujee-lodge', 'https://www.boujeelodge.com/'],
  ['stay-coastal', 'https://staycoastalfl.com/home'],
  ['the-cohost-company', 'https://thecohostcompany.com/'],
  ['the-wander-stay', 'https://booknow.thewanderstay.com/'],
];

function collect() {
  const out = [];
  const seen = new Set();
  const add = (o) => {
    const key = o.url || o.markup?.slice(0, 200);
    if (!key || seen.has(key)) return;
    seen.add(key);
    out.push(o);
  };
  const looksLikeLogo = /logo|brand|wordmark|site-?title|header|navbar/i;

  document.querySelectorAll('img').forEach((img) => {
    const src = img.currentSrc || img.src;
    if (!src) return;
    const r = img.getBoundingClientRect();
    const hay = [img.alt, img.className, img.id, src].join(' ');
    const inHeader = !!img.closest('header, nav, footer, [role=banner], .header, .footer, .navbar');
    if (!looksLikeLogo.test(hay) && !inHeader) return;
    if (r.width < 20 && r.height < 20) return;
    add({ kind: 'img', url: src, w: Math.round(r.width), h: Math.round(r.height), natural: `${img.naturalWidth}x${img.naturalHeight}`, where: inHeader ? 'header/footer' : 'nombre' });
    if (img.srcset) {
      img.srcset.split(',').map((s) => s.trim().split(/\s+/)[0]).forEach((u) => {
        if (u) add({ kind: 'img', url: new URL(u, location.href).href, w: 0, h: 0, natural: 'srcset', where: 'srcset' });
      });
    }
  });

  document.querySelectorAll('svg').forEach((svg) => {
    const r = svg.getBoundingClientRect();
    if (r.width < 28 || r.height < 14) return;
    const hay = [svg.className?.baseVal, svg.id, svg.getAttribute('aria-label'), svg.parentElement?.className?.baseVal ?? svg.parentElement?.className].join(' ');
    const inHeader = !!svg.closest('header, nav, footer, [role=banner], .header, .footer, .navbar');
    if (!looksLikeLogo.test(hay || '') && !inHeader) return;
    const markup = svg.outerHTML;
    if (markup.length > 400000) return;
    add({ kind: 'svg', markup, w: Math.round(r.width), h: Math.round(r.height), natural: 'inline', where: inHeader ? 'header/footer' : 'nombre' });
  });

  document.querySelectorAll('a, div, span, h1, header').forEach((el) => {
    const bg = getComputedStyle(el).backgroundImage;
    const m = bg && bg.match(/url\(["']?(.*?)["']?\)/);
    if (!m) return;
    const r = el.getBoundingClientRect();
    if (r.width < 28 || r.height < 14) return;
    const hay = [el.className, el.id, m[1]].join(' ');
    if (!looksLikeLogo.test(hay)) return;
    add({ kind: 'img', url: new URL(m[1], location.href).href, w: Math.round(r.width), h: Math.round(r.height), natural: 'css', where: 'fondo css' });
  });

  const og = document.querySelector('meta[property="og:image"]')?.content;
  if (og) add({ kind: 'img', url: new URL(og, location.href).href, w: 0, h: 0, natural: 'og:image', where: 'og:image' });
  document.querySelectorAll('link[rel*="icon"]').forEach((l) => {
    if (l.href) add({ kind: 'img', url: l.href, w: 0, h: 0, natural: l.getAttribute('sizes') || 'icon', where: 'favicon' });
  });

  return out.slice(0, 14);
}

const extFor = (url, type) => {
  if (/svg/i.test(type) || /\.svg(\?|$)/i.test(url)) return '.svg';
  if (/png/i.test(type) || /\.png(\?|$)/i.test(url)) return '.png';
  if (/webp/i.test(type) || /\.webp(\?|$)/i.test(url)) return '.webp';
  if (/jpe?g/i.test(type) || /\.jpe?g(\?|$)/i.test(url)) return '.jpg';
  if (/x-icon|vnd\.microsoft\.icon/i.test(type) || /\.ico(\?|$)/i.test(url)) return '.ico';
  if (/avif/i.test(type)) return '.avif';
  return '.bin';
};

async function run(context, [name, url], log) {
  const dir = path.join(OUT, name);
  fs.mkdirSync(dir, { recursive: true });
  const page = await context.newPage();
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
    await page.waitForTimeout(3500);
    const cands = await page.evaluate(collect);
    let i = 0;
    for (const c of cands) {
      i += 1;
      const tag = String(i).padStart(2, '0');
      try {
        if (c.kind === 'svg') {
          let markup = c.markup;
          if (!/xmlns=/.test(markup)) markup = markup.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
          fs.writeFileSync(path.join(dir, `${tag}-inline.svg`), markup, 'utf8');
        } else if (c.url.startsWith('data:')) {
          const m = c.url.match(/^data:([^;,]+)(;base64)?,(.*)$/s);
          if (!m) continue;
          const buf = m[2] ? Buffer.from(m[3], 'base64') : Buffer.from(decodeURIComponent(m[3]), 'utf8');
          fs.writeFileSync(path.join(dir, `${tag}-datauri${extFor('', m[1])}`), buf);
        } else {
          const r = await context.request.get(c.url, { timeout: 25000 });
          if (!r.ok()) continue;
          const buf = await r.body();
          if (buf.length < 300) continue;
          const base = (c.url.split('/').pop() || 'file').split('?')[0].slice(0, 40).replace(/[^\w.-]/g, '_');
          fs.writeFileSync(path.join(dir, `${tag}-${base}${path.extname(base) ? '' : extFor(c.url, r.headers()['content-type'] || '')}`), buf);
        }
      } catch {}
    }
    log.push(`${name}: ${fs.readdirSync(dir).length} candidatos (${cands.length} detectados)`);
  } catch (err) {
    log.push(`${name}: FALLO ${err.message.split('\n')[0]}`);
  }
  await page.close();
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: 1600, height: 1000 },
    deviceScaleFactor: 2,
    userAgent:
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/127.0.0.0 Safari/537.36',
  });
  const log = [];
  const queue = [...SITES];
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      while (queue.length) {
        const site = queue.shift();
        if (site) await run(context, site, log);
      }
    }),
  );
  await browser.close();
  log.sort().forEach((l) => console.log(l));
})();
