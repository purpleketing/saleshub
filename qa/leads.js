// Leads QA: runs the acceptance test for the outreach sequence.
//
// 1. Creates a lead through the form.
// 2. Checks the three emails come out filled in with the lead's details and
//    the two links at the end of the first one.
// 3. Marks emails as sent, undoes one, sets an outcome stage, adds a note.
// 4. Copies an email and reads the clipboard back.
// 5. Edits the lead, sees the emails follow, archives it.
//
// Uses a throwaway Firestore session for the first seed admin, like qa/clients.js.
require('dotenv').config();
const fs = require('fs');
const crypto = require('crypto');
const path = require('path');
const { chromium } = require('../../../../Designs/carousel-guest-communications/node_modules/playwright');
const { cert, initializeApp } = require('firebase-admin/app');
const { getFirestore, Timestamp } = require('firebase-admin/firestore');

const BASE = process.env.QA_BASE_URL || 'http://localhost:3000';
const OUT = process.argv[2] || 'qa/leads';
const EMAIL = (process.env.SEED_ADMIN_EMAILS || '').split(',')[0].trim();
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  (' + detail + ')' : ''}`);
};
const LEAD_RE = /\/leads\/(?!nuevo)[A-Za-z0-9]+$/;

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
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE });
  await context.addCookies([
    { name: 'authjs.session-token', value: sessionToken, domain: 'localhost', path: '/', httpOnly: true, sameSite: 'Lax' },
  ]);
  const page = await context.newPage();
  const shot = (name) => page.screenshot({ path: path.join(OUT, `${name}.png`), fullPage: true });
  const consoleErrors = [];
  page.on('pageerror', (err) => consoleErrors.push(err.message));
  page.on('console', (msg) => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });
  // the stage badge sits right after the h1; the "Next:" line lives in the same header block
  const badge = () => page.locator('h1 + span').first().innerText();
  const waitBadge = (text) =>
    page.locator('h1 + span', { hasText: text }).first().waitFor({ timeout: 30000 }).then(() => true).catch(() => false);
  const header = () => page.locator('h1').locator('..').locator('..').innerText();
  const card = (n) => page.locator('section', { has: page.locator('h2', { hasText: `Email ${n}` }) }).first();

  // 1. List
  await page.goto(`${BASE}/leads`, { waitUntil: 'networkidle' });
  await shot('01-leads-list');

  // 2. Create a lead
  const stamp = new Date().toISOString().slice(11, 19).replace(/:/g, '');
  const company = `QA Stays ${stamp}`;
  await page.goto(`${BASE}/leads/nuevo`, { waitUntil: 'networkidle' });
  await shot('02-new-lead');
  await page.fill('input[name=firstName]', 'Dana');
  await page.fill('input[name=lastName]', 'Rivera');
  await page.fill('input[name=company]', company);
  await page.fill('input[name=title]', 'Owner');
  await page.fill('input[name=email]', 'dana@qastays.test');
  await page.fill('input[name=website]', 'qastays.test');
  await page.fill('input[name=source]', 'QA run');
  await Promise.all([
    page.waitForURL((u) => LEAD_RE.test(u.pathname), { timeout: 60000 }),
    // scoped to the lead form: the header's Sign out is also a submit button
    page.click('form:has(input[name=firstName]) button[type=submit]'),
  ]);
  const leadUrl = page.url();
  const leadId = leadUrl.split('/').pop();
  check('lead created and opened', LEAD_RE.test(leadUrl), leadUrl);
  await page.waitForLoadState('networkidle');
  await shot('03-lead-page');

  // 3. The emails are filled in
  const email1 = await card(1).innerText();
  const email2 = await card(2).innerText();
  const email3 = await card(3).innerText();
  check('email 1 greets the lead by first name', /Hi Dana,/.test(email1));
  check('email 1 names the company', email1.includes(company));
  check('no placeholders left in any email', ![email1, email2, email3].some((t) => /\{\{/.test(t)));
  check('email 1 subject is the original', email1.includes('Quick hello from Purple Solutions'));
  const buttons = card(1).locator('a[href^="https://"]');
  check('email 1 ends with the Learn more and Book a call buttons, the fixed links',
    (await buttons.count()) === 2 &&
      (await buttons.nth(0).getAttribute('href')) === 'https://gowithpurple.com' &&
      /^https:\/\/calendar\.google\.com\/calendar\/u\/0\/appointments\/schedules\//.test(await buttons.nth(1).getAttribute('href')));
  check('email 2 is filled in and ends with the same two buttons', /Hi Dana,/.test(email2) && (await card(2).locator('a[href^="https://"]').count()) === 2 && email2.includes('following up from my last email'));
  check('email 3 ends with the two buttons too', (await card(3).locator('a[href^="https://"]').count()) === 2);
  check('email 3 names the lead and company', /Dana it's been good learning a bit about/.test(email3) && email3.includes(company) && email3.includes("Let's chat!"));
  check('emails are signed by Alex', /Warmly,\s+Alex/.test(email1) && /Warmly,\s+Alex/.test(email3));
  check('new lead starts at New with Email 1 next', (await badge()) === 'New' && /Next: Email 1/.test(await header()));

  // 4. Copy the first email and read the clipboard back
  await card(1).getByRole('button', { name: 'Copy email' }).click();
  await page.waitForTimeout(400);
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  check('copy email puts the plain text on the clipboard, links as lines',
    /^Hi Dana,/.test(clip) && clip.includes(company) && /Learn more: https:\/\/gowithpurple\.com/.test(clip) && /Book a call: https:\/\/calendar\.google\.com/.test(clip),
    clip.slice(0, 40).replace(/\n/g, ' '));
  const html = await page.evaluate(async () => {
    const items = await navigator.clipboard.read();
    for (const item of items) if (item.types.includes('text/html')) return (await item.getType('text/html')).text();
    return '';
  });
  check('clipboard also carries the rich version with two buttons', (html.match(/<a href="https:\/\//g) || []).length === 2 && !/<img/.test(html));
  check('copy button confirms', (await page.getByRole('button', { name: 'Copied' }).count()) > 0);

  // 5. Mark Email 1 as sent: stage follows, Email 2 becomes due in 4 days
  await card(1).getByRole('button', { name: 'Mark as sent' }).click();
  check('stage becomes Email 1 sent', await waitBadge('Email 1 sent'));
  await card(1).getByText(/^Sent /).waitFor({ timeout: 30000 });
  const due = new Date(Date.now() + 4 * 86400000);
  const dueText = due.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const h = await header();
  check('Email 2 is next and due in 4 days', /Next: Email 2/.test(h) && h.includes(dueText), h.split('\n').find((l) => l.startsWith('Next')));
  await shot('04-email1-sent');

  // 6. Undo and redo
  await card(1).getByRole('button', { name: 'Undo sent' }).click();
  check('undo returns the stage to New', await waitBadge('New'));
  await card(1).getByRole('button', { name: 'Mark as sent' }).click();
  check('stage is Email 1 sent again', await waitBadge('Email 1 sent'));
  await card(2).getByRole('button', { name: 'Mark as sent' }).click();
  check('stage becomes Email 2 sent', await waitBadge('Email 2 sent'));
  const stored = await db.collection('leads').doc(leadId).get();
  const sentAt = stored.get('sentAt') || {};
  check('Firestore holds sentAt for emails 1 and 2 only', Boolean(sentAt['1'] && sentAt['2'] && !sentAt['3']) && stored.get('stage') === 'email2');

  // 7. Outcome stage set by hand
  await page.selectOption('select[name=stage]', 'replied');
  await page.click('form:has(select[name=stage]) button[type=submit]');
  check('stage set to Replied', await waitBadge('Replied'));
  await page.waitForLoadState('networkidle');
  check('no next email once the lead replied', !/Next: Email/.test(await header()));
  await shot('05-replied');

  // 8. A note on how they responded
  await page.fill('textarea[name=body]', 'Replied the same day. Wants to see pricing for one guest communications VA.');
  await page.click('form:has(textarea[name=body]) button[type=submit]');
  const noteShown = await page.locator('li', { hasText: 'Replied the same day' }).first().waitFor({ timeout: 30000 }).then(() => true).catch(() => false);
  check('note saved and listed', noteShown);
  await shot('06-note');

  // 8b. Meeting booked sends the lead to Clients on its own
  await page.selectOption('select[name=stage]', 'meeting');
  await page.click('form:has(select[name=stage]) button[type=submit]');
  check('stage set to Meeting booked', await waitBadge('Meeting booked'));
  const clientLink = page.locator('a', { hasText: 'Open client' }).first();
  await clientLink.waitFor({ timeout: 30000 });
  const clientHref = await clientLink.getAttribute('href');
  const clientId = clientHref.split('/').pop();
  check('lead page links to the new client', /^\/clientes\/[A-Za-z0-9]+$/.test(clientHref), clientHref);
  check('Send to Clients button is gone once converted', (await page.locator('button', { hasText: 'Send to Clients' }).count()) === 0);
  const clientDoc = await db.collection('clients').doc(clientId).get();
  check('client created from the lead with its data',
    clientDoc.exists && clientDoc.get('name') === company && clientDoc.get('companyName') === company && clientDoc.get('email') === 'dana@qastays.test' &&
      clientDoc.get('website') === 'qastays.test' && clientDoc.get('status') === 'prospect' && clientDoc.get('leadId') === leadId);
  const clientNotes = await clientDoc.ref.collection('notes').get();
  check('lead notes and a pinned outreach summary travel to the client',
    clientNotes.docs.some((n) => /Replied the same day/.test(n.get('body'))) &&
      clientNotes.docs.some((n) => n.get('pinned') === true && /Came in as a lead/.test(n.get('body')) && /Contact: Dana Rivera, Owner/.test(n.get('body')) && /Email 1 on .*Email 2 on/.test(n.get('body'))));
  const pres = await db.collection('presentations').where('clientId', '==', clientId).get();
  check('the client got its presentation', pres.size === 1);
  await shot('06b-sent-to-clients');
  await page.selectOption('select[name=stage]', 'won');
  await page.click('form:has(select[name=stage]) button[type=submit]');
  check('stage set to Won', await waitBadge('Won'));
  await page.waitForLoadState('networkidle');
  check('won lead makes the client active', (await db.collection('clients').doc(clientId).get()).get('status') === 'active');
  check('no second client was created', (await db.collection('clients').where('leadId', '==', leadId).get()).size === 1);
  await page.goto(`${BASE}/clientes/${clientId}`, { waitUntil: 'networkidle' });
  check('client page links back to the lead', (await page.locator('a', { hasText: 'Open lead' }).count()) > 0);
  await shot('06c-client-from-lead');

  // 9. The list filters by stage and the dashboard block renders
  await page.goto(`${BASE}/leads?stage=won`, { waitUntil: 'networkidle' });
  // other leads may share the name (Tarek tests with Dana Rivera too), so look for this run's lead by id
  check('list filtered by Won shows the lead with its client link', (await page.locator(`a[href="/leads/${leadId}"]`).count()) > 0 && (await page.locator(`a[href="/clientes/${clientId}"]`).count()) > 0);
  await page.goto(`${BASE}/leads?q=${encodeURIComponent(company)}`, { waitUntil: 'networkidle' });
  check('search by company finds the lead', (await page.locator(`a[href="/leads/${leadId}"]`).count()) > 0);
  await shot('07-list-filtered');
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  check('dashboard shows the leads block', (await page.getByText('Leads to email').count()) > 0);
  await shot('08-dashboard');

  // 10. Edit: the emails follow the new company name and sender
  await page.goto(`${BASE}/leads/${leadId}/editar`, { waitUntil: 'networkidle' });
  await shot('09-edit');
  await page.fill('input[name=company]', `${company} Co`);
  await page.fill('input[name=sender]', 'Alexandra');
  await Promise.all([
    page.waitForURL((u) => LEAD_RE.test(u.pathname), { timeout: 60000 }),
    page.click('form:has(input[name=firstName]) button[type=submit]'),
  ]);
  await page.waitForLoadState('networkidle');
  const afterEdit = await card(1).innerText();
  check('edited company and sender show in the emails', afterEdit.includes(`${company} Co`) && /Warmly,\s+Alexandra/.test(afterEdit));

  // 11. Archive
  await page.goto(`${BASE}/leads/${leadId}/editar`, { waitUntil: 'networkidle' });
  await Promise.all([
    page.waitForURL((u) => u.pathname === '/leads', { timeout: 60000 }),
    page.click('form:has(input[name=id]):not(:has(input[name=firstName])) button[type=submit]'),
  ]);
  await page.waitForLoadState('networkidle');
  check('archived lead leaves the list', (await page.locator(`a[href="/leads/${leadId}"]`).count()) === 0);
  const gone = await page.goto(`${BASE}/leads/${leadId}`, { waitUntil: 'networkidle' });
  check('archived lead page is not found', gone.status() === 404, `status ${gone.status()}`);

  // 12. The Send to Clients button on a fresh lead opens the new client
  await page.goto(`${BASE}/leads/nuevo`, { waitUntil: 'networkidle' });
  await page.fill('input[name=firstName]', 'Sam');
  await page.fill('input[name=company]', `QA Homes ${stamp}`);
  await page.fill('input[name=email]', `sam.${stamp}@qahomes.test`);
  await Promise.all([
    page.waitForURL((u) => LEAD_RE.test(u.pathname), { timeout: 60000 }),
    page.click('form:has(input[name=firstName]) button[type=submit]'),
  ]);
  const lead2Id = page.url().split('/').pop();
  await page.waitForLoadState('networkidle');
  await Promise.all([
    page.waitForURL((u) => /^\/clientes\/[A-Za-z0-9]+$/.test(u.pathname), { timeout: 60000 }),
    page.click('form:has(input[name=id]) button:has-text("Send to Clients")'),
  ]);
  const client2Id = page.url().split('/').pop();
  const client2 = await db.collection('clients').doc(client2Id).get();
  check('Send to Clients creates the client and opens it', client2.exists && client2.get('name') === `QA Homes ${stamp}` && client2.get('leadId') === lead2Id && client2.get('status') === 'prospect');
  await page.goto(`${BASE}/leads/${lead2Id}`, { waitUntil: 'networkidle' });
  check('the lead shows the client link instead of the button', (await page.locator('a', { hasText: 'Open client' }).count()) > 0 && (await page.locator('button', { hasText: 'Send to Clients' }).count()) === 0);

  // the archived-lead step asks for a 404 on purpose
  const unexpected = consoleErrors.filter((e) => !/404/.test(e));
  check('no browser errors along the way', unexpected.length === 0, unexpected.slice(0, 3).join(' | '));
  await browser.close();
  await session.delete();
  // tidy up: archive the second lead and both QA clients
  const gone2 = { archivedAt: Timestamp.now(), updatedAt: Timestamp.now() };
  await db.collection('leads').doc(lead2Id).update(gone2);
  await db.collection('clients').doc(clientId).update(gone2);
  await db.collection('clients').doc(client2Id).update(gone2);
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - failed}/${results.length} checks passed. QA leads and clients archived.`);
  process.exit(failed ? 1 : 0);
})().catch((err) => {
  console.error('FALLO', err.message);
  process.exit(1);
});
