import cors from 'cors';
import express from 'express';
import { env } from './config/env';
import { errorHandler } from './middlewares/errorHandler';
import { routes } from './routes';
import { AppError } from './types/AppError';

const app = express();

app.use(cors({ origin: env.corsOrigin }));
app.use(express.json());

app.use('/api', routes);

app.use((_req, _res, next) => {
  next(new AppError('Rota não encontrada.', 404, 'NOT_FOUND'));
});

app.use(errorHandler);

export { app };
