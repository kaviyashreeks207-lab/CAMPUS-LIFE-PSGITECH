import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Building2,
  CheckCircle2,
  Clock,
  Loader2,
  MapPin,
  SearchCheck,
  Shield,
  XCircle,
} from 'lucide-react';
import { subscribePublicTracking } from '../lib/firestoreService';
import {
  formatFirestoreDate,
  type ComplaintStatus,
  type PublicTrackingRecord,
} from '../types/campus';
import { PriorityIndicator, StatusIndicator } from '../components/StatusIndicator';

const STANDARD_STEPS: ComplaintStatus[] = [
  'Submitted',
  'Under Review',
  'In Progress',
  'Resolved',
];

export function TrackComplaintPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialId = (searchParams.get('id') || '').trim().toUpperCase();

  const [queryInput, setQueryInput] = useState(initialId);
  const [activeId, setActiveId] = useState(initialId);
  const [tracking, setTracking] = useState<PublicTrackingRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const paramId = (searchParams.get('id') || '').trim().toUpperCase();
    if (paramId && paramId !== activeId) {
      setQueryInput(paramId);
      setActiveId(paramId);
    }
  }, [searchParams, activeId]);

  useEffect(() => {
    if (!activeId) {
      setTracking(null);
      setNotFound(false);
      return;
    }

    if (!/^CV[0-9]{4,8}$/.test(activeId)) {
      setTracking(null);
      setNotFound(false);
      setErrorMsg('Please enter a valid complaint ID format such as CV0001.');
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    setNotFound(false);

    const unsub = subscribePublicTracking(
      activeId,
      (record) => {
        setLoading(false);
        if (!record) {
          setTracking(null);
          setNotFound(true);
        } else {
          setTracking(record);
          setNotFound(false);
        }
      },
      (err) => {
        setLoading(false);
        setErrorMsg(err.message || 'Unable to fetch live tracking data.');
      }
    );

    return () => unsub();
  }, [activeId]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = queryInput.trim().toUpperCase();
    setActiveId(cleaned);
    if (cleaned) {
      setSearchParams({ id: cleaned });
    } else {
      setSearchParams({});
    }
  };

  const currentStepIndex = tracking
    ? tracking.status === 'Rejected'
      ? -1
      : STANDARD_STEPS.indexOf(tracking.status)
    : -1;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-[#0F1E3D]">Track Complaint Progress</h2>
        <p className="text-sm text-slate-600 mt-1">
          Enter your sequential complaint ID to monitor real-time status updates without refreshing.
        </p>
      </div>

      <form
        onSubmit={handleSearch}
        className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row gap-3"
      >
        <div className="flex-1">
          <label htmlFor="track-id-input" className="sr-only">
            Complaint ID
          </label>
          <input
            id="track-id-input"
            type="text"
            value={queryInput}
            onChange={(e) => setQueryInput(e.target.value)}
            placeholder="Enter Complaint ID (e.g., CV0001)"
            className="w-full px-4 py-2.5 text-sm font-mono uppercase border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-600/20 focus:border-purple-600"
          />
        </div>
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-lg bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-sm font-semibold transition-colors min-h-[44px] whitespace-nowrap shrink-0"
        >
          <SearchCheck className="w-4 h-4" />
          <span>Track Live</span>
        </button>
      </form>

      {errorMsg && (
        <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
          {errorMsg}
        </div>
      )}

      {loading && (
        <div className="bg-white border border-slate-200 rounded-xl p-10 flex items-center justify-center gap-3 text-sm text-slate-600">
          <Loader2 className="w-5 h-5 animate-spin text-[#6D28D9]" />
          <span>Connecting to live Firestore tracking stream for {activeId}...</span>
        </div>
      )}

      {!loading && notFound && (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <p className="text-base font-bold text-[#0F1E3D]">
            No complaint found for {activeId}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Verify the complaint ID (e.g., CV0001) and try again.
          </p>
        </div>
      )}

      {!loading && tracking && (
        <div className="space-y-6">
          {/* Header & Progress Stepper */}
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
              <div>
                <div className="flex items-center gap-2.5 text-xs text-slate-500">
                  <span className="font-mono text-base font-bold text-[#0F1E3D] tabular-nums">
                    {tracking.complaintId}
                  </span>
                  <span>·</span>
                  <span>{tracking.category}</span>
                  <span>·</span>
                  <PriorityIndicator priority={tracking.priority} />
                </div>
                <p className="text-sm font-medium text-slate-800 mt-1.5 flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
                  <span>{tracking.locationSummary}</span>
                </p>
              </div>
              <div className="sm:text-right">
                <StatusIndicator status={tracking.status} />
                <p className="text-xs text-slate-500 mt-1 tabular-nums">
                  Submitted {formatFirestoreDate(tracking.createdAt)}
                </p>
              </div>
            </div>

            {tracking.status === 'Rejected' ? (
              <div className="p-4 rounded-lg bg-red-50 border border-red-200 flex items-start gap-3 text-sm text-red-900">
                <XCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">Complaint Rejected / Closed</p>
                  <p className="text-xs mt-1">
                    {tracking.adminResponse || 'Closed by campus administration.'}
                  </p>
                </div>
              </div>
            ) : (
              <div>
                <p className="text-xs font-semibold text-slate-500 mb-3">
                  Live Resolution Progress
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {STANDARD_STEPS.map((step, index) => {
                    const completed = index <= currentStepIndex;
                    const isCurrent = index === currentStepIndex;
                    return (
                      <div
                        key={step}
                        className={`p-3.5 rounded-lg border text-xs transition-colors ${
                          isCurrent
                            ? 'border-[#6D28D9] bg-purple-50/70 text-[#0F1E3D]'
                            : completed
                              ? 'border-emerald-200 bg-emerald-50/60 text-emerald-900'
                              : 'border-slate-200 bg-slate-50 text-slate-400'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-mono font-semibold tabular-nums">
                            0{index + 1}
                          </span>
                          {completed ? (
                            <CheckCircle2
                              className={`w-4 h-4 ${
                                isCurrent ? 'text-[#6D28D9]' : 'text-emerald-600'
                              }`}
                            />
                          ) : (
                            <Clock className="w-4 h-4 text-slate-300" />
                          )}
                        </div>
                        <p className="font-semibold">{step}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
                <p className="text-xs text-slate-500 flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5" />
                  <span>Assigned Department</span>
                </p>
                <p className="text-sm font-bold text-[#0F1E3D] mt-1">
                  {tracking.assignedDepartment}
                </p>
              </div>
              <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
                <p className="text-xs text-slate-500 flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5" />
                  <span>Privacy Protection</span>
                </p>
                <p className="text-xs font-medium text-slate-700 mt-1">
                  Public view hides student identity, email, and private account details.
                </p>
              </div>
            </div>
          </section>

          {/* Official Admin Response & Timeline */}
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div>
              <h3 className="text-base font-bold text-[#0F1E3D]">
                Official Administrator Response
              </h3>
              <p className="mt-2 text-sm text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-4 leading-relaxed">
                {tracking.adminResponse?.trim()
                  ? tracking.adminResponse
                  : 'No official administrator comment posted yet. Your complaint is queued with the assigned department.'}
              </p>
            </div>

            <div>
              <h3 className="text-base font-bold text-[#0F1E3D] mb-3">Status History</h3>
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                {[...(tracking.timeline ?? [])].reverse().map((step, idx) => (
                  <div
                    key={`${step.timestamp}-${idx}`}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <StatusIndicator status={step.status} />
                        <span className="text-slate-300">·</span>
                        <span className="text-xs font-medium text-slate-600">
                          {step.department}
                        </span>
                      </div>
                      <p className="text-xs text-slate-700 mt-1">{step.note}</p>
                    </div>
                    <span className="text-xs text-slate-400 font-mono tabular-nums shrink-0">
                      {new Date(step.timestamp).toLocaleString('en-IN', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
