# Fintellec Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **Strict Owner Isolation (PII & Financial Privacy)**: Every document under `/users/{userId}` and its subcollections (`expenses`, `budgets`, `goals`, `walletMovements`, `notifications`) is readable and writable strictly by the verified owner (`request.auth.uid == userId` and `request.auth.token.email_verified == true`).
2. **Master Gate Parent Existence**: Every subcollection write (`create`/`update`) verifies that the parent `/users/{userId}` document exists and belongs to `request.auth.uid`.
3. **Immutable Ownership & Timestamps**: `uid`, `ownerId`, and `createdAt` can never be mutated after creation. `createdAt == request.time` on create; `updatedAt == request.time` on update.
4. **No Shadow Fields**: Every `create` enforces `hasAll(...) && hasOnly(...)`; every `update` uses action-based `affectedKeys().hasOnly(...)` wrapped by `isValid[Entity](incoming())`.
5. **Path ID & String Size Hardening**: Every single-document path ID matches `^[a-zA-Z0-9_\-]+$` (`<= 128` chars), and every string and number enforces strict upper/lower bounds.
6. **Immutable Financial Ledger**: `walletMovements` are append-only (`update: if false`) so historical transfers cannot be tampered with.

## 2. The "Dirty Dozen" Adversarial Payloads (All Must Fail with PERMISSION_DENIED)
1. **Cross-user profile read**: `GET /users/victim-uid` as `attacker-uid`.
2. **Unverified email write**: `CREATE /users/attacker-uid` with `email_verified: false`.
3. **Shadow field injection on profile**: `CREATE /users/u1` containing extra key `isAdmin: true`.
4. **UID spoofing on expense create**: `CREATE /users/u1/expenses/e1` with `ownerId: "u2"`.
5. **Orphaned subcollection write**: `CREATE /users/u1/expenses/e1` when `/users/u1` does not exist.
6. **Oversized document ID poisoning**: `CREATE /users/u1/expenses/<200-char-id>`.
7. **Negative or zero expense amount**: `CREATE /users/u1/expenses/e2` with `amount: -500`.
8. **Invalid payment mode enum**: `CREATE /users/u1/expenses/e3` with `paymentMode: "Crypto"`.
9. **Client-spoofed `createdAt` timestamp**: `CREATE /users/u1/goals/g1` with backdated timestamp `2020-01-01T00:00:00Z`.
10. **Immutable field tampering on update**: `UPDATE /users/u1/goals/g1` modifying `ownerId` or `createdAt`.
11. **Ledger history tampering**: `UPDATE /users/u1/walletMovements/m1` altering `amount`.
12. **Blanket list query by non-owner**: `LIST /users/victim-uid/expenses` as `attacker-uid`.
