import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../../components/EmptyState';
import { ErrorMessage } from '../../components/ErrorMessage';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import { StatusBadge } from '../../components/StatusBadge';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { apiClient } from '../../services/api';
import type { FeedbackEntry } from '../../types';
import { extractApiError, formatShortDate } from '../../utils/projectMetrics';

export function FeedbackPage() {
  const [feedbackList, setFeedbackList] = useState<FeedbackEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiClient
      .get('/feedback')
      .then((res) => setFeedbackList(res.data.data || []))
      .catch((err) => setError(extractApiError(err, 'Unable to load faculty feedback.')))
      .finally(() => setLoading(false));
  }, []);

  return (
    <DashboardLayout title="Faculty Feedback">
      <div className="space-y-5">
        <div>
          <h2 className="font-display text-base font-semibold text-[#252525]">
            Evaluation & Review History
          </h2>
          <p className="text-xs text-[#777777]">
            Comments and approval decisions provided by faculty guides on your project submissions.
          </p>
        </div>

        <ErrorMessage message={error} onDismiss={() => setError(null)} />

        {loading ? (
          <LoadingSpinner label="Loading feedback..." />
        ) : feedbackList.length === 0 ? (
          <EmptyState
            title="No faculty feedback yet"
            description="Once your faculty guide reviews a submission, their comments and status updates will appear here."
          />
        ) : (
          <div className="space-y-3">
            {feedbackList.map((entry) => (
              <div
                key={entry.id}
                className="rounded-lg border border-[#E8E8E5] bg-white p-5 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <Link
                      to={`/projects/${entry.project_id}`}
                      className="font-display text-sm font-semibold text-[#252525] hover:underline"
                    >
                      {entry.project_title}
                    </Link>
                    <div className="mt-0.5 text-xs text-[#777777]">
                      Reviewed by <span className="text-[#252525]">{entry.faculty_name}</span> ·{' '}
                      <span className="tabular-nums">{formatShortDate(entry.created_at)}</span>
                    </div>
                  </div>
                  <StatusBadge status={entry.decision} />
                </div>
                <p className="text-sm text-[#252525]">{entry.comments}</p>
                {entry.file_name && (
                  <div className="text-xs text-[#777777]">
                    Submission document: {entry.file_name}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
