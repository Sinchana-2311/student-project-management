import { useEffect, useMemo, useState } from 'react';
import { EmptyState } from '../../components/EmptyState';
import { ErrorMessage } from '../../components/ErrorMessage';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import { ProjectCard } from '../../components/ProjectCard';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { apiClient } from '../../services/api';
import type { Project } from '../../types';
import { extractApiError } from '../../utils/projectMetrics';

export function AssignedProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  useEffect(() => {
    apiClient
      .get('/projects')
      .then((res) => setProjects(res.data.data || []))
      .catch((err) => setError(extractApiError(err, 'Unable to load assigned projects.')))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.technologies.toLowerCase().includes(q) ||
        (p.team?.team_name || '').toLowerCase().includes(q)
    );
  }, [projects, search]);

  return (
    <DashboardLayout title="Assigned Projects">
      <div className="space-y-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-base font-semibold text-[#252525]">
              Supervised Academic Projects
            </h2>
            <p className="text-xs text-[#777777]">
              Inspect project descriptions, team rosters, task completion, and submissions.
            </p>
          </div>
          <input
            type="search"
            aria-label="Search assigned projects"
            placeholder="Search by project or team..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-md border border-[#E8E8E5] bg-white px-3 py-1.5 text-sm text-[#252525] placeholder:text-[#999999] focus:border-[#252525] focus:outline-none sm:w-64"
          />
        </div>

        <ErrorMessage message={error} onDismiss={() => setError(null)} />

        {loading ? (
          <LoadingSpinner label="Loading assigned projects..." />
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No assigned projects"
            description="Projects assigned to you by an administrator will appear here."
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {filtered.map((project) => (
              <ProjectCard
                key={project.id}
                project={project}
                basePath="/faculty/projects"
              />
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
