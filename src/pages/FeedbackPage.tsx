import React, { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { CheckCircle2, Loader2, Star } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  submitFeedbackAtomic,
  subscribeMyComplaints,
  subscribeMyFeedback,
} from '../lib/firestoreService';
import {
  formatFirestoreDate,
  SATISFACTION_LEVELS,
  type ComplaintRecord,
  type FeedbackRecord,
  type SatisfactionLevel,
} from '../types/campus';
import { AuthGatePanel } from '../components/AuthGatePanel';
import { ToastBanner, type NoticeMessage } from '../components/ToastBanner';

export function FeedbackPage() {
  const { user, loading: authLoading } = useAuth();
  const [searchParams] = useSearchParams();
  const preselectedId = (searchParams.get('id') || '').trim().toUpperCase();

  const [complaints, setComplaints] = useState<ComplaintRecord[]>([]);
  const [feedbackList, setFeedbackList] = useState<FeedbackRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedComplaintId, setSelectedComplaintId] = useState(preselectedId);
  const [rating, setRating] = useState(5);
  const [satisfactionLevel, setSatisfactionLevel] = useState<SatisfactionLevel>('Very satisfied');
  const [comments, setComments] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<NoticeMessage | null>(null);

  useEffect(() => {
    if (!user) {
      setComplaints([]);
      setFeedbackList([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const unsubC = subscribeMyComplaints(user.uid, (rows) => {
      setComplaints(rows);
      setLoading(false);
    });
    const unsubF = subscribeMyFeedback(user.uid, (items) => {
      setFeedbackList(items);
    });
    return () => {
      unsubC();
      unsubF();
    };
  }, [user]);

  const resolvedAwaitingFeedback = complaints.filter(
    (c) => c.status === 'Resolved' && !c.feedbackSubmitted
  );

  useEffect(() => {
    if (
      preselectedId &&
      resolvedAwaitingFeedback.some((c) => c.complaintId === preselectedId)
    ) {
      setSelectedComplaintId(preselectedId);
    } else if (
      !selectedComplaintId &&
      resolvedAwaitingFeedback.length > 0
    ) {
      setSelectedComplaintId(resolvedAwaitingFeedback[0].complaintId);
    }
  }, [preselectedId, resolvedAwaitingFeedback, selectedComplaintId]);

  if (!authLoading && !user) {
    return (
      <div className="py-8">
        <AuthGatePanel
          heading="Sign in to Submit Resolution Feedback"
          subheading="Feedback can be submitted once per resolved complaint linked to your account."
        />
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || submitting) return;
    setNotice(null);

    const target = resolvedAwaitingFeedback.find(
      (c) => c.complaintId === selectedComplaintId
    );
    if (!target) {
      setNotice({
        type: 'error',
        message: 'Select an eligible resolved complaint before submitting feedback.',
      });
      return;
    }

    setSubmitting(true);
    try {
      await submitFeedbackAtomic({
        complaint: target,
        ownerUid: user.uid,
        rating,
        satisfactionLevel,
        comments,
      });
      setNotice({
        type: 'success',
        title: 'Thank you for your feedback',
        message: `Your rating for ${target.complaintId} has been recorded and updates campus satisfaction analytics.`,
      });
      setComments('');
      setSelectedComplaintId('');
    } catch (err) {
      setNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to save feedback.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div>
        <h2 className="text-2xl font-bold text-[#0F1E3D]">Give Resolution Feedback</h2>
        <p className="text-sm text-slate-600 mt-1">
          Rate how effectively campus departments resolved your complaints. One feedback entry is permitted per resolved complaint.
        </p>
      </div>

      {notice && <ToastBanner notice={notice} onClose={() => setNotice(null)} />}

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 flex items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="w-5 h-5 animate-spin text-[#6D28D9]" />
          <span>Loading resolved complaints...</span>
        </div>
      ) : resolvedAwaitingFeedback.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
          <p className="text-base font-bold text-[#0F1E3D]">
            No resolved complaints awaiting feedback
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Once an administrator marks one of your complaints as Resolved, it will appear here for rating.
          </p>
          <Link
            to="/my-complaints"
            className="mt-4 inline-flex items-center px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Check My Complaints
          </Link>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
        >
          <div>
            <label htmlFor="feedback-complaint" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Select Resolved Complaint *
            </label>
            <select
              id="feedback-complaint"
              value={selectedComplaintId}
              onChange={(e) => setSelectedComplaintId(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-purple-600/20 focus:border-purple-600"
            >
              {resolvedAwaitingFeedback.map((c) => (
                <option key={c.complaintId} value={c.complaintId}>
                  {c.complaintId} — {c.category} ({c.locationSummary})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <span className="block text-xs font-semibold text-slate-700 mb-2">
                Star Rating *
              </span>
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    aria-label={`Rate ${star} out of 5 stars`}
                    className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 transition-colors"
                  >
                    <Star
                      className={`w-5 h-5 ${
                        star <= rating
                          ? 'fill-amber-400 text-amber-500'
                          : 'text-slate-300'
                      }`}
                    />
                  </button>
                ))}
                <span className="text-xs font-mono font-semibold text-slate-700 ml-1 tabular-nums">
                  {rating} / 5
                </span>
              </div>
            </div>

            <div>
              <label htmlFor="satisfaction-level" className="block text-xs font-semibold text-slate-700 mb-2">
                Satisfaction Level *
              </label>
              <select
                id="satisfaction-level"
                value={satisfactionLevel}
                onChange={(e) => setSatisfactionLevel(e.target.value as SatisfactionLevel)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-purple-600/20 focus:border-purple-600"
              >
                {SATISFACTION_LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="feedback-comments" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Comments (Optional)
            </label>
            <textarea
              id="feedback-comments"
              rows={3}
              maxLength={1000}
              value={comments}
              onChange={(e) => setComments(e.target.value)}
              placeholder="Share how quickly the issue was resolved or suggestions for improvement..."
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-600/20 focus:border-purple-600"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-sm font-semibold transition-colors disabled:opacity-50 min-h-[44px]"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>Submit Feedback</span>
            </button>
          </div>
        </form>
      )}

      {/* Submitted Feedback History */}
      {feedbackList.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h3 className="text-base font-bold text-[#0F1E3D]">Your Submitted Feedback</h3>
          <div className="divide-y divide-slate-100">
            {feedbackList.map((fb) => (
              <div
                key={fb.complaintId}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-mono font-bold text-[#0F1E3D] tabular-nums">
                      {fb.complaintId}
                    </span>
                    <span className="text-slate-300">·</span>
                    <span className="font-semibold text-slate-800">{fb.category}</span>
                    <span className="text-slate-300">·</span>
                    <span className="text-emerald-700 font-medium inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{fb.satisfactionLevel}</span>
                    </span>
                  </div>
                  {fb.comments && (
                    <p className="text-xs text-slate-600 mt-1">{fb.comments}</p>
                  )}
                </div>
                <div className="text-right shrink-0">
                  <p className="text-xs font-mono font-bold text-amber-600 tabular-nums">
                    {fb.rating} / 5 Stars
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                    {formatFirestoreDate(fb.createdAt)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
