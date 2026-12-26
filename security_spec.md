# MY LIFE OS — Firestore Security Spec (Phase 0)

## 1. Data Invariants
1. **Default-Deny Root**: Every path not explicitly matched is denied for both reads and writes.
2. **Strict Ownership Isolation**: Every document under `/users/{uid}/...` requires `request.auth != null && request.auth.uid == uid` and validates `data.uid == request.auth.uid`.
3. **PII Isolation**: Email addresses and auth provider metadata live strictly in `/users/{uid}/private/account` and are readable/writable only by the owning UID.
4. **Username Uniqueness**: `/usernames/{username}` allows creating a claim only when `username` matches `^[a-z0-9_]{3,30}$`, `uid == request.auth.uid`, and forbids reassignment to another UID on update.
5. **Immutable Ownership & Timestamps**: `uid` and `createdAt` cannot change after creation. `createdAt == request.time` on create; `updatedAt == request.time` on update.
6. **Path Variable & Payload Size Hardening**: Every doc ID matches `^[a-zA-Z0-9_\-]+$` and `<= 128` chars; all strings and arrays enforce strict size bounds.
7. **Shadow Field Rejection**: `create` enforces `hasAll` + `hasOnly`; `update` enforces `affectedKeys().hasOnly(...)` inside action checks wrapped by the entity validation helper.

## 2. Adversarial ("Dirty Dozen") Test Payloads
1. Unauthenticated read of `/users/alice/profile/main` -> `PERMISSION_DENIED`.
2. Authenticated user `bob` reading `/users/alice/journal/entry_1` -> `PERMISSION_DENIED`.
3. Authenticated user `bob` reading `/users/alice/private/account` -> `PERMISSION_DENIED`.
4. Authenticated user `bob` reading `/users/alice/transactions/tx_1` -> `PERMISSION_DENIED`.
5. `alice` creating `/users/alice/tasks/t1` with spoofed `uid: "bob"` -> `PERMISSION_DENIED`.
6. `alice` creating `/users/alice/profile/main` with ghost field `isAdmin: true` -> `PERMISSION_DENIED`.
7. `alice` updating `/users/alice/profile/main` to change immutable `uid` -> `PERMISSION_DENIED`.
8. `alice` updating `/users/alice/tasks/t1` to change immutable `createdAt` -> `PERMISSION_DENIED`.
9. `alice` creating `/users/alice/tasks/<200-char-invalid-id>` -> `PERMISSION_DENIED`.
10. `alice` creating `/usernames/Bad!Name` (fails lowercase regex) -> `PERMISSION_DENIED`.
11. `bob` deleting `/usernames/alice_name` owned by `alice` -> `PERMISSION_DENIED`.
12. `alice` creating `/users/alice/modules/arbitrary_unlisted_key` or with client-forged `createdAt` timestamp -> `PERMISSION_DENIED`.
