import crypto from 'node:crypto';
import path from 'node:path';
import { env } from '../config/env.js';
import { supabaseAdmin, supabasePublic } from '../config/supabase.js';
import { AppError } from '../utils/errors.js';
import {
  ALL_ROLES,
  calculateProjectProgress,
  isTaskOverdue,
  PROJECT_STATUSES,
  SUBMISSION_STATUSES,
  TASK_STATUSES,
} from '../utils/validators.js';

function assertSupabase() {
  if (!supabaseAdmin || !supabasePublic) {
    throw new AppError('Supabase client is not configured.', 500);
  }
}

function handleSbError(error, fallbackMessage = 'Database operation failed.') {
  if (!error) return;
  throw new AppError(error.message || fallbackMessage, 400);
}

async function getTeamMembersList(teamId) {
  const { data, error } = await supabaseAdmin
    .from('team_members')
    .select('id, team_id, student_id, joined_at, profiles:student_id(full_name, email, department, phone)')
    .eq('team_id', teamId)
    .order('joined_at', { ascending: true });
  if (error) handleSbError(error);
  return (data || []).map((row) => ({
    id: row.id,
    team_id: row.team_id,
    student_id: row.student_id,
    joined_at: row.joined_at,
    full_name: row.profiles?.full_name || '',
    email: row.profiles?.email || '',
    department: row.profiles?.department || '',
    phone: row.profiles?.phone || '',
  }));
}

async function isUserMemberOfTeam(teamId, userId) {
  if (!teamId) return false;
  const { data: team } = await supabaseAdmin
    .from('teams')
    .select('leader_id')
    .eq('id', teamId)
    .maybeSingle();
  if (team?.leader_id === userId) return true;
  const { data: member } = await supabaseAdmin
    .from('team_members')
    .select('id')
    .eq('team_id', teamId)
    .eq('student_id', userId)
    .maybeSingle();
  return Boolean(member);
}

async function canUserAccessProject(project, user) {
  if (!project || !user) return false;
  if (user.role === 'admin') return true;
  if (user.role === 'faculty') return project.faculty_id === user.id;
  if (project.created_by === user.id) return true;
  return isUserMemberOfTeam(project.team_id, user.id);
}

async function enrichProject(projectRow) {
  const { data: tasksData, error: tasksErr } = await supabaseAdmin
    .from('tasks')
    .select('*, assignee:assigned_to(full_name, email)')
    .eq('project_id', projectRow.id)
    .order('deadline', { ascending: true, nullsFirst: false });
  if (tasksErr) handleSbError(tasksErr);

  const tasks = (tasksData || []).map((t) => ({
    ...t,
    assigned_to_name: t.assignee?.full_name || null,
    assigned_to_email: t.assignee?.email || null,
    is_overdue: isTaskOverdue(t),
  }));

  const { data: creator } = await supabaseAdmin
    .from('profiles')
    .select('id, full_name, email, role, phone, department, status, created_at')
    .eq('id', projectRow.created_by)
    .maybeSingle();

  let faculty = null;
  if (projectRow.faculty_id) {
    const { data: fac } = await supabaseAdmin
      .from('profiles')
      .select('id, full_name, email, role, phone, department, status, created_at')
      .eq('id', projectRow.faculty_id)
      .maybeSingle();
    faculty = fac || null;
  }

  let team = null;
  if (projectRow.team_id) {
    const { data: teamRow } = await supabaseAdmin
      .from('teams')
      .select('*')
      .eq('id', projectRow.team_id)
      .maybeSingle();
    if (teamRow) {
      const { data: leader } = await supabaseAdmin
        .from('profiles')
        .select('id, full_name, email, role, phone, department, status, created_at')
        .eq('id', teamRow.leader_id)
        .maybeSingle();
      team = {
        ...teamRow,
        leader: leader || null,
        members: await getTeamMembersList(teamRow.id),
      };
    }
  }

  const { data: subsData, error: subsErr } = await supabaseAdmin
    .from('submissions')
    .select('*, submitter:submitted_by(full_name, email)')
    .eq('project_id', projectRow.id)
    .order('submitted_at', { ascending: false });
  if (subsErr) handleSbError(subsErr);

  const submissions = [];
  for (const sub of subsData || []) {
    const { data: fbData } = await supabaseAdmin
      .from('feedback')
      .select('*, faculty:faculty_id(full_name, email)')
      .eq('submission_id', sub.id)
      .order('created_at', { ascending: false });

    submissions.push({
      ...sub,
      submitted_by_name: sub.submitter?.full_name || '',
      submitted_by_email: sub.submitter?.email || '',
      feedback: (fbData || []).map((f) => ({
        ...f,
        faculty_name: f.faculty?.full_name || '',
        faculty_email: f.faculty?.email || '',
      })),
    });
  }

  return {
    ...projectRow,
    progress: calculateProjectProgress(tasks),
    task_stats: {
      total: tasks.length,
      completed: tasks.filter((t) => t.status === 'completed').length,
      in_progress: tasks.filter((t) => t.status === 'in_progress').length,
      pending: tasks.filter((t) => t.status === 'pending').length,
      overdue: tasks.filter((t) => t.is_overdue).length,
    },
    creator: creator || null,
    faculty,
    team,
    tasks,
    submissions,
  };
}

export const supabaseRepository = {
  async hasAdminAccount() {
    assertSupabase();
    const { count, error } = await supabaseAdmin
      .from('profiles')
      .select('id', { count: 'exact', head: true })
      .eq('role', 'admin');
    if (error) handleSbError(error);
    return (count || 0) > 0;
  },

  async registerUser({ fullName, email, password, role, phone = '', department = '' }) {
    assertSupabase();
    const { data, error } = await supabaseAdmin.auth.admin.createUser({
      email: email.trim().toLowerCase(),
      password,
      email_confirm: true,
      user_metadata: {
        full_name: fullName,
        role,
        phone,
        department,
      },
    });
    if (error) throw new AppError(error.message, 400);

    await supabaseAdmin
      .from('profiles')
      .upsert({
        id: data.user.id,
        full_name: fullName,
        email: email.trim().toLowerCase(),
        role,
        phone,
        department,
        status: 'active',
      });

    const { data: sessionData, error: loginError } = await supabasePublic.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (loginError) throw new AppError(loginError.message, 400);

    const profile = await this.getProfileById(data.user.id);
    return {
      user: profile,
      accessToken: sessionData.session?.access_token,
    };
  },

  async createInitialAdmin({ fullName, email, password, phone = '', department = 'Administration' }) {
    assertSupabase();
    const hasAdmin = await this.hasAdminAccount();
    if (hasAdmin) throw new AppError('An administrator account already exists.', 403);

    const { data, error } = await supabaseAdmin.auth.admin.createUser({
      email: email.trim().toLowerCase(),
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName, role: 'admin', phone, department },
    });
    if (error) throw new AppError(error.message, 400);

    await supabaseAdmin
      .from('profiles')
      .upsert({
        id: data.user.id,
        full_name: fullName,
        email: email.trim().toLowerCase(),
        role: 'admin',
        phone,
        department,
        status: 'active',
      });

    const { data: sessionData, error: loginError } = await supabasePublic.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (loginError) throw new AppError(loginError.message, 400);

    const profile = await this.getProfileById(data.user.id);
    return { user: profile, accessToken: sessionData.session?.access_token };
  },

  async loginUser({ email, password }) {
    assertSupabase();
    const { data, error } = await supabasePublic.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (error || !data?.user || !data?.session) {
      throw new AppError('Invalid email or password.', 401);
    }
    const profile = await this.getProfileById(data.user.id);
    if (!profile) throw new AppError('User profile not found.', 404);
    if (profile.status === 'inactive') {
      throw new AppError('Your account is currently inactive. Contact an administrator.', 403);
    }
    return { user: profile, accessToken: data.session.access_token };
  },

  async loginDemoAccount() {
    throw new AppError('Demo quick-login is disabled when connected to Supabase Auth.', 400);
  },

  async requestPasswordReset(email) {
    assertSupabase();
    const { error } = await supabasePublic.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo: `${env.frontendUrl}/login`,
    });
    if (error) throw new AppError(error.message, 400);
    return {
      message: 'Password reset link has been sent to your email address via Supabase Auth.',
    };
  },

  async getProfileById(id) {
    assertSupabase();
    const { data, error } = await supabaseAdmin
      .from('profiles')
      .select('id, full_name, email, role, phone, department, status, created_at')
      .eq('id', id)
      .maybeSingle();
    if (error) handleSbError(error);
    return data || null;
  },

  async updateOwnProfile(userId, { fullName, phone, department }) {
    assertSupabase();
    const { data, error } = await supabaseAdmin
      .from('profiles')
      .update({ full_name: fullName, phone, department })
      .eq('id', userId)
      .select('id, full_name, email, role, phone, department, status, created_at')
      .single();
    if (error) handleSbError(error);
    return data;
  },

  async listDirectoryUsers({ role, search = '' } = {}) {
    assertSupabase();
    let query = supabaseAdmin
      .from('profiles')
      .select('id, full_name, email, role, phone, department, status, created_at')
      .order('created_at', { ascending: false });
    if (role && ALL_ROLES.includes(role)) {
      query = query.eq('role', role);
    }
    const { data, error } = await query;
    if (error) handleSbError(error);
    const term = search.trim().toLowerCase();
    if (!term) return data || [];
    return (data || []).filter(
      (u) =>
        u.full_name.toLowerCase().includes(term) ||
        u.email.toLowerCase().includes(term) ||
        (u.department || '').toLowerCase().includes(term)
    );
  },

  async getUserDetailsAdmin(userId) {
    const profile = await this.getProfileById(userId);
    if (!profile) throw new AppError('User not found.', 404);
    const projects = await this.listProjectsForUser(profile);
    const teams = await this.listTeamsForUser(profile);
    const tasks = await this.listTasksForUser(profile);
    return { profile, projects, teams, tasks };
  },

  async updateUserAdmin(userId, { fullName, phone, department, role, status }) {
    const existing = await this.getProfileById(userId);
    if (!existing) throw new AppError('User not found.', 404);

    const payload = {
      full_name: fullName || existing.full_name,
      phone: phone !== undefined ? phone : existing.phone,
      department: department !== undefined ? department : existing.department,
      role: role && ALL_ROLES.includes(role) ? role : existing.role,
      status: status === 'active' || status === 'inactive' ? status : existing.status,
    };

    const { data, error } = await supabaseAdmin
      .from('profiles')
      .update(payload)
      .eq('id', userId)
      .select('id, full_name, email, role, phone, department, status, created_at')
      .single();
    if (error) handleSbError(error);
    return data;
  },

  async listTeamsForUser(user) {
    assertSupabase();
    const { data: teams, error } = await supabaseAdmin
      .from('teams')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) handleSbError(error);

    let accessible = teams || [];
    if (user.role === 'student') {
      const { data: memberships } = await supabaseAdmin
        .from('team_members')
        .select('team_id')
        .eq('student_id', user.id);
      const memberTeamIds = new Set((memberships || []).map((m) => m.team_id));
      accessible = accessible.filter((t) => t.leader_id === user.id || memberTeamIds.has(t.id));
    } else if (user.role === 'faculty') {
      const { data: facProjects } = await supabaseAdmin
        .from('projects')
        .select('team_id')
        .eq('faculty_id', user.id);
      const teamIds = new Set((facProjects || []).map((p) => p.team_id).filter(Boolean));
      accessible = accessible.filter((t) => teamIds.has(t.id));
    }

    const result = [];
    for (const team of accessible) {
      result.push({
        ...team,
        leader: await this.getProfileById(team.leader_id),
        members: await getTeamMembersList(team.id),
      });
    }
    return result;
  },

  async getTeamById(teamId) {
    assertSupabase();
    const { data: team, error } = await supabaseAdmin
      .from('teams')
      .select('*')
      .eq('id', teamId)
      .maybeSingle();
    if (error) handleSbError(error);
    if (!team) return null;
    return {
      ...team,
      leader: await this.getProfileById(team.leader_id),
      members: await getTeamMembersList(team.id),
    };
  },

  async createTeam({ teamName, leaderId, memberIds = [] }) {
    assertSupabase();
    const { data: team, error } = await supabaseAdmin
      .from('teams')
      .insert({ team_name: teamName, leader_id: leaderId })
      .select()
      .single();
    if (error) handleSbError(error);

    const uniqueIds = [...new Set([leaderId, ...memberIds])];
    for (const sid of uniqueIds) {
      await supabaseAdmin
        .from('team_members')
        .upsert({ team_id: team.id, student_id: sid }, { onConflict: 'team_id,student_id' });
    }
    return this.getTeamById(team.id);
  },

  async updateTeam(teamId, { teamName, leaderId }, user) {
    const team = await this.getTeamById(teamId);
    if (!team) throw new AppError('Team not found.', 404);
    if (user.role !== 'admin' && team.leader_id !== user.id) {
      throw new AppError('Only the team leader or an administrator can update this team.', 403);
    }
    const nextLeader = leaderId || team.leader_id;
    const { error } = await supabaseAdmin
      .from('teams')
      .update({ team_name: teamName || team.team_name, leader_id: nextLeader })
      .eq('id', teamId);
    if (error) handleSbError(error);
    await supabaseAdmin
      .from('team_members')
      .upsert({ team_id: teamId, student_id: nextLeader }, { onConflict: 'team_id,student_id' });
    return this.getTeamById(teamId);
  },

  async addTeamMember(teamId, studentId, user) {
    const team = await this.getTeamById(teamId);
    if (!team) throw new AppError('Team not found.', 404);
    if (user.role !== 'admin' && team.leader_id !== user.id) {
      throw new AppError('Only the team leader or an administrator can add team members.', 403);
    }
    const student = await this.getProfileById(studentId);
    if (!student || student.role !== 'student') {
      throw new AppError('Selected user must be a registered student.', 400);
    }
    const { error } = await supabaseAdmin
      .from('team_members')
      .insert({ team_id: teamId, student_id: studentId });
    if (error) {
      if (error.code === '23505') {
        throw new AppError('This student is already a member of the team.', 409);
      }
      handleSbError(error);
    }
    return this.getTeamById(teamId);
  },

  async removeTeamMember(teamId, studentId, user) {
    const team = await this.getTeamById(teamId);
    if (!team) throw new AppError('Team not found.', 404);
    if (user.role !== 'admin' && team.leader_id !== user.id) {
      throw new AppError('Only the team leader or an administrator can remove team members.', 403);
    }
    if (team.leader_id === studentId) {
      throw new AppError('Reassign the team leader before removing the current leader.', 400);
    }
    const { error } = await supabaseAdmin
      .from('team_members')
      .delete()
      .eq('team_id', teamId)
      .eq('student_id', studentId);
    if (error) handleSbError(error);
    return this.getTeamById(teamId);
  },

  async listProjectsForUser(user) {
    assertSupabase();
    const { data: projects, error } = await supabaseAdmin
      .from('projects')
      .select('*')
      .order('updated_at', { ascending: false });
    if (error) handleSbError(error);

    const accessible = [];
    for (const p of projects || []) {
      if (await canUserAccessProject(p, user)) {
        accessible.push(await enrichProject(p));
      }
    }
    return accessible;
  },

  async getProjectById(projectId, user) {
    assertSupabase();
    const { data: project, error } = await supabaseAdmin
      .from('projects')
      .select('*')
      .eq('id', projectId)
      .maybeSingle();
    if (error) handleSbError(error);
    if (!project) throw new AppError('Project not found.', 404);
    if (!(await canUserAccessProject(project, user))) {
      throw new AppError('You do not have permission to view this project.', 403);
    }
    return enrichProject(project);
  },

  async createProject({ title, description, technologies, startDate, deadline, status, teamId, facultyId, createdBy }) {
    assertSupabase();
    const safeStatus = PROJECT_STATUSES.includes(status) ? status : 'active';
    const { data, error } = await supabaseAdmin
      .from('projects')
      .insert({
        title,
        description,
        technologies,
        start_date: startDate,
        deadline,
        status: safeStatus,
        created_by: createdBy,
        team_id: teamId || null,
        faculty_id: facultyId || null,
      })
      .select()
      .single();
    if (error) handleSbError(error);
    return enrichProject(data);
  },

  async updateProject(projectId, updates, user) {
    assertSupabase();
    const { data: existing, error } = await supabaseAdmin
      .from('projects')
      .select('*')
      .eq('id', projectId)
      .maybeSingle();
    if (error) handleSbError(error);
    if (!existing) throw new AppError('Project not found.', 404);

    const isOwnerOrLeader =
      existing.created_by === user.id || (await isUserMemberOfTeam(existing.team_id, user.id));
    if (user.role !== 'admin' && !isOwnerOrLeader) {
      throw new AppError('You do not have permission to edit this project.', 403);
    }

    const nextStart = updates.startDate ?? existing.start_date;
    const nextDeadline = updates.deadline ?? existing.deadline;
    if (nextDeadline < nextStart) {
      throw new AppError('Project deadline must be on or after the start date.', 400);
    }

    const { data: updated, error: updateErr } = await supabaseAdmin
      .from('projects')
      .update({
        title: updates.title ?? existing.title,
        description: updates.description ?? existing.description,
        technologies: updates.technologies ?? existing.technologies,
        start_date: nextStart,
        deadline: nextDeadline,
        status:
          updates.status && PROJECT_STATUSES.includes(updates.status)
            ? updates.status
            : existing.status,
        team_id: updates.teamId !== undefined ? updates.teamId || null : existing.team_id,
        faculty_id:
          user.role === 'admin' && updates.facultyId !== undefined
            ? updates.facultyId || null
            : existing.faculty_id,
      })
      .eq('id', projectId)
      .select()
      .single();
    if (updateErr) handleSbError(updateErr);
    return enrichProject(updated);
  },

  async deleteProject(projectId, user) {
    assertSupabase();
    const { data: existing } = await supabaseAdmin
      .from('projects')
      .select('*')
      .eq('id', projectId)
      .maybeSingle();
    if (!existing) throw new AppError('Project not found.', 404);
    if (user.role !== 'admin' && existing.created_by !== user.id) {
      throw new AppError('Only the project creator or an administrator can delete this project.', 403);
    }
    const { error } = await supabaseAdmin.from('projects').delete().eq('id', projectId);
    if (error) handleSbError(error);
    return { deleted: true, id: projectId };
  },

  async assignFacultyToProject(projectId, facultyId) {
    assertSupabase();
    if (facultyId) {
      const faculty = await this.getProfileById(facultyId);
      if (!faculty || faculty.role !== 'faculty') {
        throw new AppError('Selected user is not a registered faculty member.', 400);
      }
    }
    const { data, error } = await supabaseAdmin
      .from('projects')
      .update({ faculty_id: facultyId || null })
      .eq('id', projectId)
      .select()
      .single();
    if (error) handleSbError(error);
    return enrichProject(data);
  },

  async listTasksForUser(user, { projectId, status } = {}) {
    const projects = await this.listProjectsForUser(user);
    const accessibleIds = new Set(projects.map((p) => p.id));
    if (projectId && !accessibleIds.has(projectId)) {
      throw new AppError('Project not found or access denied.', 403);
    }
    const tasks = [];
    for (const p of projects) {
      if (projectId && p.id !== projectId) continue;
      for (const t of p.tasks) {
        if (status && TASK_STATUSES.includes(status) && t.status !== status) continue;
        tasks.push({ ...t, project_title: p.title });
      }
    }
    return tasks;
  },

  async createTask(projectId, { title, description = '', assignedTo = null, deadline = null, status = 'pending' }, user) {
    assertSupabase();
    const { data: project } = await supabaseAdmin
      .from('projects')
      .select('*')
      .eq('id', projectId)
      .maybeSingle();
    if (!project) throw new AppError('Project not found.', 404);
    if (!(await canUserAccessProject(project, user)) || user.role === 'faculty') {
      throw new AppError('Only student project members or administrators can create tasks.', 403);
    }
    const { data, error } = await supabaseAdmin
      .from('tasks')
      .insert({
        project_id: projectId,
        title,
        description,
        assigned_to: assignedTo || null,
        deadline: deadline || null,
        status: TASK_STATUSES.includes(status) ? status : 'pending',
      })
      .select('*, assignee:assigned_to(full_name, email)')
      .single();
    if (error) handleSbError(error);
    return {
      ...data,
      assigned_to_name: data.assignee?.full_name || null,
      assigned_to_email: data.assignee?.email || null,
      is_overdue: isTaskOverdue(data),
    };
  },

  async updateTask(taskId, updates, user) {
    assertSupabase();
    const { data: existing } = await supabaseAdmin
      .from('tasks')
      .select('*')
      .eq('id', taskId)
      .maybeSingle();
    if (!existing) throw new AppError('Task not found.', 404);
    const { data: project } = await supabaseAdmin
      .from('projects')
      .select('*')
      .eq('id', existing.project_id)
      .maybeSingle();
    if (!(await canUserAccessProject(project, user)) || user.role === 'faculty') {
      throw new AppError('Only student project members or administrators can modify tasks.', 403);
    }

    const { data, error } = await supabaseAdmin
      .from('tasks')
      .update({
        title: updates.title ?? existing.title,
        description: updates.description ?? existing.description,
        assigned_to:
          updates.assignedTo !== undefined ? updates.assignedTo || null : existing.assigned_to,
        deadline: updates.deadline !== undefined ? updates.deadline || null : existing.deadline,
        status:
          updates.status && TASK_STATUSES.includes(updates.status)
            ? updates.status
            : existing.status,
      })
      .eq('id', taskId)
      .select('*, assignee:assigned_to(full_name, email)')
      .single();
    if (error) handleSbError(error);
    return {
      ...data,
      assigned_to_name: data.assignee?.full_name || null,
      assigned_to_email: data.assignee?.email || null,
      is_overdue: isTaskOverdue(data),
    };
  },

  async deleteTask(taskId, user) {
    assertSupabase();
    const { data: existing } = await supabaseAdmin
      .from('tasks')
      .select('*')
      .eq('id', taskId)
      .maybeSingle();
    if (!existing) throw new AppError('Task not found.', 404);
    const { data: project } = await supabaseAdmin
      .from('projects')
      .select('*')
      .eq('id', existing.project_id)
      .maybeSingle();
    if (!(await canUserAccessProject(project, user)) || user.role === 'faculty') {
      throw new AppError('Only student project members or administrators can delete tasks.', 403);
    }
    const { error } = await supabaseAdmin.from('tasks').delete().eq('id', taskId);
    if (error) handleSbError(error);
    return { deleted: true, id: taskId };
  },

  async listSubmissionsForUser(user, { projectId, status } = {}) {
    const projects = await this.listProjectsForUser(user);
    const accessibleIds = new Set(projects.map((p) => p.id));
    if (projectId && !accessibleIds.has(projectId)) {
      throw new AppError('Project not found or access denied.', 403);
    }
    const items = [];
    for (const p of projects) {
      if (projectId && p.id !== projectId) continue;
      for (const s of p.submissions) {
        if (status && SUBMISSION_STATUSES.includes(status) && s.status !== status) continue;
        items.push({
          ...s,
          project_title: p.title,
          project_status: p.status,
          faculty_name: p.faculty?.full_name || 'Unassigned',
        });
      }
    }
    return items.sort((a, b) => String(b.submitted_at).localeCompare(String(a.submitted_at)));
  },

  async createSubmission({ projectId, submittedBy, githubUrl = '', notes = '', file = null }, user) {
    assertSupabase();
    const { data: project } = await supabaseAdmin
      .from('projects')
      .select('*')
      .eq('id', projectId)
      .maybeSingle();
    if (!project) throw new AppError('Project not found.', 404);
    if (!(await canUserAccessProject(project, user)) || user.role === 'faculty') {
      throw new AppError('Only student project members can submit project deliverables.', 403);
    }

    const submissionId = crypto.randomUUID();
    let filePath = '';
    let fileName = '';
    let fileSize = 0;
    let mimeType = '';
    let fileUrl = '';

    if (file) {
      const safeOriginal = path.basename(file.originalname || 'document.pdf').replace(/[^a-zA-Z0-9._-]/g, '_');
      filePath = `${projectId}/${submissionId}_${safeOriginal}`;
      const { error: uploadErr } = await supabaseAdmin.storage
        .from(env.storageBucket)
        .upload(filePath, file.buffer, {
          contentType: file.mimetype || 'application/octet-stream',
          upsert: false,
        });
      if (uploadErr) handleSbError(uploadErr, 'Failed to upload document to Supabase Storage.');
      fileName = file.originalname;
      fileSize = file.size;
      mimeType = file.mimetype || 'application/octet-stream';
      fileUrl = `/api/submissions/${submissionId}/download`;
    }

    const { data, error } = await supabaseAdmin
      .from('submissions')
      .insert({
        id: submissionId,
        project_id: projectId,
        submitted_by: submittedBy,
        file_url: fileUrl,
        file_name: fileName,
        file_path: filePath,
        file_size: fileSize,
        mime_type: mimeType,
        github_url: githubUrl,
        notes,
        status: 'pending_review',
      })
      .select('*, submitter:submitted_by(full_name, email)')
      .single();
    if (error) handleSbError(error);

    return {
      ...data,
      submitted_by_name: data.submitter?.full_name || '',
      submitted_by_email: data.submitter?.email || '',
      project_title: project.title,
      feedback: [],
    };
  },

  async getSubmissionFile(submissionId, user) {
    assertSupabase();
    const { data: sub } = await supabaseAdmin
      .from('submissions')
      .select('*')
      .eq('id', submissionId)
      .maybeSingle();
    if (!sub) throw new AppError('Submission not found.', 404);
    const { data: project } = await supabaseAdmin
      .from('projects')
      .select('*')
      .eq('id', sub.project_id)
      .maybeSingle();
    if (!(await canUserAccessProject(project, user))) {
      throw new AppError('You do not have permission to download this file.', 403);
    }
    if (!sub.file_path) {
      throw new AppError('No document file is attached to this submission.', 404);
    }
    const { data, error } = await supabaseAdmin.storage
      .from(env.storageBucket)
      .createSignedUrl(sub.file_path, 120, { download: sub.file_name || true });
    if (error || !data?.signedUrl) {
      throw new AppError('Could not generate secure download link from Supabase Storage.', 404);
    }
    return {
      mode: 'supabase',
      signedUrl: data.signedUrl,
      fileName: sub.file_name,
    };
  },

  async reviewSubmission({ submissionId, facultyId, comments, decision }, user) {
    assertSupabase();
    const { data: sub } = await supabaseAdmin
      .from('submissions')
      .select('*')
      .eq('id', submissionId)
      .maybeSingle();
    if (!sub) throw new AppError('Submission not found.', 404);
    const { data: project } = await supabaseAdmin
      .from('projects')
      .select('*')
      .eq('id', sub.project_id)
      .maybeSingle();
    if (!project) throw new AppError('Project not found.', 404);
    if (user.role !== 'admin' && project.faculty_id !== user.id) {
      throw new AppError('Only the assigned faculty guide or an administrator can review this submission.', 403);
    }

    const { data: fb, error } = await supabaseAdmin
      .from('feedback')
      .insert({ submission_id: submissionId, faculty_id: facultyId, comments, decision })
      .select('*, faculty:faculty_id(full_name, email)')
      .single();
    if (error) handleSbError(error);

    if (decision === 'approved' || decision === 'changes_requested') {
      await supabaseAdmin.from('submissions').update({ status: decision }).eq('id', submissionId);
      await supabaseAdmin
        .from('projects')
        .update({ status: decision === 'approved' ? 'completed' : 'active' })
        .eq('id', project.id);
    }

    return {
      ...fb,
      faculty_name: fb.faculty?.full_name || '',
      faculty_email: fb.faculty?.email || '',
    };
  },

  async listFeedbackForUser(user) {
    const submissions = await this.listSubmissionsForUser(user);
    const entries = [];
    for (const sub of submissions) {
      for (const fb of sub.feedback || []) {
        entries.push({
          ...fb,
          project_id: sub.project_id,
          project_title: sub.project_title,
          submission_id: sub.id,
          submission_status: sub.status,
          file_name: sub.file_name,
          github_url: sub.github_url,
        });
      }
    }
    return entries.sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
  },

  async getDashboardSummary(user) {
    const projects = await this.listProjectsForUser(user);
    const tasks = await this.listTasksForUser(user);
    const submissions = await this.listSubmissionsForUser(user);
    const todayYmd = new Date().toISOString().slice(0, 10);

    if (user.role === 'student') {
      const pendingTasks = tasks.filter((t) => t.status !== 'completed');
      const upcomingDeadlines = [
        ...pendingTasks
          .filter((t) => t.deadline)
          .map((t) => ({
            id: t.id,
            title: t.title,
            context: t.project_title,
            deadline: t.deadline,
            is_overdue: t.is_overdue,
            type: 'task',
            project_id: t.project_id,
          })),
        ...projects
          .filter((p) => p.status !== 'completed')
          .map((p) => ({
            id: p.id,
            title: p.title,
            context: 'Project deadline',
            deadline: p.deadline,
            is_overdue: p.deadline < todayYmd,
            type: 'project',
            project_id: p.id,
          })),
      ]
        .sort((a, b) => a.deadline.localeCompare(b.deadline))
        .slice(0, 6);

      return {
        role: 'student',
        stats: {
          total_projects: projects.length,
          active_projects: projects.filter((p) => p.status === 'active' || p.status === 'in_review').length,
          completed_projects: projects.filter((p) => p.status === 'completed').length,
          pending_tasks: pendingTasks.length,
        },
        upcoming_deadlines: upcomingDeadlines,
        recent_projects: projects.slice(0, 5),
        recent_submissions: submissions.slice(0, 5),
      };
    }

    if (user.role === 'faculty') {
      return {
        role: 'faculty',
        stats: {
          assigned_projects: projects.length,
          awaiting_review: submissions.filter((s) => s.status === 'pending_review').length,
          in_progress_projects: projects.filter((p) => p.status === 'active' || p.status === 'in_review').length,
          completed_projects: projects.filter((p) => p.status === 'completed').length,
        },
        recent_submissions: submissions.slice(0, 6),
        assigned_projects: projects.slice(0, 6),
      };
    }

    const { count: studentCount } = await supabaseAdmin
      .from('profiles')
      .select('id', { count: 'exact', head: true })
      .eq('role', 'student');
    const { count: facultyCount } = await supabaseAdmin
      .from('profiles')
      .select('id', { count: 'exact', head: true })
      .eq('role', 'faculty');

    return {
      role: 'admin',
      stats: {
        total_students: studentCount || 0,
        total_faculty: facultyCount || 0,
        total_projects: projects.length,
        active_projects: projects.filter((p) => p.status === 'active' || p.status === 'in_review' || p.status === 'planning').length,
        completed_projects: projects.filter((p) => p.status === 'completed').length,
      },
      unassigned_projects: projects.filter((p) => !p.faculty_id).slice(0, 5),
      recent_projects: projects.slice(0, 6),
    };
  },
};
