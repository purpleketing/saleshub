// Leads import QA: pastes a table with Spanish headers, uploads a headerless
// CSV with the columns shuffled and an Excel file with English headers, and
// checks that the columns are recognised, the rows tidied, the duplicates and
// the rows without a company skipped, and the leads created with their notes.
//
// Uses a throwaway Firestore session for the first seed admin, like qa/leads.js.
// The leads it creates are deleted at the end (QA data, not real leads).
require('dotenv').config();
const fs = require('fs');
const os = require('os');
const crypto = require('crypto');
const path = require('path');
const XLSX = require('xlsx');
const { chromium } = require('../../../../Designs/carousel-guest-communications/node_modules/playwright');
const { cert, initializeApp } = require('firebase-admin/app');
const { getFirestore, Timestamp } = require('firebase-admin/firestore');

const BASE = process.env.QA_BASE_URL || 'http://localhost:3000';
const OUT = process.argv[2] || 'qa/leads-import';
const EMAIL = (process.env.SEED_ADMIN_EMAILS || '').split(',')[0].trim();
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  (' + detail + ')' : ''}`);
};

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'purple-import-'));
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
  const runStart = new Date();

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
  const mapping = () => page.locator('select[data-column]').evaluateAll((els) => els.map((e) => e.value));
  const stamp = new Date().toISOString().slice(11, 19).replace(/:/g, '');
  const leadByEmail = async (email) => (await db.collection('leads').where('email', '==', email).limit(1).get()).docs[0];

  // 1. Paste: Spanish headers, lowercase names, one row without a company, one duplicate inside the sheet, one bad email
  const tsv = [
    ['Nombre', 'Apellido', 'Empresa', 'Correo', 'Sitio web', 'Cargo', 'Fuente', 'Notas'].join('\t'),
    ['dana', 'rivera', `QA Stays ${stamp}`, `Dana.${stamp}@qastays.test`, 'qastays.test/', 'Owner', 'LinkedIn', 'Met at the expo'].join('\t'),
    ['Luis', 'Perez', `QA Cleaning ${stamp}`, `luis.${stamp}@qaclean.test`, 'https://qaclean.test', 'Operations Manager', 'Referral', ''].join('\t'),
    ['Ana', 'Gomez', '', `ana.${stamp}@nocompany.test`, '', '', '', ''].join('\t'),
    ['Pedro', 'Lopez', `QA Dup ${stamp}`, `dana.${stamp}@qastays.test`, '', '', '', ''].join('\t'),
    ['Maria', 'Diaz', `QA Bad ${stamp}`, 'not-an-email', '', '', '', ''].join('\t'),
  ].join('\n');
  await page.goto(`${BASE}/leads/importar`, { waitUntil: 'networkidle' });
  await shot('01-import-empty');
  await page.fill('textarea', tsv);
  await page.click('button:has-text("Preview")');
  await page.locator('select[data-column]').first().waitFor({ timeout: 30000 });
  check('Spanish headers recognised', JSON.stringify(await mapping()) === JSON.stringify(['firstName', 'lastName', 'company', 'email', 'website', 'title', 'source', 'notes']), (await mapping()).join(','));
  check('header row detected', (await page.getByText('header row detected').count()) > 0);
  check('lowercase name is capitalised in the preview', (await page.locator('td', { hasText: /^Dana Rivera$/ }).count()) > 0);
  check('row without a company is skipped', (await page.getByText(/No company.*Skipped/).count()) > 0);
  check('duplicate email inside the sheet is skipped', (await page.getByText(/Same email as row 1.*Skipped/).count()) > 0);
  check('bad email is flagged but the row stays', (await page.getByText(/doesn't look valid/).count()) > 0);
  check('import button counts 3 leads', (await page.locator('button:has-text("Import 3 leads")').count()) === 1);
  await shot('02-import-preview');
  await page.click('button:has-text("Import 3 leads")');
  await page.getByText(/Created 3 leads/).waitFor({ timeout: 60000 });
  await shot('03-import-done');
  const dana = await leadByEmail(`dana.${stamp}@qastays.test`);
  check('Dana stored tidy: capitalised, website without the slash, title, source', Boolean(dana) && dana.get('firstName') === 'Dana' && dana.get('lastName') === 'Rivera' && dana.get('company') === `QA Stays ${stamp}` && dana.get('website') === 'qastays.test' && dana.get('title') === 'Owner' && dana.get('source') === 'LinkedIn' && dana.get('sender') === 'Alex' && dana.get('stage') === 'new');
  const danaNotes = dana ? await dana.ref.collection('notes').get() : { size: 0, docs: [] };
  check('the Notas column became the first note', danaNotes.size === 1 && danaNotes.docs[0].get('body') === 'Met at the expo');
  const bad = (await db.collection('leads').where('company', '==', `QA Bad ${stamp}`).limit(1).get()).docs[0];
  check('row with a bad email is imported without an email', Boolean(bad) && bad.get('email') === null && bad.get('firstName') === 'Maria');

  // 2. CSV file, no headers, shuffled columns, "Last, First" names, one lead already in the list
  const csv = [
    `"Lopez, Maria Fernanda",maria.${stamp}@qavillas.test,www.qavillas.test,QA Villas ${stamp}`,
    `John Smith,john.${stamp}@qahomes.test,qahomes.test,"QA Homes ${stamp}, LLC"`,
    `Dana Rivera,dana.${stamp}@qastays.test,qastays.test,QA Stays ${stamp}`,
  ].join('\r\n');
  const csvPath = path.join(tmp, 'leads.csv');
  fs.writeFileSync(csvPath, csv);
  await page.goto(`${BASE}/leads/importar`, { waitUntil: 'networkidle' });
  await page.setInputFiles('input[type=file]', csvPath);
  await page.locator('select[data-column]').first().waitFor({ timeout: 30000 });
  check('headerless CSV columns recognised from the values', JSON.stringify(await mapping()) === JSON.stringify(['fullName', 'email', 'website', 'company']), (await mapping()).join(','));
  check('no header row assumed', (await page.getByText('no header row').count()) > 0);
  check('lead already in the list is skipped', (await page.getByText(/Already in your leads.*Skipped/).count()) > 0);
  check('import button counts 2 leads', (await page.locator('button:has-text("Import 2 leads")').count()) === 1);
  await shot('04-csv-preview');
  await page.click('button:has-text("Import 2 leads")');
  await page.getByText(/Created 2 leads/).waitFor({ timeout: 60000 });
  const maria = await leadByEmail(`maria.${stamp}@qavillas.test`);
  check('"Lopez, Maria Fernanda" split into first and last name', Boolean(maria) && maria.get('firstName') === 'Maria Fernanda' && maria.get('lastName') === 'Lopez' && maria.get('website') === 'www.qavillas.test');
  const john = await leadByEmail(`john.${stamp}@qahomes.test`);
  check('quoted company with a comma kept whole', Boolean(john) && john.get('company') === `QA Homes ${stamp}, LLC` && john.get('firstName') === 'John' && john.get('lastName') === 'Smith');

  // 3. Excel file with English headers and columns we do not keep
  const xlsxPath = path.join(tmp, 'leads.xlsx');
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([
    ['First name', 'Last name', 'Company', 'Email address', 'Phone', 'City', 'Job title'],
    ['Sofia', 'Marin', `QA Retreats ${stamp}`, `sofia.${stamp}@qaretreats.test`, '+1 305 555 0100', 'Miami', 'Co-founder'],
  ]), 'Leads');
  XLSX.writeFile(wb, xlsxPath);
  await page.goto(`${BASE}/leads/importar`, { waitUntil: 'networkidle' });
  await page.setInputFiles('input[type=file]', xlsxPath);
  await page.locator('select[data-column]').first().waitFor({ timeout: 30000 });
  check('Excel headers recognised, phone and city skipped', JSON.stringify(await mapping()) === JSON.stringify(['firstName', 'lastName', 'company', 'email', 'skip', 'skip', 'title']), (await mapping()).join(','));
  // change a column by hand: City becomes the source
  await page.selectOption('select[data-column="5"]', 'source');
  await shot('05-xlsx-preview');
  await page.click('button:has-text("Import 1 lead")');
  await page.getByText(/Created 1 lead\./).waitFor({ timeout: 60000 });
  const sofia = await leadByEmail(`sofia.${stamp}@qaretreats.test`);
  check('Excel lead stored with the hand-picked source', Boolean(sofia) && sofia.get('source') === 'Miami' && sofia.get('title') === 'Co-founder' && sofia.get('sender') === 'Alex');

  // 4. They show up in the list
  await page.goto(`${BASE}/leads?q=${encodeURIComponent(stamp)}`, { waitUntil: 'networkidle' });
  check('imported leads listed', (await page.locator('tbody tr').count()) === 6, `${await page.locator('tbody tr').count()} rows`);
  await shot('06-list');

  check('no browser errors along the way', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));
  await browser.close();
  await session.delete();

  // Clean up the QA leads (and their notes)
  const created = await db.collection('leads').where('createdAt', '>=', Timestamp.fromDate(runStart)).get();
  let removed = 0;
  for (const d of created.docs) {
    if (!String(d.get('company') || '').startsWith('QA ')) continue;
    await db.recursiveDelete(d.ref);
    removed++;
  }
  fs.rmSync(tmp, { recursive: true, force: true });
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - failed}/${results.length} checks passed. ${removed} QA leads deleted.`);
  process.exit(failed ? 1 : 0);
})().catch((err) => {
  console.error('FALLO', err.message);
  process.exit(1);
});
