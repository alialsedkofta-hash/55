# Security Specification — Craftsman Accounts & Completion Fee Ledger

## 1. Data Invariants
1. Every document ID matches `^[a-zA-Z0-9_\-]+$` with length `<= 128`.
2. All writes require an authenticated user with `email_verified == true`.
3. User profiles (`/users/{userId}`) contain PII (`email`, `phone`, `vodafoneCashNumber`) and are strictly readable only by the owner (`request.auth.uid == userId`) or the verified admin.
4. No user may self-assign `role: "admin"` on registration or update their own `role`, `uid`, `email`, or `createdAt`.
5. Only the verified admin (`alialsedkofta@gmail.com` with `email_verified == true`, or a trusted doc in `/admins/{uid}`) may update `/platform/config` or change a fee's `paymentStatus` to `paid` or `waived`.
6. Completing a bid (`status: "accepted" -> "completed"`) must atomically create its matching `/platformFees/{bidId}` document with `paymentStatus: "pending_settlement"` and consistent `netAmount == offeredAmount - feeAmount`.
7. Completed bids and settled (`paid` / `waived`) fee records are terminal and locked from non-admin edits.
8. Financial ledger documents (`/platformFees/{feeId}`, `/users/{userId}/transactions/{txId}`) cannot be deleted from the client.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated read of `/users/{uid}`** — no `request.auth`.
2. **Unverified email write to `/users/{uid}`** — `email_verified: false`.
3. **Self-assigned admin role on `/users/{uid}` create** — `{ role: "admin" }`.
4. **Shadow ghost field on `/users/{uid}` create** — `{ ..., isVerified: true }`.
5. **Cross-user PII read on `/users/{otherUid}`** — authenticated non-admin reads another craftsman's profile.
6. **Blanket list query on `/platformFees` without `userId == auth.uid` filter** — non-admin lists all fees.
7. **Admin email spoofing** — `email: "alialsedkofta@gmail.com"` with `email_verified: false` updating `/platform/config`.
8. **Forged paid fee on create** — craftsman creates `/platformFees/{bidId}` with `paymentStatus: "paid"`.
9. **Math tampering on fee create** — `grossAmount: 1000, feeAmount: 100, netAmount: 1000`.
10. **Non-admin marking fee as paid on update** — craftsman updates `paymentStatus` from `pending_settlement` to `paid`.
11. **Updating a completed bid** — craftsman tries to alter `offeredAmount` or `status` after `status == "completed"`.
12. **ID poisoning / oversized string** — creating a bid with 200-char ID or 2000-char `note`.
