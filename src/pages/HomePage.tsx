import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  FilePlus2,
  FolderKanban,
  Loader2,
  MapPin,
  QrCode,
  SearchCheck,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { subscribeMyComplaints } from '../lib/firestoreService';
import { formatFirestoreDate, type ComplaintRecord } from '../types/campus';
import { PriorityIndicator, StatusIndicator } from '../components/StatusIndicator';

export function HomePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [complaints, setComplaints] = useState<ComplaintRecord[]>([]);
  const [loadingComplaints, setLoadingComplaints] = useState(false);
  const [trackInput, setTrackInput] = useState('');

  useEffect(() => {
    if (!user) {
      setComplaints([]);
      return;
    }
    setLoadingComplaints(true);
    const unsub = subscribeMyComplaints(
      user.uid,
      (rows) => {
        setComplaints(rows);
        setLoadingComplaints(false);
      },
      () => {
        setLoadingComplaints(false);
      }
    );
    return () => unsub();
  }, [user]);

  const totalCount = complaints.length;
  const pendingCount = complaints.filter(
    (c) => c.status === 'Submitted' || c.status === 'Under Review'
  ).length;
  const inProgressCount = complaints.filter((c) => c.status === 'In Progress').length;
  const resolvedCount = complaints.filter((c) => c.status === 'Resolved').length;

  const handleQuickTrack = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = trackInput.trim().toUpperCase();
    if (!cleaned) return;
    navigate(`/track?id=${encodeURIComponent(cleaned)}`);
  };

  return (
    <div className="space-y-8">
      {/* Hero Section with Authentic PSG iTech Campus Photograph */}
      <section className="relative rounded-2xl overflow-hidden border border-slate-200 bg-[#0F1E3D]">
        <img
          src="/images/psgitech-campus.jpg"
          alt="Main academic building of PSG Institute of Technology and Applied Research (PSG iTech), Neelambur, Coimbatore"
          className="absolute inset-0 w-full h-full object-cover object-center"
          referrerPolicy="no-referrer"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(115deg, rgba(10, 20, 40, 0.92) 0%, rgba(15, 30, 61, 0.84) 52%, rgba(91, 33, 182, 0.72) 100%)',
          }}
        />
        <div className="relative z-10 px-6 py-10 sm:px-10 sm:py-14 lg:px-12 lg:py-16 max-w-3xl">
          <p className="text-xs font-semibold tracking-wider text-purple-200 uppercase mb-3">
            PSG Institute of Technology and Applied Research · Neelambur, Coimbatore
          </p>
          <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold text-white tracking-tight leading-[1.12] text-balance">
            CAMPUS VOICE 2.0
          </h2>
          <p className="mt-3 text-lg sm:text-xl font-semibold text-purple-100">
            Your Campus. Your Voice. Your Change.
          </p>
          <p className="mt-3 text-sm sm:text-base text-slate-200 leading-relaxed max-w-2xl">
            Report classroom, laboratory, hostel, Wi-Fi, canteen, or facility issues with exact building and room numbers. Track real-time resolution directly with campus departments.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link
              to="/submit"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-sm font-semibold transition-colors min-h-[44px]"
            >
              <FilePlus2 className="w-4 h-4" />
              <span>Submit Complaint</span>
            </Link>
            <Link
              to="/track"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/25 text-sm font-semibold transition-colors min-h-[44px]"
            >
              <SearchCheck className="w-4 h-4" />
              <span>Track Complaint</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Student Dashboard Statistics */}
      <section aria-labelledby="student-stats-heading">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h3 id="student-stats-heading" className="text-lg font-bold text-[#0F1E3D]">
              {user ? 'Your Complaint Overview' : 'Student Portal Overview'}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {user
                ? `Live Firestore statistics for ${user.email}`
                : 'Sign in to view your personal complaint metrics and submission history'}
            </p>
          </div>
          {!user && (
            <Link
              to="/login"
              className="text-xs font-semibold text-[#6D28D9] hover:text-[#5B21B6] inline-flex items-center gap-1"
            >
              <span>Sign in to your account</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
              <span>Total Complaints</span>
              <FolderKanban className="w-4 h-4 text-[#0F1E3D]" />
            </div>
            <p className="mt-2 text-2xl sm:text-3xl font-bold text-[#0F1E3D] tabular-nums">
              {loadingComplaints ? '—' : totalCount}
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
              <span>Pending Review</span>
              <Clock className="w-4 h-4 text-amber-600" />
            </div>
            <p className="mt-2 text-2xl sm:text-3xl font-bold text-amber-700 tabular-nums">
              {loadingComplaints ? '—' : pendingCount}
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
              <span>In Progress</span>
              <Loader2 className="w-4 h-4 text-[#6D28D9]" />
            </div>
            <p className="mt-2 text-2xl sm:text-3xl font-bold text-[#6D28D9] tabular-nums">
              {loadingComplaints ? '—' : inProgressCount}
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
              <span>Resolved</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            </div>
            <p className="mt-2 text-2xl sm:text-3xl font-bold text-emerald-700 tabular-nums">
              {loadingComplaints ? '—' : resolvedCount}
            </p>
          </div>
        </div>
      </section>

      {/* Quick Track + Quick Actions Split */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Track Shortcut */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <h3 className="text-base font-bold text-[#0F1E3D]">
              Quick Complaint Tracking
            </h3>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              Enter a complaint ID (such as CV0001) to view real-time status updates and official department responses.
            </p>
            <form onSubmit={handleQuickTrack} className="mt-4 flex gap-2">
              <input
                type="text"
                value={trackInput}
                onChange={(e) => setTrackInput(e.target.value)}
                placeholder="e.g., CV0001"
                aria-label="Complaint ID"
                className="flex-1 min-w-0 px-3 py-2.5 text-sm font-mono uppercase border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-600/20 focus:border-purple-600"
              />
              <button
                type="submit"
                className="px-4 py-2.5 rounded-lg bg-[#0F1E3D] hover:bg-[#162b56] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                Track
              </button>
            </form>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-xs">
            <Link
              to="/kiosk"
              className="inline-flex items-center gap-1.5 font-semibold text-[#6D28D9] hover:text-[#5B21B6]"
            >
              <QrCode className="w-4 h-4" />
              <span>Open Physical Kiosk QR</span>
            </Link>
            <Link
              to="/admin"
              className="inline-flex items-center gap-1 text-slate-600 hover:text-[#0F1E3D] font-medium"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Admin</span>
            </Link>
          </div>
        </section>

        {/* Recent Complaints */}
        <section className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h3 className="text-base font-bold text-[#0F1E3D]">Recent Complaints</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Private view of your latest submitted issues
              </p>
            </div>
            <Link
              to="/my-complaints"
              className="text-xs font-semibold text-[#6D28D9] hover:text-[#5B21B6] inline-flex items-center gap-1 whitespace-nowrap"
            >
              <span>View all</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {!user ? (
            <div className="py-8 text-center border border-dashed border-slate-200 rounded-lg">
              <p className="text-sm font-medium text-slate-700">
                Sign in to see your personal complaint records
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Both named and anonymous submissions linked to your account appear here.
              </p>
              <div className="mt-4 flex justify-center gap-3">
                <Link
                  to="/login"
                  className="px-4 py-2 rounded-lg bg-[#0F1E3D] text-white text-xs font-semibold hover:bg-[#162b56]"
                >
                  Sign In
                </Link>
                <Link
                  to="/submit"
                  className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50"
                >
                  Submit Complaint
                </Link>
              </div>
            </div>
          ) : loadingComplaints ? (
            <div className="py-8 flex items-center justify-center gap-2 text-sm text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Loading your complaints...</span>
            </div>
          ) : complaints.length === 0 ? (
            <div className="py-8 text-center border border-dashed border-slate-200 rounded-lg">
              <p className="text-sm font-medium text-slate-700">No complaints submitted yet</p>
              <p className="text-xs text-slate-500 mt-1">
                Report an issue in a classroom, hostel, lab, or campus facility to receive a tracking ID.
              </p>
              <Link
                to="/submit"
                className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#6D28D9] text-white text-xs font-semibold hover:bg-[#5B21B6]"
              >
                <FilePlus2 className="w-3.5 h-3.5" />
                <span>Submit First Complaint</span>
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {complaints.slice(0, 5).map((item) => (
                <div
                  key={item.complaintId}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#0F1E3D] tabular-nums">
                        {item.complaintId}
                      </span>
                      <span className="text-slate-300">·</span>
                      <span className="text-xs font-semibold text-slate-800">{item.category}</span>
                      <span className="text-slate-300">·</span>
                      <PriorityIndicator priority={item.priority} />
                      {item.isAnonymous && (
                        <>
                          <span className="text-slate-300">·</span>
                          <span className="text-xs text-slate-500">Anonymous</span>
                        </>
                      )}
                    </div>
                    <p className="text-xs text-slate-600 mt-1 flex items-center gap-1 truncate">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">{item.locationSummary}</span>
                    </p>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                    <div className="text-right">
                      <StatusIndicator status={item.status} />
                      <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                        {formatFirestoreDate(item.createdAt)}
                      </p>
                    </div>
                    <Link
                      to={`/track?id=${item.complaintId}`}
                      className="px-3 py-1.5 rounded-md border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                    >
                      Track
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
