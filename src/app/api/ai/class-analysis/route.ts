import { NextRequest, NextResponse } from 'next/server';
import { AiRouter } from '@/lib/ai/router';
import { adminAuth, adminFirestore, verifyIdToken } from '@/lib/firebase/admin';
import { handleClassAnalysis } from './handler';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  const requestId = globalThis.crypto.randomUUID();
  const firestore = adminFirestore;
  const result = await handleClassAnalysis(
    request.headers.get('authorization'),
    () => request.json(),
    {
      configured: Boolean(adminAuth && firestore),
      verifyIdToken,
      getRole: async (uid) => {
        if (!firestore) {
          throw new Error('Firebase Admin Firestore is not configured');
        }
        const profile = await firestore.collection('users').doc(uid).get();
        return profile.data()?.role;
      },
      generate: (payload, diagnosticRequestId) =>
        AiRouter.createDefault().generate(payload, diagnosticRequestId),
    },
    requestId,
  );

  return NextResponse.json(result.body, {
    status: result.status,
    headers: { 'X-AI-Diagnostic-ID': requestId },
  });
}
