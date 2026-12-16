import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { DashboardCard } from '../../components/DashboardCard';
import { ErrorMessage } from '../../components/ErrorMessage';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import { StatusBadge } from '../../components/StatusBadge';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { apiClient } from '../../services/api';
import type { Project } from '../../types';
import { extractApiError, formatShortDate } from '../../utils/projectMetrics';

interface AdminDashboardData {
  stats: {
    total_students: number;
    total_faculty: number;
    total_projects: number;
    active_projects: number;
    completed_projects: number;
  };
  unassigned_projects: Project[];
  recent_projects: Project[];
}

export function AdminDashboardPage() {
  const [data, setData] = useState<AdminDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiClient
      .get('/dashboard')
      .then((res) => setData(res.data.data))
      .catch((err) => setError(extractApiError(err, 'Unable to load admin dashboard.')))
      .finally(() => setLoading(false));
  }, []);

  return (
    <DashboardLayout title="Admin Dashboard">
      {loading ? (
        <LoadingSpinner label="Loading platform metrics..." />
      ) : error ? (
        <ErrorMessage message={error} />
      ) : data ? (
        <div className="space-y-6">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#252525]">
                Platform Administration
              </h2>
              <p className="text-xs text-[#777777]">
                Oversee registered students, faculty guides, project records, and mentor assignments.
              </p>
            </div>
            <Link
              to="/admin/assign-faculty"
              className="inline-flex items-center justify-center rounded-md bg-[#252525] px-4 py-2 text-xs font-medium text-white hover:bg-[#383838] whitespace-nowrap shrink-0"
            >
              Assign Faculty Guides
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
            <DashboardCard label="Total Students" value={data.stats.total_students} />
            <DashboardCard label="Total Faculty" value={data.stats.total_faculty} />
            <DashboardCard label="Total Projects" value={data.stats.total_projects} />
            <DashboardCard label="Active Projects" value={data.stats.active_projects} />
            <DashboardCard label="Completed Projects" value={data.stats.completed_projects} />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section className="rounded-lg border border-[#E8E8E5] bg-white p-5">
              <div className="flex items-center justify-between border-b border-[#E8E8E5] pb-3">
                <h3 className="font-display text-sm font-semibold text-[#252525]">
                  Projects Awaiting Faculty Guide
                </h3>
                <Link
                  to="/admin/assign-faculty"
                  className="text-xs font-medium text-[#777777] hover:text-[#252525]"
                >
                  Assign now
                </Link>
              </div>
              {data.unassigned_projects.length === 0 ? (
                <p className="py-6 text-xs text-[#777777]">
                  Every project currently has an assigned faculty guide.
                </p>
              ) : (
                <ul className="divide-y divide-[#E8E8E5]">
                  {data.unassigned_projects.map((p) => (
                    <li key={p.id} className="flex items-center justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <Link
                          to={`/admin/projects/${p.id}`}
                          className="block truncate text-sm font-medium text-[#252525] hover:underline"
                        >
                          {p.title}
                        </Link>
                        <div className="text-xs text-[#777777]">
                          Created by {p.creator?.full_name || 'Student'} · Due{' '}
                          <span className="tabular-nums">{formatShortDate(p.deadline)}</span>
                        </div>
                      </div>
                      <Link
                        to="/admin/assign-faculty"
                        className="rounded border border-[#E8E8E5] bg-[#FAFAF9] px-2.5 py-1 text-xs font-medium text-[#252525] hover:bg-[#F1F1EF] whitespace-nowrap"
                      >
                        Assign
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-lg border border-[#E8E8E5] bg-white p-5">
              <div className="flex items-center justify-between border-b border-[#E8E8E5] pb-3">
                <h3 className="font-display text-sm font-semibold text-[#252525]">
                  Recent Platform Projects
                </h3>
                <Link
                  to="/admin/projects"
                  className="text-xs font-medium text-[#777777] hover:text-[#252525]"
                >
                  All projects
                </Link>
              </div>
              <ul className="divide-y divide-[#E8E8E5]">
                {data.recent_projects.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <Link
                        to={`/admin/projects/${p.id}`}
                        className="block truncate text-sm font-medium text-[#252525] hover:underline"
                      >
                        {p.title}
                      </Link>
                      <div className="text-xs text-[#777777]">
                        Guide: {p.faculty ? p.faculty.full_name : 'Unassigned'} ·{' '}
                        <span className="font-mono-tabular">{p.progress}%</span>
                      </div>
                    </div>
                    <StatusBadge status={p.status} />
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>
      ) : null}
    </DashboardLayout>
  );
}
