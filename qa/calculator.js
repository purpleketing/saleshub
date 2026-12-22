// Rate calculator checks: the three directions, edits, odd input, and
// screenshots at desktop and phone width.
//   node qa/calculator.js qa/calculator        (QA_BASE_URL to test another port)
require('dotenv').config();
const fs = require('fs');
const crypto = require('crypto');
const path = require('path');
const { chromium } = require('../../../../Designs/carousel-guest-communications/node_modules/playwright');
const { cert, initializeApp } = require('firebase-admin/app');
const { getFirestore, Timestamp } = require('firebase-admin/firestore');

const BASE = process.env.QA_BASE_URL || 'http://localhost:3000';
const OUT = process.argv[2] || 'qa/calculator';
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
  if (!user) throw new Error('no seed admin in Firestore');
  const sessionToken = crypto.randomUUID();
  const session = await db.collection('sessions').add({
    sessionToken,
    userId: user.id,
    expires: Timestamp.fromDate(new Date(Date.now() + 30 * 60 * 1000)),
  });

  let failed = 0;
  const browser = await chromium.launch();
  try {
    for (const [name, width, height] of [['desktop', 1440, 900], ['phone', 400, 860]]) {
      const context = await browser.newContext({ viewport: { width, height } });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
      const check = (label, got, want) => {
        const ok = JSON.stringify(got) === JSON.stringify(want);
        if (!ok) failed++;
        console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${label}${ok ? '' : `  got ${JSON.stringify(got)}, wanted ${JSON.stringify(want)}`}`);
      };

      if (name === 'desktop') {
        await page.goto(`${BASE}/calculadora`);
        check('signed out goes to login', new URL(page.url()).pathname, '/login');
      }
      await context.addCookies([
        { name: 'authjs.session-token', value: sessionToken, domain: 'localhost', path: '/', httpOnly: true, sameSite: 'Lax' },
      ]);
      await page.goto(`${BASE}/clientes`, { waitUntil: 'networkidle' });
      await page.getByRole('link', { name: 'Calculator' }).click();
      await page.waitForURL('**/calculadora');
      const f = { h: page.getByLabel('Monthly hours'), a: page.getByLabel('Monthly amount'), r: page.getByLabel('Hourly rate') };
      const title = page.getByRole('heading', { name: 'Calculator' });
      const type = async (field, text) => { await field.click(); await page.keyboard.press('Control+A'); await page.keyboard.type(text); };
      const read = async () => { await title.click(); return [await f.h.inputValue(), await f.a.inputValue(), await f.r.inputValue()]; };
      const clear = () => page.getByRole('button', { name: 'Clear' }).click();
      const tags = () => page.getByText('Calculated', { exact: true }).count();

      await page.screenshot({ path: path.join(OUT, `${name}-empty.png`) });
      await type(f.h, '165');
      check('one field gives no result', [await read(), await tags()], [['165', '', ''], 0]);
      await type(f.a, '2000');
      check('165 h and $2,000 give the rate', [await read(), await tags()], [['165', '2,000.00', '12.12'], 1]);
      await page.screenshot({ path: path.join(OUT, `${name}-rate.png`) });
      await type(f.a, '2500');
      check('editing the amount updates the rate', await read(), ['165', '2,500.00', '15.15']);

      // deleting the result with Backspace and leaving brings it back, with the other two intact
      await f.r.click(); await page.keyboard.press('End');
      for (let i = 0; i < 5; i++) await page.keyboard.press('Backspace');
      check('the result can be emptied while typing', await f.r.inputValue(), '');
      check('leaving it empty brings it back', await read(), ['165', '2,500.00', '15.15']);
      await type(f.r, '12.5');
      check('typing over the result recalculates the oldest', await read(), ['200', '2,500.00', '12.50']);

      await clear();
      check('Clear empties everything', [await read(), await tags()], [['', '', ''], 0]);
      await type(f.h, '165'); await type(f.r, '12');
      check('hours and rate give the amount', await read(), ['165', '1,980.00', '12.00']);
      await clear();
      await type(f.a, '$2,000'); await type(f.r, '12');
      check('amount and rate give the hours', await read(), ['166.67', '2,000.00', '12.00']);

      await clear();
      await type(f.h, '165'); await type(f.a, '2000'); await type(f.a, ''); await f.a.press('Backspace'); await type(f.r, '13');
      check('emptying the amount keeps the hours', await read(), ['165', '2,145.00', '13.00']);
      await clear();
      await type(f.h, '0'); await type(f.a, '2000');
      check('zero gives no result', await read(), ['0', '2,000.00', '']);
      await clear();
      await type(f.h, '160'); await type(f.r, '12,5');
      check('decimal comma', await read(), ['160', '2,000.00', '12.50']);
      await clear();
      await type(f.h, 'abc-'); await type(f.r, '1.2.3');
      check('letters and broken numbers give no result', [(await read())[1], await tags()], ['', 0]);

      check('no sideways scroll', await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 0);
      check('no page errors', errors, []);
      await context.close();
    }
  } finally {
    await browser.close();
    await session.delete();
  }
  console.log(failed ? `${failed} FAILED` : 'All checks passed');
  process.exit(failed ? 1 : 0);
})().catch((err) => {
  console.error('FALLO', err.message);
  process.exit(1);
});
