import type { Timestamp } from 'firebase/firestore';

export const COMPLAINT_CATEGORIES = [
  'Hostel',
  'Classroom',
  'Canteen',
  'Transportation',
  'Wi-Fi and Internet',
  'Laboratory',
  'Library',
  'Other facilities',
] as const;

export type ComplaintCategory = (typeof COMPLAINT_CATEGORIES)[number];

export const COMPLAINT_PRIORITIES = ['Low', 'Medium', 'High', 'Urgent'] as const;
export type ComplaintPriority = (typeof COMPLAINT_PRIORITIES)[number];

export const COMPLAINT_STATUSES = [
  'Submitted',
  'Under Review',
  'In Progress',
  'Resolved',
  'Rejected',
] as const;
export type ComplaintStatus = (typeof COMPLAINT_STATUSES)[number];

export const LOCATION_TYPES = ['College', 'Hostel', 'Other campus facility'] as const;
export type LocationType = (typeof LOCATION_TYPES)[number];

export const SATISFACTION_LEVELS = [
  'Very satisfied',
  'Satisfied',
  'Neutral',
  'Dissatisfied',
  'Very dissatisfied',
] as const;
export type SatisfactionLevel = (typeof SATISFACTION_LEVELS)[number];

export const ASSIGNABLE_DEPARTMENTS = [
  'Hostel Administration',
  'Academic Administration',
  'Canteen Management',
  'Transport Department',
  'IT Department',
  'Laboratory Administration',
  'Library Administration',
  'Facilities Management',
] as const;

export const PSG_COLLEGE_BUILDINGS = [
  'Academic Block A',
  'Academic Block B',
  'Academic Block C (E-Block)',
  'Administrative Block',
  'AI & Data Science Innovation Wing',
  'Central Library Block',
  'Engineering Labs Complex',
  'Convention & Auditorium Center',
] as const;

export const PSG_ACADEMIC_DEPARTMENTS = [
  'AI & DS',
  'CSE',
  'ECE',
  'EEE',
  'Mechanical Engineering',
  'Civil Engineering',
  'CSBS',
  'Science & Humanities',
] as const;

export const PSG_HOSTELS = [
  'Girls Hostel',
  'Boys Hostel',
  'International / PG Hostel',
] as const;

export const PSG_OTHER_FACILITIES = [
  'Main Canteen & Food Court',
  'College Bus & Transport Bay',
  'Indoor Sports Complex',
  'Outdoor Grounds & Parking',
  'Campus Wi-Fi Courtyard',
  'Medical & First-Aid Room',
] as const;

export const PRODUCTION_KIOSK_URL =
  'https://ais-pre-7vejzabqcfcrjbedptmeik-1011262307089.asia-east1.run.app/?page=submit';

export const SUPER_ADMIN_EMAIL = 'kaviyashreeks207@gmail.com';

export function suggestDepartmentForCategory(category: ComplaintCategory): string {
  const map: Record<ComplaintCategory, string> = {
    Hostel: 'Hostel Administration',
    Classroom: 'Academic Administration',
    Canteen: 'Canteen Management',
    Transportation: 'Transport Department',
    'Wi-Fi and Internet': 'IT Department',
    Laboratory: 'Laboratory Administration',
    Library: 'Library Administration',
    'Other facilities': 'Facilities Management',
  };
  return map[category] || 'Facilities Management';
}

export function formatComplaintId(seqNumber: number): string {
  return `CV${String(seqNumber).padStart(4, '0')}`;
}

export interface LocationInput {
  locationType: LocationType;
  collegeBuilding?: string | null;
  department?: string | null;
  collegeFloor?: string | null;
  collegeRoomNumber?: string | null;
  hostelName?: string | null;
  hostelBlock?: string | null;
  hostelFloor?: string | null;
  hostelRoomNumber?: string | null;
  facilityName?: string | null;
  specificLocation?: string | null;
  additionalLocationDetails?: string | null;
}

export function buildLocationMetadata(
  category: ComplaintCategory,
  loc: LocationInput
): { locationKey: string; locationSummary: string } {
  const norm = (v?: string | null) => (v ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
  const clean = (v?: string | null) => (v ?? '').trim();

  if (loc.locationType === 'College') {
    const building = clean(loc.collegeBuilding);
    const dept = clean(loc.department);
    const floor = clean(loc.collegeFloor);
    const room = clean(loc.collegeRoomNumber);
    const summaryParts = [
      building,
      dept,
      floor ? `Floor ${floor}` : '',
      room ? `Room ${room}` : '',
    ].filter(Boolean);
    const locationSummary = summaryParts.join(' · ') || 'College Campus';
    const locationKey = `college|${norm(building)}|${norm(room)}|${norm(category)}`.slice(0, 200);
    return { locationKey, locationSummary: locationSummary.slice(0, 250) };
  }

  if (loc.locationType === 'Hostel') {
    const hostel = clean(loc.hostelName);
    const block = clean(loc.hostelBlock);
    const floor = clean(loc.hostelFloor);
    const room = clean(loc.hostelRoomNumber);
    const summaryParts = [
      hostel,
      block ? `Block ${block}` : '',
      floor ? `Floor ${floor}` : '',
      room ? `Room ${room}` : '',
    ].filter(Boolean);
    const locationSummary = summaryParts.join(' · ') || 'Campus Hostel';
    const locationKey = `hostel|${norm(hostel)}|${norm(block)}|${norm(room)}|${norm(category)}`.slice(0, 200);
    return { locationKey, locationSummary: locationSummary.slice(0, 250) };
  }

  const facility = clean(loc.facilityName);
  const specific = clean(loc.specificLocation);
  const summaryParts = [facility, specific].filter(Boolean);
  const locationSummary = summaryParts.join(' · ') || 'Other Campus Facility';
  const locationKey = `facility|${norm(facility)}|${norm(specific)}|${norm(category)}`.slice(0, 200);
  return { locationKey, locationSummary: locationSummary.slice(0, 250) };
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
  role: 'student';
  department: string;
  rollNumber: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface AdminProfile {
  uid: string;
  email: string;
  displayName: string;
  role: 'admin' | 'department_admin';
  assignedDepartment: string;
  isActive: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ComplaintRecord {
  complaintId: string;
  ownerUid: string;
  isAnonymous: boolean;
  studentName: string;
  studentEmail: string;
  category: ComplaintCategory;
  priority: ComplaintPriority;
  description: string;
  locationType: LocationType;
  collegeBuilding: string | null;
  department: string | null;
  collegeFloor: string | null;
  collegeRoomNumber: string | null;
  hostelName: string | null;
  hostelBlock: string | null;
  hostelFloor: string | null;
  hostelRoomNumber: string | null;
  facilityName: string | null;
  specificLocation: string | null;
  additionalLocationDetails: string | null;
  locationKey: string;
  locationSummary: string;
  assignedDepartment: string;
  status: ComplaintStatus;
  adminResponse: string;
  feedbackSubmitted: boolean;
  aiSuggestedCategory: string | null;
  aiSuggestedPriority: string | null;
  aiSentiment: string | null;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface TimelineStep {
  status: ComplaintStatus;
  department: string;
  note: string;
  timestamp: string;
}

export interface PublicTrackingRecord {
  complaintId: string;
  category: ComplaintCategory;
  priority: ComplaintPriority;
  locationType: LocationType;
  locationSummary: string;
  assignedDepartment: string;
  status: ComplaintStatus;
  adminResponse: string;
  timeline: TimelineStep[];
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ComplaintHistoryRecord {
  id: string;
  complaintId: string;
  previousStatus: string;
  newStatus: ComplaintStatus;
  previousDepartment: string;
  newDepartment: string;
  adminUid: string;
  adminEmail: string;
  officialResponse: string;
  timestamp?: Timestamp;
}

export interface FeedbackRecord {
  complaintId: string;
  ownerUid: string;
  rating: number;
  satisfactionLevel: SatisfactionLevel;
  comments: string;
  assignedDepartment: string;
  category: string;
  createdAt?: Timestamp;
}

export interface RepeatedIssueCluster {
  locationKey: string;
  category: ComplaintCategory;
  locationSummary: string;
  count: number;
  latestStatus: ComplaintStatus;
  complaintIds: string[];
  complaints: ComplaintRecord[];
}

export function detectRepeatedComplaints(complaints: ComplaintRecord[]): RepeatedIssueCluster[] {
  const groups = new Map<string, ComplaintRecord[]>();
  for (const c of complaints) {
    const list = groups.get(c.locationKey) ?? [];
    list.push(c);
    groups.set(c.locationKey, list);
  }
  const clusters: RepeatedIssueCluster[] = [];
  for (const [locationKey, items] of groups.entries()) {
    if (items.length >= 2) {
      const sorted = [...items].sort((a, b) => {
        const tA = a.updatedAt?.toMillis() ?? 0;
        const tB = b.updatedAt?.toMillis() ?? 0;
        return tB - tA;
      });
      clusters.push({
        locationKey,
        category: sorted[0].category,
        locationSummary: sorted[0].locationSummary,
        count: sorted.length,
        latestStatus: sorted[0].status,
        complaintIds: sorted.map((x) => x.complaintId),
        complaints: sorted,
      });
    }
  }
  return clusters.sort((a, b) => b.count - a.count);
}

export function formatFirestoreDate(ts?: Timestamp | null): string {
  if (!ts) return 'Just now';
  try {
    const date = ts.toDate();
    return date.toLocaleString('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  } catch {
    return '—';
  }
}
