import { Router } from 'express';
import { createAccountRequest, requireMember, requestOwnRemoval } from '../controllers/SmartChildrenMain.js';

const router = Router();

router.post('/account-requests', createAccountRequest);

router.post('/account-removal-requests', requireMember, requestOwnRemoval);

export default router;