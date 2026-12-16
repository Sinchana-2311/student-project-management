import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { DataTable, type Column } from '../../components/DataTable';
import { EmptyState } from '../../components/EmptyState';
import { ErrorMessage } from '../../components/ErrorMessage';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import { StatusBadge } from '../../components/StatusBadge';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { apiClient } from '../../services/api';
import type { Project, UserProfile } from '../../types';
import { extractApiError } from '../../utils/projectMetrics';

export function AssignFacultyPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [facultyList, setFacultyList] = useState<UserProfile[]>([]);
  const [selectedGuides, setSelectedGuides] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [projRes, facRes] = await Promise.all([
        apiClient.get('/projects'),
        apiClient.get('/admin/users?role=faculty'),
      ]);
      const loadedProjects: Project[] = projRes.data.data || [];
      setProjects(loadedProjects);
      setFacultyList((facRes.data.data || []).filter((f: UserProfile) => f.status === 'active'));
      const map: Record<string, string> = {};
      for (const p of loadedProjects) {
        map[p.id] = p.faculty_id || '';
      }
      setSelectedGuides(map);
    } catch (err) {
      setError(extractApiError(err, 'Unable to load faculty assignment data.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleAssign = async (projectId: string) => {
    setSavingId(projectId);
    setError(null);
    setSuccess(null);
    try {
      await apiClient.patch(`/admin/projects/${projectId}/assign-faculty`, {
        faculty_id: selectedGuides[projectId] || null,
      });
      setSuccess('Faculty guide assignment saved.');
      await loadData();
    } catch (err) {
      setError(extractApiError(err, 'Unable to assign faculty guide.'));
    } finally {
      setSavingId(null);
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
            Lead: {p.creator?.full_name || 'Student'} · {p.team ? p.team.team_name : 'Individual'}
          </div>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (p) => <StatusBadge status={p.status} />,
    },
    {
      key: 'faculty_select',
      header: 'Assigned Faculty Guide',
      render: (p) => (
        <select
          aria-label={`Select faculty guide for ${p.title}`}
          value={selectedGuides[p.id] ?? ''}
          onChange={(e) =>
            setSelectedGuides((prev) => ({ ...prev, [p.id]: e.target.value }))
          }
          className="w-full min-w-[200px] rounded-md border border-[#E8E8E5] bg-white px-2.5 py-1.5 text-xs text-[#252525]"
        >
          <option value="">Unassigned</option>
          {facultyList.map((f) => (
            <option key={f.id} value={f.id}>
              {f.full_name} ({f.department || 'Faculty'})
            </option>
          ))}
        </select>
      ),
    },
    {
      key: 'action',
      header: 'Save',
      align: 'right',
      render: (p) => (
        <button
          type="button"
          disabled={savingId === p.id}
          onClick={() => handleAssign(p.id)}
          className="rounded-md bg-[#252525] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#383838] disabled:opacity-50 whitespace-nowrap"
        >
          {savingId === p.id ? 'Saving...' : 'Save'}
        </button>
      ),
    },
  ];

  return (
    <DashboardLayout title="Assign Faculty">
      <div className="space-y-5">
        <div>
          <h2 className="font-display text-base font-semibold text-[#252525]">
            Faculty Guide Assignment
          </h2>
          <p className="text-xs text-[#777777]">
            Pair each academic project with an active faculty mentor for review and grading.
          </p>
        </div>

        <ErrorMessage message={error} onDismiss={() => setError(null)} />
        <ErrorMessage message={success} type="success" onDismiss={() => setSuccess(null)} />

        {loading ? (
          <LoadingSpinner label="Loading projects and faculty directory..." />
        ) : (
          <DataTable
            columns={columns}
            data={projects}
            keyExtractor={(p) => p.id}
            emptyState={
              <EmptyState
                title="No projects to assign"
                description="Projects created by students will appear here for faculty guide assignment."
              />
            }
          />
        )}
      </div>
    </DashboardLayout>
  );
}
