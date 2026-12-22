// Light version QA: the whole app in one run.
//
// 1. The front door is the clients list, and the menu holds only what this
//    version has.
// 2. Creates a client through the short form and lands on its presentation.
// 3. Sets the hourly rate to 12, waits for the autosave, checks Firestore, the
//    minimum, that client's presentation ($12 and $1,980) and the base one ($9).
// 4. The database is shared with the full Sales Hub, so it checks that editing
//    a client here keeps the fields only the full app shows, and that a rename
//    follows through to the presentation unless its name was typed by hand.
// 5. The routes that were removed answer 404.
// 6. Archives the client through the screen, then deletes what it created.
//
//   node qa/clients.js qa/<folder>        (QA_BASE_URL to test another port)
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
  const saved = () => page.waitForFunction(() => document.querySelector('[role=status]')?.textContent?.includes('Saved'), null, { timeout: 30000 });
  const isEditor = (u) => /\/presentaciones\/[A-Za-z0-9]+\/editar$/.test(u.pathname);

  let clientId = null;
  let presentationId = null;
  try {
    // 1. Front door and menu
    await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    check('/ opens the clients list', new URL(page.url()).pathname === '/clientes', page.url());
    const menu = (await page.locator('nav[aria-label=Main] a').allInnerTexts()).map((t) => t.trim());
    check('menu is Clients, Calculator, Base presentation, Onboarding and Draft presentation only', menu.join('|') === 'Clients|Calculator|Base presentation|Onboarding|Draft presentation', menu.join('|'));
    await shot('01-clients-list');

    // 2. Create a client
    const name = `QA Rentals ${new Date().toISOString().slice(11, 19).replace(/:/g, '')}`;
    await page.goto(`${BASE}/clientes/nuevo`, { waitUntil: 'networkidle' });
    const fields = await page.locator('form:has(input[name=name]) :is(input:not([type=hidden]), select, textarea)').count();
    check('new client form asks for three fields', fields === 3, `${fields} fields`);
    await shot('02-new-client');
    await page.fill('input[name=name]', name);
    await page.fill('input[name=companyName]', 'QA Rentals LLC');
    await page.fill('input[name=email]', 'owner@qarentals.test');
    await Promise.all([
      page.waitForURL(isEditor, { timeout: 60000 }),
      // scoped to the client form: the header's Sign out is also a submit button
      page.click('form:has(input[name=name]) button[type=submit]'),
    ]);
    presentationId = new URL(page.url()).pathname.split('/')[2];
    check('creating a client opens its presentation editor', Boolean(presentationId), page.url());
    await page.waitForLoadState('networkidle');
    const heading = (await page.locator('h1').innerText()).trim();
    check('the editor is headed by the client name', heading === name, heading);
    await shot('03-editor');

    const created = await db.collection('presentations').doc(presentationId).get();
    clientId = created.get('clientId');
    const doc = (await db.collection('clients').doc(clientId).get()).data();
    const fullShape = ['industry', 'website', 'phone', 'country', 'timezone', 'logoUrl', 'leadId', 'archivedAt'].every((k) => doc[k] === null) && doc.status === 'prospect';
    check('client document keeps the shape the full Sales Hub expects', fullShape);

    // 3. Numbers
    const hourly = page.locator('input[type=number]').first();
    await hourly.fill('12');
    await saved();
    check('autosave reports Saved', true);
    const previewReady = await page.frameLocator('iframe[title="Presentation preview"]').locator('.sec').first().waitFor({ timeout: 60000 }).then(() => true).catch(() => false);
    check('live preview renders the presentation', previewReady);
    await page.waitForTimeout(1500);
    await shot('04-editor-saved');
    const stored = await db.collection('presentations').doc(presentationId).get();
    check('Firestore holds hourly = 12', stored.get('overrides')?.pricing?.str?.hourly === 12, `stored ${stored.get('overrides')?.pricing?.str?.hourly}`);

    await hourly.fill('5');
    await page.waitForFunction(() => /never quotes below/.test(document.querySelector('[role=status]')?.textContent || ''), null, { timeout: 30000 });
    check('hourly below $9 is rejected', true);
    await hourly.fill('12');
    await saved();

    await page.goto(`${BASE}/presentar/${presentationId}`, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.getElementById('str-guest-communications')?.scrollIntoView());
    await page.waitForTimeout(2600);
    const clientText = await page.locator('#str-guest-communications').innerText();
    check('client presentation shows $12 hourly', /\$\s*12\b/.test(clientText.replace(/\n/g, ' ')), clientText.match(/\$\s*\d[\d,]*/g)?.join(' ') || '');
    check('client presentation shows $1,980 monthly', /1,980/.test(clientText));
    const navName = await page.locator('.nav__client strong').innerText();
    check('client name in the presentation nav', navName === name, navName);
    await page.screenshot({ path: path.join(OUT, '05-client-presentation.png') });

    await page.goto(`${BASE}/presentar/demo`, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.getElementById('str-guest-communications')?.scrollIntoView());
    await page.waitForTimeout(2600);
    const demoText = await page.locator('#str-guest-communications').innerText();
    check('base presentation still shows $9 hourly', /\$\s*9\b/.test(demoText.replace(/\n/g, ' ')) && !/\$\s*12\b/.test(demoText));

    // 4. Shared database: fields only the full app shows survive an edit here
    await db.collection('clients').doc(clientId).update({ industry: 'Short-term rentals', phone: '555 0100', status: 'active' });
    await page.goto(`${BASE}/clientes/${clientId}/editar`, { waitUntil: 'networkidle' });
    await shot('06-edit-client');
    const renamed = `${name} LLC`;
    await page.fill('input[name=name]', renamed);
    await Promise.all([
      page.waitForURL(isEditor, { timeout: 60000 }),
      page.click('form:has(input[name=name]) button[type=submit]'),
    ]);
    check('saving a client returns to its presentation', new URL(page.url()).pathname === `/presentaciones/${presentationId}/editar`, page.url());
    let after = (await db.collection('clients').doc(clientId).get()).data();
    check('rename is stored', after.name === renamed, after.name);
    check('industry, phone and status from the full app are untouched', after.industry === 'Short-term rentals' && after.phone === '555 0100' && after.status === 'active', `${after.industry} / ${after.phone} / ${after.status}`);
    let pres = await db.collection('presentations').doc(presentationId).get();
    check('rename follows through to the presentation', pres.get('overrides.client.displayName') === renamed && pres.get('title') === `${renamed} pitch`, `${pres.get('overrides.client.displayName')} / ${pres.get('title')}`);
    check('rename leaves the numbers alone', pres.get('overrides.pricing.str.hourly') === 12);

    // a name typed by hand in the editor is not overwritten by a later rename
    await page.waitForLoadState('networkidle');
    await page.locator('input[maxlength="80"]').first().fill('Carlos at QA Rentals');
    await saved();
    await page.goto(`${BASE}/clientes/${clientId}/editar`, { waitUntil: 'networkidle' });
    await page.fill('input[name=name]', name);
    await Promise.all([
      page.waitForURL(isEditor, { timeout: 60000 }),
      page.click('form:has(input[name=name]) button[type=submit]'),
    ]);
    pres = await db.collection('presentations').doc(presentationId).get();
    check('a hand-typed presentation name survives a rename', pres.get('overrides.client.displayName') === 'Carlos at QA Rentals', pres.get('overrides.client.displayName'));

    // 5. What was removed is gone
    const errorsBefore = consoleErrors.length;
    for (const gone of ['/leads', '/leads/importar', '/admin/usuarios']) {
      const res = await page.goto(`${BASE}${gone}`, { waitUntil: 'networkidle' });
      check(`${gone} answers 404`, res.status() === 404, String(res.status()));
    }
    // each of those visits logs its own 404 in the console: expected, so not counted
    consoleErrors.length = errorsBefore;

    // 6. Search, then archive through the screen
    await page.goto(`${BASE}/clientes?q=${encodeURIComponent(name)}`, { waitUntil: 'networkidle' });
    const row = page.locator('tr', { hasText: name });
    check('search finds the client', (await row.count()) === 1);
    const actions = (await row.locator('a').allInnerTexts()).map((t) => t.trim());
    check('row offers Edit presentation and Present', actions.includes('Edit presentation') && actions.includes('Present'), actions.join('|'));
    await shot('07-search');

    await page.goto(`${BASE}/clientes/${clientId}/editar`, { waitUntil: 'networkidle' });
    await Promise.all([
      page.waitForURL((u) => u.pathname === '/clientes', { timeout: 60000 }),
      page.click('form:has(input[name=id]):not(:has(input[name=name])) button[type=submit]'),
    ]);
    await page.goto(`${BASE}/clientes?q=${encodeURIComponent(name)}`, { waitUntil: 'networkidle' });
    check('archived client leaves the list', (await page.locator('tr', { hasText: name }).count()) === 0);

    check('no browser errors along the way', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));
  } finally {
    await browser.close();
    await session.delete();
    // the database is shared with the full app: leave nothing behind
    if (presentationId) await db.collection('presentations').doc(presentationId).delete().catch(() => {});
    if (clientId) await db.collection('clients').doc(clientId).delete().catch(() => {});
  }

  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - failed}/${results.length} checks passed. The QA client was deleted.`);
  process.exit(failed ? 1 : 0);
})().catch((err) => {
  console.error('FALLO', err.message);
  process.exit(1);
});
