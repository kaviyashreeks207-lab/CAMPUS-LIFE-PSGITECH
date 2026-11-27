import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FilePlus2,
  Loader2,
  MapPin,
  MessageSquareHeart,
  SearchCheck,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { subscribeMyComplaints } from '../lib/firestoreService';
import {
  COMPLAINT_STATUSES,
  formatFirestoreDate,
  type ComplaintRecord,
  type ComplaintStatus,
} from '../types/campus';
import { AuthGatePanel } from '../components/AuthGatePanel';
import { PriorityIndicator, StatusIndicator } from '../components/StatusIndicator';

type FilterStatus = 'All' | ComplaintStatus;

export function MyComplaintsPage() {
  const { user, loading: authLoading } = useAuth();
  const [complaints, setComplaints] = useState<ComplaintRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<FilterStatus>('All');
  const [selected, setSelected] = useState<ComplaintRecord | null>(null);

  useEffect(() => {
    if (!user) {
      setComplaints([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const unsub = subscribeMyComplaints(
      user.uid,
      (rows) => {
        setComplaints(rows);
        setLoading(false);
      },
      () => {
        setLoading(false);
      }
    );
    return () => unsub();
  }, [user]);

  const filtered = useMemo(() => {
    if (filter === 'All') return complaints;
    return complaints.filter((c) => c.status === filter);
  }, [complaints, filter]);

  if (!authLoading && !user) {
    return (
      <div className="py-8">
        <AuthGatePanel
          heading="Sign in to view My Complaints"
          subheading="Only your personal complaints (including anonymous reports submitted from your account) are accessible here."
        />
      </div>
    );
  }

  const filterTabs: FilterStatus[] = ['All', ...COMPLAINT_STATUSES];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-[#0F1E3D]">My Complaints</h2>
          <p className="text-sm text-slate-600 mt-1">
            Private record of all complaints submitted from your account, including anonymous submissions.
          </p>
        </div>
        <Link
          to="/submit"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
        >
          <FilePlus2 className="w-4 h-4" />
          <span>New Complaint</span>
        </Link>
      </div>

      {/* Status Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-fit">
        {filterTabs.map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setFilter(tab)}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
              filter === tab
                ? 'bg-white text-[#0F1E3D] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 flex items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="w-5 h-5 animate-spin text-[#6D28D9]" />
          <span>Loading your complaint records...</span>
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <p className="text-base font-bold text-[#0F1E3D]">
            {filter === 'All'
              ? 'You have not submitted any complaints yet'
              : `No complaints with status "${filter}"`}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Submit a report to get a live sequential tracking ID (CV0001).
          </p>
          <Link
            to="/submit"
            className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#6D28D9] text-white text-xs font-semibold hover:bg-[#5B21B6]"
          >
            <FilePlus2 className="w-4 h-4" />
            <span>Submit Complaint</span>
          </Link>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-4">ID</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Location</th>
                  <th className="py-3 px-4">Priority</th>
                  <th className="py-3 px-4">Submitted</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((item) => (
                  <tr
                    key={item.complaintId}
                    className="hover:bg-slate-50/80 transition-colors cursor-pointer"
                    onClick={() => setSelected(item)}
                  >
                    <td className="py-3.5 px-4 font-mono text-xs font-bold text-[#0F1E3D] tabular-nums whitespace-nowrap">
                      {item.complaintId}
                    </td>
                    <td className="py-3.5 px-4 text-xs font-semibold text-slate-800 whitespace-nowrap">
                      {item.category}
                      {item.isAnonymous && (
                        <span className="text-slate-400 font-normal ml-1.5">· Anonymous</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600 max-w-xs truncate">
                      {item.locationSummary}
                    </td>
                    <td className="py-3.5 px-4">
                      <PriorityIndicator priority={item.priority} />
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                      {formatFirestoreDate(item.createdAt)}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusIndicator status={item.status} />
                    </td>
                    <td
                      className="py-3.5 px-4 text-right whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => setSelected(item)}
                        className="px-3 py-1.5 rounded-md border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        Details
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Detail Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5">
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
                <div className="mt-1.5">
                  <StatusIndicator status={selected.status} />
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close details"
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-sm">
              <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
                <p className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5" />
                  <span>Exact Location ({selected.locationType})</span>
                </p>
                <p className="font-semibold text-[#0F1E3D] mt-1">{selected.locationSummary}</p>
                {selected.locationType === 'College' && (
                  <p className="text-xs text-slate-600 mt-1 font-mono">
                    Building: {selected.collegeBuilding} · Dept: {selected.department} · Floor:{' '}
                    {selected.collegeFloor} · Room: {selected.collegeRoomNumber}
                  </p>
                )}
                {selected.locationType === 'Hostel' && (
                  <p className="text-xs text-slate-600 mt-1 font-mono">
                    Hostel: {selected.hostelName} · Block: {selected.hostelBlock} · Floor:{' '}
                    {selected.hostelFloor} · Room: {selected.hostelRoomNumber}
                  </p>
                )}
              </div>

              <div>
                <p className="text-xs font-semibold text-slate-500 mb-1">Description</p>
                <p className="text-slate-800 leading-relaxed">{selected.description}</p>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-lg border border-slate-200">
                  <p className="text-slate-500">Assigned Department</p>
                  <p className="font-semibold text-slate-900 mt-0.5">
                    {selected.assignedDepartment}
                  </p>
                </div>
                <div className="p-3 rounded-lg border border-slate-200">
                  <p className="text-slate-500">Privacy</p>
                  <p className="font-semibold text-slate-900 mt-0.5">
                    {selected.isAnonymous ? 'Anonymous' : selected.studentName || 'Named'}
                  </p>
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold text-slate-500 mb-1">
                  Official Administrator Response
                </p>
                <p className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-3">
                  {selected.adminResponse || 'Awaiting administrator response.'}
                </p>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-end gap-3">
              <Link
                to={`/track?id=${selected.complaintId}`}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                <SearchCheck className="w-3.5 h-3.5" />
                <span>Live Tracker</span>
              </Link>
              {selected.status === 'Resolved' && !selected.feedbackSubmitted && (
                <Link
                  to={`/feedback?id=${selected.complaintId}`}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#6D28D9] text-white text-xs font-semibold hover:bg-[#5B21B6]"
                >
                  <MessageSquareHeart className="w-3.5 h-3.5" />
                  <span>Give Feedback</span>
                </Link>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
