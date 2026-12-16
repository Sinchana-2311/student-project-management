import { env, isSupabaseConfigured } from '../config/env.js';
import { extractSessionUser } from '../middleware/authMiddleware.js';
import { dataService } from '../services/dataService.js';
import { clearSessionCookie, setSessionCookie } from '../utils/authTokens.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import { isValidEmail, sanitizeText, validatePublicRole } from '../utils/validators.js';

export const getBootstrapStatus = asyncHandler(async (_req, res) => {
  const hasAdmin = await dataService.hasAdminAccount();
  res.json({
    success: true,
    data: {
      isSupabaseConfigured,
      needsAdminSetup: !hasAdmin,
      requiresAdminPasscode: Boolean(env.adminPasscode),
      demoEnabled: !isSupabaseConfigured,
    },
  });
});

export const setupInitialAdmin = asyncHandler(async (req, res) => {
  const hasAdmin = await dataService.hasAdminAccount();
  if (hasAdmin) {
    throw new AppError('Initial administrator setup is already complete.', 403);
  }

  const fullName = sanitizeText(req.body.full_name, 120);
  const email = sanitizeText(req.body.email, 254).toLowerCase();
  const password = typeof req.body.password === 'string' ? req.body.password : '';
  const phone = sanitizeText(req.body.phone || '', 40);
  const department = sanitizeText(req.body.department || 'Administration', 120);
  const passcode = typeof req.body.passcode === 'string' ? req.body.passcode : '';

  if (env.adminPasscode && passcode !== env.adminPasscode) {
    throw new AppError('Invalid administrator setup passcode.', 403);
  }
  if (fullName.length < 2) {
    throw new AppError('Full name must be at least 2 characters.', 400);
  }
  if (!isValidEmail(email)) {
    throw new AppError('Please provide a valid institutional email address.', 400);
  }
  if (password.length < 8) {
    throw new AppError('Password must be at least 8 characters long.', 400);
  }

  const result = await dataService.createInitialAdmin({
    fullName,
    email,
    password,
    phone,
    department,
  });

  setSessionCookie(res, result.accessToken);
  res.status(201).json({ success: true, data: result });
});

export const register = asyncHandler(async (req, res) => {
  const fullName = sanitizeText(req.body.full_name, 120);
  const email = sanitizeText(req.body.email, 254).toLowerCase();
  const password = typeof req.body.password === 'string' ? req.body.password : '';
  const requestedRole = sanitizeText(req.body.role || 'student', 20).toLowerCase();
  const phone = sanitizeText(req.body.phone || '', 40);
  const department = sanitizeText(req.body.department || '', 120);

  if (requestedRole === 'admin') {
    throw new AppError('Administrator accounts cannot be created through public registration.', 403);
  }
  if (!validatePublicRole(requestedRole)) {
    throw new AppError('Role must be either student or faculty.', 400);
  }
  if (fullName.length < 2) {
    throw new AppError('Full name must be at least 2 characters.', 400);
  }
  if (!isValidEmail(email)) {
    throw new AppError('Please enter a valid email address.', 400);
  }
  if (password.length < 8) {
    throw new AppError('Password must be at least 8 characters.', 400);
  }

  const result = await dataService.registerUser({
    fullName,
    email,
    password,
    role: requestedRole,
    phone,
    department,
  });

  setSessionCookie(res, result.accessToken);
  res.status(201).json({ success: true, data: result });
});

export const login = asyncHandler(async (req, res) => {
  const email = sanitizeText(req.body.email, 254).toLowerCase();
  const password = typeof req.body.password === 'string' ? req.body.password : '';

  if (!isValidEmail(email) || !password) {
    throw new AppError('Email and password are required.', 400);
  }

  const result = await dataService.loginUser({ email, password });
  setSessionCookie(res, result.accessToken);
  res.json({ success: true, data: result });
});

export const loginDemo = asyncHandler(async (req, res) => {
  if (isSupabaseConfigured) {
    throw new AppError('Demo preview sign-in is disabled in Supabase mode.', 403);
  }
  const role = sanitizeText(req.body.role, 20).toLowerCase();
  if (role !== 'student' && role !== 'faculty') {
    throw new AppError('Preview sign-in is only available for student or faculty roles.', 400);
  }
  const result = await dataService.loginDemoAccount(role);
  setSessionCookie(res, result.accessToken);
  res.json({ success: true, data: result });
});

export const logout = asyncHandler(async (_req, res) => {
  clearSessionCookie(res);
  res.json({ success: true, data: { loggedOut: true } });
});

export const getSession = asyncHandler(async (req, res) => {
  try {
    const { user, token } = await extractSessionUser(req);
    if (!user) {
      return res.json({ success: true, data: { user: null, accessToken: null } });
    }
    return res.json({ success: true, data: { user, accessToken: token } });
  } catch {
    return res.json({ success: true, data: { user: null, accessToken: null } });
  }
});

export const forgotPassword = asyncHandler(async (req, res) => {
  const email = sanitizeText(req.body.email, 254).toLowerCase();
  if (!isValidEmail(email)) {
    throw new AppError('Please provide a valid email address.', 400);
  }
  const result = await dataService.requestPasswordReset(email);
  res.json({ success: true, data: result });
});

export const getMe = asyncHandler(async (req, res) => {
  res.json({ success: true, data: req.user });
});

export const updateMe = asyncHandler(async (req, res) => {
  const fullName = sanitizeText(req.body.full_name, 120);
  const phone = sanitizeText(req.body.phone || '', 40);
  const department = sanitizeText(req.body.department || '', 120);

  if (fullName.length < 2) {
    throw new AppError('Full name must be at least 2 characters.', 400);
  }

  const updated = await dataService.updateOwnProfile(req.user.id, {
    fullName,
    phone,
    department,
  });
  res.json({ success: true, data: updated });
});

export const listDirectory = asyncHandler(async (req, res) => {
  const role = sanitizeText(req.query.role || '', 20).toLowerCase();
  const search = sanitizeText(req.query.search || '', 120);
  const users = await dataService.listDirectoryUsers({ role: role || undefined, search });
  res.json({ success: true, data: users.filter((u) => u.status === 'active') });
});
