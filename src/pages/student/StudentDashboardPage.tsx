import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { DashboardCard } from '../../components/DashboardCard';
import { EmptyState } from '../../components/EmptyState';
import { ErrorMessage } from '../../components/ErrorMessage';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import { StatusBadge } from '../../components/StatusBadge';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { apiClient } from '../../services/api';
import type { Project, Submission } from '../../types';
import { extractApiError, formatShortDate } from '../../utils/projectMetrics';

interface StudentDashboardData {
  stats: {
    total_projects: number;
    active_projects: number;
    completed_projects: number;
    pending_tasks: number;
  };
  upcoming_deadlines: Array<{
    id: string;
    title: string;
    context: string;
    deadline: string;
    is_overdue: boolean;
    type: 'task' | 'project';
    project_id: string;
  }>;
  recent_projects: Project[];
  recent_submissions: Submission[];
}

export function StudentDashboardPage() {
  const [data, setData] = useState<StudentDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    apiClient
      .get('/dashboard')
      .then((res) => {
        if (active) setData(res.data.data);
      })
      .catch((err) => {
        if (active) setError(extractApiError(err, 'Unable to load dashboard.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <DashboardLayout title="Student Dashboard">
      {loading ? (
        <LoadingSpinner label="Loading workspace overview..." />
      ) : error ? (
        <ErrorMessage message={error} />
      ) : data ? (
        <div className="space-y-6">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#252525]">
                Academic Overview
              </h2>
              <p className="text-xs text-[#777777]">
                Track your active projects, pending tasks, and upcoming deadlines.
              </p>
            </div>
            <Link
              to="/projects/new"
              className="inline-flex items-center justify-center rounded-md bg-[#252525] px-4 py-2 text-xs font-medium text-white hover:bg-[#383838] whitespace-nowrap shrink-0"
            >
              New Project
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <DashboardCard label="Total Projects" value={data.stats.total_projects} />
            <DashboardCard label="Active Projects" value={data.stats.active_projects} />
            <DashboardCard label="Completed Projects" value={data.stats.completed_projects} />
            <DashboardCard label="Pending Tasks" value={data.stats.pending_tasks} />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section className="rounded-lg border border-[#E8E8E5] bg-white p-5">
              <div className="flex items-center justify-between border-b border-[#E8E8E5] pb-3">
                <h3 className="font-display text-sm font-semibold text-[#252525]">
                  Upcoming Deadlines
                </h3>
                <Link to="/tasks" className="text-xs font-medium text-[#777777] hover:text-[#252525]">
                  View tasks
                </Link>
              </div>
              {data.upcoming_deadlines.length === 0 ? (
                <p className="py-6 text-xs text-[#777777]">No upcoming deadlines scheduled.</p>
              ) : (
                <ul className="divide-y divide-[#E8E8E5]">
                  {data.upcoming_deadlines.map((item) => (
                    <li key={`${item.type}-${item.id}`} className="flex items-center justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <Link
                          to={`/projects/${item.project_id}`}
                          className="block truncate text-sm font-medium text-[#252525] hover:underline"
                        >
                          {item.title}
                        </Link>
                        <div className="text-xs text-[#777777]">
                          {item.context} · {item.type === 'task' ? 'Task' : 'Milestone'}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <span
                          className={`font-mono-tabular text-xs ${
                            item.is_overdue ? 'font-medium text-[#991B1B]' : 'text-[#777777]'
                          }`}
                        >
                          {formatShortDate(item.deadline)}
                        </span>
                        {item.is_overdue && (
                          <div className="text-[11px] font-medium text-[#991B1B]">Overdue</div>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-lg border border-[#E8E8E5] bg-white p-5">
              <div className="flex items-center justify-between border-b border-[#E8E8E5] pb-3">
                <h3 className="font-display text-sm font-semibold text-[#252525]">
                  Recent Project Activity
                </h3>
                <Link to="/projects" className="text-xs font-medium text-[#777777] hover:text-[#252525]">
                  All projects
                </Link>
              </div>
              {data.recent_projects.length === 0 ? (
                <div className="pt-4">
                  <EmptyState
                    title="No projects yet"
                    description="Create your first academic project to organize tasks and deliverables."
                    action={
                      <Link
                        to="/projects/new"
                        className="rounded-md bg-[#252525] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#383838]"
                      >
                        Create Project
                      </Link>
                    }
                  />
                </div>
              ) : (
                <ul className="divide-y divide-[#E8E8E5]">
                  {data.recent_projects.map((project) => (
                    <li key={project.id} className="py-3">
                      <div className="flex items-center justify-between gap-2">
                        <Link
                          to={`/projects/${project.id}`}
                          className="truncate text-sm font-medium text-[#252525] hover:underline"
                        >
                          {project.title}
                        </Link>
                        <StatusBadge status={project.status} />
                      </div>
                      <div className="mt-1.5 flex items-center justify-between text-xs text-[#777777]">
                        <span>
                          Guide: {project.faculty ? project.faculty.full_name : 'Pending assignment'}
                        </span>
                        <span className="font-mono-tabular">{project.progress}% complete</span>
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
