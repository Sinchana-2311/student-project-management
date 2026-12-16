import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../../components/EmptyState';
import { ErrorMessage } from '../../components/ErrorMessage';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import { ProjectCard } from '../../components/ProjectCard';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { apiClient } from '../../services/api';
import type { Project } from '../../types';
import { extractApiError } from '../../utils/projectMetrics';

const STATUS_FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'planning', label: 'Planning' },
  { key: 'active', label: 'Active' },
  { key: 'in_review', label: 'In Review' },
  { key: 'completed', label: 'Completed' },
];

export function MyProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  useEffect(() => {
    let active = true;
    apiClient
      .get('/projects')
      .then((res) => {
        if (active) setProjects(res.data.data || []);
      })
      .catch((err) => {
        if (active) setError(extractApiError(err, 'Unable to load projects.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.technologies.toLowerCase().includes(q)
      );
    });
  }, [projects, search, statusFilter]);

  return (
    <DashboardLayout title="My Projects">
      <div className="space-y-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              aria-label="Search projects"
              placeholder="Search projects or technologies..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-md border border-[#E8E8E5] bg-white px-3 py-1.5 text-sm text-[#252525] placeholder:text-[#999999] focus:border-[#252525] focus:outline-none sm:w-64"
            />
            <div className="flex flex-wrap items-center gap-1 rounded-md border border-[#E8E8E5] bg-[#F1F1EF] p-0.5">
              {STATUS_FILTERS.map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setStatusFilter(f.key)}
                  className={`rounded px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    statusFilter === f.key
                      ? 'bg-white text-[#252525]'
                      : 'text-[#777777] hover:text-[#252525]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <Link
            to="/projects/new"
            className="inline-flex items-center justify-center rounded-md bg-[#252525] px-4 py-2 text-xs font-medium text-white hover:bg-[#383838] whitespace-nowrap shrink-0"
          >
            Create Project
          </Link>
        </div>

        <ErrorMessage message={error} onDismiss={() => setError(null)} />

        {loading ? (
          <LoadingSpinner label="Loading your projects..." />
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No matching projects"
            description="Create a new academic project or adjust your search and status filters."
            action={
              <Link
                to="/projects/new"
                className="rounded-md bg-[#252525] px-4 py-2 text-xs font-medium text-white hover:bg-[#383838]"
              >
                Create Project
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {filtered.map((project) => (
              <ProjectCard key={project.id} project={project} basePath="/projects" />
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
