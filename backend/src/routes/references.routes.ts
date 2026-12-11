import { Router } from 'express';
import { referenceController } from '../controllers/reference.controller';
import { ensureAuthenticated } from '../middlewares/ensureAuthenticated';
import { ensureRole } from '../middlewares/ensureRole';

const referencesRoutes = Router();

referencesRoutes.get(
  '/references',
  ensureAuthenticated,
  ensureRole('ADMIN', 'PCP', 'SUPERVISOR'),
  referenceController.list,
);

referencesRoutes.post(
  '/references',
  ensureAuthenticated,
  ensureRole('ADMIN', 'PCP'),
  referenceController.create,
);

referencesRoutes.patch(
  '/references/:id',
  ensureAuthenticated,
  ensureRole('ADMIN', 'PCP'),
  referenceController.update,
);

export { referencesRoutes };
