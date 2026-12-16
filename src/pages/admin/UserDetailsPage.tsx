import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ErrorMessage } from '../../components/ErrorMessage';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import { StatusBadge } from '../../components/StatusBadge';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { apiClient } from '../../services/api';
import type { Project, TaskItem, Team, UserProfile } from '../../types';
import { extractApiError, formatShortDate } from '../../utils/projectMetrics';

interface UserDetailsData {
  profile: UserProfile;
  projects: Project[];
  teams: Team[];
  tasks: TaskItem[];
}

export function UserDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<UserDetailsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    apiClient
      .get(`/admin/users/${id}`)
      .then((res) => setData(res.data.data))
      .catch((err) => setError(extractApiError(err, 'Unable to load user details.')))
      .finally(() => setLoading(false));
  }, [id]);

  return (
    <DashboardLayout title="User Details">
      {loading ? (
        <LoadingSpinner label="Loading user record..." />
      ) : error ? (
        <ErrorMessage message={error} />
      ) : data ? (
        <div className="space-y-6">
          <div className="flex items-center justify-between border-b border-[#E8E8E5] pb-4">
            <div>
              <Link
                to={data.profile.role === 'faculty' ? '/admin/faculty' : '/admin/students'}
                className="text-xs text-[#777777] hover:text-[#252525] hover:underline"
              >
                ← Back to directory
              </Link>
              <h2 className="mt-1 font-display text-xl font-semibold text-[#252525]">
                {data.profile.full_name}
              </h2>
              <p className="text-xs text-[#777777]">
                {data.profile.email} · <span className="capitalize">{data.profile.role}</span> ·{' '}
                {data.profile.department || 'No department'}
              </p>
            </div>
            <StatusBadge status={data.profile.status} />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-lg border border-[#E8E8E5] bg-white p-4">
              <div className="text-xs text-[#777777]">Phone</div>
              <div className="mt-1 text-sm font-medium text-[#252525] tabular-nums">
                {data.profile.phone || 'Not provided'}
              </div>
            </div>
            <div className="rounded-lg border border-[#E8E8E5] bg-white p-4">
              <div className="text-xs text-[#777777]">Associated Projects</div>
              <div className="mt-1 font-mono-tabular text-lg font-semibold text-[#252525]">
                {data.projects.length}
              </div>
            </div>
            <div className="rounded-lg border border-[#E8E8E5] bg-white p-4">
              <div className="text-xs text-[#777777]">Joined</div>
              <div className="mt-1 text-sm font-medium text-[#252525] tabular-nums">
                {formatShortDate(data.profile.created_at)}
              </div>
            </div>
          </div>

          <section className="rounded-lg border border-[#E8E8E5] bg-white p-5">
            <h3 className="font-display text-sm font-semibold text-[#252525]">
              Associated Projects ({data.projects.length})
            </h3>
            {data.projects.length === 0 ? (
              <p className="py-4 text-xs text-[#777777]">No projects linked to this user.</p>
            ) : (
              <ul className="mt-3 divide-y divide-[#E8E8E5]">
                {data.projects.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 py-3">
                    <div>
                      <Link
                        to={`/admin/projects/${p.id}`}
                        className="text-sm font-medium text-[#252525] hover:underline"
                      >
                        {p.title}
                      </Link>
                      <div className="text-xs text-[#777777]">
                        Progress: <span className="font-mono-tabular">{p.progress}%</span> · Due{' '}
                        {formatShortDate(p.deadline)}
                      </div>
                    </div>
                    <StatusBadge status={p.status} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      ) : null}
    </DashboardLayout>
  );
}
