import { Router } from 'express';
import { changePassword, getCurrentSession, login, logout, resendCode, verifyCode } from '../controllers/SmartChildrenMain.js';

const router = Router();

router.post('/login', login);
router.post('/verify', verifyCode);
router.post('/resend', resendCode);
router.post('/logout', logout);
router.post('/change-password', changePassword);
router.get('/session', getCurrentSession);

export default router;
