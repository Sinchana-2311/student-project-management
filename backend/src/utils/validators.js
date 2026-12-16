import path from 'node:path';

export const ALLOWED_UPLOAD_EXTENSIONS = new Set(['.pdf', '.doc', '.docx']);
export const ALLOWED_UPLOAD_MIME_TYPES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/octet-stream', // fallback when browser omits docx/doc mime
]);
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

export const PROJECT_STATUSES = ['planning', 'active', 'in_review', 'completed'];
export const TASK_STATUSES = ['pending', 'in_progress', 'completed'];
export const SUBMISSION_STATUSES = ['pending_review', 'approved', 'changes_requested'];
export const PUBLIC_ROLES = ['student', 'faculty'];
export const ALL_ROLES = ['student', 'faculty', 'admin'];

export function sanitizeText(value, maxLength = 2000) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLength);
}

export function isValidEmail(email) {
  if (typeof email !== 'string') return false;
  const trimmed = email.trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed) && trimmed.length <= 254;
}

export function isValidDateYmd(dateStr) {
  if (typeof dateStr !== 'string') return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const parsed = new Date(`${dateStr}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(dateStr);
}

export function isValidGitHubUrl(url) {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.toLowerCase();
    return host === 'github.com' || host === 'www.github.com';
  } catch {
    return false;
  }
}

export function validatePublicRole(role) {
  return PUBLIC_ROLES.includes(role);
}

export function validateUploadedFile(file) {
  if (!file) return { valid: false, error: 'No file provided.' };
  const ext = path.extname(file.originalname || '').toLowerCase();
  if (!ALLOWED_UPLOAD_EXTENSIONS.has(ext)) {
    return {
      valid: false,
      error: 'Only PDF, DOC, and DOCX files are permitted.',
    };
  }
  if (file.mimetype && !ALLOWED_UPLOAD_MIME_TYPES.has(file.mimetype)) {
    return {
      valid: false,
      error: 'Unsupported file MIME type. Upload PDF, DOC, or DOCX.',
    };
  }
  if (typeof file.size === 'number' && file.size > MAX_UPLOAD_BYTES) {
    return {
      valid: false,
      error: 'File exceeds the 10 MB size limit.',
    };
  }
  return { valid: true, extension: ext };
}

export function calculateProjectProgress(tasks = []) {
  if (!Array.isArray(tasks) || tasks.length === 0) return 0;
  const completedCount = tasks.filter((t) => t.status === 'completed').length;
  return Math.round((completedCount / tasks.length) * 100);
}

export function isTaskOverdue(task, todayYmd = new Date().toISOString().slice(0, 10)) {
  if (!task || task.status === 'completed' || !task.deadline) return false;
  return String(task.deadline).slice(0, 10) < todayYmd;
}
