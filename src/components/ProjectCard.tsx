import { Link } from 'react-router-dom';
import type { Project } from '../types';
import { formatShortDate } from '../utils/projectMetrics';
import { StatusBadge } from './StatusBadge';

interface ProjectCardProps {
  project: Project;
  basePath?: string;
}

export function ProjectCard({ project, basePath = '/projects' }: ProjectCardProps) {
  return (
    <div className="flex flex-col justify-between rounded-lg border border-[#E8E8E5] bg-white p-5 transition-colors hover:border-[#D0D0CB]">
      <div>
        <div className="flex items-start justify-between gap-3">
          <Link
            to={`${basePath}/${project.id}`}
            className="font-display text-base font-semibold text-[#252525] hover:underline"
          >
            {project.title}
          </Link>
          <StatusBadge status={project.status} />
        </div>

        <p className="mt-2 line-clamp-2 text-sm text-[#777777]">{project.description}</p>

        <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#777777]">
          <span>{project.team ? project.team.team_name : 'Individual'}</span>
          <span aria-hidden="true">·</span>
          <span>Guide: {project.faculty ? project.faculty.full_name : 'Unassigned'}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">Due {formatShortDate(project.deadline)}</span>
        </div>

        {project.technologies && (
          <div className="mt-2 truncate text-xs text-[#777777]">
            Stack: <span className="text-[#252525]">{project.technologies}</span>
          </div>
        )}
      </div>

      <div className="mt-4 pt-3 border-t border-[#E8E8E5]">
        <div className="flex items-center justify-between text-xs">
          <span className="text-[#777777]">
            Tasks ({project.task_stats.completed}/{project.task_stats.total})
          </span>
          <span className="font-mono-tabular font-medium text-[#252525]">
            {project.progress}%
          </span>
        </div>
        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#F1F1EF]">
          <div
            className="h-full rounded-full bg-[#252525] transition-all duration-200"
            style={{ width: `${project.progress}%` }}
          />
        </div>
      </div>
    </div>
  );
}
