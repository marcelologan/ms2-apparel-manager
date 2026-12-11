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

ordersRoutes.get(
  '/orders/:id',
  ensureAuthenticated,
  ensureRole('ADMIN', 'PCP', 'SUPERVISOR'),
  productionOrderController.getById,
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

ordersRoutes.post(
  '/orders/:id/notes',
  ensureAuthenticated,
  ensureRole('ADMIN', 'PCP', 'SUPERVISOR'),
  productionOrderController.addNote,
);

ordersRoutes.post(
  '/orders/:id/cancel',
  ensureAuthenticated,
  ensureRole('ADMIN', 'PCP'),
  productionOrderController.cancel,
);

ordersRoutes.delete(
  '/orders/:id',
  ensureAuthenticated,
  ensureRole('ADMIN', 'PCP'),
  productionOrderController.remove,
);

export { ordersRoutes };
