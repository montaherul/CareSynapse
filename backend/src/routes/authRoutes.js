import { Router } from 'express';
import { loginUser, registerPatientUser } from '../controllers/authController.js';

const router = Router();

router.post('/auth/login', loginUser);
router.post('/auth/register', registerPatientUser);

export default router;
