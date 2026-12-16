import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ConfirmationDialog } from '../../components/ConfirmationDialog';
import { DataTable, type Column } from '../../components/DataTable';
import { EmptyState } from '../../components/EmptyState';
import { ErrorMessage } from '../../components/ErrorMessage';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import { StatusBadge } from '../../components/StatusBadge';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { apiClient } from '../../services/api';
import type { Project } from '../../types';
import { extractApiError, formatShortDate } from '../../utils/projectMetrics';

export function ManageProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [deleting, setDeleting] = useState<Project | null>(null);
  const [busy, setBusy] = useState(false);

  const loadProjects = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/projects');
      setProjects(res.data.data || []);
    } catch (err) {
      setError(extractApiError(err, 'Unable to load projects.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProjects();
  }, [loadProjects]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        (p.creator?.full_name || '').toLowerCase().includes(q) ||
        (p.faculty?.full_name || '').toLowerCase().includes(q)
    );
  }, [projects, search]);

  const handleDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await apiClient.delete(`/projects/${deleting.id}`);
      setDeleting(null);
      setSuccess('Project record deleted.');
      await loadProjects();
    } catch (err) {
      setError(extractApiError(err, 'Unable to delete project.'));
    } finally {
      setBusy(false);
    }
  };

  const columns: Column<Project>[] = [
    {
      key: 'title',
      header: 'Project',
      render: (p) => (
        <div>
          <Link
            to={`/admin/projects/${p.id}`}
            className="font-medium text-[#252525] hover:underline"
          >
            {p.title}
          </Link>
          <div className="text-xs text-[#777777]">
            Lead: {p.creator?.full_name || 'Student'}
          </div>
        </div>
      ),
    },
    {
      key: 'faculty',
      header: 'Faculty Guide',
      render: (p) => (
        <span className="text-xs text-[#555555]">
          {p.faculty ? p.faculty.full_name : 'Unassigned'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (p) => <StatusBadge status={p.status} />,
    },
    {
      key: 'progress',
      header: 'Progress',
      align: 'right',
      render: (p) => <span className="font-mono-tabular text-xs">{p.progress}%</span>,
    },
    {
      key: 'deadline',
      header: 'Deadline',
      align: 'right',
      render: (p) => (
        <span className="text-xs text-[#777777]">{formatShortDate(p.deadline)}</span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (p) => (
        <div className="flex justify-end gap-2">
          <Link
            to={`/admin/projects/${p.id}`}
            className="rounded border border-[#E8E8E5] bg-white px-2.5 py-1 text-xs font-medium text-[#252525] hover:bg-[#F7F7F5]"
          >
            Open
          </Link>
          <button
            type="button"
            onClick={() => setDeleting(p)}
            className="rounded border border-[#FECACA] bg-white px-2.5 py-1 text-xs font-medium text-[#991B1B] hover:bg-[#FEF2F2]"
          >
            Delete
          </button>
        </div>
      ),
    },
  ];

  return (
    <DashboardLayout title="Manage Projects">
      <div className="space-y-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-base font-semibold text-[#252525]">
              All Platform Projects
            </h2>
            <p className="text-xs text-[#777777]">
              Audit academic project records, inspect deliverables, or remove obsolete records.
            </p>
          </div>
          <input
            type="search"
            aria-label="Search all projects"
            placeholder="Search projects, students, or faculty..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-md border border-[#E8E8E5] bg-white px-3 py-1.5 text-sm text-[#252525] placeholder:text-[#999999] focus:border-[#252525] focus:outline-none sm:w-72"
          />
        </div>

        <ErrorMessage message={error} onDismiss={() => setError(null)} />
        <ErrorMessage message={success} type="success" onDismiss={() => setSuccess(null)} />

        {loading ? (
          <LoadingSpinner label="Loading platform projects..." />
        ) : (
          <DataTable
            columns={columns}
            data={filtered}
            keyExtractor={(p) => p.id}
            emptyState={
              <EmptyState
                title="No projects found"
                description="Academic projects created by students will appear here."
              />
            }
          />
        )}
      </div>

      <ConfirmationDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        title="Delete Project Record"
        message={`Permanently delete "${deleting?.title || ''}"?`}
        loading={busy}
      />
    </DashboardLayout>
  );
}
