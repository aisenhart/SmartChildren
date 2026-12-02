import { Router } from 'express';
import { requireStaff } from '../controllers/SmartChildrenMain.js';
import { pastVisits, recordAttendance, staffChildAttendance, staffDirectory } from '../services/AttendanceService.js';

const router = Router();

router.get('/children', requireStaff, async (_req, res) => {
  res.json(await staffDirectory());
});

router.get('/attendance', requireStaff, async (req, res) => {
  res.json(await pastVisits(req.query));
});

router.get('/children/:firstName/:lastName/attendance', requireStaff, async (req, res) => {
  res.json(await staffChildAttendance(req.params.firstName, req.params.lastName));
});

router.post('/children/:firstName/:lastName/attendance', requireStaff, async (req, res) => {
  await recordAttendance(req.params.firstName, req.params.lastName, req.body);
  res.status(204).end();
});

export default router;
