import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  buildLocationMetadata,
  formatComplaintId,
  suggestDepartmentForCategory,
  type AdminProfile,
  type ComplaintCategory,
  type ComplaintHistoryRecord,
  type ComplaintPriority,
  type ComplaintRecord,
  type ComplaintStatus,
  type FeedbackRecord,
  type LocationInput,
  type PublicTrackingRecord,
  type SatisfactionLevel,
  type TimelineStep,
  type UserProfile,
} from '../types/campus';

export async function syncStudentUserProfile(user: User): Promise<UserProfile | null> {
  const path = `users/${user.uid}`;
  try {
    const userRef = doc(db, 'users', user.uid);
    const snap = await getDoc(userRef);
    const displayName = (user.displayName || user.email?.split('@')[0] || 'PSG iTech Student').slice(0, 100);
    const email = (user.email || 'student@psgitech.ac.in').slice(0, 150);
    const photoURL = (user.photoURL || '').slice(0, 500);

    if (!snap.exists()) {
      const payload: UserProfile = {
        uid: user.uid,
        displayName,
        email,
        photoURL,
        role: 'student',
        department: '',
        rollNumber: '',
      };
      await setDoc(userRef, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return payload;
    }

    const existing = snap.data() as UserProfile;
    if (existing.displayName !== displayName || existing.photoURL !== photoURL) {
      await updateDoc(userRef, {
        displayName,
        photoURL,
        updatedAt: serverTimestamp(),
      });
    }
    return existing;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function fetchAdminProfile(uid: string): Promise<AdminProfile | null> {
  const path = `adminProfiles/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'adminProfiles', uid));
    if (!snap.exists()) return null;
    const data = snap.data() as AdminProfile;
    return data.isActive ? data : null;
  } catch {
    return null;
  }
}

export async function listAdminProfiles(): Promise<AdminProfile[]> {
  const path = 'adminProfiles';
  try {
    const snap = await getDocs(collection(db, 'adminProfiles'));
    return snap.docs.map((d) => d.data() as AdminProfile);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveAdminProfile(input: {
  uid: string;
  email: string;
  displayName: string;
  role: 'admin' | 'department_admin';
  assignedDepartment: string;
  isActive: boolean;
  isNew: boolean;
}): Promise<void> {
  const path = `adminProfiles/${input.uid}`;
  try {
    const ref = doc(db, 'adminProfiles', input.uid.trim());
    if (input.isNew) {
      await setDoc(ref, {
        uid: input.uid.trim(),
        email: input.email.trim().slice(0, 150),
        displayName: input.displayName.trim().slice(0, 100),
        role: input.role,
        assignedDepartment: input.assignedDepartment.trim().slice(0, 100),
        isActive: input.isActive,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        displayName: input.displayName.trim().slice(0, 100),
        role: input.role,
        assignedDepartment: input.assignedDepartment.trim().slice(0, 100),
        isActive: input.isActive,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function removeAdminProfile(uid: string): Promise<void> {
  const path = `adminProfiles/${uid}`;
  try {
    await deleteDoc(doc(db, 'adminProfiles', uid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export interface SubmitComplaintInput extends LocationInput {
  ownerUid: string;
  isAnonymous: boolean;
  studentName: string;
  studentEmail: string;
  category: ComplaintCategory;
  priority: ComplaintPriority;
  description: string;
  assignedDepartment?: string;
  aiSuggestedCategory?: string | null;
  aiSuggestedPriority?: string | null;
  aiSentiment?: string | null;
}

export async function submitComplaintAtomic(
  input: SubmitComplaintInput
): Promise<{ complaintId: string; locationSummary: string; assignedDepartment: string }> {
  const path = 'complaints/transaction';
  try {
    const cleanOpt = (v?: string | null, max = 100): string | null => {
      const s = (v ?? '').trim();
      return s.length > 0 ? s.slice(0, max) : null;
    };

    const assignedDepartment = (
      input.assignedDepartment?.trim() || suggestDepartmentForCategory(input.category)
    ).slice(0, 100);

    const { locationKey, locationSummary } = buildLocationMetadata(input.category, input);

    const result = await runTransaction(db, async (transaction) => {
      const counterRef = doc(db, 'counters', 'complaints');
      const counterSnap = await transaction.get(counterRef);
      const nextNum = counterSnap.exists()
        ? Number((counterSnap.data() as { lastNumber: number }).lastNumber) + 1
        : 1;

      const complaintId = formatComplaintId(nextNum);
      const complaintRef = doc(db, 'complaints', complaintId);
      const trackingRef = doc(db, 'publicTracking', complaintId);
      const historyRef = doc(db, 'complaintHistory', `${complaintId}_init_${Date.now()}`);

      const nowIso = new Date().toISOString();

      transaction.set(counterRef, {
        lastNumber: nextNum,
        updatedAt: serverTimestamp(),
      });

      const complaintPayload = {
        complaintId,
        ownerUid: input.ownerUid,
        isAnonymous: input.isAnonymous,
        studentName: input.isAnonymous ? '' : input.studentName.trim().slice(0, 100),
        studentEmail: input.isAnonymous ? '' : input.studentEmail.trim().slice(0, 150),
        category: input.category,
        priority: input.priority,
        description: input.description.trim().slice(0, 2000),
        locationType: input.locationType,
        collegeBuilding: input.locationType === 'College' ? cleanOpt(input.collegeBuilding, 100) : null,
        department: input.locationType === 'College' ? cleanOpt(input.department, 100) : null,
        collegeFloor: input.locationType === 'College' ? cleanOpt(input.collegeFloor, 20) : null,
        collegeRoomNumber: input.locationType === 'College' ? cleanOpt(input.collegeRoomNumber, 30) : null,
        hostelName: input.locationType === 'Hostel' ? cleanOpt(input.hostelName, 100) : null,
        hostelBlock: input.locationType === 'Hostel' ? cleanOpt(input.hostelBlock, 30) : null,
        hostelFloor: input.locationType === 'Hostel' ? cleanOpt(input.hostelFloor, 20) : null,
        hostelRoomNumber: input.locationType === 'Hostel' ? cleanOpt(input.hostelRoomNumber, 30) : null,
        facilityName: input.locationType === 'Other campus facility' ? cleanOpt(input.facilityName, 120) : null,
        specificLocation:
          input.locationType === 'Other campus facility' ? cleanOpt(input.specificLocation, 150) : null,
        additionalLocationDetails:
          input.locationType === 'Other campus facility'
            ? cleanOpt(input.additionalLocationDetails, 300)
            : null,
        locationKey,
        locationSummary,
        assignedDepartment,
        status: 'Submitted' as ComplaintStatus,
        adminResponse: '',
        feedbackSubmitted: false,
        aiSuggestedCategory: cleanOpt(input.aiSuggestedCategory, 60),
        aiSuggestedPriority: cleanOpt(input.aiSuggestedPriority, 30),
        aiSentiment: cleanOpt(input.aiSentiment, 40),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      const initialStep: TimelineStep = {
        status: 'Submitted',
        department: assignedDepartment,
        note: `Complaint logged and routed to ${assignedDepartment}.`,
        timestamp: nowIso,
      };

      const trackingPayload = {
        complaintId,
        category: input.category,
        priority: input.priority,
        locationType: input.locationType,
        locationSummary,
        assignedDepartment,
        status: 'Submitted' as ComplaintStatus,
        adminResponse: '',
        timeline: [initialStep],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      const historyPayload = {
        complaintId,
        previousStatus: 'None',
        newStatus: 'Submitted' as ComplaintStatus,
        previousDepartment: 'Unassigned',
        newDepartment: assignedDepartment,
        adminUid: input.ownerUid,
        adminEmail: input.isAnonymous ? 'anonymous-student' : input.studentEmail.trim().slice(0, 150),
        officialResponse: 'Complaint submitted by student.',
        timestamp: serverTimestamp(),
      };

      transaction.set(complaintRef, complaintPayload);
      transaction.set(trackingRef, trackingPayload);
      transaction.set(historyRef, historyPayload);

      return { complaintId, locationSummary, assignedDepartment };
    });

    return result;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export function subscribeMyComplaints(
  ownerUid: string,
  onData: (complaints: ComplaintRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'complaints';
  const q = query(
    collection(db, 'complaints'),
    where('ownerUid', '==', ownerUid),
    orderBy('createdAt', 'desc')
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const records = snapshot.docs.map((d) => d.data() as ComplaintRecord);
      onData(records);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (e) {
        onError?.(e instanceof Error ? e : new Error(String(e)));
      }
    }
  );
}

export function subscribeAllComplaints(
  onData: (complaints: ComplaintRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'complaints';
  const q = query(collection(db, 'complaints'), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const records = snapshot.docs.map((d) => d.data() as ComplaintRecord);
      onData(records);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (e) {
        onError?.(e instanceof Error ? e : new Error(String(e)));
      }
    }
  );
}

export function subscribePublicTracking(
  complaintId: string,
  onData: (record: PublicTrackingRecord | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const cleanId = complaintId.trim().toUpperCase();
  const path = `publicTracking/${cleanId}`;
  return onSnapshot(
    doc(db, 'publicTracking', cleanId),
    (snapshot) => {
      if (!snapshot.exists()) {
        onData(null);
        return;
      }
      onData(snapshot.data() as PublicTrackingRecord);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (e) {
        onError?.(e instanceof Error ? e : new Error(String(e)));
      }
    }
  );
}

export async function fetchComplaintHistory(complaintId: string): Promise<ComplaintHistoryRecord[]> {
  const path = 'complaintHistory';
  try {
    const q = query(
      collection(db, 'complaintHistory'),
      where('complaintId', '==', complaintId),
      orderBy('timestamp', 'desc')
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<ComplaintHistoryRecord, 'id'>),
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function updateComplaintByAdmin(params: {
  complaint: ComplaintRecord;
  newStatus: ComplaintStatus;
  newDepartment: string;
  newPriority: ComplaintPriority;
  adminResponse: string;
  adminUid: string;
  adminEmail: string;
}): Promise<void> {
  const { complaint, newStatus, newDepartment, newPriority, adminResponse, adminUid, adminEmail } = params;
  const path = `complaints/${complaint.complaintId}`;
  try {
    const trackingSnap = await getDoc(doc(db, 'publicTracking', complaint.complaintId));
    const existingTimeline: TimelineStep[] = trackingSnap.exists()
      ? ((trackingSnap.data() as PublicTrackingRecord).timeline ?? [])
      : [];

    const nextStep: TimelineStep = {
      status: newStatus,
      department: newDepartment.slice(0, 100),
      note: (adminResponse.trim() || `Status updated to ${newStatus} (${newDepartment}).`).slice(0, 500),
      timestamp: new Date().toISOString(),
    };

    const nextTimeline = [...existingTimeline, nextStep].slice(-25);

    const batch = writeBatch(db);
    const complaintRef = doc(db, 'complaints', complaint.complaintId);
    const trackingRef = doc(db, 'publicTracking', complaint.complaintId);
    const historyRef = doc(db, 'complaintHistory', `${complaint.complaintId}_${Date.now()}`);

    batch.update(complaintRef, {
      status: newStatus,
      assignedDepartment: newDepartment.slice(0, 100),
      priority: newPriority,
      adminResponse: adminResponse.trim().slice(0, 2000),
      updatedAt: serverTimestamp(),
    });

    if (trackingSnap.exists()) {
      batch.update(trackingRef, {
        status: newStatus,
        assignedDepartment: newDepartment.slice(0, 100),
        priority: newPriority,
        adminResponse: adminResponse.trim().slice(0, 2000),
        timeline: nextTimeline,
        updatedAt: serverTimestamp(),
      });
    }

    batch.set(historyRef, {
      complaintId: complaint.complaintId,
      previousStatus: complaint.status,
      newStatus,
      previousDepartment: complaint.assignedDepartment,
      newDepartment: newDepartment.slice(0, 100),
      adminUid,
      adminEmail: adminEmail.slice(0, 150),
      officialResponse: adminResponse.trim().slice(0, 2000),
      timestamp: serverTimestamp(),
    });

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function submitFeedbackAtomic(params: {
  complaint: ComplaintRecord;
  ownerUid: string;
  rating: number;
  satisfactionLevel: SatisfactionLevel;
  comments: string;
}): Promise<void> {
  const { complaint, ownerUid, rating, satisfactionLevel, comments } = params;
  const path = `feedback/${complaint.complaintId}`;
  try {
    const batch = writeBatch(db);
    const feedbackRef = doc(db, 'feedback', complaint.complaintId);
    const complaintRef = doc(db, 'complaints', complaint.complaintId);

    batch.set(feedbackRef, {
      complaintId: complaint.complaintId,
      ownerUid,
      rating: Math.round(Math.min(5, Math.max(1, rating))),
      satisfactionLevel,
      comments: comments.trim().slice(0, 1000),
      assignedDepartment: complaint.assignedDepartment.slice(0, 100),
      category: complaint.category.slice(0, 60),
      createdAt: serverTimestamp(),
    });

    batch.update(complaintRef, {
      feedbackSubmitted: true,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export function subscribeMyFeedback(
  ownerUid: string,
  onData: (items: FeedbackRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'feedback';
  const q = query(
    collection(db, 'feedback'),
    where('ownerUid', '==', ownerUid),
    orderBy('createdAt', 'desc')
  );
  return onSnapshot(
    q,
    (snapshot) => {
      onData(snapshot.docs.map((d) => d.data() as FeedbackRecord));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (e) {
        onError?.(e instanceof Error ? e : new Error(String(e)));
      }
    }
  );
}

export function subscribeAllFeedback(
  onData: (items: FeedbackRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'feedback';
  const q = query(collection(db, 'feedback'), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snapshot) => {
      onData(snapshot.docs.map((d) => d.data() as FeedbackRecord));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (e) {
        onError?.(e instanceof Error ? e : new Error(String(e)));
      }
    }
  );
}
