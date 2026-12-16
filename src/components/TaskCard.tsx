import { Pencil, Trash2 } from 'lucide-react';
import type { TaskItem, TaskStatus } from '../types';
import { formatShortDate } from '../utils/projectMetrics';
import { StatusBadge } from './StatusBadge';

interface TaskCardProps {
  task: TaskItem;
  canEdit?: boolean;
  onStatusChange?: (taskId: string, nextStatus: TaskStatus) => void;
  onEdit?: (task: TaskItem) => void;
  onDelete?: (task: TaskItem) => void;
}

export function TaskCard({
  task,
  canEdit = false,
  onStatusChange,
  onEdit,
  onDelete,
}: TaskCardProps) {
  return (
    <div className="flex flex-col justify-between gap-3 rounded-lg border border-[#E8E8E5] bg-white p-4 sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium text-sm text-[#252525]">{task.title}</span>
          <StatusBadge status={task.status} />
          {task.is_overdue && (
            <span className="inline-flex items-center rounded border border-[#FECACA] bg-[#FEF2F2] px-2 py-0.5 text-xs font-medium text-[#991B1B] whitespace-nowrap shrink-0">
              Overdue
            </span>
          )}
        </div>
        {task.description && (
          <p className="mt-1 text-xs text-[#777777]">{task.description}</p>
        )}
        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-[#777777]">
          {task.project_title && (
            <>
              <span>{task.project_title}</span>
              <span aria-hidden="true">·</span>
            </>
          )}
          <span>Assignee: {task.assigned_to_name || 'Unassigned'}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">
            {task.deadline ? `Due ${formatShortDate(task.deadline)}` : 'No deadline'}
          </span>
        </div>
      </div>

      {canEdit && (
        <div className="flex items-center gap-2 shrink-0">
          {onStatusChange && (
            <select
              aria-label={`Change status for ${task.title}`}
              value={task.status}
              onChange={(e) => onStatusChange(task.id, e.target.value as TaskStatus)}
              className="rounded-md border border-[#E8E8E5] bg-white px-2.5 py-1.5 text-xs font-medium text-[#252525] focus:border-[#252525] focus:outline-none"
            >
              <option value="pending">Pending</option>
              <option value="in_progress">In Progress</option>
              <option value="completed">Completed</option>
            </select>
          )}
          {onEdit && (
            <button
              type="button"
              onClick={() => onEdit(task)}
              aria-label={`Edit task ${task.title}`}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#E8E8E5] bg-white text-[#777777] hover:bg-[#F7F7F5] hover:text-[#252525]"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              onClick={() => onDelete(task)}
              aria-label={`Delete task ${task.title}`}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#E8E8E5] bg-white text-[#777777] hover:border-[#FECACA] hover:bg-[#FEF2F2] hover:text-[#991B1B]"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
