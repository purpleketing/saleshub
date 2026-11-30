// Pitch QA: walks the one-page deck section by section, screenshots each one,
// plus the presenter notes, the blackout and the phone layout, then builds a
// contact sheet.
//
// The pitch is behind auth, so this creates a throwaway session for the first
// seed admin, drops it in a cookie and deletes it at the end.
require('dotenv').config();
const fs = require('fs');
const crypto = require('crypto');
const path = require('path');
const { chromium } = require('../../../../Designs/carousel-guest-communications/node_modules/playwright');
const sharp = require('sharp');
const { cert, initializeApp } = require('firebase-admin/app');
const { getFirestore, Timestamp } = require('firebase-admin/firestore');

const BASE = process.env.QA_BASE_URL || 'http://localhost:3000';
const OUT = process.argv[2] || 'qa/pitch';
// QA_PATH=/presentar/borrador walks the draft deck instead of the live demo.
const PITCH_PATH = process.env.QA_PATH || '/presentar/demo';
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
  console.log(`sesion temporal para ${EMAIL}`);

  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
  await context.addCookies([
    { name: 'authjs.session-token', value: sessionToken, domain: 'localhost', path: '/', httpOnly: true, sameSite: 'Lax' },
  ]);
  const page = await context.newPage();

  await page.goto(`${BASE}${PITCH_PATH}`, { waitUntil: 'networkidle' });
  if (page.url().includes('/login')) throw new Error('la sesion no fue aceptada, quedo en /login');
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1200);

  const sections = await page.evaluate(() =>
    Array.from(document.querySelectorAll('.sec')).map((el) => el.id));
  console.log('secciones:', sections.length, sections.join(', '));

  const shots = [];
  for (let i = 0; i < sections.length; i++) {
    const id = sections[i];
    const n = String(i + 1).padStart(2, '0');
    await page.evaluate((sid) => {
      document.getElementById(sid).scrollIntoView({ behavior: 'auto', block: 'start' });
    }, id);
    await page.waitForTimeout(2600); // reveal, counters and the logo strip
    const file = path.join(OUT, `${n}-${id}.png`);
    await page.screenshot({ path: file });
    shots.push(file);
    const active = await page.evaluate(() => document.querySelector('.nav__item--active')?.textContent?.trim());
    const tall = await page.evaluate((sid) => {
      const el = document.getElementById(sid);
      return { h: Math.round(el.getBoundingClientRect().height), overflow: el.scrollHeight > el.clientHeight };
    }, id);
    console.log(`${n} ${id.padEnd(20)} nav="${active}" alto=${tall.h}${tall.overflow ? ' DESBORDA' : ''}`);
  }

  // Presenter tools.
  await page.keyboard.press('p');
  await page.waitForTimeout(700);
  await page.screenshot({ path: path.join(OUT, 'chrome-notes.png') });
  await page.keyboard.press('p');
  await page.keyboard.press('b');
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(OUT, 'chrome-blackout.png') });
  await page.keyboard.press('b');

  // The draft only: the menu folds behind its arrow, and Full screen fills the window with the menu folded.
  if (await page.locator('.nav-toggle').count()) {
    const width = () => page.evaluate(() => Math.round(document.querySelector('.nav').getBoundingClientRect().width));
    const open = await width();
    await page.click('.nav-toggle');
    await page.waitForTimeout(600);
    const closed = await width();
    await page.screenshot({ path: path.join(OUT, 'chrome-nav-closed.png') });
    await page.click('.nav-toggle');
    await page.waitForTimeout(600);
    console.log(`menu: abierto ${open} px, plegado ${closed} px, reabierto ${await width()} px`);
    await page.getByRole('button', { name: 'Full screen' }).click();
    await page.waitForTimeout(800);
    const fs = await page.evaluate(() => ({ present: document.querySelector('.pitch').classList.contains('pitch--present'), nav: Math.round(document.querySelector('.nav').getBoundingClientRect().width), stage: Math.round(document.querySelector('.stage').getBoundingClientRect().width), win: window.innerWidth, api: !!document.fullscreenElement }));
    console.log('full screen:', JSON.stringify(fs));
    await page.screenshot({ path: path.join(OUT, 'chrome-fullscreen.png') });
    await page.keyboard.press('f');
    await page.waitForTimeout(600);
    console.log('salir con F -> present:', await page.evaluate(() => document.querySelector('.pitch').classList.contains('pitch--present')));
  }

  // Nav jump with the number keys.
  await page.keyboard.press('5');
  await page.waitForTimeout(1200);
  console.log('tecla 5 ->', await page.evaluate(() => document.querySelector('.nav__item--active')?.textContent?.trim()));

  // Phone layout.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(900);
  for (const id of ['start', 'clients']) {
    await page.evaluate((sid) => document.getElementById(sid)?.scrollIntoView({ block: 'start' }), id);
    await page.waitForTimeout(1200);
    await page.screenshot({ path: path.join(OUT, `phone-${id}.png`) });
  }

  // Contact sheet.
  const cols = 3;
  const tw = 560;
  const th = 315;
  const rows = Math.ceil(shots.length / cols);
  const tiles = await Promise.all(shots.map(async (f) => ({ input: await sharp(f).resize(tw, th).toBuffer() })));
  await sharp({ create: { width: cols * tw, height: rows * th, channels: 3, background: '#ffffff' } })
    .composite(tiles.map((t, i) => ({ ...t, left: (i % cols) * tw, top: Math.floor(i / cols) * th })))
    .png()
    .toFile(path.join(OUT, '_contact-sheet.png'));
  console.log('hoja de contacto lista');

  await browser.close();
  await session.delete();
  console.log('sesion temporal borrada');
  process.exit(0);
})().catch((err) => {
  console.error('FALLO', err.message);
  process.exit(1);
});
