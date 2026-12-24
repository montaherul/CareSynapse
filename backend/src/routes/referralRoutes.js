import express from 'express';
import {
  acceptReferral,
  createReferral,
  declineReferral,
  getReferral,
  listReferrals
} from '../controllers/referralController.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = express.Router();

router.post('/referrals', authenticate, requireRole('doctor', 'admin'), createReferral);
router.get('/referrals', authenticate, listReferrals);
router.get('/referrals/:id', authenticate, getReferral);
router.post('/referrals/:id/accept', authenticate, requireRole('doctor', 'admin'), acceptReferral);
router.post('/referrals/:id/decline', authenticate, requireRole('doctor', 'admin'), declineReferral);

export default router;
