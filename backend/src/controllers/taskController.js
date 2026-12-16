import { dataService } from '../services/dataService.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import { isValidDateYmd, sanitizeText, TASK_STATUSES } from '../utils/validators.js';

export const listTasks = asyncHandler(async (req, res) => {
  const projectId = req.query.project_id ? sanitizeText(String(req.query.project_id), 64) : undefined;
  const status = req.query.status ? sanitizeText(String(req.query.status), 30) : undefined;
  const tasks = await dataService.listTasksForUser(req.user, { projectId, status });
  res.json({ success: true, data: tasks });
});

export const createTask = asyncHandler(async (req, res) => {
  const projectId = sanitizeText(req.body.project_id, 64);
  const title = sanitizeText(req.body.title, 180);
  const description = sanitizeText(req.body.description || '', 1500);
  const assignedTo = req.body.assigned_to ? sanitizeText(req.body.assigned_to, 64) : null;
  const deadline = req.body.deadline ? sanitizeText(req.body.deadline, 20) : null;
  const status = sanitizeText(req.body.status || 'pending', 30);

  if (!projectId) throw new AppError('Project is required.', 400);
  if (title.length < 2) throw new AppError('Task title must be at least 2 characters.', 400);
  if (deadline && !isValidDateYmd(deadline)) {
    throw new AppError('Task deadline must be in YYYY-MM-DD format.', 400);
  }
  if (!TASK_STATUSES.includes(status)) {
    throw new AppError('Invalid task status.', 400);
  }

  const task = await dataService.createTask(
    projectId,
    { title, description, assignedTo, deadline, status },
    req.user
  );
  res.status(201).json({ success: true, data: task });
});

export const updateTask = asyncHandler(async (req, res) => {
  const updates = {};
  if (req.body.title !== undefined) {
    const title = sanitizeText(req.body.title, 180);
    if (title.length < 2) throw new AppError('Task title must be at least 2 characters.', 400);
    updates.title = title;
  }
  if (req.body.description !== undefined) {
    updates.description = sanitizeText(req.body.description, 1500);
  }
  if (req.body.assigned_to !== undefined) {
    updates.assignedTo = req.body.assigned_to ? sanitizeText(req.body.assigned_to, 64) : null;
  }
  if (req.body.deadline !== undefined) {
    if (req.body.deadline && !isValidDateYmd(req.body.deadline)) {
      throw new AppError('Task deadline must be in YYYY-MM-DD format.', 400);
    }
    updates.deadline = req.body.deadline || null;
  }
  if (req.body.status !== undefined) {
    if (!TASK_STATUSES.includes(req.body.status)) {
      throw new AppError('Invalid task status.', 400);
    }
    updates.status = req.body.status;
  }

  const task = await dataService.updateTask(req.params.id, updates, req.user);
  res.json({ success: true, data: task });
});

export const deleteTask = asyncHandler(async (req, res) => {
  const result = await dataService.deleteTask(req.params.id, req.user);
  res.json({ success: true, data: result });
});
