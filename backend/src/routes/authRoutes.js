import { Router } from 'express';
import {
  forgotPassword,
  getBootstrapStatus,
  getMe,
  getSession,
  listDirectory,
  login,
  loginDemo,
  logout,
  register,
  setupInitialAdmin,
  updateMe,
} from '../controllers/authController.js';
import { authenticate } from '../middleware/authMiddleware.js';

const router = Router();

router.get('/bootstrap-status', getBootstrapStatus);
router.post('/setup-admin', setupInitialAdmin);
router.post('/register', register);
router.post('/login', login);
router.post('/demo', loginDemo);
router.post('/logout', logout);
router.get('/session', getSession);
router.post('/forgot-password', forgotPassword);

router.get('/me', authenticate, getMe);
router.put('/me', authenticate, updateMe);
router.get('/directory', authenticate, listDirectory);

export default router;
