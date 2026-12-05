import { NextRequest, NextResponse } from 'next/server';
import { generateStudentInsight } from '@/lib/ai/service';
import { adminAuth, adminFirestore, verifyIdToken } from '@/lib/firebase/admin';
import { handleStudentAnalysis } from './handler';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  const requestId = globalThis.crypto.randomUUID();
  const firestore = adminFirestore;
  const result = await handleStudentAnalysis(
    request.headers.get('authorization'),
    () => request.json(),
    {
      configured: Boolean(adminAuth && firestore),
      verifyIdToken,
      getRole: async (uid) => {
        if (!firestore) throw new Error('Firebase Admin Firestore is not configured');
        const profile = await firestore.collection('users').doc(uid).get();
        return profile.data()?.role;
      },
      generate: (context, diagnosticRequestId) =>
        generateStudentInsight(context, {
          retryCount: 0,
          throwOnFailure: true,
          requestId: diagnosticRequestId,
        }),
    },
    requestId,
  );

  return NextResponse.json(result.body, {
    status: result.status,
    headers: { 'X-AI-Diagnostic-ID': requestId },
  });
}
