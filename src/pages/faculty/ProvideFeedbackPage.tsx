import React, { useCallback, useEffect, useState } from 'react';
import { EmptyState } from '../../components/EmptyState';
import { ErrorMessage } from '../../components/ErrorMessage';
import { FormSelect, FormTextarea } from '../../components/FormInput';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import { StatusBadge } from '../../components/StatusBadge';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { apiClient } from '../../services/api';
import type { FeedbackEntry, Submission } from '../../types';
import { extractApiError, formatShortDate } from '../../utils/projectMetrics';

export function ProvideFeedbackPage() {
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [feedbackHistory, setFeedbackHistory] = useState<FeedbackEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [submissionId, setSubmissionId] = useState('');
  const [decision, setDecision] = useState<'approved' | 'changes_requested' | 'comment'>('comment');
  const [comments, setComments] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [subRes, fbRes] = await Promise.all([
        apiClient.get('/submissions'),
        apiClient.get('/feedback'),
      ]);
      const subs: Submission[] = subRes.data.data || [];
      setSubmissions(subs);
      setFeedbackHistory(fbRes.data.data || []);
      if (subs.length > 0 && !submissionId) {
        setSubmissionId(subs[0].id);
      }
    } catch (err) {
      setError(extractApiError(err, 'Unable to load feedback workspace.'));
    } finally {
      setLoading(false);
    }
  }, [submissionId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    if (!submissionId) {
      setError('Select a submission first.');
      return;
    }
    if (comments.trim().length < 2) {
      setError('Comments must be at least 2 characters.');
      return;
    }
    setSubmitting(true);
    try {
      await apiClient.post(`/submissions/${submissionId}/feedback`, {
        decision,
        comments: comments.trim(),
      });
      setComments('');
      setSuccess('Feedback published to student team.');
      await loadData();
    } catch (err) {
      setError(extractApiError(err, 'Unable to submit feedback.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardLayout title="Provide Feedback">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-lg border border-[#E8E8E5] bg-white p-5 lg:col-span-5 h-fit">
          <h2 className="font-display text-base font-semibold text-[#252525]">
            Record Evaluation Comment
          </h2>
          <p className="mt-1 text-xs text-[#777777]">
            Select an assigned project submission and provide guidance or an approval decision.
          </p>

          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <ErrorMessage message={error} onDismiss={() => setError(null)} />
            <ErrorMessage message={success} type="success" onDismiss={() => setSuccess(null)} />

            <FormSelect
              label="Submission"
              value={submissionId}
              onChange={(e) => setSubmissionId(e.target.value)}
            >
              {submissions.length === 0 ? (
                <option value="">No submissions available</option>
              ) : (
                submissions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.project_title} ({s.submitted_by_name})
                  </option>
                ))
              )}
            </FormSelect>

            <FormSelect
              label="Decision"
              value={decision}
              onChange={(e) =>
                setDecision(e.target.value as 'approved' | 'changes_requested' | 'comment')
              }
            >
              <option value="comment">Guidance Comment</option>
              <option value="approved">Approve Submission</option>
              <option value="changes_requested">Request Modifications</option>
            </FormSelect>

            <FormTextarea
              label="Feedback Comments"
              rows={4}
              placeholder="Share actionable review notes..."
              value={comments}
              onChange={(e) => setComments(e.target.value)}
              required
            />

            <button
              type="submit"
              disabled={submitting || submissions.length === 0}
              className="w-full rounded-md bg-[#252525] px-4 py-2 text-xs font-medium text-white hover:bg-[#383838] disabled:opacity-50"
            >
              {submitting ? 'Submitting...' : 'Submit Feedback'}
            </button>
          </form>
        </section>

        <section className="space-y-4 lg:col-span-7">
          <h2 className="font-display text-base font-semibold text-[#252525]">
            Feedback History ({feedbackHistory.length})
          </h2>

          {loading ? (
            <LoadingSpinner label="Loading feedback history..." />
          ) : feedbackHistory.length === 0 ? (
            <EmptyState
              title="No feedback recorded yet"
              description="Evaluations you publish on student submissions will be archived here."
            />
          ) : (
            <div className="space-y-3">
              {feedbackHistory.map((item) => (
                <div
                  key={item.id}
                  className="rounded-lg border border-[#E8E8E5] bg-white p-4 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-sm font-semibold text-[#252525]">
                      {item.project_title}
                    </div>
                    <StatusBadge status={item.decision} />
                  </div>
                  <p className="text-xs text-[#555555]">{item.comments}</p>
                  <div className="text-xs text-[#777777] tabular-nums">
                    {item.faculty_name} · {formatShortDate(item.created_at)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </DashboardLayout>
  );
}
