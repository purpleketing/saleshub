// Onboarding presentation checks: every section fits its screen, nothing leaves
// its card, the policies are on screen, keys and notes work, and the menu shows
// it. Phone screenshots too; for desktop ones use qa/shots.js with QA_PATH.
//   node qa/onboarding.js qa/onboarding        (QA_BASE_URL to test another port)
require('dotenv').config({ quiet: true });
const fs = require('fs');
const crypto = require('crypto');
const path = require('path');
const { chromium } = require('../../../../Designs/carousel-guest-communications/node_modules/playwright');
const { cert, initializeApp } = require('firebase-admin/app');
const { getFirestore, Timestamp } = require('firebase-admin/firestore');

const BASE = process.env.QA_BASE_URL || 'http://localhost:3000';
const OUT = process.argv[2] || 'qa/onboarding';
const EMAIL = (process.env.SEED_ADMIN_EMAILS || '').split(',')[0].trim();
const FACTS = ['165', '$5,000', 'hours per month, full-time', 'days every 6 months, full-time', 'calendar days of grace period',
  'last day of each month via QuickBooks', '12', 'consecutive months', 'Week 1', 'Week 3', 'Week 7', 'Week 12',
  'outsourcingteam@gowithpurple.com', 'finance@gowithpurple.com', 'alex@gowithpurple.com'];

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const db = getFirestore(initializeApp({
    credential: cert({
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
    }),
  }, 'qa'));
  const user = (await db.collection('users').where('email', '==', EMAIL).limit(1).get()).docs[0];
  if (!user) throw new Error('no seed admin in Firestore');
  const sessionToken = crypto.randomUUID();
  const session = await db.collection('sessions').add({
    sessionToken, userId: user.id, expires: Timestamp.fromDate(new Date(Date.now() + 30 * 60 * 1000)),
  });
  let failed = 0;
  const check = (label, ok, info = '') => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}${!ok && info ? `  ${info}` : ''}`); };
  // Anything whose text or box leaves its card, or leaves its section.
  const spills = () => {
    const out = [];
    for (const sec of document.querySelectorAll('.sec')) {
      const s = sec.getBoundingClientRect();
      if (sec.scrollHeight > sec.clientHeight + 1) out.push(`${sec.id} taller than its screen`);
      for (const box of sec.querySelectorAll('.card, .hero__text')) {
        const c = box.getBoundingClientRect();
        if (c.right > s.right + 1 || c.bottom > s.bottom + 1) out.push(`${sec.id} card leaves the section`);
        const pad = parseFloat(getComputedStyle(box).paddingBottom) * (c.width / box.offsetWidth);
        for (const el of box.querySelectorAll('h3, p, li, a, .chip')) {
          const r = document.createRange(); r.selectNodeContents(el);
          const q = r.getBoundingClientRect();
          if (q.right > c.right - pad / 2 || q.bottom > c.bottom - pad / 2) out.push(`${sec.id}: "${el.textContent.slice(0, 40)}"`);
        }
      }
    }
    return out;
  };
  const browser = await chromium.launch();
  try {
    const cookie = { name: 'authjs.session-token', value: sessionToken, domain: 'localhost', path: '/', httpOnly: true, sameSite: 'Lax' };
    const errors = [];
    const open = async (width, height, url = '/presentar/onboarding') => {
      const context = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce' });
      await context.addCookies([cookie]);
      const page = await context.newPage();
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
      await page.goto(`${BASE}${url}`, { waitUntil: 'networkidle' });
      await page.evaluate(() => document.fonts.ready);
      return page;
    };
    for (const [w, h] of [[1920, 945], [1440, 790], [1280, 720], [1024, 768]]) {
      const page = await open(w, h);
      const bad = await page.evaluate(spills);
      check(`${w} x ${h}: everything stays inside its card and screen`, !bad.length, bad.join(' | '));
      if (w === 1920) {
        const text = await page.evaluate(() => document.querySelector('.stage').innerText);
        const missing = FACTS.filter((f) => !text.includes(f));
        check('policies and contacts are on screen', !missing.length, missing.join(', '));
        check('no long dashes, no "pitch", no draft mark', !/[\u2013\u2014]|pitch|draft for review/i.test(await page.evaluate(() => document.body.innerText)));
        await page.keyboard.press('p');
        check('every section has notes', !(await page.getByText('No notes for this section.').count()));
        await page.keyboard.press('ArrowDown');
        await page.waitForFunction(() => document.querySelector('.nav__item--active')?.textContent.includes('What Purple Does'), null, { timeout: 5000 });
        check('the down key moves to the next section', true);
        await page.screenshot({ path: path.join(OUT, 'notes.png') });
      }
      await page.context().close();
    }
    const phone = await open(400, 860);
    const wide = await phone.evaluate(() => Array.from(document.querySelectorAll('.sec')).filter((s) => Array.from(s.querySelectorAll('*')).some((e) => e.getBoundingClientRect().right > s.getBoundingClientRect().right + 1)).map((s) => s.id)); // by element: the background wash is clipped on purpose
    check('phone: no section is wider than the screen', !wide.length, wide.join(', '));
    const ids = await phone.evaluate(() => Array.from(document.querySelectorAll('.sec')).map((s) => s.id));
    for (const id of ids) {
      const sec = phone.locator(`#${id}`);
      await phone.evaluate((sid) => { document.querySelectorAll('.rv').forEach((e) => e.classList.add('is-in')); document.getElementById(sid).scrollIntoView(); }, id);
      await sec.screenshot({ path: path.join(OUT, `phone-${id}.png`) });
    }
    for (const [w, h] of [[1440, 300], [1100, 300], [400, 400]]) {
      const panel = await open(w, h, '/clientes');
      await panel.screenshot({ path: path.join(OUT, `menu-${w}.png`) });
      if (w === 1440) {
        await panel.getByRole('link', { name: 'Onboarding' }).click();
        await panel.waitForURL('**/presentar/onboarding');
        check('the menu opens it', true);
      }
    }
    // Motion: the figure starts low, never moves the words beside it, and ends on its value.
    const moving = await browser.newContext({ viewport: { width: 1920, height: 945 } });
    await moving.addCookies([cookie]);
    const live = await moving.newPage();
    live.on('pageerror', (e) => errors.push(e.message));
    await live.goto(`${BASE}/presentar/onboarding`, { waitUntil: 'networkidle' });
    const frames = await live.evaluate(async () => {
      const out = [];
      document.getElementById('ob-billing').scrollIntoView({ behavior: 'instant' });
      const fig = document.querySelector('#ob-billing .info__figure');
      const t0 = performance.now();
      while (performance.now() - t0 < 2400) {
        out.push([fig.querySelector('.info__value > span:last-child').textContent, Math.round(fig.lastElementChild.getBoundingClientRect().left)]);
        await new Promise(requestAnimationFrame);
      }
      return out;
    });
    const seen = [...new Set(frames.map((x) => x[0]))];
    const from = frames.findIndex((x) => x[0] === '0');
    check('165 counts up from 0', from >= 0 && seen.length > 15 && frames.at(-1)[0] === '165' && !frames.slice(from + 1).some((x, i, a) => i && Number(x[0]) < Number(a[i - 1][0])), seen.join(' '));
    check('the words beside it stay still', new Set(frames.map((x) => x[1])).size === 1);
    await live.evaluate(() => document.getElementById('ob-check-ins').scrollIntoView({ behavior: 'instant' }));
    for (const ms of [500, 600, 900, 1200]) { await live.waitForTimeout(ms); await live.screenshot({ path: path.join(OUT, `road-${ms}.png`) }); }
    const hidden = await live.evaluate(() => Array.from(document.querySelectorAll('#ob-check-ins *, #ob-billing *')).filter((e) => getComputedStyle(e).opacity !== '1').length);
    const icons = await live.evaluate(() => [...document.querySelectorAll('.info__icon')].filter((i) => i.complete && i.naturalWidth).length);
    check('the nine card icons load', icons === 9, String(icons));
    check('after the motion nothing is left faded', hidden === 0, String(hidden));

    check('no browser errors', !errors.length, errors.join(' | '));
  } finally {
    await browser.close();
    await session.delete();
  }
  console.log(failed ? `${failed} FAILED` : 'All checks passed');
  process.exit(failed ? 1 : 0);
})().catch((err) => { console.error('FALLO', err.message); process.exit(1); });
