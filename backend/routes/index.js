import { Router } from 'express';
import accountRoutes from './account.routes.js';
import adminRoutes from './admin.routes.js';
import authRoutes from './auth.routes.js';
import caretakerRoutes from './caretaker.routes.js';
import staffRoutes from './staff.routes.js';

const router = Router();

router.use('/auth', authRoutes);
router.use('/', accountRoutes);
router.use('/admin', adminRoutes);
router.use('/caretaker', caretakerRoutes);
router.use('/staff', staffRoutes);

export default router;
