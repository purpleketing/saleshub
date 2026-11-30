// Two placeholder leads to try the Leads section with:
//   node scripts/seed-leads.js
// Safe to run again: a lead whose email already exists is skipped.
// Dana is brand new (nothing sent); Marcus got Email 1 five days ago, so his
// Email 2 shows as overdue in the list and on the dashboard.
require('dotenv').config();
const { cert, initializeApp } = require('firebase-admin/app');
const { FieldValue, getFirestore, Timestamp } = require('firebase-admin/firestore');

const EMAIL = (process.env.SEED_ADMIN_EMAILS || '').split(',')[0].trim();
const daysAgo = (n) => Timestamp.fromDate(new Date(Date.now() - n * 86400000));

const LEADS = [
  {
    firstName: 'Dana',
    lastName: 'Rivera',
    company: 'Stay Conmigo Rentals',
    email: 'dana.rivera@example.com',
    title: 'Owner',
    website: 'stayconmigo.example.com',
    source: 'Test lead',
    sender: 'Alex',
    stage: 'new',
    sentAt: { 1: null, 2: null, 3: null },
    note: null,
  },
  {
    firstName: 'Marcus',
    lastName: 'Lee',
    company: 'Coastal Cleaning Co',
    email: 'marcus.lee@example.com',
    title: 'Operations Manager',
    website: 'coastalcleaning.example.com',
    source: 'Test lead',
    sender: 'Alex',
    stage: 'email1',
    sentAt: { 1: daysAgo(5), 2: null, 3: null },
    note: 'Opened the first email twice, no reply yet.',
  },
];

(async () => {
  const app = initializeApp({
    credential: cert({
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
    }),
  });
  const db = getFirestore(app);
  const owner = (await db.collection('users').where('email', '==', EMAIL).limit(1).get()).docs[0];
  if (!owner) throw new Error(`no user in Firestore for ${EMAIL}`);

  for (const { note, ...lead } of LEADS) {
    const existing = await db.collection('leads').where('email', '==', lead.email).limit(1).get();
    if (!existing.empty && !existing.docs[0].get('archivedAt')) {
      console.log(`skip   ${lead.firstName} ${lead.lastName} (already there)`);
      continue;
    }
    const now = FieldValue.serverTimestamp();
    const ref = db.collection('leads').doc();
    const batch = db.batch();
    batch.create(ref, { ...lead, clientId: null, ownerId: owner.id, archivedAt: null, createdAt: now, updatedAt: now });
    if (note) batch.create(ref.collection('notes').doc(), { authorId: owner.id, body: note, createdAt: now, updatedAt: now });
    await batch.commit();
    console.log(`added  ${lead.firstName} ${lead.lastName}, ${lead.company}  /leads/${ref.id}`);
  }
})().catch((err) => {
  console.error('FALLO', err.message);
  process.exit(1);
});
