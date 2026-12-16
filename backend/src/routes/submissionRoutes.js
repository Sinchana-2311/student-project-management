import { Router } from 'express';
import {
  createSubmission,
  downloadSubmissionFile,
  listFeedback,
  listSubmissions,
  reviewSubmission,
} from '../controllers/submissionController.js';
import { authenticate, authorizeRoles } from '../middleware/authMiddleware.js';
import { uploadDocumentMiddleware } from '../middleware/uploadMiddleware.js';

const router = Router();

router.use(authenticate);

router.get('/submissions', listSubmissions);
router.post(
  '/submissions',
  authorizeRoles('student', 'admin'),
  uploadDocumentMiddleware.single('document'),
  createSubmission
);
router.get('/submissions/:id/download', downloadSubmissionFile);
router.post(
  '/submissions/:id/feedback',
  authorizeRoles('faculty', 'admin'),
  reviewSubmission
);
router.get('/feedback', listFeedback);

export default router;
