import { dataService } from '../services/dataService.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import { ALL_ROLES, sanitizeText } from '../utils/validators.js';

export const listUsers = asyncHandler(async (req, res) => {
  const role = req.query.role ? sanitizeText(String(req.query.role), 20).toLowerCase() : undefined;
  const search = req.query.search ? sanitizeText(String(req.query.search), 120) : '';
  const users = await dataService.listDirectoryUsers({ role, search });
  res.json({ success: true, data: users });
});

export const getUserDetails = asyncHandler(async (req, res) => {
  const details = await dataService.getUserDetailsAdmin(req.params.id);
  res.json({ success: true, data: details });
});

export const updateUser = asyncHandler(async (req, res) => {
  const updates = {};
  if (req.body.full_name !== undefined) {
    const name = sanitizeText(req.body.full_name, 120);
    if (name.length < 2) throw new AppError('Full name must be at least 2 characters.', 400);
    updates.fullName = name;
  }
  if (req.body.phone !== undefined) {
    updates.phone = sanitizeText(req.body.phone, 40);
  }
  if (req.body.department !== undefined) {
    updates.department = sanitizeText(req.body.department, 120);
  }
  if (req.body.role !== undefined) {
    if (!ALL_ROLES.includes(req.body.role)) {
      throw new AppError('Invalid role specified.', 400);
    }
    if (req.params.id === req.user.id && req.body.role !== 'admin') {
      throw new AppError('You cannot remove your own administrator role.', 400);
    }
    updates.role = req.body.role;
  }
  if (req.body.status !== undefined) {
    if (!['active', 'inactive'].includes(req.body.status)) {
      throw new AppError('Status must be active or inactive.', 400);
    }
    if (req.params.id === req.user.id && req.body.status === 'inactive') {
      throw new AppError('You cannot deactivate your own active administrator account.', 400);
    }
    updates.status = req.body.status;
  }

  const user = await dataService.updateUserAdmin(req.params.id, updates);
  res.json({ success: true, data: user });
});

export const assignFaculty = asyncHandler(async (req, res) => {
  const facultyId = req.body.faculty_id ? sanitizeText(req.body.faculty_id, 64) : null;
  const project = await dataService.assignFacultyToProject(req.params.id, facultyId);
  res.json({ success: true, data: project });
});
