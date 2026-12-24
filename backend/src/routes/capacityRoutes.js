import express from 'express';
import {
  checkScheduleConflict,
  getCapacityBoard,
  getFacilityCapacity,
  getUpcomingBeds
} from '../controllers/capacityController.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = express.Router();

router.get('/facilities', authenticate, getCapacityBoard);
router.get('/facilities/:id/capacity', authenticate, getFacilityCapacity);
router.get('/facilities/:id/upcoming-beds', authenticate, getUpcomingBeds);
router.get('/capacity-board', authenticate, getCapacityBoard);
router.post('/doctor-schedules/check-conflict', authenticate, requireRole('doctor', 'admin'), checkScheduleConflict);

export default router;
