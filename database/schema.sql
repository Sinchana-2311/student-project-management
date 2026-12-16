-- =============================================================================
-- Student Project Management Platform - Complete Supabase PostgreSQL Schema
-- Execute this script in the Supabase SQL Editor.
-- =============================================================================

-- Enable UUID generation extension
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- =============================================================================
-- 1. TABLES
-- =============================================================================

-- User Profiles (linked 1:1 to auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL CHECK (char_length(trim(full_name)) >= 2),
  email TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'faculty', 'admin')),
  phone TEXT DEFAULT '',
  department TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Project Teams
CREATE TABLE IF NOT EXISTS public.teams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  team_name TEXT NOT NULL CHECK (char_length(trim(team_name)) >= 2),
  leader_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Team Memberships (prevents duplicate student membership in the same team)
CREATE TABLE IF NOT EXISTS public.team_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (team_id, student_id)
);

-- Academic Projects
CREATE TABLE IF NOT EXISTS public.projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL CHECK (char_length(trim(title)) >= 3),
  description TEXT NOT NULL CHECK (char_length(trim(description)) >= 10),
  technologies TEXT NOT NULL DEFAULT '',
  start_date DATE NOT NULL,
  deadline DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('planning', 'active', 'in_review', 'completed')),
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  faculty_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  team_id UUID REFERENCES public.teams(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT projects_deadline_after_start CHECK (deadline >= start_date)
);

-- Project Tasks
CREATE TABLE IF NOT EXISTS public.tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (char_length(trim(title)) >= 2),
  description TEXT DEFAULT '',
  assigned_to UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  deadline DATE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Project Submissions (PDF, DOC, DOCX + GitHub URL)
CREATE TABLE IF NOT EXISTS public.submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  submitted_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  file_url TEXT DEFAULT '',
  file_name TEXT DEFAULT '',
  file_path TEXT DEFAULT '',
  file_size BIGINT DEFAULT 0,
  mime_type TEXT DEFAULT '',
  github_url TEXT DEFAULT '',
  notes TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending_review' CHECK (status IN ('pending_review', 'approved', 'changes_requested')),
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Faculty Feedback on Submissions
CREATE TABLE IF NOT EXISTS public.feedback (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id UUID NOT NULL REFERENCES public.submissions(id) ON DELETE CASCADE,
  faculty_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  comments TEXT NOT NULL CHECK (char_length(trim(comments)) >= 2),
  decision TEXT NOT NULL DEFAULT 'comment' CHECK (decision IN ('approved', 'changes_requested', 'comment')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =============================================================================
-- 2. INDEXES
-- =============================================================================

CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_email ON public.profiles(email);
CREATE INDEX IF NOT EXISTS idx_teams_leader_id ON public.teams(leader_id);
CREATE INDEX IF NOT EXISTS idx_team_members_team_id ON public.team_members(team_id);
CREATE INDEX IF NOT EXISTS idx_team_members_student_id ON public.team_members(student_id);
CREATE INDEX IF NOT EXISTS idx_projects_created_by ON public.projects(created_by);
CREATE INDEX IF NOT EXISTS idx_projects_faculty_id ON public.projects(faculty_id);
CREATE INDEX IF NOT EXISTS idx_projects_team_id ON public.projects(team_id);
CREATE INDEX IF NOT EXISTS idx_projects_status ON public.projects(status);
CREATE INDEX IF NOT EXISTS idx_tasks_project_id ON public.tasks(project_id);
CREATE INDEX IF NOT EXISTS idx_tasks_assigned_to ON public.tasks(assigned_to);
CREATE INDEX IF NOT EXISTS idx_tasks_status ON public.tasks(status);
CREATE INDEX IF NOT EXISTS idx_submissions_project_id ON public.submissions(project_id);
CREATE INDEX IF NOT EXISTS idx_submissions_submitted_by ON public.submissions(submitted_by);
CREATE INDEX IF NOT EXISTS idx_feedback_submission_id ON public.feedback(submission_id);

-- =============================================================================
-- 3. FUNCTIONS & TRIGGERS
-- =============================================================================

-- Automatically update updated_at timestamp
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_projects_updated_at ON public.projects;
CREATE TRIGGER trg_projects_updated_at
  BEFORE UPDATE ON public.projects
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_tasks_updated_at ON public.tasks;
CREATE TRIGGER trg_tasks_updated_at
  BEFORE UPDATE ON public.tasks
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Automatically create profile on Supabase Auth signup.
-- SECURITY: Never allow public signup metadata to assign 'admin'.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
  requested_role TEXT;
  safe_role TEXT;
BEGIN
  requested_role := COALESCE(NEW.raw_user_meta_data->>'role', 'student');
  IF requested_role IN ('student', 'faculty') THEN
    safe_role := requested_role;
  ELSE
    safe_role := 'student';
  END IF;

  INSERT INTO public.profiles (id, full_name, email, role, phone, department)
  VALUES (
    NEW.id,
    COALESCE(NULLIF(trim(NEW.raw_user_meta_data->>'full_name'), ''), split_part(NEW.email, '@', 1)),
    NEW.email,
    safe_role,
    COALESCE(NEW.raw_user_meta_data->>'phone', ''),
    COALESCE(NEW.raw_user_meta_data->>'department', '')
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Helper functions for RLS evaluation
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$ LANGUAGE sql STABLE SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.is_project_member(p_project_id UUID)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.projects p
    LEFT JOIN public.team_members tm ON tm.team_id = p.team_id
    WHERE p.id = p_project_id
      AND (
        p.created_by = auth.uid()
        OR p.faculty_id = auth.uid()
        OR tm.student_id = auth.uid()
        OR EXISTS (SELECT 1 FROM public.teams t WHERE t.id = p.team_id AND t.leader_id = auth.uid())
      )
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- =============================================================================
-- 4. ROW LEVEL SECURITY (RLS)
-- =============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.feedback ENABLE ROW LEVEL SECURITY;

-- PROFILES POLICIES
CREATE POLICY "Users can view their own profile"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "Admins and faculty can view directory profiles"
  ON public.profiles FOR SELECT
  USING (public.current_user_role() IN ('admin', 'faculty'));

CREATE POLICY "Students can view fellow students for team collaboration"
  ON public.profiles FOR SELECT
  USING (role = 'student' OR role = 'faculty');

CREATE POLICY "Users can update own non-role profile fields"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (
    auth.uid() = id
    AND role = (SELECT role FROM public.profiles WHERE id = auth.uid())
  );

CREATE POLICY "Admins can manage all profiles"
  ON public.profiles FOR ALL
  USING (public.current_user_role() = 'admin')
  WITH CHECK (public.current_user_role() = 'admin');

-- TEAMS POLICIES
CREATE POLICY "Team members, leaders, faculty, and admins can view teams"
  ON public.teams FOR SELECT
  USING (
    leader_id = auth.uid()
    OR EXISTS (SELECT 1 FROM public.team_members tm WHERE tm.team_id = id AND tm.student_id = auth.uid())
    OR public.current_user_role() IN ('admin', 'faculty')
  );

CREATE POLICY "Students can create teams"
  ON public.teams FOR INSERT
  WITH CHECK (
    public.current_user_role() IN ('student', 'admin')
    AND leader_id = auth.uid()
  );

CREATE POLICY "Team leaders and admins can update or delete teams"
  ON public.teams FOR ALL
  USING (leader_id = auth.uid() OR public.current_user_role() = 'admin')
  WITH CHECK (leader_id = auth.uid() OR public.current_user_role() = 'admin');

-- TEAM MEMBERS POLICIES
CREATE POLICY "Authorized users can view team memberships"
  ON public.team_members FOR SELECT
  USING (
    student_id = auth.uid()
    OR EXISTS (SELECT 1 FROM public.teams t WHERE t.id = team_id AND t.leader_id = auth.uid())
    OR public.current_user_role() IN ('admin', 'faculty')
  );

CREATE POLICY "Team leaders and admins can manage team members"
  ON public.team_members FOR ALL
  USING (
    EXISTS (SELECT 1 FROM public.teams t WHERE t.id = team_id AND t.leader_id = auth.uid())
    OR public.current_user_role() = 'admin'
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.teams t WHERE t.id = team_id AND t.leader_id = auth.uid())
    OR public.current_user_role() = 'admin'
  );

-- PROJECTS POLICIES
CREATE POLICY "Users can view accessible projects"
  ON public.projects FOR SELECT
  USING (
    public.current_user_role() = 'admin'
    OR created_by = auth.uid()
    OR faculty_id = auth.uid()
    OR public.is_project_member(id)
  );

CREATE POLICY "Students can create projects"
  ON public.projects FOR INSERT
  WITH CHECK (
    public.current_user_role() IN ('student', 'admin')
    AND created_by = auth.uid()
  );

CREATE POLICY "Project owners, team leaders, and admins can update projects"
  ON public.projects FOR UPDATE
  USING (
    created_by = auth.uid()
    OR public.current_user_role() = 'admin'
    OR EXISTS (SELECT 1 FROM public.teams t WHERE t.id = team_id AND t.leader_id = auth.uid())
  );

CREATE POLICY "Project owners and admins can delete projects"
  ON public.projects FOR DELETE
  USING (created_by = auth.uid() OR public.current_user_role() = 'admin');

-- TASKS POLICIES
CREATE POLICY "Project members and admins can view tasks"
  ON public.tasks FOR SELECT
  USING (public.current_user_role() = 'admin' OR public.is_project_member(project_id));

CREATE POLICY "Student project members and admins can manage tasks"
  ON public.tasks FOR ALL
  USING (public.current_user_role() = 'admin' OR public.is_project_member(project_id))
  WITH CHECK (public.current_user_role() = 'admin' OR public.is_project_member(project_id));

-- SUBMISSIONS POLICIES
CREATE POLICY "Project members, assigned faculty, and admins can view submissions"
  ON public.submissions FOR SELECT
  USING (public.current_user_role() = 'admin' OR public.is_project_member(project_id));

CREATE POLICY "Project students can create submissions"
  ON public.submissions FOR INSERT
  WITH CHECK (
    submitted_by = auth.uid()
    AND public.is_project_member(project_id)
  );

CREATE POLICY "Assigned faculty and admins can update submission status"
  ON public.submissions FOR UPDATE
  USING (
    public.current_user_role() = 'admin'
    OR EXISTS (SELECT 1 FROM public.projects p WHERE p.id = project_id AND p.faculty_id = auth.uid())
  );

-- FEEDBACK POLICIES
CREATE POLICY "Project members, assigned faculty, and admins can view feedback"
  ON public.feedback FOR SELECT
  USING (
    public.current_user_role() = 'admin'
    OR EXISTS (
      SELECT 1 FROM public.submissions s
      WHERE s.id = submission_id AND public.is_project_member(s.project_id)
    )
  );

CREATE POLICY "Assigned faculty and admins can insert feedback"
  ON public.feedback FOR INSERT
  WITH CHECK (
    faculty_id = auth.uid()
    AND (
      public.current_user_role() = 'admin'
      OR EXISTS (
        SELECT 1 FROM public.submissions s
        JOIN public.projects p ON p.id = s.project_id
        WHERE s.id = submission_id AND p.faculty_id = auth.uid()
      )
    )
  );

-- =============================================================================
-- 5. SUPABASE STORAGE BUCKET & POLICIES
-- =============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'project-documents',
  'project-documents',
  false,
  10485760, -- 10 MB
  ARRAY[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ]
)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Authenticated users can upload project documents"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'project-documents');

CREATE POLICY "Authenticated users can read authorized project documents"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (bucket_id = 'project-documents');
