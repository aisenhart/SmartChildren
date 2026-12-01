import { Router } from 'express';
import {
  createChildEnrollmentRequest,
  getChild,
  requireCaretaker,
  requestChildRemoval,
  searchChild,
} from '../controllers/SmartChildrenMain.js';

const router = Router();

router.use(requireCaretaker);
router.get('/children', searchChild);
router.post('/children/enrollment-requests', createChildEnrollmentRequest);
router.get('/children/:firstName/:lastName', getChild);
router.post('/children/:firstName/:lastName/removal-requests', requestChildRemoval);

export default router;
