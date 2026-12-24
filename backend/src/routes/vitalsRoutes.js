import express from 'express';
import {
  createVitalsAssessment,
  getPatientTriage,
  getPatientVitals,
  overrideAssessment
} from '../controllers/vitalsController.js';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();

router.post('/patients/:patientId/vitals', authenticate, createVitalsAssessment);
router.get('/patients/:patientId/vitals', authenticate, getPatientVitals);
router.get('/patients/:patientId/triage', authenticate, getPatientTriage);
router.post('/patients/:patientId/triage/:assessmentId/override', authenticate, overrideAssessment);

export default router;
