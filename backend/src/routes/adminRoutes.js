import { Router } from 'express';
import {
  assignFaculty,
  getUserDetails,
  listUsers,
  updateUser,
} from '../controllers/adminController.js';
import { authenticate, authorizeRoles } from '../middleware/authMiddleware.js';

const router = Router();

router.use(authenticate, authorizeRoles('admin'));

router.get('/users', listUsers);
router.get('/users/:id', getUserDetails);
router.patch('/users/:id', updateUser);
router.patch('/projects/:id/assign-faculty', assignFaculty);

export default router;
