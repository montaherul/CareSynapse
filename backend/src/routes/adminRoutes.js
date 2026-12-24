import express from 'express';
import {
  confirmPatientLink,
  listAuditLogs,
  listPatientLinks,
  rejectPatientLink
} from '../controllers/adminController.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = express.Router();

router.get('/admin/audit-logs', authenticate, requireRole('admin'), listAuditLogs);
router.get('/admin/patient-links', authenticate, requireRole('admin', 'doctor'), listPatientLinks);
router.post('/admin/patient-links/:id/confirm', authenticate, requireRole('admin', 'doctor'), confirmPatientLink);
router.post('/admin/patient-links/:id/reject', authenticate, requireRole('admin', 'doctor'), rejectPatientLink);

export default router;
