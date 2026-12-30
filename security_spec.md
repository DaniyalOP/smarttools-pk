# Security Specification (Firestore Rules TDD)

## 1. Data Invariants
1. Only verified admins (`request.auth.token.email_verified == true` AND either bootstrapped email `junaidiqbal533@gmail.com` or UID present in `/admins/{uid}`) may create, update, or delete `/toolConfigs/{toolSlug}`, `/siteSettings/{settingId}`, or `/admins/{userId}`.
2. Public visitors may read `/toolConfigs/{toolSlug}` (bounded list/get) and `/siteSettings/general` (get only) because they contain zero PII.
3. `/admins/{userId}` is strictly private to verified admins (no public get or list).
4. Every `updatedBy` / `createdBy` field must match `request.auth.uid`.
5. Every `updatedAt` / `createdAt` field must equal `request.time`.
6. Every document ID must match `^[a-zA-Z0-9_\-]+$` with length <= 128.
7. `tutorialVideoUrl` must be empty or begin with `https://` with length <= 500 (blocking `javascript:` and `http:` injection).
8. No shadow/ghost fields are allowed on create or update (`hasAll` + `hasOnly` + `affectedKeys().hasOnly`).

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Anonymous Write**: Unauthenticated client writes `/toolConfigs/invoice-generator`.
2. **Non-Admin Signed-In Write**: Verified regular user writes `/toolConfigs/invoice-generator`.
3. **Spoofed Unverified Admin Email**: User with `email == 'junaidiqbal533@gmail.com'` and `email_verified == false` writes `/siteSettings/general`.
4. **Shadow Field Injection (Create)**: Admin creates `/toolConfigs/invoice-generator` with extra key `"isSuper": true`.
5. **Shadow Field Injection (Update)**: Admin updates `/toolConfigs/invoice-generator` with extra key `"views": 99999`.
6. **JavaScript URL Injection**: Admin sets `"tutorialVideoUrl": "javascript:alert(1)"`.
7. **ID Poisoning**: Admin creates `/toolConfigs/bad$id` with invalid characters or >128 char slug.
8. **Slug Mismatch**: Admin writes `/toolConfigs/jpg-to-png` with `"toolSlug": "png-to-jpg"`.
9. **UID Spoofing**: Admin writes `"updatedBy": "another-uid"`.
10. **Client Timestamp Forgery**: Admin writes `"updatedAt": "2020-01-01T00:00:00Z"` instead of server timestamp.
11. **Oversized String DoS**: Admin writes 2,000-character `"tutorialNote"`.
12. **Self-Assigned Admin Escalation**: Regular user creates `/admins/{theirUid}` to grant themselves admin privileges.
