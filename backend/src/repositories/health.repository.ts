import { pool } from '../database/pool';

export const healthRepository = {
  async ping(): Promise<void> {
    await pool.query('SELECT 1');
  },
};
