// Panel chrome capture: screenshots the main panel screens with the left menu
// at desktop width and the top bar on a phone.
//   node qa/panel.js qa/panel
require('dotenv').config();
const fs = require('fs');
const crypto = require('crypto');
const path = require('path');
const { chromium } = require('../../../../Designs/carousel-guest-communications/node_modules/playwright');
const { cert, initializeApp } = require('firebase-admin/app');
const { getFirestore, Timestamp } = require('firebase-admin/firestore');

const BASE = process.env.QA_BASE_URL || 'http://localhost:3000';
const OUT = process.argv[2] || 'qa/panel';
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
  const firstLead = (await db.collection('leads').where('archivedAt', '==', null).limit(1).get()).docs[0];

  const browser = await chromium.launch();
  const errors = [];
  for (const [name, width, height] of [['desktop', 1440, 900], ['phone', 400, 860]]) {
    const context = await browser.newContext({ viewport: { width, height } });
    await context.addCookies([
      { name: 'authjs.session-token', value: sessionToken, domain: 'localhost', path: '/', httpOnly: true, sameSite: 'Lax' },
    ]);
    const page = await context.newPage();
    page.on('pageerror', (err) => errors.push(`${name}: ${err.message}`));
    const screens = [['dashboard', '/'], ['leads', '/leads'], ['clients', '/clientes'], ['import', '/leads/importar']];
    if (firstLead) screens.push(['lead', `/leads/${firstLead.id}`]);
    for (const [screen, url] of screens) {
      await page.goto(`${BASE}${url}`, { waitUntil: 'networkidle' });
      await page.screenshot({ path: path.join(OUT, `${name}-${screen}.png`), fullPage: screen === 'lead' });
      console.log(`${name}-${screen}`);
    }
    await context.close();
  }
  await browser.close();
  await session.delete();
  if (errors.length) console.log('page errors:', errors.join(' | '));
})().catch((err) => {
  console.error('FALLO', err.message);
  process.exit(1);
});
