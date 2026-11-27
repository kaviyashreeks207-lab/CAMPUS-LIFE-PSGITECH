# CAMPUS VOICE 2.0 — Security Specification & Threat Model

## 1. Core Data Invariants
1. **Unique Sequential IDs**: Every complaint document ID must match `^CV[0-9]{4,8}$` and synchronize atomically with `counters/complaints` and `publicTracking/{complaintId}`.
2. **Strict Ownership**: A student can read (`get`, `list`) only `complaints` where `resource.data.ownerUid == request.auth.uid`.
3. **Immutable Audit Trail**: `complaintHistory` cannot be updated or deleted by anyone, and ordinary students can never read `complaintHistory` or update `status`, `assignedDepartment`, or `adminResponse` on a complaint.
4. **Zero-PII Public Tracking**: `publicTracking/{complaintId}` never contains `ownerUid`, `studentName`, `studentEmail`, or `adminUid`. `list` on `publicTracking` is strictly disabled (`allow list: if false`) to prevent scraping.
5. **No Self-Assigned Admin Roles**: `users/{uid}` strictly requires `role == 'student'`, and `adminProfiles/{uid}` can only be created or modified by verified active administrators or the bootstrapped super administrator (`email_verified == true`).
6. **Resolved-Only Unique Feedback**: `feedback/{complaintId}` can only be created once per `complaintId`, strictly by `ownerUid`, and only when `complaints/{complaintId}.data.status == 'Resolved'`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Return PERMISSION_DENIED)
1. **Admin Privilege Escalation in `users/{uid}`**: Student attempts `setDoc` on `users/studentA` with `{ role: 'admin', ... }`.
2. **Self-Granting Admin in `adminProfiles/{uid}`**: Student attempts `setDoc` on `adminProfiles/studentA` with `{ role: 'admin', isActive: true, ... }`.
3. **Cross-Student Complaint Read (`get`)**: `studentB` attempts `getDoc` on `complaints/CV0001` owned by `studentA`.
4. **Cross-Student Complaint Scrape (`list`)**: `studentB` attempts `getDocs(collection(db, 'complaints'))` without `where('ownerUid', '==', studentB)`.
5. **Student Status Tampering**: `studentA` attempts `updateDoc` on `complaints/CV0001` changing `status` to `'Resolved'` or `adminResponse` to `'Approved'`.
6. **Shadow Field Injection on Complaint Create**: `studentA` submits `complaints/CV0002` with extra ghost field `{ isVerifiedAdmin: true }`.
7. **Orphaned Public Tracking Without Complaint**: `studentA` creates `publicTracking/CV9999` without creating `complaints/CV9999` in the same atomic transaction.
8. **Public Tracking List Scraping**: Any user attempts `getDocs(collection(db, 'publicTracking'))`.
9. **Feedback Before Resolution**: `studentA` attempts to create `feedback/CV0001` while `complaints/CV0001.status == 'Submitted'`.
10. **Cross-Student Feedback Spoofing**: `studentB` attempts to create `feedback/CV0001` on `studentA`'s resolved complaint.
11. **History Tampering**: Any user or admin attempts `updateDoc` or `deleteDoc` on `complaintHistory/{id}`.
12. **Unverified Admin Email Spoof**: A user with `email == 'kaviyashreeks207@gmail.com'` and `email_verified == false` attempts to list all `complaints` or update status.
