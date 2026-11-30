// Pulls each client's logo straight from their website, at whatever size the
// site serves it, SVG when they have one. A real browser is used because most
// of these sites paint the header with JavaScript.
//
// Run: node scripts/fetch-client-logos.js
const fs = require('fs');
const path = require('path');
const { chromium } = require('../../../../Designs/carousel-guest-communications/node_modules/playwright');

const OUT = path.resolve(__dirname, '../../../Logos clientes/03 de las webs');
const SHOTS = path.join(OUT, '_capturas');
const CONCURRENCY = 4;

// name, business type, url. Some brands were listed under two types.
const SITES = [
  ['sweet-treets', 'Food y Restaurant', 'https://www.sweettreetsbakery.com/'],
  ['carrier-5-hospitality', 'Food y Restaurant', 'https://carrier5hospitality.com/'],
  ['mama-bettys', 'Food y Restaurant', 'https://ilovemamabettys.com/'],
  ['the-mexi-boys', 'Food y Restaurant', 'https://themexiboys.com/'],
  ['turned', 'Cleaning', 'https://tryturned.com/'],
  ['the-cohost-company', 'STR', 'https://thecohostcompany.com/'],
  ['true-north-property', 'STR', 'https://www.thetruenorthproperty.com/'],
  ['noviq', 'STR', 'https://www.noviq.com/'],
  ['stay-conmigo', 'STR', 'https://stayconmigo.com/'],
  ['the-boathouse', 'STR', 'https://www.theboathouse.com/'],
  ['skyrun', 'STR', 'https://skyrun.com/'],
  ['joseph-ellen', 'STR', 'https://josephellenproperties.com/'],
  ['savvy-realty', 'STR', 'https://www.savvy.realty/'],
  ['rosy-stays', 'STR', 'https://rosystays.com/'],
  ['for-the-love-of-upstate', 'STR', 'https://fortheloveofupstate.com/'],
  ['hostd-homes', 'STR', 'https://www.hostdhomes.com/'],
  ['boujee-lodge', 'STR', 'https://www.boujeelodge.com/'],
  ['stay-coastal', 'STR', 'https://staycoastalfl.com/home'],
  ['clover-vacation-homes', 'STR', 'https://www.clovervacationhomes.com/'],
  ['reso-hospitality', 'STR', 'https://resohospitality.com/'],
  ['the-wander-stay', 'STR', 'https://booknow.thewanderstay.com/'],
  ['knight-and-reign', 'STR', 'https://knightandreign.com/about/'],
  ['fit-empire', 'Coaching', 'https://dashafitempire.com/#media'],
  ['sfa-coaching', 'Coaching', 'https://sfa-coaching.com/'],
  ['holding-it-all', 'Coaching', 'https://holdingitallanddroppinghalf.substack.com/'],
];

/** Finds the header logo: an <img>, an inline <svg> or a CSS background. */
function findLogo() {
  const out = [];
  const seen = new Set();
  const wanted = /logo|brand|site-?title|header__|navbar-?brand|wordmark/i;

  const rate = (el, base) => {
    const r = el.getBoundingClientRect();
    if (r.width < 24 || r.height < 12) return null;
    if (r.width > 1400 || r.height > 700) return null;
    let score = base;
    const hay = [el.getAttribute('alt'), el.className?.baseVal ?? el.className, el.id, el.getAttribute('src'), el.getAttribute('aria-label'), el.closest('a')?.getAttribute('href'), el.closest('a')?.className?.baseVal ?? el.closest('a')?.className].join(' ');
    if (wanted.test(hay || '')) score += 60;
    if (el.closest('header, nav, [role=banner], .header, #header, .navbar, .site-header')) score += 40;
    if (r.top < 240) score += 30;
    if (r.top > 2000) score -= 60;
    // a link back to the home page is the classic logo wrapper
    const href = el.closest('a')?.getAttribute('href');
    if (href === '/' || href === '#' || (href && /^https?:\/\/[^/]+\/?$/.test(href))) score += 25;
    if (r.width > 40 && r.width < 520) score += 15;
    if (/icon|favicon|sprite|avatar|badge|payment|instagram|facebook|tiktok|yelp|tripadvisor|airbnb|vrbo/i.test(hay || '')) score -= 70;
    return { score, w: Math.round(r.width), h: Math.round(r.height) };
  };

  document.querySelectorAll('img').forEach((img) => {
    const src = img.currentSrc || img.src;
    if (!src || seen.has(src)) return;
    seen.add(src);
    const info = rate(img, /\.svg(\?|$)/i.test(src) ? 40 : 0);
    if (!info) return;
    // the biggest candidate in the srcset beats the rendered one
    let best = src;
    if (img.srcset) {
      const parsed = img.srcset.split(',').map((s) => s.trim().split(/\s+/)).map(([u, d]) => ({ u, n: parseFloat(d) || 1 }));
      parsed.sort((a, b) => b.n - a.n);
      if (parsed[0]?.u) best = new URL(parsed[0].u, location.href).href;
    }
    out.push({ kind: 'img', url: best, natural: `${img.naturalWidth}x${img.naturalHeight}`, ...info, sel: cssPath(img) });
  });

  document.querySelectorAll('svg').forEach((svg) => {
    const info = rate(svg, 45);
    if (!info) return;
    const markup = svg.outerHTML;
    if (markup.length > 400000) return;
    out.push({ kind: 'svg', markup, natural: 'inline', ...info, sel: cssPath(svg) });
  });

  document.querySelectorAll('a, div, span, h1').forEach((el) => {
    const bg = getComputedStyle(el).backgroundImage;
    if (!bg || bg === 'none') return;
    const m = bg.match(/url\(["']?(.*?)["']?\)/);
    if (!m || seen.has(m[1])) return;
    seen.add(m[1]);
    const info = rate(el, /\.svg(\?|$)/i.test(m[1]) ? 30 : 0);
    if (!info || info.score < 60) return;
    out.push({ kind: 'bg', url: new URL(m[1], location.href).href, natural: 'css', ...info, sel: cssPath(el) });
  });

  function cssPath(el) {
    const parts = [];
    let node = el;
    while (node && node.nodeType === 1 && parts.length < 4) {
      let part = node.tagName.toLowerCase();
      if (node.id) { parts.unshift(`${part}#${CSS.escape(node.id)}`); break; }
      const cls = (node.className?.baseVal ?? node.className ?? '').toString().trim().split(/\s+/).filter(Boolean)[0];
      if (cls) part += `.${CSS.escape(cls)}`;
      parts.unshift(part);
      node = node.parentElement;
    }
    return parts.join(' > ');
  }

  return out.sort((a, b) => b.score - a.score).slice(0, 6);
}

const extFor = (url, type) => {
  if (/svg/i.test(type) || /\.svg(\?|$)/i.test(url)) return '.svg';
  if (/png/i.test(type) || /\.png(\?|$)/i.test(url)) return '.png';
  if (/webp/i.test(type) || /\.webp(\?|$)/i.test(url)) return '.webp';
  if (/jpe?g/i.test(type) || /\.jpe?g(\?|$)/i.test(url)) return '.jpg';
  if (/avif/i.test(type)) return '.avif';
  return '.png';
};

async function grab(context, [name, type, url], report) {
  const dir = path.join(OUT, type);
  fs.mkdirSync(dir, { recursive: true });
  const page = await context.newPage();
  const line = { name, type, url, ok: false, detail: '' };
  try {
    const res = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
    if (res && res.status() >= 400) line.detail = `HTTP ${res.status()}`;
    await page.waitForTimeout(3500);
    const found = await page.evaluate(findLogo);
    if (found.length === 0) throw new Error('no se encontro ningun logo en la pagina');
    const best = found[0];

    if (best.kind === 'svg') {
      let markup = best.markup;
      if (!/xmlns=/.test(markup)) markup = markup.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
      fs.writeFileSync(path.join(dir, `${name}.svg`), markup, 'utf8');
      line.ok = true;
      line.detail = `SVG en linea, ${best.w}x${best.h} px en pantalla`;
    } else {
      const r = await context.request.get(best.url, { timeout: 30000 });
      if (!r.ok()) throw new Error(`no se pudo descargar (HTTP ${r.status()})`);
      const buf = await r.body();
      const ext = extFor(best.url, r.headers()['content-type'] || '');
      fs.writeFileSync(path.join(dir, `${name}${ext}`), buf);
      line.ok = true;
      line.detail = `${ext.slice(1).toUpperCase()} ${Math.round(buf.length / 1024)} KB, original ${best.natural}, en pantalla ${best.w}x${best.h}`;
      line.file = `${name}${ext}`;
    }

    // A transparent capture as a backup, useful when the file is a sprite.
    try {
      fs.mkdirSync(SHOTS, { recursive: true });
      const el = page.locator(best.sel).first();
      await el.screenshot({ path: path.join(SHOTS, `${name}.png`), omitBackground: true, timeout: 8000 });
    } catch {}
  } catch (err) {
    line.detail = line.detail ? `${line.detail}, ${err.message}` : err.message;
  }
  await page.close();
  report.push(line);
  console.log(`${line.ok ? 'OK  ' : 'FALLA'} ${name.padEnd(26)} ${line.detail}`);
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: 1600, height: 1000 },
    deviceScaleFactor: 3,
    userAgent:
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/127.0.0.0 Safari/537.36',
  });
  const report = [];
  const queue = [...SITES];
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      while (queue.length) {
        const site = queue.shift();
        if (site) await grab(context, site, report);
      }
    }),
  );
  await browser.close();

  report.sort((a, b) => a.type.localeCompare(b.type) || a.name.localeCompare(b.name));
  const ok = report.filter((r) => r.ok);
  let md = `# Logos bajados de las webs\n\nGenerado ${new Date().toISOString().slice(0, 10)}. ${ok.length} de ${report.length}.\n\n| Cliente | Tipo | Resultado | Sitio |\n|---|---|---|---|\n`;
  for (const r of report) md += `| ${r.name} | ${r.type} | ${r.ok ? r.detail : 'FALLO: ' + r.detail} | ${r.url} |\n`;
  fs.writeFileSync(path.join(OUT, '_reporte.md'), md, 'utf8');
  console.log(`\n${ok.length} de ${report.length} logos. Reporte en ${path.join(OUT, '_reporte.md')}`);
})();
