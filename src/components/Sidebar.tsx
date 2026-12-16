import {
  CheckSquare,
  ClipboardCheck,
  FileUp,
  FolderKanban,
  GraduationCap,
  LayoutDashboard,
  MessageSquareText,
  PlusCircle,
  UserCheck,
  UserCircle,
  Users,
  X,
} from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  end?: boolean;
}

const STUDENT_NAV: NavItem[] = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/projects', label: 'My Projects', icon: FolderKanban, end: true },
  { to: '/projects/new', label: 'Create Project', icon: PlusCircle },
  { to: '/teams', label: 'Team Management', icon: Users },
  { to: '/tasks', label: 'Task Management', icon: CheckSquare },
  { to: '/submissions', label: 'Submissions', icon: FileUp },
  { to: '/feedback', label: 'Feedback', icon: MessageSquareText },
  { to: '/profile', label: 'My Profile', icon: UserCircle },
];

const FACULTY_NAV: NavItem[] = [
  { to: '/faculty/dashboard', label: 'Faculty Dashboard', icon: LayoutDashboard },
  { to: '/faculty/projects', label: 'Assigned Projects', icon: FolderKanban, end: true },
  { to: '/faculty/reviews', label: 'Review Submissions', icon: ClipboardCheck },
  { to: '/faculty/feedback', label: 'Provide Feedback', icon: MessageSquareText },
  { to: '/profile', label: 'My Profile', icon: UserCircle },
];

const ADMIN_NAV: NavItem[] = [
  { to: '/admin/dashboard', label: 'Admin Dashboard', icon: LayoutDashboard },
  { to: '/admin/students', label: 'Manage Students', icon: GraduationCap },
  { to: '/admin/faculty', label: 'Manage Faculty', icon: Users },
  { to: '/admin/projects', label: 'Manage Projects', icon: FolderKanban },
  { to: '/admin/assign-faculty', label: 'Assign Faculty', icon: UserCheck },
  { to: '/profile', label: 'My Profile', icon: UserCircle },
];

interface SidebarProps {
  mobileOpen: boolean;
  onClose: () => void;
}

export function Sidebar({ mobileOpen, onClose }: SidebarProps) {
  const { user } = useAuth();
  if (!user) return null;

  const items =
    user.role === 'admin'
      ? ADMIN_NAV
      : user.role === 'faculty'
      ? FACULTY_NAV
      : STUDENT_NAV;

  const roleLabel =
    user.role === 'admin'
      ? 'Administrator'
      : user.role === 'faculty'
      ? 'Faculty Guide'
      : 'Student';

  const navContent = (
    <div className="flex h-full flex-col justify-between bg-[#F1F1EF] border-r border-[#E8E8E5]">
      <div>
        <div className="flex h-14 items-center justify-between border-b border-[#E8E8E5] px-4">
          <span className="font-display text-sm font-semibold tracking-tight text-[#252525] whitespace-nowrap">
            Academic Projects
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation menu"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#777777] hover:bg-white hover:text-[#252525] lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav aria-label="Primary navigation" className="space-y-0.5 p-3">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={onClose}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-white text-[#252525] border border-[#E8E8E5]'
                      : 'text-[#555555] hover:bg-white/60 hover:text-[#252525] border border-transparent'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0 text-[#777777]" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-[#E8E8E5] p-4">
        <div className="truncate text-xs font-medium text-[#252525]">{user.full_name}</div>
        <div className="mt-0.5 text-xs text-[#777777]">{roleLabel}</div>
        {user.department && (
          <div className="truncate text-[11px] text-[#777777]" title={user.department}>
            {user.department}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden w-64 shrink-0 lg:block">{navContent}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/25"
            onClick={onClose}
            aria-hidden="true"
          />
          <aside className="relative z-50 w-64 max-w-[80vw]">{navContent}</aside>
        </div>
      )}
    </>
  );
}
