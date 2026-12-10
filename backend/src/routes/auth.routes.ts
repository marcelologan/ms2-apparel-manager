import { Router } from 'express';
import { authController } from '../controllers/auth.controller';

const authRoutes = Router();

authRoutes.post('/auth/login', authController.login);

export { authRoutes };
