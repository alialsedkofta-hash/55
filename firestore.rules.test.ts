/**
 * Security TDD verification spec for firestore.rules covering the "Dirty Dozen"
 * payloads documented in security_spec.md.
 *
 * Run against the Firebase Local Emulator Suite when configured:
 *   firebase emulators:exec --only firestore "npx vitest run firestore.rules.test.ts"
 */

export const DIRTY_DOZEN_EXPECTATIONS = [
  { id: 1, name: 'Unauthenticated read /users/{uid}', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'Unverified email write /users/{uid}', expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Self-assigned role admin on create', expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'Shadow field isVerified on user create', expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Cross-user PII read /users/{otherUid}', expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'Blanket list /platformFees without userId scope', expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'Admin email spoof with email_verified=false', expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'Forged paymentStatus=paid on fee create', expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'Math tampering feeAmount+netAmount!=grossAmount', expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Non-admin marking fee paid on update', expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Updating completed bid (terminal state)', expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'ID poisoning / oversized note > 500 chars', expected: 'PERMISSION_DENIED' },
] as const;
