import { app } from './app';
import { env } from './config/env';

app.listen(env.port, () => {
  console.log(`MS² Apparel Manager API rodando na porta ${env.port}`);
});
