// Phase 2 QA without real credentials.
// Verifies the auth gate, the public pages, the Auth.js endpoints and that
// "Continue with Google" really hands off to Google with the right callback.
// The real criterion (unknown email rejected, known email reaches the dashboard)
// needs Firebase and Google credentials and is run by hand.
const { chromium } = require('../../../../Designs/carousel-guest-communications/node_modules/playwright');
const fs = require('fs');

const BASE = 'http://localhost:3000';
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  (' + detail + ')' : ''}`);
};

async function status(path, headers = {}) {
  const res = await fetch(BASE + path, { redirect: 'manual', headers });
  return { code: res.status, location: res.headers.get('location') || '' };
}

(async () => {
  fs.mkdirSync('qa/phase2', { recursive: true });

  // 1. Proxy: protected routes redirect to /login without a session cookie.
  let r = await status('/');
  check('/ without session redirects to /login', r.code === 307 && r.location.endsWith('/login'), `${r.code} ${r.location}`);
  r = await status('/presentar/demo');
  check('/presentar/demo keeps the destination', r.code === 307 && r.location.includes('from=%2Fpresentar%2Fdemo'), `${r.code} ${r.location}`);
  r = await status('/admin/usuarios');
  check('/admin/usuarios without session redirects to /login', r.code === 307 && r.location.includes('/login'), `${r.code}`);

  // 2. Public pages render.
  r = await status('/login');
  check('/login is public', r.code === 200, `${r.code}`);
  r = await status('/sin-acceso');
  check('/sin-acceso is public', r.code === 200, `${r.code}`);

  // 3. Assets are not blocked by the proxy.
  r = await status('/fonts/poppins-800.woff2');
  check('fonts bypass the proxy', r.code === 200, `${r.code}`);
  r = await status('/brand/logo-isotype-color.png');
  check('brand assets bypass the proxy', r.code === 200, `${r.code}`);

  // 4. Auth.js endpoints.
  const providers = await (await fetch(BASE + '/api/auth/providers')).json().catch(() => ({}));
  check('Auth.js exposes only the Google provider', Object.keys(providers).join(',') === 'google', Object.keys(providers).join(','));

  // 5. Open redirect protection on /login?from=.
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

  // 6. The Google button hands off to Google with our callback URL.
  let googleUrl = '';
  await page.route('https://accounts.google.com/**', (route) => { googleUrl = route.request().url(); route.abort(); });
  await page.goto(BASE + '/login?from=/presentar/demo', { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: 'qa/phase2/login.png' });
  await Promise.all([
    page.waitForRequest((req) => req.url().startsWith('https://accounts.google.com/'), { timeout: 15000 }).catch(() => null),
    page.click('button[type=submit]'),
  ]);
  await page.waitForTimeout(800);
  const u = googleUrl ? new URL(googleUrl) : null;
  check('Continue with Google redirects to Google', Boolean(u), u ? u.origin + u.pathname : 'no request');
  check('Google callback URL is /api/auth/callback/google', Boolean(u) && u.searchParams.get('redirect_uri') === BASE + '/api/auth/callback/google', u ? u.searchParams.get('redirect_uri') : '');
  check('Google is asked for email and profile', Boolean(u) && /email/.test(u.searchParams.get('scope') || ''), u ? u.searchParams.get('scope') : '');

  // 7. Error states render friendly copy.
  await page.goto(BASE + '/login?error=AccessDenied', { waitUntil: 'networkidle' });
  // Next injects its own route announcer with role="alert", so target our message by its copy.
  const alert = await page.getByText(/does not have access/i).first().textContent().catch(() => '');
  check('AccessDenied shows a clear message', /does not have access/i.test(alert || ''), (alert || '').trim());
  await page.screenshot({ path: 'qa/phase2/login-error.png' });

  await page.goto(BASE + '/sin-acceso', { waitUntil: 'networkidle' });
  await page.screenshot({ path: 'qa/phase2/sin-acceso.png' });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(BASE + '/login', { waitUntil: 'networkidle' });
  await page.screenshot({ path: 'qa/phase2/login-mobile.png' });

  await browser.close();
  const failed = results.filter((x) => !x.ok).length;
  console.log(`\n${results.length - failed}/${results.length} checks passed`);
  process.exit(failed ? 1 : 0);
})();
