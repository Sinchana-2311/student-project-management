import { dataService } from '../services/dataService.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import { isValidGitHubUrl, sanitizeText, validateUploadedFile } from '../utils/validators.js';

export const listSubmissions = asyncHandler(async (req, res) => {
  const projectId = req.query.project_id ? sanitizeText(String(req.query.project_id), 64) : undefined;
  const status = req.query.status ? sanitizeText(String(req.query.status), 30) : undefined;
  const submissions = await dataService.listSubmissionsForUser(req.user, { projectId, status });
  res.json({ success: true, data: submissions });
});

export const createSubmission = asyncHandler(async (req, res) => {
  const projectId = sanitizeText(req.body.project_id, 64);
  const githubUrl = sanitizeText(req.body.github_url || '', 500);
  const notes = sanitizeText(req.body.notes || '', 2000);
  const file = req.file || null;

  if (!projectId) {
    throw new AppError('Project selection is required.', 400);
  }
  if (!file && !githubUrl) {
    throw new AppError('Provide either a project document (PDF/DOC/DOCX) or a GitHub repository URL.', 400);
  }
  if (githubUrl && !isValidGitHubUrl(githubUrl)) {
    throw new AppError('GitHub URL must be a valid https://github.com/... repository link.', 400);
  }
  if (file) {
    const check = validateUploadedFile(file);
    if (!check.valid) throw new AppError(check.error, 400);
  }

  const submission = await dataService.createSubmission(
    {
      projectId,
      submittedBy: req.user.id,
      githubUrl,
      notes,
      file,
    },
    req.user
  );
  res.status(201).json({ success: true, data: submission });
});

export const downloadSubmissionFile = asyncHandler(async (req, res) => {
  const result = await dataService.getSubmissionFile(req.params.id, req.user);
  if (result.mode === 'supabase') {
    return res.redirect(result.signedUrl);
  }
  res.setHeader('Content-Disposition', `attachment; filename="${result.fileName.replace(/"/g, '')}"`);
  res.setHeader('Content-Type', result.mimeType);
  return res.sendFile(result.filePath);
});

export const reviewSubmission = asyncHandler(async (req, res) => {
  const comments = sanitizeText(req.body.comments, 2500);
  const decision = sanitizeText(req.body.decision || 'comment', 30);

  if (comments.length < 2) {
    throw new AppError('Please provide review comments (at least 2 characters).', 400);
  }
  if (!['approved', 'changes_requested', 'comment'].includes(decision)) {
    throw new AppError('Decision must be approved, changes_requested, or comment.', 400);
  }

  const feedback = await dataService.reviewSubmission(
    {
      submissionId: req.params.id,
      facultyId: req.user.id,
      comments,
      decision,
    },
    req.user
  );
  res.status(201).json({ success: true, data: feedback });
});

export const listFeedback = asyncHandler(async (req, res) => {
  const items = await dataService.listFeedbackForUser(req.user);
  res.json({ success: true, data: items });
});
