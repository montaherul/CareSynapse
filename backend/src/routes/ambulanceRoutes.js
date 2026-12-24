import express from 'express';
import {
  acceptAmbulance,
  getDriverOnline,
  listAmbulanceRequests,
  requestAmbulance,
  setDriverOnline,
  updateTripStatus
} from '../controllers/ambulanceController.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = express.Router();

router.post(
  '/ambulance-requests',
  authenticate,
  requireRole('patient', 'doctor', 'admin'),
  requestAmbulance
);
router.get('/ambulance-requests', authenticate, listAmbulanceRequests);
router.post(
  '/ambulance-requests/:id/accept',
  authenticate,
  requireRole('driver'),
  acceptAmbulance
);
router.post(
  '/ambulance-requests/:id/status',
  authenticate,
  requireRole('driver', 'admin'),
  updateTripStatus
);
router.post('/drivers/me/online', authenticate, requireRole('driver'), setDriverOnline);
router.get('/drivers/me/online', authenticate, requireRole('driver'), getDriverOnline);

export default router;
