import { Router } from 'express';
import {
  createTask,
  deleteTask,
  listTasks,
  updateTask,
} from '../controllers/taskController.js';
import { authenticate, authorizeRoles } from '../middleware/authMiddleware.js';

const router = Router();

router.use(authenticate);

router.get('/', listTasks);
router.post('/', authorizeRoles('student', 'admin'), createTask);
router.put('/:id', authorizeRoles('student', 'admin'), updateTask);
router.delete('/:id', authorizeRoles('student', 'admin'), deleteTask);

export default router;
