import { Router } from 'express';
import { dashboardController } from '../controllers/dashboard.controller';
import { ensureAuthenticated } from '../middlewares/ensureAuthenticated';
import { ensureRole } from '../middlewares/ensureRole';

const dashboardRoutes = Router();

dashboardRoutes.get(
  '/dashboard/metrics',
  ensureAuthenticated,
  ensureRole('ADMIN', 'PCP', 'SUPERVISOR'),
  dashboardController.getMetrics,
);

export { dashboardRoutes };
