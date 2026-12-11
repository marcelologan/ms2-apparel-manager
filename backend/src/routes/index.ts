import { Router } from 'express';
import { authRoutes } from './auth.routes';
import { dashboardRoutes } from './dashboard.routes';
import { healthRoutes } from './health.routes';
import { ordersRoutes } from './orders.routes';
import { referencesRoutes } from './references.routes';
import { usersRoutes } from './users.routes';

const routes = Router();

routes.use(healthRoutes);
routes.use(authRoutes);
routes.use(usersRoutes);
routes.use(referencesRoutes);
routes.use(ordersRoutes);
routes.use(dashboardRoutes);

export { routes };
