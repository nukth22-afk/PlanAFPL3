# Firestore Security Specification (PlanAFPL3 Auth & User Logs)

## 1. Data Invariants
1. **Strict Authentication & Email Verification**: Every read/write requires `request.auth != null`. Every write and admin check requires `request.auth.token.email_verified == true`.
2. **PII Isolation (`/users/{uid}` and `/activityLogs/{logId}`)**: Both collections store user email addresses (PII). Single-document reads (`get`) and queries (`list`) are strictly restricted to the owning user (`uid == request.auth.uid`) or a verified administrator (`isAdmin()`).
3. **No Self-Assigned Roles**: Users can only create `/users/{uid}` with `role == 'user'`, cannot modify `role`, `uid`, `email`, or `createdAt` on update, and cannot write to `/admins/{adminId}`.
4. **Immutable Audit Trail (`/activityLogs/{logId}`)**: Log entries are append-only (`allow update, delete: if false`). Incoming `uid` must equal `request.auth.uid`, `email` must equal `request.auth.token.email`, and `createdAt` must equal `request.time`.
5. **Path & Size Hardening**: All document IDs (`uid`, `logId`, `adminId`) are validated with `isValidId()` on single-doc operations, and every string field has strict `.size()` bounds.

## 2. "Dirty Dozen" Adversarial Payloads (Must All Return PERMISSION_DENIED)
1. **Unauthenticated read of `/users/u1`**: No auth token.
2. **Unauthenticated create in `/activityLogs/log_1`**: No auth token.
3. **Unverified email spoofing admin**: `auth.token.email = "nuk.cs57@gmail.com"`, `email_verified = false`, reading `/activityLogs/other_log`.
4. **Cross-user PII read**: User `u2` calling `get` on `/users/u1`.
5. **Cross-user activity log read**: User `u2` calling `get` on `/activityLogs/log_of_u1`.
6. **Unscoped list query on `/activityLogs`**: Non-admin `u2` querying `/activityLogs` without `where('uid', '==', 'u2')`.
7. **Self-assigned admin privilege on create**: User `u2` creating `/users/u2` with `{ role: "admin", ... }`.
8. **Privilege escalation on update**: User `u2` updating `/users/u2` to change `role` from `"user"` to `"admin"`.
9. **Shadow field injection**: User `u2` creating `/activityLogs/log_2` with an extra undeclared field `{ isVerified: true }`.
10. **Identity spoofing in activity log**: User `u2` creating `/activityLogs/log_3` with `{ uid: "u1", email: "victim@gmail.com" }`.
11. **Backdated timestamp tampering**: User `u2` creating `/activityLogs/log_4` with a client-forged `createdAt` not equal to `request.time`.
12. **Audit log tampering / deletion**: User `u2` attempting `update` or `delete` on their own `/activityLogs/log_own`, or injecting a 200-char poisoned `logId`.
