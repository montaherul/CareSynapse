import { Router } from 'express';
import { authenticate, requireRole } from '../middleware/auth.js';
import { resetDemo } from '../controllers/demoResetController.js';

const router = Router();

router.post('/admin/demo-reset', authenticate, requireRole('admin'), resetDemo);

export default router;
