import type { ProjectStatus, SubmissionStatus, TaskItem, TaskStatus } from '../types';

export function calculateProjectProgress(tasks: Pick<TaskItem, 'status'>[] = []): number {
  if (!Array.isArray(tasks) || tasks.length === 0) return 0;
  const completedCount = tasks.filter((task) => task.status === 'completed').length;
  return Math.round((completedCount / tasks.length) * 100);
}

export function isTaskOverdue(
  task: Pick<TaskItem, 'status' | 'deadline'>,
  todayYmd = new Date().toISOString().slice(0, 10)
): boolean {
  if (!task || task.status === 'completed' || !task.deadline) return false;
  return String(task.deadline).slice(0, 10) < todayYmd;
}

export function formatShortDate(dateValue: string | null | undefined): string {
  if (!dateValue) return 'No date';
  const normalized = String(dateValue).slice(0, 10);
  const parsed = new Date(`${normalized}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return String(dateValue);
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export function isSafeExternalUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function getStatusLabel(
  status: ProjectStatus | TaskStatus | SubmissionStatus | 'active' | 'inactive' | 'comment' | string
): string {
  const labels: Record<string, string> = {
    planning: 'Planning',
    active: 'Active',
    in_review: 'In Review',
    completed: 'Completed',
    pending: 'Pending',
    in_progress: 'In Progress',
    pending_review: 'Pending Review',
    approved: 'Approved',
    changes_requested: 'Changes Requested',
    inactive: 'Inactive',
    comment: 'Comment',
  };
  return labels[status] || status;
}

export function extractApiError(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (typeof error === 'object' && error !== null) {
    const maybeAxios = error as { response?: { data?: { error?: string } }; message?: string };
    if (maybeAxios.response?.data?.error) return maybeAxios.response.data.error;
    if (maybeAxios.message) return maybeAxios.message;
  }
  return fallback;
}
