import { Router } from 'express';
import {
  addMember,
  createTeam,
  getTeam,
  listTeams,
  removeMember,
  updateTeam,
} from '../controllers/teamController.js';
import { authenticate, authorizeRoles } from '../middleware/authMiddleware.js';

const router = Router();

router.use(authenticate);

router.get('/', listTeams);
router.get('/:id', getTeam);
router.post('/', authorizeRoles('student', 'admin'), createTeam);
router.put('/:id', authorizeRoles('student', 'admin'), updateTeam);
router.post('/:id/members', authorizeRoles('student', 'admin'), addMember);
router.delete('/:id/members/:studentId', authorizeRoles('student', 'admin'), removeMember);

export default router;
