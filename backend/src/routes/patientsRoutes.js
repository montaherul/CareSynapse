import express from 'express';
import {
  createMyEncounter,
  createPatientShare,
  readMyEncounters,
  readMyTimeline
} from '../controllers/patientsController.js';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();

router.get('/me/timeline', authenticate, readMyTimeline);
router.get('/me/encounters', authenticate, readMyEncounters);
router.post('/me/encounters', authenticate, createMyEncounter);
router.post('/:id/share', authenticate, createPatientShare);

export default router;
