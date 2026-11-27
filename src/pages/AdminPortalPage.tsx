import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  ClipboardList,
  Clock,
  Layers,
  Loader2,
  MapPin,
  Search,
  ShieldAlert,
  Sparkles,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  fetchComplaintHistory,
  listAdminProfiles,
  removeAdminProfile,
  saveAdminProfile,
  subscribeAllComplaints,
  subscribeAllFeedback,
  updateComplaintByAdmin,
} from '../lib/firestoreService';
import { summarizeFeedbackWithAi, type AiFeedbackSummaryResult } from '../lib/apiClient';
import {
  ASSIGNABLE_DEPARTMENTS,
  COMPLAINT_CATEGORIES,
  COMPLAINT_PRIORITIES,
  COMPLAINT_STATUSES,
  detectRepeatedComplaints,
  formatFirestoreDate,
  type AdminProfile,
  type ComplaintHistoryRecord,
  type ComplaintPriority,
  type ComplaintRecord,
  type ComplaintStatus,
  type FeedbackRecord,
} from '../types/campus';
import { AuthGatePanel } from '../components/AuthGatePanel';
import { PriorityIndicator, StatusIndicator } from '../components/StatusIndicator';
import { ToastBanner, type NoticeMessage } from '../components/ToastBanner';

type AdminTab = 'queue' | 'repeated' | 'analytics' | 'roles';

export function AdminPortalPage() {
  const { user, isAdmin, isFullAdmin, adminProfile, loading: authLoading } = useAuth();
  const [activeTab, setActiveTab] = useState<AdminTab>('queue');

  const [complaints, setComplaints] = useState<ComplaintRecord[]>([]);
  const [feedbackItems, setFeedbackItems] = useState<FeedbackRecord[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [notice, setNotice] = useState<NoticeMessage | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [departmentFilter, setDepartmentFilter] = useState('All');

  // Detail & Update Modal
  const [selected, setSelected] = useState<ComplaintRecord | null>(null);
  const [editStatus, setEditStatus] = useState<ComplaintStatus>('Submitted');
  const [editDept, setEditDept] = useState('');
  const [editPriority, setEditPriority] = useState<ComplaintPriority>('Medium');
  const [editResponse, setEditResponse] = useState('');
  const [savingUpdate, setSavingUpdate] = useState(false);
  const [historyItems, setHistoryItems] = useState<ComplaintHistoryRecord[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // AI Executive Summary
  const [aiSummary, setAiSummary] = useState<AiFeedbackSummaryResult | null>(null);
  const [aiSummaryLoading, setAiSummaryLoading] = useState(false);

  // Admin Role Management
  const [adminProfiles, setAdminProfiles] = useState<AdminProfile[]>([]);
  const [newAdminUid, setNewAdminUid] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminRole, setNewAdminRole] = useState<'admin' | 'department_admin'>('department_admin');
  const [newAdminDept, setNewAdminDept] = useState<string>(ASSIGNABLE_DEPARTMENTS[0]);
  const [savingRole, setSavingRole] = useState(false);

  useEffect(() => {
    if (!user || !isAdmin) {
      setLoadingData(false);
      return;
    }
    setLoadingData(true);
    const unsubComplaints = subscribeAllComplaints(
      (rows) => {
        setComplaints(rows);
        setLoadingData(false);
      },
      (err) => {
        setNotice({ type: 'error', message: err.message });
        setLoadingData(false);
      }
    );
    const unsubFeedback = subscribeAllFeedback((items) => {
      setFeedbackItems(items);
    });
    return () => {
      unsubComplaints();
      unsubFeedback();
    };
  }, [user, isAdmin]);

  useEffect(() => {
    if (activeTab === 'roles' && isFullAdmin) {
      void listAdminProfiles().then(setAdminProfiles).catch(() => {});
    }
  }, [activeTab, isFullAdmin]);

  const scopedComplaints = useMemo(() => {
    if (
      adminProfile?.role === 'department_admin' &&
      adminProfile.assignedDepartment &&
      adminProfile.assignedDepartment !== 'All'
    ) {
      return complaints.filter((c) => c.assignedDepartment === adminProfile.assignedDepartment);
    }
    return complaints;
  }, [complaints, adminProfile]);

  const filteredComplaints = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scopedComplaints.filter((c) => {
      if (categoryFilter !== 'All' && c.category !== categoryFilter) return false;
      if (priorityFilter !== 'All' && c.priority !== priorityFilter) return false;
      if (statusFilter !== 'All' && c.status !== statusFilter) return false;
      if (departmentFilter !== 'All' && c.assignedDepartment !== departmentFilter) return false;
      if (!q) return true;

      const haystack = [
        c.complaintId,
        c.category,
        c.description,
        c.locationSummary,
        c.collegeBuilding,
        c.department,
        c.collegeRoomNumber,
        c.hostelName,
        c.hostelBlock,
        c.hostelRoomNumber,
        c.facilityName,
        c.specificLocation,
        c.assignedDepartment,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      return haystack.includes(q);
    });
  }, [
    scopedComplaints,
    searchQuery,
    categoryFilter,
    priorityFilter,
    statusFilter,
    departmentFilter,
  ]);

  const repeatedClusters = useMemo(
    () => detectRepeatedComplaints(scopedComplaints),
    [scopedComplaints]
  );

  // Real Analytics Derived from Firestore Records
  const analytics = useMemo(() => {
    const total = scopedComplaints.length;
    const pending = scopedComplaints.filter(
      (c) => c.status === 'Submitted' || c.status === 'Under Review'
    ).length;
    const inProgress = scopedComplaints.filter((c) => c.status === 'In Progress').length;
    const resolved = scopedComplaints.filter((c) => c.status === 'Resolved').length;
    const rejected = scopedComplaints.filter((c) => c.status === 'Rejected').length;

    const totalFeedback = feedbackItems.length;
    const avgRating =
      totalFeedback > 0
        ? (feedbackItems.reduce((acc, f) => acc + f.rating, 0) / totalFeedback).toFixed(2)
        : '0.00';

    const deptMap = new Map<string, { department: string; Total: number; Resolved: number; Pending: number }>();
    for (const dept of ASSIGNABLE_DEPARTMENTS) {
      deptMap.set(dept, { department: dept.replace(' Administration', ' Admin').replace(' Management', ' Mgmt'), Total: 0, Resolved: 0, Pending: 0 });
    }
    for (const c of scopedComplaints) {
      const key = c.assignedDepartment || 'Facilities Management';
      const existing = deptMap.get(key) ?? {
        department: key,
        Total: 0,
        Resolved: 0,
        Pending: 0,
      };
      existing.Total += 1;
      if (c.status === 'Resolved') existing.Resolved += 1;
      if (c.status !== 'Resolved' && c.status !== 'Rejected') existing.Pending += 1;
      deptMap.set(key, existing);
    }

    const catMap = new Map<string, number>();
    for (const cat of COMPLAINT_CATEGORIES) catMap.set(cat, 0);
    for (const c of scopedComplaints) {
      catMap.set(c.category, (catMap.get(c.category) ?? 0) + 1);
    }

    const buildingMap = new Map<string, number>();
    const hostelBlockMap = new Map<string, number>();
    const roomMap = new Map<string, number>();

    for (const c of scopedComplaints) {
      if (c.locationType === 'College' && c.collegeBuilding) {
        buildingMap.set(c.collegeBuilding, (buildingMap.get(c.collegeBuilding) ?? 0) + 1);
        if (c.collegeRoomNumber) {
          const label = `${c.collegeBuilding} · Room ${c.collegeRoomNumber}`;
          roomMap.set(label, (roomMap.get(label) ?? 0) + 1);
        }
      } else if (c.locationType === 'Hostel' && c.hostelName) {
        const blockLabel = `${c.hostelName} · Block ${c.hostelBlock || 'N/A'}`;
        hostelBlockMap.set(blockLabel, (hostelBlockMap.get(blockLabel) ?? 0) + 1);
        if (c.hostelRoomNumber) {
          const roomLabel = `${c.hostelName} Block ${c.hostelBlock || '-'} · Room ${c.hostelRoomNumber}`;
          roomMap.set(roomLabel, (roomMap.get(roomLabel) ?? 0) + 1);
        }
      } else if (c.facilityName) {
        buildingMap.set(c.facilityName, (buildingMap.get(c.facilityName) ?? 0) + 1);
      }
    }

    const sortTop = (m: Map<string, number>) =>
      Array.from(m.entries())
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 8);

    return {
      total,
      pending,
      inProgress,
      resolved,
      rejected,
      totalFeedback,
      avgRating,
      departmentChart: Array.from(deptMap.values()),
      categoryChart: Array.from(catMap.entries()).map(([category, count]) => ({
        category,
        count,
      })),
      byBuilding: sortTop(buildingMap),
      byHostelBlock: sortTop(hostelBlockMap),
      byRoom: sortTop(roomMap),
    };
  }, [scopedComplaints, feedbackItems]);

  const openComplaintDrawer = async (complaint: ComplaintRecord) => {
    setSelected(complaint);
    setEditStatus(complaint.status);
    setEditDept(complaint.assignedDepartment);
    setEditPriority(complaint.priority);
    setEditResponse(complaint.adminResponse);
    setLoadingHistory(true);
    try {
      const history = await fetchComplaintHistory(complaint.complaintId);
      setHistoryItems(history);
    } catch {
      setHistoryItems([]);
    } finally {
      setLoadingHistory(false);
    }
  };

  const handleSaveUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !user || savingUpdate) return;
    setSavingUpdate(true);
    try {
      await updateComplaintByAdmin({
        complaint: selected,
        newStatus: editStatus,
        newDepartment: editDept,
        newPriority: editPriority,
        adminResponse: editResponse,
        adminUid: user.uid,
        adminEmail: user.email || 'admin',
      });
      setNotice({
        type: 'success',
        message: `Updated ${selected.complaintId} to ${editStatus} (${editDept}). Public tracker and audit history updated.`,
      });
      setSelected(null);
    } catch (err) {
      setNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to update complaint.',
      });
    } finally {
      setSavingUpdate(false);
    }
  };

  const handleGenerateAiSummary = async () => {
    setAiSummaryLoading(true);
    try {
      const feedbackById = new Map(feedbackItems.map((f) => [f.complaintId, f]));
      const payload = scopedComplaints.slice(0, 35).map((c) => {
        const fb = feedbackById.get(c.complaintId);
        return {
          category: c.category,
          department: c.assignedDepartment,
          location: c.locationSummary,
          status: c.status,
          rating: fb ? fb.rating : null,
          comment: fb ? fb.comments : c.description.slice(0, 140),
        };
      });
      const res = await summarizeFeedbackWithAi(payload);
      setAiSummary(res);
    } catch {
      setAiSummary({
        configured: false,
        error: 'Unable to reach AI summary endpoint.',
      });
    } finally {
      setAiSummaryLoading(false);
    }
  };

  const handleSaveAdminRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAdminUid.trim() || !newAdminEmail.trim() || !newAdminName.trim()) return;
    setSavingRole(true);
    try {
      await saveAdminProfile({
        uid: newAdminUid,
        email: newAdminEmail,
        displayName: newAdminName,
        role: newAdminRole,
        assignedDepartment: newAdminRole === 'admin' ? 'All' : newAdminDept,
        isActive: true,
        isNew: true,
      });
      setNewAdminUid('');
      setNewAdminEmail('');
      setNewAdminName('');
      const refreshed = await listAdminProfiles();
      setAdminProfiles(refreshed);
      setNotice({ type: 'success', message: 'Administrator profile saved in Firestore.' });
    } catch (err) {
      setNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to save admin profile.',
      });
    } finally {
      setSavingRole(false);
    }
  };

  if (authLoading) {
    return (
      <div className="py-16 flex items-center justify-center gap-2 text-sm text-slate-600">
        <Loader2 className="w-5 h-5 animate-spin text-[#6D28D9]" />
        <span>Verifying administrator session...</span>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="py-8">
        <AuthGatePanel
          heading="Administrator Portal Sign-In"
          subheading="Sign in with a verified campus administrator account. Access is enforced through Firestore adminProfiles and Security Rules."
        />
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="max-w-xl mx-auto bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-4">
        <div className="w-12 h-12 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <h2 className="text-xl font-bold text-[#0F1E3D]">Administrator Permissions Required</h2>
        <p className="text-sm text-slate-600 leading-relaxed">
          Your account (<span className="font-semibold">{user.email}</span>) does not currently hold an active administrator profile in <code className="font-mono text-xs">adminProfiles</code>.
        </p>
        <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 text-left text-xs space-y-1">
          <p className="font-semibold text-slate-700">Your Firebase UID (for Super Admin assignment):</p>
          <p className="font-mono text-slate-600 break-all">{user.uid}</p>
        </div>
        <p className="text-xs text-slate-500">
          For security, hardcoded admin passwords are disabled. A verified campus super-administrator must grant role access in the Admin Role Management panel.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-[#0F1E3D]">Administrator Portal</h2>
          <p className="text-xs text-slate-500 mt-1">
            Signed in as {user.email} · Role:{' '}
            <span className="font-semibold text-slate-700">
              {adminProfile?.role === 'department_admin'
                ? `Department Admin (${adminProfile.assignedDepartment})`
                : 'Campus Administrator'}
            </span>
          </p>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-fit">
          <button
            type="button"
            onClick={() => setActiveTab('queue')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
              activeTab === 'queue' ? 'bg-white text-[#0F1E3D] shadow-xs' : 'text-slate-600'
            }`}
          >
            <ClipboardList className="w-3.5 h-3.5" />
            <span>Complaints ({scopedComplaints.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('repeated')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
              activeTab === 'repeated' ? 'bg-white text-[#0F1E3D] shadow-xs' : 'text-slate-600'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Repeated ({repeatedClusters.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('analytics')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
              activeTab === 'analytics' ? 'bg-white text-[#0F1E3D] shadow-xs' : 'text-slate-600'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>Analytics</span>
          </button>
          {isFullAdmin && (
            <button
              type="button"
              onClick={() => setActiveTab('roles')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                activeTab === 'roles' ? 'bg-white text-[#0F1E3D] shadow-xs' : 'text-slate-600'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Admin Roles</span>
            </button>
          )}
        </div>
      </div>

      {notice && <ToastBanner notice={notice} onClose={() => setNotice(null)} />}

      {/* TAB 1: COMPLAINT QUEUE */}
      {activeTab === 'queue' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
            <div className="lg:col-span-2 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search ID (CV0001), room (306, 204), block, building..."
                aria-label="Search complaints"
                className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-600/20 focus:border-purple-600"
              />
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filter by category"
              className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
            >
              <option value="All">All Categories</option>
              {COMPLAINT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              aria-label="Filter by priority"
              className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
            >
              <option value="All">All Priorities</option>
              {COMPLAINT_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter by status"
              className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
            >
              <option value="All">All Statuses</option>
              {COMPLAINT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <select
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              aria-label="Filter by department"
              className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
            >
              <option value="All">All Departments</option>
              {ASSIGNABLE_DEPARTMENTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          {loadingData ? (
            <div className="bg-white border border-slate-200 rounded-xl p-12 flex items-center justify-center gap-2 text-sm text-slate-500">
              <Loader2 className="w-5 h-5 animate-spin text-[#6D28D9]" />
              <span>Loading campus complaints from Firestore...</span>
            </div>
          ) : filteredComplaints.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
              <p className="text-base font-bold text-[#0F1E3D]">No matching complaints</p>
              <p className="text-xs text-slate-500 mt-1">
                Adjust your search query or filters to view other campus records.
              </p>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                      <th className="py-3 px-4">ID</th>
                      <th className="py-3 px-4">Category</th>
                      <th className="py-3 px-4">Exact Location</th>
                      <th className="py-3 px-4">Department</th>
                      <th className="py-3 px-4">Priority</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Manage</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {filteredComplaints.map((c) => (
                      <tr key={c.complaintId} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3.5 px-4 font-mono font-bold text-[#0F1E3D] tabular-nums whitespace-nowrap">
                          {c.complaintId}
                        </td>
                        <td className="py-3.5 px-4 font-semibold text-slate-800 whitespace-nowrap">
                          {c.category}
                          {c.isAnonymous && (
                            <span className="text-slate-400 font-normal ml-1">· Anon</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-slate-600 max-w-xs truncate">
                          {c.locationSummary}
                        </td>
                        <td className="py-3.5 px-4 text-slate-700 whitespace-nowrap">
                          {c.assignedDepartment}
                        </td>
                        <td className="py-3.5 px-4">
                          <PriorityIndicator priority={c.priority} />
                        </td>
                        <td className="py-3.5 px-4">
                          <StatusIndicator status={c.status} />
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openComplaintDrawer(c)}
                            className="px-3 py-1.5 rounded-md bg-[#0F1E3D] text-white font-semibold hover:bg-[#162b56]"
                          >
                            Review
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: REPEATED COMPLAINT DETECTION */}
      {activeTab === 'repeated' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <h3 className="text-base font-bold text-[#0F1E3D]">
              Repeated Complaint Clusters (Same Category + Exact Location)
            </h3>
            <p className="text-xs text-slate-600 mt-1">
              Automatically groups two or more real database records sharing the same category, building/hostel block, and room number.
            </p>
          </div>

          {repeatedClusters.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
              <p className="text-sm font-bold text-[#0F1E3D]">No repeated complaint clusters detected</p>
              <p className="text-xs text-slate-500 mt-1">
                Clusters appear automatically whenever 2+ complaints report the same category at the same room or facility.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {repeatedClusters.map((cluster) => (
                <div
                  key={cluster.locationKey}
                  className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold text-amber-700 flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        <span className="tabular-nums">{cluster.count} Related Reports</span>
                      </p>
                      <h4 className="text-sm font-bold text-[#0F1E3D] mt-1">{cluster.category}</h4>
                      <p className="text-xs text-slate-600 mt-0.5 flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{cluster.locationSummary}</span>
                      </p>
                    </div>
                    <StatusIndicator status={cluster.latestStatus} />
                  </div>

                  <div className="pt-2 border-t border-slate-100 flex flex-wrap gap-2">
                    {cluster.complaints.map((comp) => (
                      <button
                        key={comp.complaintId}
                        type="button"
                        onClick={() => openComplaintDrawer(comp)}
                        className="px-2.5 py-1 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 font-mono text-xs font-semibold text-[#0F1E3D] tabular-nums"
                      >
                        {comp.complaintId}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: ANALYTICS */}
      {activeTab === 'analytics' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs text-slate-500">Total</p>
              <p className="text-2xl font-bold text-[#0F1E3D] mt-1 tabular-nums">{analytics.total}</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs text-slate-500">Pending</p>
              <p className="text-2xl font-bold text-amber-700 mt-1 tabular-nums">{analytics.pending}</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs text-slate-500">In Progress</p>
              <p className="text-2xl font-bold text-[#6D28D9] mt-1 tabular-nums">{analytics.inProgress}</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs text-slate-500">Resolved</p>
              <p className="text-2xl font-bold text-emerald-700 mt-1 tabular-nums">{analytics.resolved}</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs text-slate-500">Rejected</p>
              <p className="text-2xl font-bold text-red-700 mt-1 tabular-nums">{analytics.rejected}</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs text-slate-500">Avg Rating ({analytics.totalFeedback})</p>
              <p className="text-2xl font-bold text-[#0F1E3D] mt-1 tabular-nums">
                {analytics.avgRating} / 5
              </p>
            </div>
          </div>

          {/* Gemini AI Executive Summary */}
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-[#0F1E3D]">
                  AI Feedback & Trend Summary (Gemini Server-Side)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Synthesizes anonymized complaint records and post-resolution ratings into actionable campus insights.
                </p>
              </div>
              <button
                type="button"
                onClick={handleGenerateAiSummary}
                disabled={aiSummaryLoading || scopedComplaints.length === 0}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-xs font-semibold disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                {aiSummaryLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                <span>Summarize with Gemini</span>
              </button>
            </div>

            {aiSummary && (
              <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-2">
                {aiSummary.error ? (
                  <p className="text-slate-700">{aiSummary.error}</p>
                ) : (
                  <>
                    <p className="font-semibold text-[#0F1E3D] leading-relaxed">
                      {aiSummary.executiveSummary}
                    </p>
                    {aiSummary.topActionItems && aiSummary.topActionItems.length > 0 && (
                      <ul className="list-disc list-inside space-y-1 text-slate-700 pt-1">
                        {aiSummary.topActionItems.map((item, idx) => (
                          <li key={idx}>{item}</li>
                        ))}
                      </ul>
                    )}
                  </>
                )}
              </div>
            )}
          </section>

          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="bg-white border border-slate-200 rounded-xl p-6">
              <h3 className="text-sm font-bold text-[#0F1E3D] mb-4">
                Department Resolution Breakdown
              </h3>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.departmentChart} margin={{ top: 5, right: 10, left: -15, bottom: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="department" tick={{ fontSize: 10 }} angle={-18} textAnchor="end" height={50} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar dataKey="Pending" fill="#d97706" radius={[3, 3, 0, 0]} />
                    <Bar dataKey="Resolved" fill="#16a34a" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="bg-white border border-slate-200 rounded-xl p-6">
              <h3 className="text-sm font-bold text-[#0F1E3D] mb-4">
                Complaints by Category
              </h3>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.categoryChart} margin={{ top: 5, right: 10, left: -15, bottom: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="category" tick={{ fontSize: 10 }} angle={-18} textAnchor="end" height={50} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="count" name="Complaints" fill="#6D28D9" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>

          {/* Location Analytics Tables */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <section className="bg-white border border-slate-200 rounded-xl p-5">
              <h3 className="text-sm font-bold text-[#0F1E3D] mb-3">By Building / Facility</h3>
              {analytics.byBuilding.length === 0 ? (
                <p className="text-xs text-slate-500">No academic building records yet.</p>
              ) : (
                <ul className="divide-y divide-slate-100 text-xs">
                  {analytics.byBuilding.map((row) => (
                    <li key={row.name} className="py-2 flex items-center justify-between gap-2">
                      <span className="text-slate-700 truncate">{row.name}</span>
                      <span className="font-mono font-bold text-[#0F1E3D] tabular-nums">{row.count}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="bg-white border border-slate-200 rounded-xl p-5">
              <h3 className="text-sm font-bold text-[#0F1E3D] mb-3">By Hostel Block</h3>
              {analytics.byHostelBlock.length === 0 ? (
                <p className="text-xs text-slate-500">No hostel block records yet.</p>
              ) : (
                <ul className="divide-y divide-slate-100 text-xs">
                  {analytics.byHostelBlock.map((row) => (
                    <li key={row.name} className="py-2 flex items-center justify-between gap-2">
                      <span className="text-slate-700 truncate">{row.name}</span>
                      <span className="font-mono font-bold text-[#0F1E3D] tabular-nums">{row.count}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="bg-white border border-slate-200 rounded-xl p-5">
              <h3 className="text-sm font-bold text-[#0F1E3D] mb-3">Top Room Numbers</h3>
              {analytics.byRoom.length === 0 ? (
                <p className="text-xs text-slate-500">No room number records yet.</p>
              ) : (
                <ul className="divide-y divide-slate-100 text-xs">
                  {analytics.byRoom.map((row) => (
                    <li key={row.name} className="py-2 flex items-center justify-between gap-2">
                      <span className="text-slate-700 truncate">{row.name}</span>
                      <span className="font-mono font-bold text-[#0F1E3D] tabular-nums">{row.count}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      )}

      {/* TAB 4: ADMIN ROLE MANAGEMENT */}
      {activeTab === 'roles' && isFullAdmin && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleSaveAdminRole}
            className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4 h-fit"
          >
            <div className="flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-[#6D28D9]" />
              <h3 className="text-base font-bold text-[#0F1E3D]">
                Authorize Administrator / Dept Head
              </h3>
            </div>
            <p className="text-xs text-slate-500">
              Grant role access in <code className="font-mono">adminProfiles</code> using the user&apos;s verified Firebase UID.
            </p>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Firebase UID *</label>
              <input
                type="text"
                value={newAdminUid}
                onChange={(e) => setNewAdminUid(e.target.value)}
                placeholder="Paste user UID"
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Verified Email *</label>
              <input
                type="email"
                value={newAdminEmail}
                onChange={(e) => setNewAdminEmail(e.target.value)}
                placeholder="staff@psgitech.ac.in"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Display Name *</label>
              <input
                type="text"
                value={newAdminName}
                onChange={(e) => setNewAdminName(e.target.value)}
                placeholder="Dr. / Prof. Name"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Role</label>
                <select
                  value={newAdminRole}
                  onChange={(e) => setNewAdminRole(e.target.value as 'admin' | 'department_admin')}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  <option value="department_admin">Department Admin</option>
                  <option value="admin">Full Administrator</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Department</label>
                <select
                  value={newAdminDept}
                  disabled={newAdminRole === 'admin'}
                  onChange={(e) => setNewAdminDept(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white disabled:opacity-50"
                >
                  {ASSIGNABLE_DEPARTMENTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={savingRole}
              className="w-full py-2.5 rounded-lg bg-[#0F1E3D] text-white text-xs font-semibold hover:bg-[#162b56] disabled:opacity-50"
            >
              {savingRole ? 'Saving...' : 'Save Admin Profile'}
            </button>
          </form>

          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h3 className="text-base font-bold text-[#0F1E3D]">Active Admin Profiles</h3>
            {adminProfiles.length === 0 ? (
              <p className="text-xs text-slate-500">
                No additional delegated admin profiles configured yet. Your verified super-admin account remains active.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {adminProfiles.map((prof) => (
                  <div key={prof.uid} className="py-3 flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <p className="font-bold text-[#0F1E3D] truncate">{prof.displayName}</p>
                      <p className="text-slate-600 truncate">
                        {prof.email} · {prof.role} ({prof.assignedDepartment})
                      </p>
                      <p className="font-mono text-[11px] text-slate-400 truncate">{prof.uid}</p>
                    </div>
                    {prof.uid !== user.uid && (
                      <button
                        type="button"
                        onClick={async () => {
                          await removeAdminProfile(prof.uid);
                          setAdminProfiles(await listAdminProfiles());
                        }}
                        className="px-3 py-1.5 rounded border border-red-200 text-red-700 font-semibold hover:bg-red-50 shrink-0"
                      >
                        Revoke
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ADMIN REVIEW & HISTORY MODAL */}
      {selected && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-2xl w-full max-h-[92vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-100">
              <div>
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span className="font-mono text-base font-bold text-[#0F1E3D] tabular-nums">
                    {selected.complaintId}
                  </span>
                  <span>·</span>
                  <span>{selected.category}</span>
                  <span>·</span>
                  <PriorityIndicator priority={selected.priority} />
                </div>
                <p className="text-xs text-slate-600 mt-1">
                  Submitted {formatFirestoreDate(selected.createdAt)} ·{' '}
                  {selected.isAnonymous
                    ? 'Anonymous Submission'
                    : `${selected.studentName || 'Student'} (${selected.studentEmail || 'No email'})`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close review modal"
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1">
              <p className="font-semibold text-[#0F1E3D]">
                {selected.locationType}: {selected.locationSummary}
              </p>
              {selected.locationType === 'College' && (
                <p className="font-mono text-slate-600">
                  Building: {selected.collegeBuilding} | Dept: {selected.department} | Floor:{' '}
                  {selected.collegeFloor} | Room: {selected.collegeRoomNumber}
                </p>
              )}
              {selected.locationType === 'Hostel' && (
                <p className="font-mono text-slate-600">
                  Hostel: {selected.hostelName} | Block: {selected.hostelBlock} | Floor:{' '}
                  {selected.hostelFloor} | Room: {selected.hostelRoomNumber}
                </p>
              )}
              {selected.locationType === 'Other campus facility' && (
                <p className="text-slate-600">
                  Facility: {selected.facilityName} | Spot: {selected.specificLocation}{' '}
                  {selected.additionalLocationDetails ? `| Notes: ${selected.additionalLocationDetails}` : ''}
                </p>
              )}
            </div>

            <div>
              <p className="text-xs font-semibold text-slate-500 mb-1">Student Description</p>
              <p className="text-sm text-slate-800 leading-relaxed">{selected.description}</p>
            </div>

            <form onSubmit={handleSaveUpdate} className="space-y-4 pt-3 border-t border-slate-100">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as ComplaintStatus)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    {COMPLAINT_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Assigned Department
                  </label>
                  <select
                    value={editDept}
                    onChange={(e) => setEditDept(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    {ASSIGNABLE_DEPARTMENTS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Priority</label>
                  <select
                    value={editPriority}
                    onChange={(e) => setEditPriority(e.target.value as ComplaintPriority)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    {COMPLAINT_PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Official Administrator Response (Visible on Student & Public Tracker)
                </label>
                <textarea
                  rows={3}
                  maxLength={2000}
                  value={editResponse}
                  onChange={(e) => setEditResponse(e.target.value)}
                  placeholder="Enter official status note or resolution summary..."
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingUpdate}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-xs font-semibold disabled:opacity-50"
                >
                  {savingUpdate ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  )}
                  <span>Save & Update Live Tracker</span>
                </button>
              </div>
            </form>

            {/* Immutable Complaint History */}
            <div className="pt-4 border-t border-slate-100">
              <h4 className="text-xs font-bold text-[#0F1E3D] mb-2 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                <span>Immutable Audit History</span>
              </h4>
              {loadingHistory ? (
                <p className="text-xs text-slate-500">Loading audit trail...</p>
              ) : historyItems.length === 0 ? (
                <p className="text-xs text-slate-500">No history entries recorded.</p>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg max-h-48 overflow-y-auto">
                  {historyItems.map((h) => (
                    <div key={h.id} className="p-3 text-xs space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#0F1E3D]">
                          {h.previousStatus} → {h.newStatus}
                        </span>
                        <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                          {formatFirestoreDate(h.timestamp)}
                        </span>
                      </div>
                      <p className="text-slate-600">
                        Dept: {h.previousDepartment} → {h.newDepartment} · By: {h.adminEmail}
                      </p>
                      {h.officialResponse && (
                        <p className="text-slate-700">{h.officialResponse}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
