// Section screenshots at any window size, to judge the layout of each screen.
//
//   node qa/shots.js qa/<folder>
//
// QA_PATH   page to walk, default /presentar/borrador
// QA_W QA_H window size in CSS px, default 1920 x 945 (a maximised browser on a 1080p screen)
// QA_DSF    device scale factor, default 1 (0.8 with 2400 x 1181 gives the browser at 80% zoom)
// QA_NAV    "closed" folds the menu first
// QA_ONLY   comma separated section ids, to redo a few
//
// For each section it reports the height, whether anything overflows, and the
// free space left on each side of the content, so uneven margins show up as numbers.
require('dotenv').config();
const fs = require('fs');
const crypto = require('crypto');
const path = require('path');
const { chromium } = require('../../../../Designs/carousel-guest-communications/node_modules/playwright');
const sharp = require('sharp');
const { cert, initializeApp } = require('firebase-admin/app');
const { getFirestore, Timestamp } = require('firebase-admin/firestore');

const BASE = process.env.QA_BASE_URL || 'http://localhost:3000';
const OUT = process.argv[2] || 'qa/shots';
const PITCH_PATH = process.env.QA_PATH || '/presentar/borrador';
const W = Number(process.env.QA_W || 1920);
const H = Number(process.env.QA_H || 945);
const DSF = Number(process.env.QA_DSF || 1);
const ONLY = (process.env.QA_ONLY || '').split(',').map((s) => s.trim()).filter(Boolean);
const EMAIL = (process.env.SEED_ADMIN_EMAILS || '').split(',')[0].trim();

(async () => {
  fs.mkdirSync(OUT, { recursive: true });

  const app = initializeApp({
    credential: cert({
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
    }),
  }, 'qa');
  const db = getFirestore(app);
  const user = (await db.collection('users').where('email', '==', EMAIL).limit(1).get()).docs[0];
  if (!user) throw new Error(`no user in Firestore for ${EMAIL}`);
  const sessionToken = crypto.randomUUID();
  const session = await db.collection('sessions').add({
    sessionToken,
    userId: user.id,
    expires: Timestamp.fromDate(new Date(Date.now() + 30 * 60 * 1000)),
  });

  let failed = null;
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DSF });
    await context.addCookies([
      { name: 'authjs.session-token', value: sessionToken, domain: 'localhost', path: '/', httpOnly: true, sameSite: 'Lax' },
    ]);
    const page = await context.newPage();
    await page.goto(`${BASE}${PITCH_PATH}`, { waitUntil: 'networkidle' });
    if (page.url().includes('/login')) throw new Error('la sesion no fue aceptada, quedo en /login');
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(1200);

    if (process.env.QA_NAV === 'closed' && (await page.locator('.nav-toggle').count())) {
      await page.click('.nav-toggle');
      await page.waitForTimeout(700);
    }

    const all = await page.evaluate(() => Array.from(document.querySelectorAll('.sec')).map((el) => el.id));
    const sections = ONLY.length ? all.filter((id) => ONLY.includes(id)) : all;
    console.log(`${PITCH_PATH} a ${W} x ${H} (dsf ${DSF}), ${sections.length} secciones`);

    const shots = [];
    for (const id of sections) {
      const n = String(all.indexOf(id) + 1).padStart(2, '0');
      await page.evaluate((sid) => document.getElementById(sid).scrollIntoView({ behavior: 'auto', block: 'start' }), id);
      await page.waitForTimeout(2600); // reveal, counters and the logo strip
      const file = path.join(OUT, `${n}-${id}.png`);
      await page.screenshot({ path: file });
      shots.push(file);
      const m = await page.evaluate((sid) => {
        const sec = document.getElementById(sid);
        const s = sec.getBoundingClientRect();
        // The box that holds everything visible inside the section.
        let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
        for (const el of sec.querySelectorAll('h2, h3, p, img, svg, .card, .frame, .chip, .logo-chip, .rule, li')) {
          const q = el.getBoundingClientRect();
          if (!q.width || !q.height) continue;
          if (el.closest('.sr-only')) continue;
          l = Math.min(l, Math.max(q.left, s.left));
          t = Math.min(t, q.top);
          r = Math.max(r, Math.min(q.right, s.right));
          b = Math.max(b, q.bottom);
        }
        return {
          h: Math.round(s.height),
          win: window.innerHeight,
          overflow: sec.scrollHeight > sec.clientHeight + 1,
          left: Math.round(l - s.left),
          right: Math.round(s.right - r),
          top: Math.round(t - s.top),
          bottom: Math.round(s.bottom - b),
        };
      }, id);
      const fits = m.h <= m.win + 1 && !m.overflow;
      console.log(`${n} ${id.padEnd(32)} alto ${String(m.h).padStart(5)} ${fits ? 'entra  ' : 'NO ENTRA'}  aire izq ${m.left} der ${m.right} arriba ${m.top} abajo ${m.bottom}`);
    }

    const cols = 2;
    const tw = 960;
    const th = Math.round((tw * H) / W);
    const rows = Math.ceil(shots.length / cols);
    const tiles = await Promise.all(shots.map(async (f) => ({ input: await sharp(f).resize(tw, th).toBuffer() })));
    await sharp({ create: { width: cols * tw, height: rows * th, channels: 3, background: '#ffffff' } })
      .composite(tiles.map((tile, i) => ({ ...tile, left: (i % cols) * tw, top: Math.floor(i / cols) * th })))
      .png()
      .toFile(path.join(OUT, '_contact-sheet.png'));
  } catch (err) {
    failed = err;
  }
  await browser.close();
  await session.delete();
  if (failed) {
    console.error('FALLO', failed.message);
    process.exit(1);
  }
  process.exit(0);
})();
