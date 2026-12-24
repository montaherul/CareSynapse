import express from 'express';
import {
  dischargeLikelihood,
  evaluatePairs,
  forecast,
  matchRecords,
  rankHospitals,
  readmission,
  scoreNews2,
  waitingBand,
} from '../controllers/aiController.js';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();

router.post('/news2', authenticate, scoreNews2);
router.post('/rank-hospitals', authenticate, rankHospitals);
router.post('/forecast', authenticate, forecast);
router.post('/match', authenticate, matchRecords);
router.post('/evaluate-pairs', authenticate, evaluatePairs);
router.post('/waiting-band', authenticate, waitingBand);
router.post('/discharge-likelihood', authenticate, dischargeLikelihood);
router.post('/readmission', authenticate, readmission);

export default router;
