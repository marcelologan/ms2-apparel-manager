import { Router } from 'express';
import { userController } from '../controllers/user.controller';
import { ensureAuthenticated } from '../middlewares/ensureAuthenticated';
import { ensureRole } from '../middlewares/ensureRole';

const usersRoutes = Router();

usersRoutes.use('/users', ensureAuthenticated, ensureRole('ADMIN'));

usersRoutes.get('/users', userController.list);
usersRoutes.post('/users', userController.create);
usersRoutes.patch('/users/:id', userController.update);

export { usersRoutes };
