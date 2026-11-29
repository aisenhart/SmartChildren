import { Router } from 'express';
import { createAccountRequest } from '../controllers/SmartChildrenMain.js';

const router = Router();

router.post('/account-requests', createAccountRequest);

export default router;