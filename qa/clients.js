// Client hub QA: runs the acceptance test for the per-client numbers.
//
// 1. Creates a client through the form.
// 2. Opens its editor, sets the hourly rate to 12 and waits for the autosave.
// 3. Opens that client's pitch and checks it shows $12 while the demo pitch
//    still shows $9.
// 4. Screenshots every screen on the way.
//
// Uses a throwaway Firestore session for the first seed admin, like qa/pitch.js.
require('dotenv').config();
const fs = require('fs');
const crypto = require('crypto');
const path = require('path');
const { chromium } = require('../../../../Designs/carousel-guest-communications/node_modules/playwright');
const { cert, initializeApp } = require('firebase-admin/app');
const { getFirestore, Timestamp } = require('firebase-admin/firestore');

const BASE = process.env.QA_BASE_URL || 'http://localhost:3000';
const OUT = process.argv[2] || 'qa/clients';
const EMAIL = (process.env.SEED_ADMIN_EMAILS || '').split(',')[0].trim();
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  (' + detail + ')' : ''}`);
};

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

  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await context.addCookies([
    { name: 'authjs.session-token', value: sessionToken, domain: 'localhost', path: '/', httpOnly: true, sameSite: 'Lax' },
  ]);
  const page = await context.newPage();
  const shot = (name) => page.screenshot({ path: path.join(OUT, `${name}.png`), fullPage: true });
  const consoleErrors = [];
  page.on('pageerror', (err) => consoleErrors.push(err.message));
  page.on('console', (msg) => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });

  // 1. Dashboard and list
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await shot('01-dashboard');
  await page.goto(`${BASE}/clientes`, { waitUntil: 'networkidle' });
  await shot('02-clients-list');

  // 2. Create a client
  const name = `QA Rentals ${new Date().toISOString().slice(11, 19).replace(/:/g, '')}`;
  await page.goto(`${BASE}/clientes/nuevo`, { waitUntil: 'networkidle' });
  await shot('03-new-client');
  await page.fill('input[name=name]', name);
  await page.fill('input[name=companyName]', 'QA Rentals LLC');
  await page.fill('input[name=industry]', 'Short-term rentals');
  await page.fill('input[name=email]', 'owner@qarentals.test');
  await page.fill('input[name=website]', 'qarentals.test');
  await page.selectOption('select[name=status]', 'prospect');
  // "nuevo" is itself a segment, so wait for a real client id.
  await Promise.all([
    page.waitForURL((u) => /\/clientes\/(?!nuevo)[A-Za-z0-9]+$/.test(u.pathname), { timeout: 60000 }),
    // scoped to the client form: the header's Sign out is also a submit button
    page.click('form:has(input[name=name]) button[type=submit]'),
  ]);
  const clientUrl = page.url();
  const clientId = clientUrl.split('/').pop();
  check('client created and opened', /\/clientes\/(?!nuevo)[A-Za-z0-9]+$/.test(clientUrl), clientUrl);
  await page.waitForLoadState('networkidle');
  await shot('04-client-page');

  // 3. Add a note
  await page.fill('textarea[name=body]', 'First call went well. Wants one VA for guest messages, 40 hours.');
  await page.click('form:has(textarea[name=body]) button[type=submit]');
  // the action round-trips to Firestore and re-renders the list
  const noteShown = await page
    .locator('li', { hasText: 'First call went well' })
    .first()
    .waitFor({ timeout: 30000 })
    .then(() => true)
    .catch(() => false);
  check('note saved and listed', noteShown);
  await shot('05-client-with-note');

  // 4. Open the editor and change the hourly rate to 12
  const editHref = await page.locator('a[href*="/presentaciones/"][href$="/editar"]').first().getAttribute('href');
  check('presentation created with the client', Boolean(editHref), editHref || 'no editor link');
  const presentationId = editHref.split('/')[2];
  await page.goto(`${BASE}${editHref}`, { waitUntil: 'networkidle' });
  await shot('06-editor');
  const hourly = page.locator('input[type=number]').first();
  await hourly.fill('12');
  await page.waitForFunction(() => document.querySelector('[role=status]')?.textContent?.includes('Saved'), null, { timeout: 30000 });
  check('autosave reports Saved', true);
  await page.waitForTimeout(1500);
  await shot('07-editor-saved');

  // 5. The stored value is 12
  const stored = await db.collection('presentations').doc(presentationId).get();
  const storedHourly = stored.get('overrides')?.pricing?.str?.hourly;
  check('Firestore holds hourly = 12', storedHourly === 12, `stored ${storedHourly}`);

  // 6. Validation: below the minimum is rejected
  await hourly.fill('5');
  await page.waitForFunction(() => /never quotes below/.test(document.querySelector('[role=status]')?.textContent || ''), null, { timeout: 30000 });
  check('hourly below $9 is rejected', true);
  await hourly.fill('12');
  await page.waitForFunction(() => document.querySelector('[role=status]')?.textContent?.includes('Saved'), null, { timeout: 30000 });

  // 7. The client's pitch shows $12 and the demo still shows $9
  await page.goto(`${BASE}/presentar/${presentationId}`, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.getElementById('str-guest-communications')?.scrollIntoView());
  await page.waitForTimeout(2600);
  const clientText = await page.locator('#str-guest-communications').innerText();
  check('client pitch shows $12 hourly', /\$\s*12\b/.test(clientText.replace(/\n/g, ' ')), clientText.match(/\$\s*\d[\d,]*/g)?.join(' ') || '');
  check('client pitch shows $1,920 monthly', /1,920/.test(clientText));
  const navName = await page.locator('.nav__client strong').innerText();
  check('client name in the nav', navName === name, navName);
  await page.screenshot({ path: path.join(OUT, '08-client-pitch.png') });

  await page.goto(`${BASE}/presentar/demo`, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.getElementById('str-guest-communications')?.scrollIntoView());
  await page.waitForTimeout(2600);
  const demoText = await page.locator('#str-guest-communications').innerText();
  check('demo pitch still shows $9 hourly', /\$\s*9\b/.test(demoText.replace(/\n/g, ' ')) && !/\$\s*12\b/.test(demoText));

  // 8. The client page records the presentation
  await page.goto(`${BASE}/clientes/${clientId}`, { waitUntil: 'networkidle' });
  const presented = await page.getByText('Presented').count();
  check('client page shows the pitch as presented', presented > 0);

  check('no browser errors along the way', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));
  await browser.close();
  await session.delete();
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - failed}/${results.length} checks passed. Client "${name}" left in place for review.`);
  process.exit(failed ? 1 : 0);
})().catch((err) => {
  console.error('FALLO', err.message);
  process.exit(1);
});
