import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ConfirmationDialog } from '../../components/ConfirmationDialog';
import { EmptyState } from '../../components/EmptyState';
import { ErrorMessage } from '../../components/ErrorMessage';
import { FormInput, FormSelect, FormTextarea } from '../../components/FormInput';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import { Modal } from '../../components/Modal';
import { TaskCard } from '../../components/TaskCard';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { apiClient } from '../../services/api';
import type { Project, TaskItem, TaskStatus, UserProfile } from '../../types';
import { extractApiError } from '../../utils/projectMetrics';

export function TaskManagementPage() {
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [students, setStudents] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [projectFilter, setProjectFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | TaskStatus | 'overdue'>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [formProjectId, setFormProjectId] = useState('');
  const [formTitle, setFormTitle] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formAssignee, setFormAssignee] = useState('');
  const [formDeadline, setFormDeadline] = useState('');
  const [formStatus, setFormStatus] = useState<TaskStatus>('pending');
  const [saving, setSaving] = useState(false);

  const [deletingTask, setDeletingTask] = useState<TaskItem | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [tasksRes, projectsRes, studentsRes] = await Promise.all([
        apiClient.get('/tasks'),
        apiClient.get('/projects'),
        apiClient.get('/auth/directory?role=student'),
      ]);
      const loadedProjects: Project[] = projectsRes.data.data || [];
      setTasks(tasksRes.data.data || []);
      setProjects(loadedProjects);
      setStudents(studentsRes.data.data || []);
      if (loadedProjects.length > 0 && !formProjectId) {
        setFormProjectId(loadedProjects[0].id);
      }
    } catch (err) {
      setError(extractApiError(err, 'Unable to load tasks.'));
    } finally {
      setLoading(false);
    }
  }, [formProjectId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredTasks = useMemo(() => {
    return tasks.filter((task) => {
      if (projectFilter !== 'all' && task.project_id !== projectFilter) return false;
      if (statusFilter === 'overdue') return task.is_overdue;
      if (statusFilter !== 'all' && task.status !== statusFilter) return false;
      return true;
    });
  }, [tasks, projectFilter, statusFilter]);

  const openCreateModal = () => {
    setEditingTask(null);
    setFormProjectId(projects[0]?.id || '');
    setFormTitle('');
    setFormDescription('');
    setFormAssignee('');
    setFormDeadline('');
    setFormStatus('pending');
    setModalOpen(true);
  };

  const openEditModal = (task: TaskItem) => {
    setEditingTask(task);
    setFormProjectId(task.project_id);
    setFormTitle(task.title);
    setFormDescription(task.description || '');
    setFormAssignee(task.assigned_to || '');
    setFormDeadline(task.deadline ? task.deadline.slice(0, 10) : '');
    setFormStatus(task.status);
    setModalOpen(true);
  };

  const handleSaveTask = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!formProjectId) {
      setError('Select a project first.');
      return;
    }
    if (formTitle.trim().length < 2) {
      setError('Task title must be at least 2 characters.');
      return;
    }
    setSaving(true);
    try {
      if (editingTask) {
        await apiClient.put(`/tasks/${editingTask.id}`, {
          title: formTitle.trim(),
          description: formDescription.trim(),
          assigned_to: formAssignee || null,
          deadline: formDeadline || null,
          status: formStatus,
        });
        setSuccess('Task updated.');
      } else {
        await apiClient.post('/tasks', {
          project_id: formProjectId,
          title: formTitle.trim(),
          description: formDescription.trim(),
          assigned_to: formAssignee || null,
          deadline: formDeadline || null,
          status: formStatus,
        });
        setSuccess('Task created.');
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      setError(extractApiError(err, 'Unable to save task.'));
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (taskId: string, nextStatus: TaskStatus) => {
    setError(null);
    try {
      await apiClient.put(`/tasks/${taskId}`, { status: nextStatus });
      await loadData();
    } catch (err) {
      setError(extractApiError(err, 'Unable to update task status.'));
    }
  };

  const handleDeleteTask = async () => {
    if (!deletingTask) return;
    setSaving(true);
    try {
      await apiClient.delete(`/tasks/${deletingTask.id}`);
      setDeletingTask(null);
      setSuccess('Task deleted.');
      await loadData();
    } catch (err) {
      setError(extractApiError(err, 'Unable to delete task.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout title="Task Management">
      <div className="space-y-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter tasks by project"
              value={projectFilter}
              onChange={(e) => setProjectFilter(e.target.value)}
              className="rounded-md border border-[#E8E8E5] bg-white px-3 py-1.5 text-xs font-medium text-[#252525]"
            >
              <option value="all">All Projects</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>

            <div className="flex flex-wrap items-center gap-1 rounded-md border border-[#E8E8E5] bg-[#F1F1EF] p-0.5">
              {[
                { key: 'all', label: 'All' },
                { key: 'pending', label: 'Pending' },
                { key: 'in_progress', label: 'In Progress' },
                { key: 'completed', label: 'Completed' },
                { key: 'overdue', label: 'Overdue' },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setStatusFilter(tab.key as typeof statusFilter)}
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

          <button
            type="button"
            disabled={projects.length === 0}
            onClick={openCreateModal}
            className="rounded-md bg-[#252525] px-4 py-2 text-xs font-medium text-white hover:bg-[#383838] disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            Add Task
          </button>
        </div>

        <ErrorMessage message={error} onDismiss={() => setError(null)} />
        <ErrorMessage message={success} type="success" onDismiss={() => setSuccess(null)} />

        {loading ? (
          <LoadingSpinner label="Loading tasks..." />
        ) : filteredTasks.length === 0 ? (
          <EmptyState
            title="No tasks found"
            description={
              projects.length === 0
                ? 'Create a project before adding tasks.'
                : 'Add tasks to track milestones and calculate project progress.'
            }
            action={
              projects.length > 0 ? (
                <button
                  type="button"
                  onClick={openCreateModal}
                  className="rounded-md bg-[#252525] px-4 py-2 text-xs font-medium text-white hover:bg-[#383838]"
                >
                  Create Task
                </button>
              ) : undefined
            }
          />
        ) : (
          <div className="space-y-2.5">
            {filteredTasks.map((task) => (
              <TaskCard
                key={task.id}
                task={task}
                canEdit
                onStatusChange={handleStatusChange}
                onEdit={openEditModal}
                onDelete={(t) => setDeletingTask(t)}
              />
            ))}
          </div>
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingTask ? 'Edit Task' : 'Create Task'}
      >
        <form onSubmit={handleSaveTask} className="space-y-4">
          {!editingTask && (
            <FormSelect
              label="Project"
              value={formProjectId}
              onChange={(e) => setFormProjectId(e.target.value)}
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </FormSelect>
          )}

          <FormInput
            label="Task Title"
            placeholder="e.g. Finalize database schema"
            value={formTitle}
            onChange={(e) => setFormTitle(e.target.value)}
            required
          />

          <FormTextarea
            label="Description"
            rows={3}
            placeholder="Optional implementation notes..."
            value={formDescription}
            onChange={(e) => setFormDescription(e.target.value)}
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormSelect
              label="Assign To"
              value={formAssignee}
              onChange={(e) => setFormAssignee(e.target.value)}
            >
              <option value="">Unassigned</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.full_name}
                </option>
              ))}
            </FormSelect>

            <FormInput
              label="Deadline"
              type="date"
              value={formDeadline}
              onChange={(e) => setFormDeadline(e.target.value)}
            />
          </div>

          <FormSelect
            label="Status"
            value={formStatus}
            onChange={(e) => setFormStatus(e.target.value as TaskStatus)}
          >
            <option value="pending">Pending</option>
            <option value="in_progress">In Progress</option>
            <option value="completed">Completed</option>
          </FormSelect>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-md border border-[#E8E8E5] bg-white px-4 py-2 text-xs font-medium text-[#252525]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-md bg-[#252525] px-4 py-2 text-xs font-medium text-white hover:bg-[#383838] disabled:opacity-50"
            >
              {saving ? 'Saving...' : editingTask ? 'Save Changes' : 'Create Task'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmationDialog
        open={Boolean(deletingTask)}
        onClose={() => setDeletingTask(null)}
        onConfirm={handleDeleteTask}
        title="Delete Task"
        message={`Are you sure you want to delete "${deletingTask?.title || ''}"?`}
        loading={saving}
      />
    </DashboardLayout>
  );
}
