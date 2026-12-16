import { Router } from 'express';
import {
  createProject,
  deleteProject,
  getProject,
  listProjects,
  updateProject,
} from '../controllers/projectController.js';
import { authenticate, authorizeRoles } from '../middleware/authMiddleware.js';

const router = Router();

router.use(authenticate);

router.get('/', listProjects);
router.get('/:id', getProject);
router.post('/', authorizeRoles('student', 'admin'), createProject);
router.put('/:id', authorizeRoles('student', 'admin'), updateProject);
router.delete('/:id', authorizeRoles('student', 'admin'), deleteProject);

export default router;
