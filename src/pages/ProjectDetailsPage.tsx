import React, { useCallback, useEffect, useState } from 'react';
import { Download, ExternalLink, Pencil, Plus, Trash2 } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ConfirmationDialog } from '../components/ConfirmationDialog';
import { ErrorMessage } from '../components/ErrorMessage';
import { FormInput, FormSelect, FormTextarea } from '../components/FormInput';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { Modal } from '../components/Modal';
import { StatusBadge } from '../components/StatusBadge';
import { TaskCard } from '../components/TaskCard';
import { useAuth } from '../context/AuthContext';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { apiClient } from '../services/api';
import type { Project, ProjectStatus, TaskItem, TaskStatus, Team } from '../types';
import { downloadSubmissionDocument } from '../utils/downloadHelper';
import {
  extractApiError,
  formatBytes,
  formatShortDate,
  isSafeExternalUrl,
} from '../utils/projectMetrics';

export function ProjectDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [project, setProject] = useState<Project | null>(null);
  const [teams, setTeams] = useState<Team[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [editOpen, setEditOpen] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editTechnologies, setEditTechnologies] = useState('');
  const [editStartDate, setEditStartDate] = useState('');
  const [editDeadline, setEditDeadline] = useState('');
  const [editStatus, setEditStatus] = useState<ProjectStatus>('active');
  const [editTeamId, setEditTeamId] = useState('');
  const [deleteOpen, setDeleteOpen] = useState(false);

  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDeadline, setTaskDeadline] = useState('');
  const [taskAssignee, setTaskAssignee] = useState('');
  const [deletingTask, setDeletingTask] = useState<TaskItem | null>(null);

  const [reviewSubmissionId, setReviewSubmissionId] = useState<string | null>(null);
  const [reviewDecision, setReviewDecision] = useState<'approved' | 'changes_requested' | 'comment'>('approved');
  const [reviewComments, setReviewComments] = useState('');
  const [saving, setSaving] = useState(false);

  const loadProject = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const [projRes, teamsRes] = await Promise.all([
        apiClient.get(`/projects/${id}`),
        user?.role !== 'faculty' ? apiClient.get('/teams') : Promise.resolve({ data: { data: [] } }),
      ]);
      const p: Project = projRes.data.data;
      setProject(p);
      setTeams(teamsRes.data.data || []);
      setEditTitle(p.title);
      setEditDescription(p.description);
      setEditTechnologies(p.technologies || '');
      setEditStartDate(p.start_date.slice(0, 10));
      setEditDeadline(p.deadline.slice(0, 10));
      setEditStatus(p.status);
      setEditTeamId(p.team_id || '');
    } catch (err) {
      setError(extractApiError(err, 'Unable to load project details.'));
    } finally {
      setLoading(false);
    }
  }, [id, user?.role]);

  useEffect(() => {
    void loadProject();
  }, [loadProject]);

  const canModifyProject =
    user?.role === 'admin' ||
    (user?.role === 'student' &&
      (project?.created_by === user.id ||
        project?.team?.members.some((m) => m.student_id === user.id)));

  const canReviewSubmissions =
    user?.role === 'admin' || (user?.role === 'faculty' && project?.faculty_id === user.id);

  const handleSaveProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!project) return;
    setSaving(true);
    setError(null);
    try {
      await apiClient.put(`/projects/${project.id}`, {
        title: editTitle.trim(),
        description: editDescription.trim(),
        technologies: editTechnologies.trim(),
        start_date: editStartDate,
        deadline: editDeadline,
        status: editStatus,
        team_id: editTeamId || null,
      });
      setEditOpen(false);
      setSuccess('Project updated.');
      await loadProject();
    } catch (err) {
      setError(extractApiError(err, 'Unable to update project.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteProject = async () => {
    if (!project) return;
    setSaving(true);
    try {
      await apiClient.delete(`/projects/${project.id}`);
      navigate(user?.role === 'admin' ? '/admin/projects' : '/projects');
    } catch (err) {
      setError(extractApiError(err, 'Unable to delete project.'));
      setSaving(false);
    }
  };

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!project || taskTitle.trim().length < 2) return;
    setSaving(true);
    setError(null);
    try {
      await apiClient.post('/tasks', {
        project_id: project.id,
        title: taskTitle.trim(),
        deadline: taskDeadline || null,
        assigned_to: taskAssignee || null,
      });
      setTaskTitle('');
      setTaskDeadline('');
      setTaskAssignee('');
      setTaskModalOpen(false);
      setSuccess('Task added to project.');
      await loadProject();
    } catch (err) {
      setError(extractApiError(err, 'Unable to create task.'));
    } finally {
      setSaving(false);
    }
  };

  const handleTaskStatusChange = async (taskId: string, status: TaskStatus) => {
    try {
      await apiClient.put(`/tasks/${taskId}`, { status });
      await loadProject();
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
      await loadProject();
    } catch (err) {
      setError(extractApiError(err, 'Unable to delete task.'));
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewSubmissionId || reviewComments.trim().length < 2) return;
    setSaving(true);
    setError(null);
    try {
      await apiClient.post(`/submissions/${reviewSubmissionId}/feedback`, {
        decision: reviewDecision,
        comments: reviewComments.trim(),
      });
      setReviewSubmissionId(null);
      setReviewComments('');
      setSuccess('Evaluation feedback recorded.');
      await loadProject();
    } catch (err) {
      setError(extractApiError(err, 'Unable to submit review.'));
    } finally {
      setSaving(false);
    }
  };

  const backLink =
    user?.role === 'admin'
      ? '/admin/projects'
      : user?.role === 'faculty'
      ? '/faculty/projects'
      : '/projects';

  return (
    <DashboardLayout title={project?.title || 'Project Details'}>
      {loading ? (
        <LoadingSpinner label="Loading project details..." />
      ) : !project ? (
        <ErrorMessage message={error || 'Project not found.'} />
      ) : (
        <div className="space-y-6">
          <div className="flex flex-col justify-between gap-4 border-b border-[#E8E8E5] pb-5 sm:flex-row sm:items-start">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs text-[#777777]">
                <Link to={backLink} className="hover:text-[#252525] hover:underline">
                  Projects
                </Link>
                <span>/</span>
                <span className="text-[#252525]">{project.title}</span>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="font-display text-xl font-semibold text-[#252525]">
                  {project.title}
                </h2>
                <StatusBadge status={project.status} />
              </div>
              <p className="max-w-3xl text-sm text-[#555555]">{project.description}</p>
            </div>

            {canModifyProject && (
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setEditOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#E8E8E5] bg-white px-3 py-1.5 text-xs font-medium text-[#252525] hover:bg-[#F7F7F5]"
                >
                  <Pencil className="h-3.5 w-3.5 text-[#777777]" />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#FECACA] bg-white px-3 py-1.5 text-xs font-medium text-[#991B1B] hover:bg-[#FEF2F2]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete</span>
                </button>
              </div>
            )}
          </div>

          <ErrorMessage message={error} onDismiss={() => setError(null)} />
          <ErrorMessage message={success} type="success" onDismiss={() => setSuccess(null)} />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg border border-[#E8E8E5] bg-white p-4">
              <div className="text-xs text-[#777777]">Progress</div>
              <div className="mt-1 flex items-baseline justify-between">
                <span className="font-mono-tabular text-lg font-semibold text-[#252525]">
                  {project.progress}%
                </span>
                <span className="text-xs text-[#777777] tabular-nums">
                  {project.task_stats.completed}/{project.task_stats.total} tasks
                </span>
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#F1F1EF]">
                <div
                  className="h-full rounded-full bg-[#252525]"
                  style={{ width: `${project.progress}%` }}
                />
              </div>
            </div>

            <div className="rounded-lg border border-[#E8E8E5] bg-white p-4">
              <div className="text-xs text-[#777777]">Timeline</div>
              <div className="mt-1 text-sm font-medium text-[#252525] tabular-nums">
                {formatShortDate(project.start_date)} – {formatShortDate(project.deadline)}
              </div>
              <div className="mt-1 text-xs text-[#777777]">
                Stack: {project.technologies || 'Not specified'}
              </div>
            </div>

            <div className="rounded-lg border border-[#E8E8E5] bg-white p-4">
              <div className="text-xs text-[#777777]">Faculty Guide</div>
              <div className="mt-1 text-sm font-medium text-[#252525]">
                {project.faculty ? project.faculty.full_name : 'Not assigned yet'}
              </div>
              <div className="mt-1 text-xs text-[#777777]">
                {project.faculty ? project.faculty.email : 'Pending admin assignment'}
              </div>
            </div>

            <div className="rounded-lg border border-[#E8E8E5] bg-white p-4">
              <div className="text-xs text-[#777777]">Team</div>
              <div className="mt-1 text-sm font-medium text-[#252525]">
                {project.team ? project.team.team_name : 'Individual Project'}
              </div>
              <div className="mt-1 text-xs text-[#777777]">
                {project.team
                  ? `${project.team.members.length} members`
                  : `Lead: ${project.creator?.full_name || ''}`}
              </div>
            </div>
          </div>

          {project.team && (
            <section className="rounded-lg border border-[#E8E8E5] bg-white p-5">
              <h3 className="font-display text-sm font-semibold text-[#252525]">
                Team Members ({project.team.team_name})
              </h3>
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {project.team.members.map((m) => (
                  <div key={m.id} className="rounded-md border border-[#E8E8E5] bg-[#FAFAF9] p-3">
                    <div className="text-sm font-medium text-[#252525]">
                      {m.full_name}
                      {m.student_id === project.team?.leader_id && (
                        <span className="ml-2 text-xs text-[#777777]">(Leader)</span>
                      )}
                    </div>
                    <div className="mt-0.5 text-xs text-[#777777]">{m.email}</div>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-semibold text-[#252525]">
                Project Tasks ({project.tasks.length})
              </h3>
              {canModifyProject && (
                <button
                  type="button"
                  onClick={() => setTaskModalOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#252525] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#383838]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Task</span>
                </button>
              )}
            </div>

            {project.tasks.length === 0 ? (
              <div className="rounded-lg border border-[#E8E8E5] bg-white p-6 text-center text-xs text-[#777777]">
                No tasks added yet. Progress will update automatically as tasks are completed.
              </div>
            ) : (
              <div className="space-y-2">
                {project.tasks.map((task) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    canEdit={Boolean(canModifyProject)}
                    onStatusChange={handleTaskStatusChange}
                    onDelete={(t) => setDeletingTask(t)}
                  />
                ))}
              </div>
            )}
          </section>

          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-semibold text-[#252525]">
                Submissions & Faculty Reviews ({project.submissions.length})
              </h3>
              {user?.role === 'student' && (
                <Link
                  to="/submissions"
                  className="rounded-md border border-[#E8E8E5] bg-white px-3 py-1.5 text-xs font-medium text-[#252525] hover:bg-[#F7F7F5]"
                >
                  New Submission
                </Link>
              )}
            </div>

            {project.submissions.length === 0 ? (
              <div className="rounded-lg border border-[#E8E8E5] bg-white p-6 text-center text-xs text-[#777777]">
                No project deliverables submitted yet.
              </div>
            ) : (
              <div className="space-y-3">
                {project.submissions.map((sub) => (
                  <div
                    key={sub.id}
                    className="rounded-lg border border-[#E8E8E5] bg-white p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="text-sm font-medium text-[#252525]">
                          Submitted by {sub.submitted_by_name}
                        </div>
                        <div className="text-xs text-[#777777] tabular-nums">
                          {formatShortDate(sub.submitted_at)}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusBadge status={sub.status} />
                        {canReviewSubmissions && (
                          <button
                            type="button"
                            onClick={() => {
                              setReviewSubmissionId(sub.id);
                              setReviewDecision('approved');
                              setReviewComments('');
                            }}
                            className="rounded-md bg-[#252525] px-3 py-1 text-xs font-medium text-white hover:bg-[#383838]"
                          >
                            Review
                          </button>
                        )}
                      </div>
                    </div>

                    {sub.notes && <p className="text-xs text-[#555555]">{sub.notes}</p>}

                    <div className="flex flex-wrap items-center gap-3 text-xs">
                      {sub.file_name && (
                        <button
                          type="button"
                          onClick={() => downloadSubmissionDocument(sub.id, sub.file_name)}
                          className="inline-flex items-center gap-1.5 rounded-md border border-[#E8E8E5] bg-[#FAFAF9] px-2.5 py-1.5 font-medium text-[#252525] hover:bg-[#F1F1EF]"
                        >
                          <Download className="h-3.5 w-3.5 text-[#777777]" />
                          <span>
                            {sub.file_name} ({formatBytes(sub.file_size)})
                          </span>
                        </button>
                      )}
                      {sub.github_url && isSafeExternalUrl(sub.github_url) && (
                        <a
                          href={sub.github_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-md border border-[#E8E8E5] bg-white px-2.5 py-1.5 font-medium text-[#252525] hover:bg-[#F7F7F5]"
                        >
                          <ExternalLink className="h-3.5 w-3.5 text-[#777777]" />
                          <span>GitHub Repository</span>
                        </a>
                      )}
                    </div>

                    {sub.feedback.length > 0 && (
                      <div className="border-t border-[#E8E8E5] pt-3 space-y-2">
                        {sub.feedback.map((fb) => (
                          <div key={fb.id} className="rounded bg-[#FAFAF9] p-3 text-xs">
                            <div className="flex items-center justify-between">
                              <span className="font-medium text-[#252525]">{fb.faculty_name}</span>
                              <span className="text-[#777777] tabular-nums">
                                {formatShortDate(fb.created_at)}
                              </span>
                            </div>
                            <p className="mt-1 text-[#555555]">{fb.comments}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      <Modal open={editOpen} onClose={() => setEditOpen(false)} title="Edit Project">
        <form onSubmit={handleSaveProject} className="space-y-4">
          <FormInput
            label="Title"
            value={editTitle}
            onChange={(e) => setEditTitle(e.target.value)}
            required
          />
          <FormTextarea
            label="Description"
            rows={3}
            value={editDescription}
            onChange={(e) => setEditDescription(e.target.value)}
            required
          />
          <FormInput
            label="Technologies"
            value={editTechnologies}
            onChange={(e) => setEditTechnologies(e.target.value)}
          />
          <div className="grid grid-cols-2 gap-3">
            <FormInput
              label="Start Date"
              type="date"
              value={editStartDate}
              onChange={(e) => setEditStartDate(e.target.value)}
              required
            />
            <FormInput
              label="Deadline"
              type="date"
              value={editDeadline}
              onChange={(e) => setEditDeadline(e.target.value)}
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <FormSelect
              label="Status"
              value={editStatus}
              onChange={(e) => setEditStatus(e.target.value as ProjectStatus)}
            >
              <option value="planning">Planning</option>
              <option value="active">Active</option>
              <option value="in_review">In Review</option>
              <option value="completed">Completed</option>
            </FormSelect>
            <FormSelect
              label="Team"
              value={editTeamId}
              onChange={(e) => setEditTeamId(e.target.value)}
            >
              <option value="">Individual Project</option>
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.team_name}
                </option>
              ))}
            </FormSelect>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditOpen(false)}
              className="rounded-md border border-[#E8E8E5] bg-white px-4 py-2 text-xs font-medium text-[#252525]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-md bg-[#252525] px-4 py-2 text-xs font-medium text-white hover:bg-[#383838]"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={taskModalOpen} onClose={() => setTaskModalOpen(false)} title="Add Task">
        <form onSubmit={handleAddTask} className="space-y-4">
          <FormInput
            label="Task Title"
            value={taskTitle}
            onChange={(e) => setTaskTitle(e.target.value)}
            required
          />
          <div className="grid grid-cols-2 gap-3">
            <FormSelect
              label="Assignee"
              value={taskAssignee}
              onChange={(e) => setTaskAssignee(e.target.value)}
            >
              <option value="">Unassigned</option>
              {project?.team?.members.map((m) => (
                <option key={m.student_id} value={m.student_id}>
                  {m.full_name}
                </option>
              ))}
              {!project?.team && project?.creator && (
                <option value={project.creator.id}>{project.creator.full_name}</option>
              )}
            </FormSelect>
            <FormInput
              label="Deadline"
              type="date"
              value={taskDeadline}
              onChange={(e) => setTaskDeadline(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setTaskModalOpen(false)}
              className="rounded-md border border-[#E8E8E5] bg-white px-4 py-2 text-xs font-medium text-[#252525]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-md bg-[#252525] px-4 py-2 text-xs font-medium text-white hover:bg-[#383838]"
            >
              {saving ? 'Adding...' : 'Add Task'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(reviewSubmissionId)}
        onClose={() => setReviewSubmissionId(null)}
        title="Review Project Submission"
      >
        <form onSubmit={handleSubmitReview} className="space-y-4">
          <FormSelect
            label="Decision"
            value={reviewDecision}
            onChange={(e) =>
              setReviewDecision(e.target.value as 'approved' | 'changes_requested' | 'comment')
            }
          >
            <option value="approved">Approve Submission</option>
            <option value="changes_requested">Request Modifications</option>
            <option value="comment">Feedback Comment Only</option>
          </FormSelect>
          <FormTextarea
            label="Evaluation Comments"
            rows={4}
            placeholder="Provide constructive technical and academic feedback..."
            value={reviewComments}
            onChange={(e) => setReviewComments(e.target.value)}
            required
          />
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setReviewSubmissionId(null)}
              className="rounded-md border border-[#E8E8E5] bg-white px-4 py-2 text-xs font-medium text-[#252525]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-md bg-[#252525] px-4 py-2 text-xs font-medium text-white hover:bg-[#383838]"
            >
              {saving ? 'Submitting...' : 'Submit Review'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmationDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDeleteProject}
        title="Delete Project"
        message={`Delete "${project?.title || ''}" and all of its tasks and submissions? This cannot be undone.`}
        loading={saving}
      />

      <ConfirmationDialog
        open={Boolean(deletingTask)}
        onClose={() => setDeletingTask(null)}
        onConfirm={handleDeleteTask}
        title="Delete Task"
        message={`Delete task "${deletingTask?.title || ''}"?`}
        loading={saving}
      />
    </DashboardLayout>
  );
}
