import { Router } from 'express';
import { productionOrderController } from '../controllers/productionOrder.controller';
import { ensureAuthenticated } from '../middlewares/ensureAuthenticated';
import { ensureRole } from '../middlewares/ensureRole';

const ordersRoutes = Router();

ordersRoutes.get(
  '/orders',
  ensureAuthenticated,
  ensureRole('ADMIN', 'PCP', 'SUPERVISOR'),
  productionOrderController.list,
);

ordersRoutes.post(
  '/orders',
  ensureAuthenticated,
  ensureRole('ADMIN', 'PCP'),
  productionOrderController.create,
);

ordersRoutes.patch(
  '/orders/:id/stage',
  ensureAuthenticated,
  ensureRole('ADMIN', 'PCP', 'SUPERVISOR'),
  productionOrderController.transitionStage,
);

export { ordersRoutes };
