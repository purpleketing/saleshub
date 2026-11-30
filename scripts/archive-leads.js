// Archives leads by id (soft delete, same as the Archive button):
//   node scripts/archive-leads.js <leadId> [<leadId> ...]
require('dotenv').config();
const { cert, initializeApp } = require('firebase-admin/app');
const { FieldValue, getFirestore } = require('firebase-admin/firestore');

const ids = process.argv.slice(2);
if (!ids.length) {
  console.error('usage: node scripts/archive-leads.js <leadId> [<leadId> ...]');
  process.exit(1);
}

(async () => {
  const app = initializeApp({
    credential: cert({
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
    }),
  });
  const db = getFirestore(app);
  for (const id of ids) {
    const ref = db.collection('leads').doc(id);
    const snap = await ref.get();
    if (!snap.exists) {
      console.log(`missing  ${id}`);
      continue;
    }
    await ref.update({ archivedAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
    console.log(`archived ${id}  ${snap.get('firstName') || ''} ${snap.get('lastName') || ''}  ${snap.get('company') || ''}`);
  }
})().catch((err) => {
  console.error('FALLO', err.message);
  process.exit(1);
});
