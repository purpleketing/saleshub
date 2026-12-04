// Deploys the app to Vercel through the REST API (no CLI, no git link):
//   node scripts/deploy-vercel.js            production deploy of the "sales-hub" project
//   node scripts/deploy-vercel.js --preview  preview deploy
//
// Needs VERCEL_TOKEN in .env (gitignored). Creates the project under the
// token's default team if it does not exist, pushes the app's environment
// variables from .env, uploads the source files (never .env, node_modules or
// .next) and waits for the build. Prints the build log tail if it fails.
require('dotenv').config();
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

// Tarek's decision, 2026-09-21: the full Sales Hub comes offline and this light version is the
// only thing served at sales-hub-roan.vercel.app, so "sales-hub" is this app's own project now.
// The full app's source stays in ../purple-pitch; deploying from there would put it back.
const PROJECT = process.env.VERCEL_PROJECT || 'sales-hub';
const TOKEN = process.env.VERCEL_TOKEN;
if (!TOKEN) throw new Error('VERCEL_TOKEN is missing in .env');
const TARGET = process.argv.includes('--preview') ? 'preview' : 'production';
const ROOT = path.resolve(__dirname, '..');

// what goes up: the app, not the tooling
const SKIP_DIRS = new Set(['node_modules', '.next', '.git', 'qa', 'scripts', 'coverage', 'out', 'build']);
const SKIP_FILES = new Set(['.env', '.env.example', '.env.local', 'tsconfig.tsbuildinfo', 'next-env.d.ts', 'AGENTS.md', 'CLAUDE.md', 'README.md']);
const SKIP_EXT = new Set(['.pem', '.log']);

// environment variables the app needs in production, copied from .env
const ENV_KEYS = [
  'FIREBASE_PROJECT_ID',
  'FIREBASE_CLIENT_EMAIL',
  'FIREBASE_PRIVATE_KEY',
  'FIREBASE_STORAGE_BUCKET',
  'AUTH_SECRET',
  'AUTH_GOOGLE_ID',
  'AUTH_GOOGLE_SECRET',
  'PDF_RENDER_TOKEN',
  'ALLOW_DOMAIN_SIGNUP',
  'SEED_ADMIN_EMAILS',
  'SEED_SALES_EMAILS',
];

let teamId = null;
const api = async (method, url, body, extraHeaders = {}) => {
  const u = new URL(`https://api.vercel.com${url}`);
  if (teamId) u.searchParams.set('teamId', teamId);
  const res = await fetch(u, {
    method,
    headers: { Authorization: `Bearer ${TOKEN}`, ...(body && !(body instanceof Buffer) ? { 'Content-Type': 'application/json' } : {}), ...extraHeaders },
    body: body instanceof Buffer ? body : body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* not json */ }
  if (!res.ok) {
    const msg = json && json.error ? `${json.error.code}: ${json.error.message}` : text.slice(0, 300);
    const err = new Error(`${method} ${url} -> ${res.status} ${msg}`);
    err.status = res.status;
    throw err;
  }
  return json;
};

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) walk(full, out);
    } else if (!SKIP_FILES.has(entry.name) && !SKIP_EXT.has(path.extname(entry.name)) && !entry.name.startsWith('.env')) {
      out.push(full);
    }
  }
  return out;
}

async function uploadFiles() {
  const files = walk(ROOT).map((full) => {
    const data = fs.readFileSync(full);
    return { file: path.relative(ROOT, full).split(path.sep).join('/'), data, sha: crypto.createHash('sha1').update(data).digest('hex'), size: data.length };
  });
  const total = files.reduce((a, f) => a + f.size, 0);
  console.log(`uploading ${files.length} files, ${(total / 1024 / 1024).toFixed(1)} MB`);
  let i = 0;
  let done = 0;
  const worker = async () => {
    while (i < files.length) {
      const f = files[i++];
      await api('POST', '/v2/files', f.data, { 'x-vercel-digest': f.sha, 'Content-Length': String(f.size), 'Content-Type': 'application/octet-stream' });
      done++;
      if (done % 50 === 0) console.log(`  ${done}/${files.length}`);
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));
  return files.map(({ file, sha, size }) => ({ file, sha, size }));
}

async function ensureProject() {
  try {
    const p = await api('GET', `/v9/projects/${PROJECT}`);
    console.log(`project ${PROJECT} exists (${p.id})`);
    return p;
  } catch (err) {
    if (err.status !== 404) throw err;
  }
  const p = await api('POST', '/v11/projects', { name: PROJECT, framework: 'nextjs' });
  console.log(`project ${PROJECT} created (${p.id})`);
  return p;
}

async function productionDomain(projectId) {
  const r = await api('GET', `/v9/projects/${projectId}/domains`);
  const d = (r.domains || []).find((x) => x.name.endsWith('.vercel.app')) || (r.domains || [])[0];
  return d ? d.name : null;
}

async function pushEnv(projectId, appUrl) {
  const vars = ENV_KEYS.filter((k) => process.env[k] !== undefined).map((key) => ({
    key,
    value: process.env[key],
    type: 'encrypted',
    target: ['production', 'preview', 'development'],
  }));
  vars.push({ key: 'AUTH_TRUST_HOST', value: 'true', type: 'plain', target: ['production', 'preview', 'development'] });
  if (appUrl) vars.push({ key: 'NEXT_PUBLIC_APP_URL', value: appUrl, type: 'plain', target: ['production'] });
  await api('POST', `/v10/projects/${projectId}/env?upsert=true`, vars);
  console.log(`env: ${vars.map((v) => v.key).join(', ')}`);
}

async function deploy(projectId, files) {
  const d = await api('POST', '/v13/deployments?skipAutoDetectionConfirmation=1', {
    name: PROJECT,
    project: projectId,
    target: TARGET === 'production' ? 'production' : undefined,
    files,
    projectSettings: { framework: 'nextjs' },
  });
  console.log(`deployment ${d.id} https://${d.url}`);
  for (;;) {
    await new Promise((r) => setTimeout(r, 8000));
    const s = await api('GET', `/v13/deployments/${d.id}`);
    process.stdout.write(`  ${s.readyState}\n`);
    if (s.readyState === 'READY') return s;
    if (s.readyState === 'ERROR' || s.readyState === 'CANCELED') {
      const events = await api('GET', `/v3/deployments/${d.id}/events?limit=400`);
      const lines = (Array.isArray(events) ? events : []).map((e) => (e.payload && e.payload.text) || '').filter(Boolean);
      console.log(lines.slice(-60).join('\n'));
      throw new Error(`deployment ${s.readyState}: ${(s.errorMessage || '').slice(0, 300)}`);
    }
  }
}

(async () => {
  const me = await api('GET', '/v2/user');
  teamId = me.user.defaultTeamId || null;
  console.log(`as ${me.user.email}${teamId ? ` on team ${teamId}` : ''}`);
  const project = await ensureProject();
  const domain = await productionDomain(project.id);
  console.log(`production domain: ${domain || 'not yet'}`);
  await pushEnv(project.id, domain ? `https://${domain}` : null);
  const files = await uploadFiles();
  const result = await deploy(project.id, files);
  const aliases = result.alias || [];
  console.log(`\nREADY  https://${result.url}`);
  for (const a of aliases) console.log(`       https://${a}`);
  if (!domain && aliases.length) {
    // first deploy of a new project: now that the domain exists, record it and build once more so NEXT_PUBLIC_APP_URL is right
    const prod = aliases.find((a) => a.endsWith('.vercel.app')) || aliases[0];
    await pushEnv(project.id, `https://${prod}`);
    console.log('redeploying with NEXT_PUBLIC_APP_URL set');
    const again = await deploy(project.id, files);
    console.log(`\nREADY  https://${again.url}`);
    for (const a of again.alias || []) console.log(`       https://${a}`);
  }
})().catch((err) => {
  console.error('FALLO', err.message);
  process.exit(1);
});
