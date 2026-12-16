import { dataService } from '../services/dataService.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import { sanitizeText } from '../utils/validators.js';

export const listTeams = asyncHandler(async (req, res) => {
  const teams = await dataService.listTeamsForUser(req.user);
  res.json({ success: true, data: teams });
});

export const getTeam = asyncHandler(async (req, res) => {
  const team = await dataService.getTeamById(req.params.id);
  if (!team) throw new AppError('Team not found.', 404);
  const isMember =
    team.leader_id === req.user.id ||
    team.members.some((m) => m.student_id === req.user.id) ||
    req.user.role === 'admin' ||
    req.user.role === 'faculty';
  if (!isMember) {
    throw new AppError('You do not have permission to view this team.', 403);
  }
  res.json({ success: true, data: team });
});

export const createTeam = asyncHandler(async (req, res) => {
  const teamName = sanitizeText(req.body.team_name, 120);
  if (teamName.length < 2) {
    throw new AppError('Team name must be at least 2 characters.', 400);
  }
  const leaderId =
    req.user.role === 'admin' && req.body.leader_id
      ? sanitizeText(req.body.leader_id, 64)
      : req.user.id;
  const memberIds = Array.isArray(req.body.member_ids)
    ? req.body.member_ids.map((id) => sanitizeText(String(id), 64)).filter(Boolean)
    : [];

  const team = await dataService.createTeam({ teamName, leaderId, memberIds });
  res.status(201).json({ success: true, data: team });
});

export const updateTeam = asyncHandler(async (req, res) => {
  const teamName = req.body.team_name ? sanitizeText(req.body.team_name, 120) : undefined;
  if (teamName !== undefined && teamName.length < 2) {
    throw new AppError('Team name must be at least 2 characters.', 400);
  }
  const leaderId = req.body.leader_id ? sanitizeText(req.body.leader_id, 64) : undefined;
  const team = await dataService.updateTeam(req.params.id, { teamName, leaderId }, req.user);
  res.json({ success: true, data: team });
});

export const addMember = asyncHandler(async (req, res) => {
  const studentId = sanitizeText(req.body.student_id, 64);
  if (!studentId) throw new AppError('Student selection is required.', 400);
  const team = await dataService.addTeamMember(req.params.id, studentId, req.user);
  res.status(201).json({ success: true, data: team });
});

export const removeMember = asyncHandler(async (req, res) => {
  const team = await dataService.removeTeamMember(
    req.params.id,
    req.params.studentId,
    req.user
  );
  res.json({ success: true, data: team });
});
