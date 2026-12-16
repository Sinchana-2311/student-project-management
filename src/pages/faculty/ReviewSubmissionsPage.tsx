import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, ExternalLink } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../../components/EmptyState';
import { ErrorMessage } from '../../components/ErrorMessage';
import { FormSelect, FormTextarea } from '../../components/FormInput';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import { Modal } from '../../components/Modal';
import { StatusBadge } from '../../components/StatusBadge';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { apiClient } from '../../services/api';
import type { Submission } from '../../types';
import { downloadSubmissionDocument } from '../../utils/downloadHelper';
import {
  extractApiError,
  formatBytes,
  formatShortDate,
  isSafeExternalUrl,
} from '../../utils/projectMetrics';

export function ReviewSubmissionsPage() {
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState('all');

  const [activeSubmission, setActiveSubmission] = useState<Submission | null>(null);
  const [decision, setDecision] = useState<'approved' | 'changes_requested' | 'comment'>('approved');
  const [comments, setComments] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadSubmissions = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/submissions');
      setSubmissions(res.data.data || []);
    } catch (err) {
      setError(extractApiError(err, 'Unable to load submissions.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSubmissions();
  }, [loadSubmissions]);

  const filtered = useMemo(() => {
    if (statusFilter === 'all') return submissions;
    return submissions.filter((s) => s.status === statusFilter);
  }, [submissions, statusFilter]);

  const handleReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSubmission) return;
    if (comments.trim().length < 2) {
      setError('Please enter feedback comments.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await apiClient.post(`/submissions/${activeSubmission.id}/feedback`, {
        decision,
        comments: comments.trim(),
      });
      setActiveSubmission(null);
      setComments('');
      setSuccess('Submission review saved.');
      await loadSubmissions();
    } catch (err) {
      setError(extractApiError(err, 'Unable to submit evaluation.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardLayout title="Review Submissions">
      <div className="space-y-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-base font-semibold text-[#252525]">
              Submission Evaluation Queue
            </h2>
            <p className="text-xs text-[#777777]">
              Download submitted reports, inspect repositories, and approve or request revisions.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1 rounded-md border border-[#E8E8E5] bg-[#F1F1EF] p-0.5">
            {[
              { key: 'all', label: 'All' },
              { key: 'pending_review', label: 'Pending Review' },
              { key: 'approved', label: 'Approved' },
              { key: 'changes_requested', label: 'Changes Requested' },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`rounded px-2.5 py-1 text-xs font-medium whitespace-nowrap ${
                  statusFilter === tab.key
                    ? 'bg-white text-[#252525]'
                    : 'text-[#777777] hover:text-[#252525]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <ErrorMessage message={error} onDismiss={() => setError(null)} />
        <ErrorMessage message={success} type="success" onDismiss={() => setSuccess(null)} />

        {loading ? (
          <LoadingSpinner label="Loading submissions..." />
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No submissions in this view"
            description="Student project reports and repository links will appear here once submitted."
          />
        ) : (
          <div className="space-y-3">
            {filtered.map((sub) => (
              <div
                key={sub.id}
                className="rounded-lg border border-[#E8E8E5] bg-white p-5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <Link
                      to={`/faculty/projects/${sub.project_id}`}
                      className="font-display text-sm font-semibold text-[#252525] hover:underline"
                    >
                      {sub.project_title}
                    </Link>
                    <div className="mt-0.5 text-xs text-[#777777]">
                      Submitted by {sub.submitted_by_name} ·{' '}
                      <span className="tabular-nums">{formatShortDate(sub.submitted_at)}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <StatusBadge status={sub.status} />
                    <button
                      type="button"
                      onClick={() => {
                        setActiveSubmission(sub);
                        setDecision('approved');
                        setComments('');
                      }}
                      className="rounded-md bg-[#252525] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#383838] whitespace-nowrap"
                    >
                      Evaluate
                    </button>
                  </div>
                </div>

                {sub.notes && <p className="text-xs text-[#555555]">{sub.notes}</p>}

                <div className="flex flex-wrap items-center gap-3 text-xs">
                  {sub.file_name && (
                    <button
                      type="button"
                      onClick={() => downloadSubmissionDocument(sub.id, sub.file_name)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#E8E8E5] bg-[#FAFAF9] px-3 py-1.5 font-medium text-[#252525] hover:bg-[#F1F1EF]"
                    >
                      <Download className="h-3.5 w-3.5 text-[#777777]" />
                      <span>
                        Download {sub.file_name} ({formatBytes(sub.file_size)})
                      </span>
                    </button>
                  )}

                  {sub.github_url && isSafeExternalUrl(sub.github_url) && (
                    <a
                      href={sub.github_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#E8E8E5] bg-white px-3 py-1.5 font-medium text-[#252525] hover:bg-[#F7F7F5]"
                    >
                      <ExternalLink className="h-3.5 w-3.5 text-[#777777]" />
                      <span>View GitHub Repo</span>
                    </a>
                  )}
                </div>

                {sub.feedback.length > 0 && (
                  <div className="border-t border-[#E8E8E5] pt-3 space-y-2">
                    <div className="text-xs font-medium text-[#777777]">Previous Feedback</div>
                    {sub.feedback.map((fb) => (
                      <div key={fb.id} className="rounded bg-[#FAFAF9] p-3 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-medium text-[#252525]">{fb.faculty_name}</span>
                          <span className="text-[#777777] tabular-nums">
                            {formatShortDate(fb.created_at)}
                          </span>
                        </div>
                        <p className="mt-1 text-[#555555]">{fb.comments}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <Modal
        open={Boolean(activeSubmission)}
        onClose={() => setActiveSubmission(null)}
        title={`Evaluate: ${activeSubmission?.project_title || ''}`}
      >
        <form onSubmit={handleReview} className="space-y-4">
          <FormSelect
            label="Review Decision"
            value={decision}
            onChange={(e) =>
              setDecision(e.target.value as 'approved' | 'changes_requested' | 'comment')
            }
          >
            <option value="approved">Approve Submission</option>
            <option value="changes_requested">Request Modifications</option>
            <option value="comment">Add Comment Only</option>
          </FormSelect>

          <FormTextarea
            label="Feedback & Suggestions"
            rows={4}
            placeholder="Write specific academic feedback, architectural notes, or required revisions..."
            value={comments}
            onChange={(e) => setComments(e.target.value)}
            required
          />

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setActiveSubmission(null)}
              className="rounded-md border border-[#E8E8E5] bg-white px-4 py-2 text-xs font-medium text-[#252525]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-md bg-[#252525] px-4 py-2 text-xs font-medium text-white hover:bg-[#383838] disabled:opacity-50"
            >
              {submitting ? 'Saving...' : 'Publish Feedback'}
            </button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
}
