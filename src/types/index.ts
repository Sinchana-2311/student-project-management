export type UserRole = 'student' | 'faculty' | 'admin';
export type ProjectStatus = 'planning' | 'active' | 'in_review' | 'completed';
export type TaskStatus = 'pending' | 'in_progress' | 'completed';
export type SubmissionStatus = 'pending_review' | 'approved' | 'changes_requested';

export interface UserProfile {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
  phone: string;
  department: string;
  status: 'active' | 'inactive';
  created_at: string;
}

export interface TeamMember {
  id: string;
  team_id: string;
  student_id: string;
  joined_at: string;
  full_name: string;
  email: string;
  department: string;
  phone: string;
}

export interface Team {
  id: string;
  team_name: string;
  leader_id: string;
  created_at: string;
  leader: UserProfile | null;
  members: TeamMember[];
}

export interface TaskItem {
  id: string;
  project_id: string;
  project_title?: string;
  title: string;
  description: string;
  assigned_to: string | null;
  assigned_to_name: string | null;
  assigned_to_email: string | null;
  deadline: string | null;
  status: TaskStatus;
  is_overdue: boolean;
  created_at: string;
  updated_at: string;
}

export interface FeedbackEntry {
  id: string;
  submission_id: string;
  faculty_id: string;
  faculty_name: string;
  faculty_email: string;
  comments: string;
  decision: 'approved' | 'changes_requested' | 'comment';
  created_at: string;
  project_id?: string;
  project_title?: string;
  submission_status?: SubmissionStatus;
  file_name?: string;
  github_url?: string;
}

export interface Submission {
  id: string;
  project_id: string;
  project_title?: string;
  project_status?: ProjectStatus;
  faculty_name?: string;
  submitted_by: string;
  submitted_by_name: string;
  submitted_by_email: string;
  file_url: string;
  file_name: string;
  file_size: number;
  mime_type: string;
  github_url: string;
  notes: string;
  status: SubmissionStatus;
  submitted_at: string;
  feedback: FeedbackEntry[];
}

export interface Project {
  id: string;
  title: string;
  description: string;
  technologies: string;
  start_date: string;
  deadline: string;
  status: ProjectStatus;
  created_by: string;
  faculty_id: string | null;
  team_id: string | null;
  created_at: string;
  updated_at: string;
  progress: number;
  task_stats: {
    total: number;
    completed: number;
    in_progress: number;
    pending: number;
    overdue: number;
  };
  creator: UserProfile | null;
  faculty: UserProfile | null;
  team: Team | null;
  tasks: TaskItem[];
  submissions: Submission[];
}

export interface BootstrapStatus {
  isSupabaseConfigured: boolean;
  needsAdminSetup: boolean;
  requiresAdminPasscode: boolean;
  demoEnabled: boolean;
}
