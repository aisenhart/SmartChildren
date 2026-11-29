import { Router } from 'express';
import accountRoutes from './account.routes.js';
import adminRoutes from './admin.routes.js';
import authRoutes from './auth.routes.js';

const router = Router();

router.use('/auth', authRoutes);
router.use('/', accountRoutes);
router.use('/admin', adminRoutes);

export default router;
