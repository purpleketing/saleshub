// Prints every lead in Firestore, archived ones included, newest first:
//   node scripts/list-leads.js
require('dotenv').config();
const { cert, initializeApp } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');

(async () => {
  const app = initializeApp({
    credential: cert({
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
    }),
  });
  const db = getFirestore(app);
  const snap = await db.collection('leads').orderBy('createdAt', 'desc').limit(100).get();
  for (const d of snap.docs) {
    const at = d.get('createdAt');
    const created = at && at.toDate ? at.toDate().toISOString().slice(0, 16) : '?';
    console.log(
      [
        d.id,
        created,
        (d.get('archivedAt') ? 'archived' : 'active').padEnd(8),
        String(d.get('stage') || '').padEnd(8),
        `${d.get('firstName') || ''} ${d.get('lastName') || ''}`.trim().padEnd(22),
        String(d.get('company') || '').padEnd(28),
        d.get('clientId') ? `client ${d.get('clientId')}` : '',
      ].join('  '),
    );
  }
  console.log(`${snap.size} leads`);
})().catch((err) => {
  console.error('FALLO', err.message);
  process.exit(1);
});
