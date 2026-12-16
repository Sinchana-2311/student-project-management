import { dataService } from '../services/dataService.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import { isValidDateYmd, PROJECT_STATUSES, sanitizeText } from '../utils/validators.js';

export const listProjects = asyncHandler(async (req, res) => {
  const projects = await dataService.listProjectsForUser(req.user);
  res.json({ success: true, data: projects });
});

export const getProject = asyncHandler(async (req, res) => {
  const project = await dataService.getProjectById(req.params.id, req.user);
  res.json({ success: true, data: project });
});

export const createProject = asyncHandler(async (req, res) => {
  const title = sanitizeText(req.body.title, 180);
  const description = sanitizeText(req.body.description, 4000);
  const technologies = sanitizeText(req.body.technologies || '', 400);
  const startDate = sanitizeText(req.body.start_date, 20);
  const deadline = sanitizeText(req.body.deadline, 20);
  const status = sanitizeText(req.body.status || 'active', 30);
  const teamId = req.body.team_id ? sanitizeText(req.body.team_id, 64) : null;
  const facultyId =
    req.user.role === 'admin' && req.body.faculty_id ? sanitizeText(req.body.faculty_id, 64) : null;

  if (title.length < 3) {
    throw new AppError('Project title must be at least 3 characters.', 400);
  }
  if (description.length < 10) {
    throw new AppError('Project description must be at least 10 characters.', 400);
  }
  if (!isValidDateYmd(startDate) || !isValidDateYmd(deadline)) {
    throw new AppError('Valid start date and deadline (YYYY-MM-DD) are required.', 400);
  }
  if (deadline < startDate) {
    throw new AppError('Project deadline must be on or after the start date.', 400);
  }
  if (!PROJECT_STATUSES.includes(status)) {
    throw new AppError('Invalid project status.', 400);
  }

  const project = await dataService.createProject({
    title,
    description,
    technologies,
    startDate,
    deadline,
    status,
    teamId,
    facultyId,
    createdBy: req.user.id,
  });

  res.status(201).json({ success: true, data: project });
});

export const updateProject = asyncHandler(async (req, res) => {
  const updates = {};
  if (req.body.title !== undefined) {
    const title = sanitizeText(req.body.title, 180);
    if (title.length < 3) throw new AppError('Project title must be at least 3 characters.', 400);
    updates.title = title;
  }
  if (req.body.description !== undefined) {
    const description = sanitizeText(req.body.description, 4000);
    if (description.length < 10) {
      throw new AppError('Project description must be at least 10 characters.', 400);
    }
    updates.description = description;
  }
  if (req.body.technologies !== undefined) {
    updates.technologies = sanitizeText(req.body.technologies, 400);
  }
  if (req.body.start_date !== undefined) {
    if (!isValidDateYmd(req.body.start_date)) throw new AppError('Invalid start date.', 400);
    updates.startDate = req.body.start_date;
  }
  if (req.body.deadline !== undefined) {
    if (!isValidDateYmd(req.body.deadline)) throw new AppError('Invalid deadline.', 400);
    updates.deadline = req.body.deadline;
  }
  if (req.body.status !== undefined) {
    if (!PROJECT_STATUSES.includes(req.body.status)) {
      throw new AppError('Invalid project status.', 400);
    }
    updates.status = req.body.status;
  }
  if (req.body.team_id !== undefined) {
    updates.teamId = req.body.team_id ? sanitizeText(req.body.team_id, 64) : null;
  }
  if (req.body.faculty_id !== undefined && req.user.role === 'admin') {
    updates.facultyId = req.body.faculty_id ? sanitizeText(req.body.faculty_id, 64) : null;
  }

  const project = await dataService.updateProject(req.params.id, updates, req.user);
  res.json({ success: true, data: project });
});

export const deleteProject = asyncHandler(async (req, res) => {
  const result = await dataService.deleteProject(req.params.id, req.user);
  res.json({ success: true, data: result });
});
