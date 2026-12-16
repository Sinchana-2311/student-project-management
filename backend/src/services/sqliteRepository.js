import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { hashPassword, signAccessToken, verifyPassword } from '../utils/authTokens.js';
import { AppError } from '../utils/errors.js';
import {
  ALL_ROLES,
  calculateProjectProgress,
  isTaskOverdue,
  PROJECT_STATUSES,
  SUBMISSION_STATUSES,
  TASK_STATUSES,
} from '../utils/validators.js';

const DATA_DIR = path.resolve(process.cwd(), '.data');
const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
const DB_PATH = path.resolve(DATA_DIR, 'platform.sqlite');

fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA foreign_keys = ON;');

function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS profiles (
      id TEXT PRIMARY KEY,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL DEFAULT '',
      role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'faculty', 'admin')),
      phone TEXT NOT NULL DEFAULT '',
      department TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS teams (
      id TEXT PRIMARY KEY,
      team_name TEXT NOT NULL,
      leader_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS team_members (
      id TEXT PRIMARY KEY,
      team_id TEXT NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
      student_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      joined_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (team_id, student_id)
    );

    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      technologies TEXT NOT NULL DEFAULT '',
      start_date TEXT NOT NULL,
      deadline TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('planning', 'active', 'in_review', 'completed')),
      created_by TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      faculty_id TEXT REFERENCES profiles(id) ON DELETE SET NULL,
      team_id TEXT REFERENCES teams(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      assigned_to TEXT REFERENCES profiles(id) ON DELETE SET NULL,
      deadline TEXT,
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS submissions (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      submitted_by TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      file_url TEXT NOT NULL DEFAULT '',
      file_name TEXT NOT NULL DEFAULT '',
      file_path TEXT NOT NULL DEFAULT '',
      file_size INTEGER NOT NULL DEFAULT 0,
      mime_type TEXT NOT NULL DEFAULT '',
      github_url TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending_review' CHECK (status IN ('pending_review', 'approved', 'changes_requested')),
      submitted_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS feedback (
      id TEXT PRIMARY KEY,
      submission_id TEXT NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
      faculty_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      comments TEXT NOT NULL,
      decision TEXT NOT NULL DEFAULT 'comment' CHECK (decision IN ('approved', 'changes_requested', 'comment')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
}

function createMinimalPdfBuffer(titleText) {
  const safeText = String(titleText || 'Academic Project Report').replace(/[()\\]/g, '');
  const contentStream = `BT /F1 14 Tf 50 740 Td (${safeText}) Tj 0 -24 Td (Student Project Management Platform - Academic Submission) Tj ET`;
  const pdf = `%PDF-1.4
1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj
2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj
3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj
4 0 obj << /Length ${contentStream.length} >> stream
${contentStream}
endstream endobj
5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj
xref
0 6
0000000000 65535 f 
0000000009 00000 n 
0000000058 00000 n 
0000000115 00000 n 
0000000241 00000 n 
0000000380 00000 n 
trailer << /Size 6 /Root 1 0 R >>
startxref
450
%%EOF`;
  return Buffer.from(pdf, 'utf8');
}

function seedDemoAcademicData() {
  const countRow = db.prepare('SELECT COUNT(*) AS count FROM profiles').get();
  if (countRow.count > 0) return;

  const s1 = '11111111-1111-4111-8111-111111111101';
  const s2 = '11111111-1111-4111-8111-111111111102';
  const s3 = '11111111-1111-4111-8111-111111111103';
  const f1 = '22222222-2222-4222-8222-222222222201';
  const f2 = '22222222-2222-4222-8222-222222222202';

  const insertProfile = db.prepare(`
    INSERT INTO profiles (id, full_name, email, password_hash, role, phone, department, status, is_demo)
    VALUES (?, ?, ?, '', ?, ?, ?, 'active', 1)
  `);

  insertProfile.run(s1, 'Aarav Mehta', 'aarav.mehta@university.edu', 'student', '+1 (555) 234-8910', 'Computer Science');
  insertProfile.run(s2, 'Priya Nair', 'priya.nair@university.edu', 'student', '+1 (555) 390-4421', 'Computer Science');
  insertProfile.run(s3, 'Rohan Kapoor', 'rohan.kapoor@university.edu', 'student', '+1 (555) 482-1193', 'Data Science');
  insertProfile.run(f1, 'Dr. Kavya Rao', 'dr.kavya.rao@university.edu', 'faculty', '+1 (555) 812-3004', 'Computer Science');
  insertProfile.run(f2, 'Prof. Vikram Sen', 'prof.vikram.sen@university.edu', 'faculty', '+1 (555) 812-7741', 'Electrical Engineering');

  const team1 = '33333333-3333-4333-8333-333333333301';
  const team2 = '33333333-3333-4333-8333-333333333302';

  db.prepare('INSERT INTO teams (id, team_name, leader_id) VALUES (?, ?, ?)').run(team1, 'Team Helios', s1);
  db.prepare('INSERT INTO teams (id, team_name, leader_id) VALUES (?, ?, ?)').run(team2, 'Team Meridian', s2);

  const insertMember = db.prepare('INSERT INTO team_members (id, team_id, student_id) VALUES (?, ?, ?)');
  insertMember.run(crypto.randomUUID(), team1, s1);
  insertMember.run(crypto.randomUUID(), team1, s2);
  insertMember.run(crypto.randomUUID(), team2, s2);
  insertMember.run(crypto.randomUUID(), team2, s3);

  const today = new Date();
  const addDays = (days) => {
    const d = new Date(today);
    d.setDate(d.getDate() + days);
    return d.toISOString().slice(0, 10);
  };

  const p1 = '44444444-4444-4444-8444-444444444401';
  const p2 = '44444444-4444-4444-8444-444444444402';
  const p3 = '44444444-4444-4444-8444-444444444403';

  const insertProject = db.prepare(`
    INSERT INTO projects (id, title, description, technologies, start_date, deadline, status, created_by, faculty_id, team_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertProject.run(
    p1,
    'Adaptive Campus Microgrid Telemetry',
    'Design and build a distributed telemetry aggregator for university solar microgrid inverters with anomaly alerts and weekly yield reports.',
    'React, Node.js, PostgreSQL, MQTT, TimescaleDB',
    addDays(-25),
    addDays(24),
    'active',
    s1,
    f1,
    team1
  );

  insertProject.run(
    p2,
    'Automated Thesis Citation Verifier',
    'Cross-check bibliographic entries in undergraduate theses against DOI registries and flag broken citations prior to defense.',
    'Python, Express, PostgreSQL, PDF.js',
    addDays(-35),
    addDays(10),
    'in_review',
    s2,
    f1,
    team2
  );

  insertProject.run(
    p3,
    'Accessible Lab Equipment Scheduler',
    'Web-based booking calendar and safety checklist portal for shared robotics and fabrication laboratory workstations.',
    'React, Express, Supabase, Tailwind CSS',
    addDays(-7),
    addDays(45),
    'planning',
    s1,
    null,
    team1
  );

  const insertTask = db.prepare(`
    INSERT INTO tasks (id, project_id, title, description, assigned_to, deadline, status)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  insertTask.run(crypto.randomUUID(), p1, 'Configure MQTT broker ingestion', 'Set up TLS listener for rooftop inverter sensors.', s1, addDays(-4), 'completed');
  insertTask.run(crypto.randomUUID(), p1, 'Implement battery state-of-charge chart', 'Render 24-hour rolling charge intervals on dashboard.', s2, addDays(4), 'in_progress');
  insertTask.run(crypto.randomUUID(), p1, 'Draft Phase-1 system architecture report', 'Compile network topology and schema diagrams.', s1, addDays(12), 'pending');
  insertTask.run(crypto.randomUUID(), p2, 'Build DOI metadata lookup service', 'Query Crossref API and cache verified records.', s2, addDays(-6), 'completed');
  insertTask.run(crypto.randomUUID(), p2, 'Run regression suite on 50 sample theses', 'Verify false-positive rate under 2%.', s3, addDays(-1), 'completed');

  const sampleFileName1 = 'microgrid_architecture_phase1.pdf';
  const sampleFileName2 = 'citation_verifier_interim_report.pdf';
  fs.writeFileSync(path.join(UPLOADS_DIR, sampleFileName1), createMinimalPdfBuffer('Adaptive Campus Microgrid Telemetry - Phase 1 Report'));
  fs.writeFileSync(path.join(UPLOADS_DIR, sampleFileName2), createMinimalPdfBuffer('Automated Thesis Citation Verifier - Interim Report'));

  const sub1 = '55555555-5555-4555-8555-555555555501';
  const sub2 = '55555555-5555-4555-8555-555555555502';

  const insertSubmission = db.prepare(`
    INSERT INTO submissions (id, project_id, submitted_by, file_url, file_name, file_path, file_size, mime_type, github_url, notes, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertSubmission.run(
    sub1,
    p1,
    s1,
    `/api/submissions/${sub1}/download`,
    sampleFileName1,
    sampleFileName1,
    512,
    'application/pdf',
    'https://github.com/university-cs/campus-microgrid-telemetry',
    'Initial architecture document and telemetry ingestion prototype.',
    'approved'
  );

  insertSubmission.run(
    sub2,
    p2,
    s2,
    `/api/submissions/${sub2}/download`,
    sampleFileName2,
    sampleFileName2,
    518,
    'application/pdf',
    'https://github.com/university-cs/thesis-citation-verifier',
    'Submitted interim evaluation benchmark and DOI parser module.',
    'pending_review'
  );

  db.prepare(`
    INSERT INTO feedback (id, submission_id, faculty_id, comments, decision)
    VALUES (?, ?, ?, ?, ?)
  `).run(
    crypto.randomUUID(),
    sub1,
    f1,
    'Clear sensor schema and well-structured ingestion pipeline. Approved to proceed to Phase 2 battery analytics.',
    'approved'
  );
}

initSchema();
seedDemoAcademicData();

function toSafeProfile(row) {
  if (!row) return null;
  return {
    id: row.id,
    full_name: row.full_name,
    email: row.email,
    role: row.role,
    phone: row.phone || '',
    department: row.department || '',
    status: row.status || 'active',
    created_at: row.created_at,
  };
}

function getTeamMembersList(teamId) {
  return db
    .prepare(`
      SELECT tm.id, tm.team_id, tm.student_id, tm.joined_at,
             p.full_name, p.email, p.department, p.phone
      FROM team_members tm
      JOIN profiles p ON p.id = tm.student_id
      WHERE tm.team_id = ?
      ORDER BY tm.joined_at ASC
    `)
    .all(teamId);
}

function isUserMemberOfTeam(teamId, userId) {
  if (!teamId) return false;
  const team = db.prepare('SELECT leader_id FROM teams WHERE id = ?').get(teamId);
  if (team?.leader_id === userId) return true;
  const member = db
    .prepare('SELECT id FROM team_members WHERE team_id = ? AND student_id = ?')
    .get(teamId, userId);
  return Boolean(member);
}

function canUserAccessProject(project, user) {
  if (!project || !user) return false;
  if (user.role === 'admin') return true;
  if (user.role === 'faculty') return project.faculty_id === user.id;
  if (project.created_by === user.id) return true;
  return isUserMemberOfTeam(project.team_id, user.id);
}

function enrichProject(projectRow) {
  if (!projectRow) return null;
  const tasks = db
    .prepare(`
      SELECT t.*, p.full_name AS assigned_to_name, p.email AS assigned_to_email
      FROM tasks t
      LEFT JOIN profiles p ON p.id = t.assigned_to
      WHERE t.project_id = ?
      ORDER BY t.deadline ASC, t.created_at DESC
    `)
    .all(projectRow.id)
    .map((task) => ({
      ...task,
      is_overdue: isTaskOverdue(task),
    }));

  const creator = toSafeProfile(
    db.prepare('SELECT * FROM profiles WHERE id = ?').get(projectRow.created_by)
  );
  const faculty = projectRow.faculty_id
    ? toSafeProfile(db.prepare('SELECT * FROM profiles WHERE id = ?').get(projectRow.faculty_id))
    : null;

  let team = null;
  if (projectRow.team_id) {
    const teamRow = db.prepare('SELECT * FROM teams WHERE id = ?').get(projectRow.team_id);
    if (teamRow) {
      const leader = toSafeProfile(
        db.prepare('SELECT * FROM profiles WHERE id = ?').get(teamRow.leader_id)
      );
      team = {
        ...teamRow,
        leader,
        members: getTeamMembersList(teamRow.id),
      };
    }
  }

  const submissions = db
    .prepare(`
      SELECT s.*, p.full_name AS submitted_by_name, p.email AS submitted_by_email
      FROM submissions s
      JOIN profiles p ON p.id = s.submitted_by
      WHERE s.project_id = ?
      ORDER BY s.submitted_at DESC
    `)
    .all(projectRow.id)
    .map((sub) => {
      const feedbackList = db
        .prepare(`
          SELECT f.*, fp.full_name AS faculty_name, fp.email AS faculty_email
          FROM feedback f
          JOIN profiles fp ON fp.id = f.faculty_id
          WHERE f.submission_id = ?
          ORDER BY f.created_at DESC
        `)
        .all(sub.id);
      return {
        ...sub,
        feedback: feedbackList,
      };
    });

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
    creator,
    faculty,
    team,
    tasks,
    submissions,
  };
}

export const sqliteRepository = {
  async hasAdminAccount() {
    const row = db.prepare("SELECT COUNT(*) AS count FROM profiles WHERE role = 'admin'").get();
    return row.count > 0;
  },

  async registerUser({ fullName, email, password, role, phone = '', department = '' }) {
    const normalizedEmail = email.trim().toLowerCase();
    const existing = db.prepare('SELECT id FROM profiles WHERE email = ?').get(normalizedEmail);
    if (existing) {
      throw new AppError('An account with this email already exists.', 409);
    }
    const id = crypto.randomUUID();
    const passwordHash = hashPassword(password);
    db.prepare(`
      INSERT INTO profiles (id, full_name, email, password_hash, role, phone, department, status, is_demo)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'active', 0)
    `).run(id, fullName, normalizedEmail, passwordHash, role, phone, department);

    const profile = toSafeProfile(db.prepare('SELECT * FROM profiles WHERE id = ?').get(id));
    const accessToken = signAccessToken({ sub: profile.id, role: profile.role });
    return { user: profile, accessToken };
  },

  async createInitialAdmin({ fullName, email, password, phone = '', department = 'Administration' }) {
    const hasAdmin = await this.hasAdminAccount();
    if (hasAdmin) {
      throw new AppError('An administrator account already exists.', 403);
    }
    const normalizedEmail = email.trim().toLowerCase();
    const existing = db.prepare('SELECT id FROM profiles WHERE email = ?').get(normalizedEmail);
    if (existing) {
      throw new AppError('An account with this email already exists.', 409);
    }
    const id = crypto.randomUUID();
    const passwordHash = hashPassword(password);
    db.prepare(`
      INSERT INTO profiles (id, full_name, email, password_hash, role, phone, department, status, is_demo)
      VALUES (?, ?, ?, ?, 'admin', ?, ?, 'active', 0)
    `).run(id, fullName, normalizedEmail, passwordHash, phone, department);

    const profile = toSafeProfile(db.prepare('SELECT * FROM profiles WHERE id = ?').get(id));
    const accessToken = signAccessToken({ sub: profile.id, role: profile.role });
    return { user: profile, accessToken };
  },

  async loginUser({ email, password }) {
    const normalizedEmail = email.trim().toLowerCase();
    const row = db.prepare('SELECT * FROM profiles WHERE email = ?').get(normalizedEmail);
    if (!row || !row.password_hash || !verifyPassword(password, row.password_hash)) {
      throw new AppError('Invalid email or password.', 401);
    }
    if (row.status === 'inactive') {
      throw new AppError('Your account is currently inactive. Contact an administrator.', 403);
    }
    const profile = toSafeProfile(row);
    const accessToken = signAccessToken({ sub: profile.id, role: profile.role });
    return { user: profile, accessToken };
  },

  async loginDemoAccount(role) {
    if (role !== 'student' && role !== 'faculty') {
      throw new AppError('Demo sign-in is only available for student and faculty preview roles.', 400);
    }
    const row = db
      .prepare('SELECT * FROM profiles WHERE role = ? AND is_demo = 1 ORDER BY created_at ASC LIMIT 1')
      .get(role);
    if (!row) {
      throw new AppError('Demo account not found.', 404);
    }
    const profile = toSafeProfile(row);
    const accessToken = signAccessToken({ sub: profile.id, role: profile.role });
    return { user: profile, accessToken };
  },

  async requestPasswordReset(email) {
    const normalizedEmail = email.trim().toLowerCase();
    const row = db.prepare('SELECT id, is_demo FROM profiles WHERE email = ?').get(normalizedEmail);
    if (!row) {
      return {
        message: 'If an account matches this email, password reset instructions have been issued.',
      };
    }
    return {
      message: 'Password reset instructions have been prepared for your account.',
    };
  },

  async getProfileById(id) {
    const row = db.prepare('SELECT * FROM profiles WHERE id = ?').get(id);
    return toSafeProfile(row);
  },

  async updateOwnProfile(userId, { fullName, phone, department }) {
    db.prepare(`
      UPDATE profiles
      SET full_name = ?, phone = ?, department = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(fullName, phone, department, userId);
    return this.getProfileById(userId);
  },

  async listDirectoryUsers({ role, search = '' } = {}) {
    let query = 'SELECT * FROM profiles WHERE 1=1';
    const params = [];
    if (role && ALL_ROLES.includes(role)) {
      query += ' AND role = ?';
      params.push(role);
    }
    if (search.trim()) {
      query += ' AND (lower(full_name) LIKE ? OR lower(email) LIKE ? OR lower(department) LIKE ?)';
      const term = `%${search.trim().toLowerCase()}%`;
      params.push(term, term, term);
    }
    query += ' ORDER BY created_at DESC';
    return db.prepare(query).all(...params).map(toSafeProfile);
  },

  async getUserDetailsAdmin(userId) {
    const profile = await this.getProfileById(userId);
    if (!profile) {
      throw new AppError('User not found.', 404);
    }
    const projects = await this.listProjectsForUser(profile);
    const teams = await this.listTeamsForUser(profile);
    const tasks = await this.listTasksForUser(profile);
    return { profile, projects, teams, tasks };
  },

  async updateUserAdmin(userId, { fullName, phone, department, role, status }) {
    const existing = db.prepare('SELECT * FROM profiles WHERE id = ?').get(userId);
    if (!existing) throw new AppError('User not found.', 404);

    const nextRole = role && ALL_ROLES.includes(role) ? role : existing.role;
    const nextStatus = status === 'active' || status === 'inactive' ? status : existing.status;

    db.prepare(`
      UPDATE profiles
      SET full_name = ?, phone = ?, department = ?, role = ?, status = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(
      fullName || existing.full_name,
      phone !== undefined ? phone : existing.phone,
      department !== undefined ? department : existing.department,
      nextRole,
      nextStatus,
      userId
    );
    return this.getProfileById(userId);
  },

  async listTeamsForUser(user) {
    let rows = [];
    if (user.role === 'admin') {
      rows = db.prepare('SELECT * FROM teams ORDER BY created_at DESC').all();
    } else if (user.role === 'faculty') {
      rows = db
        .prepare(`
          SELECT DISTINCT t.*
          FROM teams t
          JOIN projects p ON p.team_id = t.id
          WHERE p.faculty_id = ?
          ORDER BY t.created_at DESC
        `)
        .all(user.id);
    } else {
      rows = db
        .prepare(`
          SELECT DISTINCT t.*
          FROM teams t
          LEFT JOIN team_members tm ON tm.team_id = t.id
          WHERE t.leader_id = ? OR tm.student_id = ?
          ORDER BY t.created_at DESC
        `)
        .all(user.id, user.id);
    }

    return rows.map((team) => ({
      ...team,
      leader: toSafeProfile(db.prepare('SELECT * FROM profiles WHERE id = ?').get(team.leader_id)),
      members: getTeamMembersList(team.id),
    }));
  },

  async getTeamById(teamId) {
    const team = db.prepare('SELECT * FROM teams WHERE id = ?').get(teamId);
    if (!team) return null;
    return {
      ...team,
      leader: toSafeProfile(db.prepare('SELECT * FROM profiles WHERE id = ?').get(team.leader_id)),
      members: getTeamMembersList(team.id),
    };
  },

  async createTeam({ teamName, leaderId, memberIds = [] }) {
    const teamId = crypto.randomUUID();
    db.prepare('INSERT INTO teams (id, team_name, leader_id) VALUES (?, ?, ?)').run(
      teamId,
      teamName,
      leaderId
    );

    const uniqueMembers = new Set([leaderId, ...memberIds]);
    const insertMember = db.prepare(
      'INSERT OR IGNORE INTO team_members (id, team_id, student_id) VALUES (?, ?, ?)'
    );
    for (const memberId of uniqueMembers) {
      const profile = db.prepare('SELECT id, role FROM profiles WHERE id = ?').get(memberId);
      if (profile && (profile.role === 'student' || profile.id === leaderId)) {
        insertMember.run(crypto.randomUUID(), teamId, memberId);
      }
    }
    return this.getTeamById(teamId);
  },

  async updateTeam(teamId, { teamName, leaderId }, user) {
    const team = db.prepare('SELECT * FROM teams WHERE id = ?').get(teamId);
    if (!team) throw new AppError('Team not found.', 404);
    if (user.role !== 'admin' && team.leader_id !== user.id) {
      throw new AppError('Only the team leader or an administrator can update this team.', 403);
    }
    const nextLeader = leaderId || team.leader_id;
    const leaderProfile = db.prepare('SELECT id FROM profiles WHERE id = ?').get(nextLeader);
    if (!leaderProfile) throw new AppError('Selected leader account does not exist.', 404);

    db.prepare('UPDATE teams SET team_name = ?, leader_id = ? WHERE id = ?').run(
      teamName || team.team_name,
      nextLeader,
      teamId
    );
    db.prepare('INSERT OR IGNORE INTO team_members (id, team_id, student_id) VALUES (?, ?, ?)').run(
      crypto.randomUUID(),
      teamId,
      nextLeader
    );
    return this.getTeamById(teamId);
  },

  async addTeamMember(teamId, studentId, user) {
    const team = db.prepare('SELECT * FROM teams WHERE id = ?').get(teamId);
    if (!team) throw new AppError('Team not found.', 404);
    if (user.role !== 'admin' && team.leader_id !== user.id) {
      throw new AppError('Only the team leader or an administrator can add team members.', 403);
    }
    const student = db.prepare('SELECT * FROM profiles WHERE id = ?').get(studentId);
    if (!student || student.role !== 'student') {
      throw new AppError('Selected user must be a registered student.', 400);
    }
    const existing = db
      .prepare('SELECT id FROM team_members WHERE team_id = ? AND student_id = ?')
      .get(teamId, studentId);
    if (existing) {
      throw new AppError('This student is already a member of the team.', 409);
    }
    db.prepare('INSERT INTO team_members (id, team_id, student_id) VALUES (?, ?, ?)').run(
      crypto.randomUUID(),
      teamId,
      studentId
    );
    return this.getTeamById(teamId);
  },

  async removeTeamMember(teamId, studentId, user) {
    const team = db.prepare('SELECT * FROM teams WHERE id = ?').get(teamId);
    if (!team) throw new AppError('Team not found.', 404);
    if (user.role !== 'admin' && team.leader_id !== user.id) {
      throw new AppError('Only the team leader or an administrator can remove team members.', 403);
    }
    if (team.leader_id === studentId) {
      throw new AppError('Reassign the team leader before removing the current leader.', 400);
    }
    db.prepare('DELETE FROM team_members WHERE team_id = ? AND student_id = ?').run(
      teamId,
      studentId
    );
    return this.getTeamById(teamId);
  },

  async listProjectsForUser(user) {
    let rows = [];
    if (user.role === 'admin') {
      rows = db.prepare('SELECT * FROM projects ORDER BY updated_at DESC, created_at DESC').all();
    } else if (user.role === 'faculty') {
      rows = db
        .prepare('SELECT * FROM projects WHERE faculty_id = ? ORDER BY updated_at DESC, created_at DESC')
        .all(user.id);
    } else {
      rows = db
        .prepare(`
          SELECT DISTINCT p.*
          FROM projects p
          LEFT JOIN teams t ON t.id = p.team_id
          LEFT JOIN team_members tm ON tm.team_id = p.team_id
          WHERE p.created_by = ? OR t.leader_id = ? OR tm.student_id = ?
          ORDER BY p.updated_at DESC, p.created_at DESC
        `)
        .all(user.id, user.id, user.id);
    }
    return rows.map(enrichProject);
  },

  async getProjectById(projectId, user) {
    const row = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId);
    if (!row) throw new AppError('Project not found.', 404);
    if (!canUserAccessProject(row, user)) {
      throw new AppError('You do not have permission to view this project.', 403);
    }
    return enrichProject(row);
  },

  async createProject({ title, description, technologies, startDate, deadline, status, teamId, facultyId, createdBy }) {
    if (teamId) {
      const team = db.prepare('SELECT id FROM teams WHERE id = ?').get(teamId);
      if (!team) throw new AppError('Selected team not found.', 404);
    }
    if (facultyId) {
      const faculty = db.prepare("SELECT id FROM profiles WHERE id = ? AND role = 'faculty'").get(facultyId);
      if (!faculty) throw new AppError('Selected faculty guide not found.', 404);
    }
    const id = crypto.randomUUID();
    const safeStatus = PROJECT_STATUSES.includes(status) ? status : 'active';
    db.prepare(`
      INSERT INTO projects (id, title, description, technologies, start_date, deadline, status, created_by, faculty_id, team_id)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, title, description, technologies, startDate, deadline, safeStatus, createdBy, facultyId || null, teamId || null);

    return enrichProject(db.prepare('SELECT * FROM projects WHERE id = ?').get(id));
  },

  async updateProject(projectId, updates, user) {
    const existing = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId);
    if (!existing) throw new AppError('Project not found.', 404);

    const isOwnerOrLeader =
      existing.created_by === user.id || isUserMemberOfTeam(existing.team_id, user.id);
    if (user.role !== 'admin' && !isOwnerOrLeader) {
      throw new AppError('You do not have permission to edit this project.', 403);
    }

    const nextTitle = updates.title ?? existing.title;
    const nextDescription = updates.description ?? existing.description;
    const nextTechnologies = updates.technologies ?? existing.technologies;
    const nextStartDate = updates.startDate ?? existing.start_date;
    const nextDeadline = updates.deadline ?? existing.deadline;
    if (nextDeadline < nextStartDate) {
      throw new AppError('Project deadline must be on or after the start date.', 400);
    }
    const nextStatus =
      updates.status && PROJECT_STATUSES.includes(updates.status) ? updates.status : existing.status;
    const nextTeamId = updates.teamId !== undefined ? updates.teamId || null : existing.team_id;
    const nextFacultyId =
      user.role === 'admin' && updates.facultyId !== undefined
        ? updates.facultyId || null
        : existing.faculty_id;

    db.prepare(`
      UPDATE projects
      SET title = ?, description = ?, technologies = ?, start_date = ?, deadline = ?, status = ?, team_id = ?, faculty_id = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(
      nextTitle,
      nextDescription,
      nextTechnologies,
      nextStartDate,
      nextDeadline,
      nextStatus,
      nextTeamId,
      nextFacultyId,
      projectId
    );

    return enrichProject(db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId));
  },

  async deleteProject(projectId, user) {
    const existing = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId);
    if (!existing) throw new AppError('Project not found.', 404);
    if (user.role !== 'admin' && existing.created_by !== user.id) {
      throw new AppError('Only the project creator or an administrator can delete this project.', 403);
    }
    db.prepare('DELETE FROM projects WHERE id = ?').run(projectId);
    return { deleted: true, id: projectId };
  },

  async assignFacultyToProject(projectId, facultyId) {
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId);
    if (!project) throw new AppError('Project not found.', 404);
    if (facultyId) {
      const faculty = db.prepare("SELECT id FROM profiles WHERE id = ? AND role = 'faculty'").get(facultyId);
      if (!faculty) throw new AppError('Selected user is not a registered faculty member.', 400);
    }
    db.prepare("UPDATE projects SET faculty_id = ?, updated_at = datetime('now') WHERE id = ?").run(
      facultyId || null,
      projectId
    );
    return enrichProject(db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId));
  },

  async listTasksForUser(user, { projectId, status } = {}) {
    const projects = await this.listProjectsForUser(user);
    const accessibleIds = new Set(projects.map((p) => p.id));
    if (projectId && !accessibleIds.has(projectId)) {
      throw new AppError('Project not found or access denied.', 403);
    }

    const projectMap = new Map(projects.map((p) => [p.id, p]));
    let tasks = [];
    for (const p of projects) {
      if (projectId && p.id !== projectId) continue;
      for (const t of p.tasks) {
        if (status && TASK_STATUSES.includes(status) && t.status !== status) continue;
        tasks.push({
          ...t,
          project_title: projectMap.get(t.project_id)?.title || '',
        });
      }
    }
    return tasks;
  },

  async createTask(projectId, { title, description = '', assignedTo = null, deadline = null, status = 'pending' }, user) {
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId);
    if (!project) throw new AppError('Project not found.', 404);
    if (!canUserAccessProject(project, user) || user.role === 'faculty') {
      throw new AppError('Only student project members or administrators can create tasks.', 403);
    }
    if (assignedTo) {
      const assignee = db.prepare('SELECT id FROM profiles WHERE id = ?').get(assignedTo);
      if (!assignee) throw new AppError('Assigned member not found.', 404);
    }
    const id = crypto.randomUUID();
    const safeStatus = TASK_STATUSES.includes(status) ? status : 'pending';
    db.prepare(`
      INSERT INTO tasks (id, project_id, title, description, assigned_to, deadline, status)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(id, projectId, title, description, assignedTo || null, deadline || null, safeStatus);

    const task = db
      .prepare(`
        SELECT t.*, p.full_name AS assigned_to_name, p.email AS assigned_to_email
        FROM tasks t
        LEFT JOIN profiles p ON p.id = t.assigned_to
        WHERE t.id = ?
      `)
      .get(id);
    return { ...task, is_overdue: isTaskOverdue(task) };
  },

  async updateTask(taskId, updates, user) {
    const existing = db.prepare('SELECT * FROM tasks WHERE id = ?').get(taskId);
    if (!existing) throw new AppError('Task not found.', 404);
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(existing.project_id);
    if (!canUserAccessProject(project, user) || user.role === 'faculty') {
      throw new AppError('Only student project members or administrators can modify tasks.', 403);
    }

    const nextTitle = updates.title ?? existing.title;
    const nextDescription = updates.description ?? existing.description;
    const nextAssignedTo =
      updates.assignedTo !== undefined ? updates.assignedTo || null : existing.assigned_to;
    const nextDeadline =
      updates.deadline !== undefined ? updates.deadline || null : existing.deadline;
    const nextStatus =
      updates.status && TASK_STATUSES.includes(updates.status) ? updates.status : existing.status;

    db.prepare(`
      UPDATE tasks
      SET title = ?, description = ?, assigned_to = ?, deadline = ?, status = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(nextTitle, nextDescription, nextAssignedTo, nextDeadline, nextStatus, taskId);

    const updated = db
      .prepare(`
        SELECT t.*, p.full_name AS assigned_to_name, p.email AS assigned_to_email
        FROM tasks t
        LEFT JOIN profiles p ON p.id = t.assigned_to
        WHERE t.id = ?
      `)
      .get(taskId);
    return { ...updated, is_overdue: isTaskOverdue(updated) };
  },

  async deleteTask(taskId, user) {
    const existing = db.prepare('SELECT * FROM tasks WHERE id = ?').get(taskId);
    if (!existing) throw new AppError('Task not found.', 404);
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(existing.project_id);
    if (!canUserAccessProject(project, user) || user.role === 'faculty') {
      throw new AppError('Only student project members or administrators can delete tasks.', 403);
    }
    db.prepare('DELETE FROM tasks WHERE id = ?').run(taskId);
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
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId);
    if (!project) throw new AppError('Project not found.', 404);
    if (!canUserAccessProject(project, user) || user.role === 'faculty') {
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
      const storedFilename = `${submissionId}_${safeOriginal}`;
      const resolvedTarget = path.resolve(UPLOADS_DIR, storedFilename);
      if (!resolvedTarget.startsWith(UPLOADS_DIR + path.sep)) {
        throw new AppError('Invalid file storage path.', 400);
      }
      fs.writeFileSync(resolvedTarget, file.buffer);
      filePath = storedFilename;
      fileName = file.originalname;
      fileSize = file.size;
      mimeType = file.mimetype || 'application/octet-stream';
      fileUrl = `/api/submissions/${submissionId}/download`;
    }

    db.prepare(`
      INSERT INTO submissions (id, project_id, submitted_by, file_url, file_name, file_path, file_size, mime_type, github_url, notes, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending_review')
    `).run(submissionId, projectId, submittedBy, fileUrl, fileName, filePath, fileSize, mimeType, githubUrl, notes);

    db.prepare("UPDATE projects SET status = CASE WHEN status = 'planning' THEN 'in_review' ELSE status END, updated_at = datetime('now') WHERE id = ?").run(projectId);

    const row = db
      .prepare(`
        SELECT s.*, p.full_name AS submitted_by_name, p.email AS submitted_by_email, pr.title AS project_title
        FROM submissions s
        JOIN profiles p ON p.id = s.submitted_by
        JOIN projects pr ON pr.id = s.project_id
        WHERE s.id = ?
      `)
      .get(submissionId);
    return { ...row, feedback: [] };
  },

  async getSubmissionFile(submissionId, user) {
    const sub = db.prepare('SELECT * FROM submissions WHERE id = ?').get(submissionId);
    if (!sub) throw new AppError('Submission not found.', 404);
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(sub.project_id);
    if (!canUserAccessProject(project, user)) {
      throw new AppError('You do not have permission to download this file.', 403);
    }
    if (!sub.file_path) {
      throw new AppError('No document file is attached to this submission.', 404);
    }
    const resolvedPath = path.resolve(UPLOADS_DIR, sub.file_path);
    if (!resolvedPath.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolvedPath)) {
      throw new AppError('Uploaded document file could not be found.', 404);
    }
    return {
      mode: 'local',
      filePath: resolvedPath,
      fileName: sub.file_name || 'project-document.pdf',
      mimeType: sub.mime_type || 'application/octet-stream',
    };
  },

  async reviewSubmission({ submissionId, facultyId, comments, decision }, user) {
    const sub = db.prepare('SELECT * FROM submissions WHERE id = ?').get(submissionId);
    if (!sub) throw new AppError('Submission not found.', 404);
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(sub.project_id);
    if (!project) throw new AppError('Project not found.', 404);

    if (user.role !== 'admin' && project.faculty_id !== user.id) {
      throw new AppError('Only the assigned faculty guide or an administrator can review this submission.', 403);
    }

    const feedbackId = crypto.randomUUID();
    db.prepare(`
      INSERT INTO feedback (id, submission_id, faculty_id, comments, decision)
      VALUES (?, ?, ?, ?, ?)
    `).run(feedbackId, submissionId, facultyId, comments, decision);

    if (decision === 'approved' || decision === 'changes_requested') {
      db.prepare('UPDATE submissions SET status = ? WHERE id = ?').run(decision, submissionId);
      if (decision === 'approved') {
        db.prepare("UPDATE projects SET status = 'completed', updated_at = datetime('now') WHERE id = ?").run(
          project.id
        );
      } else {
        db.prepare("UPDATE projects SET status = 'active', updated_at = datetime('now') WHERE id = ?").run(
          project.id
        );
      }
    }

    const feedbackRow = db
      .prepare(`
        SELECT f.*, fp.full_name AS faculty_name, fp.email AS faculty_email
        FROM feedback f
        JOIN profiles fp ON fp.id = f.faculty_id
        WHERE f.id = ?
      `)
      .get(feedbackId);
    return feedbackRow;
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
      const awaitingReview = submissions.filter((s) => s.status === 'pending_review');
      return {
        role: 'faculty',
        stats: {
          assigned_projects: projects.length,
          awaiting_review: awaitingReview.length,
          in_progress_projects: projects.filter((p) => p.status === 'active' || p.status === 'in_review').length,
          completed_projects: projects.filter((p) => p.status === 'completed').length,
        },
        recent_submissions: submissions.slice(0, 6),
        assigned_projects: projects.slice(0, 6),
      };
    }

    const students = db.prepare("SELECT COUNT(*) AS count FROM profiles WHERE role = 'student'").get().count;
    const faculty = db.prepare("SELECT COUNT(*) AS count FROM profiles WHERE role = 'faculty'").get().count;

    return {
      role: 'admin',
      stats: {
        total_students: students,
        total_faculty: faculty,
        total_projects: projects.length,
        active_projects: projects.filter((p) => p.status === 'active' || p.status === 'in_review' || p.status === 'planning').length,
        completed_projects: projects.filter((p) => p.status === 'completed').length,
      },
      unassigned_projects: projects.filter((p) => !p.faculty_id).slice(0, 5),
      recent_projects: projects.slice(0, 6),
    };
  },
};
