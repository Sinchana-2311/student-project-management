import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { DashboardCard } from '../../components/DashboardCard';
import { ErrorMessage } from '../../components/ErrorMessage';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import { StatusBadge } from '../../components/StatusBadge';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { apiClient } from '../../services/api';
import type { Project, Submission } from '../../types';
import { extractApiError, formatShortDate } from '../../utils/projectMetrics';

interface FacultyDashboardData {
  stats: {
    assigned_projects: number;
    awaiting_review: number;
    in_progress_projects: number;
    completed_projects: number;
  };
  recent_submissions: Submission[];
  assigned_projects: Project[];
}

export function FacultyDashboardPage() {
  const [data, setData] = useState<FacultyDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiClient
      .get('/dashboard')
      .then((res) => setData(res.data.data))
      .catch((err) => setError(extractApiError(err, 'Unable to load faculty dashboard.')))
      .finally(() => setLoading(false));
  }, []);

  return (
    <DashboardLayout title="Faculty Dashboard">
      {loading ? (
        <LoadingSpinner label="Loading faculty workspace..." />
      ) : error ? (
        <ErrorMessage message={error} />
      ) : data ? (
        <div className="space-y-6">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#252525]">
                Project Supervision
              </h2>
              <p className="text-xs text-[#777777]">
                Monitor assigned student projects, review deliverables, and record feedback.
              </p>
            </div>
            <Link
              to="/faculty/reviews"
              className="inline-flex items-center justify-center rounded-md bg-[#252525] px-4 py-2 text-xs font-medium text-white hover:bg-[#383838] whitespace-nowrap shrink-0"
            >
              Review Submissions
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <DashboardCard label="Assigned Projects" value={data.stats.assigned_projects} />
            <DashboardCard label="Awaiting Review" value={data.stats.awaiting_review} />
            <DashboardCard label="Projects in Progress" value={data.stats.in_progress_projects} />
            <DashboardCard label="Completed Projects" value={data.stats.completed_projects} />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section className="rounded-lg border border-[#E8E8E5] bg-white p-5">
              <div className="flex items-center justify-between border-b border-[#E8E8E5] pb-3">
                <h3 className="font-display text-sm font-semibold text-[#252525]">
                  Recently Submitted Reports
                </h3>
                <Link
                  to="/faculty/reviews"
                  className="text-xs font-medium text-[#777777] hover:text-[#252525]"
                >
                  Open queue
                </Link>
              </div>
              {data.recent_submissions.length === 0 ? (
                <p className="py-6 text-xs text-[#777777]">No project reports submitted yet.</p>
              ) : (
                <ul className="divide-y divide-[#E8E8E5]">
                  {data.recent_submissions.map((sub) => (
                    <li key={sub.id} className="flex items-center justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <Link
                          to={`/faculty/projects/${sub.project_id}`}
                          className="block truncate text-sm font-medium text-[#252525] hover:underline"
                        >
                          {sub.project_title}
                        </Link>
                        <div className="text-xs text-[#777777]">
                          {sub.submitted_by_name} ·{' '}
                          <span className="tabular-nums">{formatShortDate(sub.submitted_at)}</span>
                        </div>
                      </div>
                      <StatusBadge status={sub.status} />
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-lg border border-[#E8E8E5] bg-white p-5">
              <div className="flex items-center justify-between border-b border-[#E8E8E5] pb-3">
                <h3 className="font-display text-sm font-semibold text-[#252525]">
                  Assigned Projects
                </h3>
                <Link
                  to="/faculty/projects"
                  className="text-xs font-medium text-[#777777] hover:text-[#252525]"
                >
                  View all
                </Link>
              </div>
              {data.assigned_projects.length === 0 ? (
                <p className="py-6 text-xs text-[#777777]">
                  No projects are currently assigned to you.
                </p>
              ) : (
                <ul className="divide-y divide-[#E8E8E5]">
                  {data.assigned_projects.map((p) => (
                    <li key={p.id} className="py-3">
                      <div className="flex items-center justify-between gap-2">
                        <Link
                          to={`/faculty/projects/${p.id}`}
                          className="truncate text-sm font-medium text-[#252525] hover:underline"
                        >
                          {p.title}
                        </Link>
                        <StatusBadge status={p.status} />
                      </div>
                      <div className="mt-1 flex items-center justify-between text-xs text-[#777777]">
                        <span>{p.team ? p.team.team_name : p.creator?.full_name}</span>
                        <span className="font-mono-tabular">{p.progress}% tasks done</span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      ) : null}
    </DashboardLayout>
  );
}
