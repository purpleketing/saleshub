// Asks Google whether our OAuth client accepts the callback of a given site:
//   node scripts/check-oauth-redirect.js https://sales-hub-roan.vercel.app
// Prints OK when the redirect URI is registered, MISMATCH when it still has
// to be added in the Google Cloud console (APIs and services, Credentials).
require('dotenv').config();

const base = (process.argv[2] || process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').replace(/\/+$/, '');
const clientId = process.env.AUTH_GOOGLE_ID;
if (!clientId) throw new Error('AUTH_GOOGLE_ID is missing in .env');
const redirect = `${base}/api/auth/callback/google`;

(async () => {
  const u = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  u.searchParams.set('client_id', clientId);
  u.searchParams.set('redirect_uri', redirect);
  u.searchParams.set('response_type', 'code');
  u.searchParams.set('scope', 'openid email profile');
  // Google redirects to a sign-in page when the URI is registered, and to an error page when it is not
  const res = await fetch(u, { redirect: 'follow' });
  const text = await res.text();
  const mismatch = res.status === 400 || /redirect_uri_mismatch/i.test(text) || /oauth\/error/.test(res.url);
  console.log(`${mismatch ? 'MISMATCH' : 'OK'}  ${redirect}  (Google answered ${res.status}, landed on ${new URL(res.url).pathname})`);
  if (mismatch) console.log('Add that exact URI to the OAuth client under "Authorized redirect URIs" and try again.');
  process.exitCode = mismatch ? 1 : 0;
})().catch((err) => {
  console.error('FALLO', err.message);
  process.exitCode = 1;
});
