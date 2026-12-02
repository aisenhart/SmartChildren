import { Router } from 'express';
import {
  getChildRequestsQueue,
  processChildEnrollment,
  requireStaff,
} from '../controllers/SmartChildrenMain.js';

const router = Router();

router.use(requireStaff);
router.get('/child-requests', getChildRequestsQueue);
router.patch('/child-requests/:requestId', processChildEnrollment);

export default router;
