import { dataService } from '../services/dataService.js';
import { asyncHandler } from '../utils/errors.js';

export const getDashboard = asyncHandler(async (req, res) => {
  const summary = await dataService.getDashboardSummary(req.user);
  res.json({ success: true, data: summary });
});
