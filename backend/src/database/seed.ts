import bcrypt from 'bcrypt';
import mysql, { RowDataPacket } from 'mysql2/promise';
import { env } from '../config/env';
import { pool } from './pool';
import { SCHEMA_STATEMENTS } from './schema';

const BCRYPT_SALT_ROUNDS = 10;

interface ExistingAdminRow extends RowDataPacket {
  id: number;
}

async function ensureDatabaseExists(): Promise<void> {
  const dbName = env.db.database;
  if (!/^[a-zA-Z0-9_]+$/.test(dbName)) {
    throw new Error('Nome de banco de dados inválido em DB_NAME.');
  }

  const bootstrapConnection = await mysql.createConnection({
    host: env.db.host,
    port: env.db.port,
    user: env.db.user,
    password: env.db.password,
    allowPublicKeyRetrieval: env.db.allowPublicKeyRetrieval,
  });

  try {
    await bootstrapConnection.query(
      `CREATE DATABASE IF NOT EXISTS \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
    );
  } finally {
    await bootstrapConnection.end();
  }
}

async function runSeed(): Promise<void> {
  try {
    await ensureDatabaseExists();

    for (const statement of SCHEMA_STATEMENTS) {
      await pool.query(statement);
    }

    const adminEmail = env.seedAdmin.email.trim().toLowerCase();
    const adminName = env.seedAdmin.name.trim();
    const adminPassword = env.seedAdmin.password;

    if (!adminEmail || !adminName || !adminPassword) {
      throw new Error(
        'SEED_ADMIN_NAME, SEED_ADMIN_EMAIL e SEED_ADMIN_PASSWORD devem ser preenchidos.',
      );
    }

    const [existingRows] = await pool.query<ExistingAdminRow[]>(
      'SELECT id FROM users WHERE email = ? LIMIT 1',
      [adminEmail],
    );

    if (existingRows.length > 0) {
      console.info(
        `[seed] Usuário ADMIN inicial já existente (${adminEmail}). Nenhuma alteração realizada.`,
      );
      return;
    }

    const passwordHash = await bcrypt.hash(adminPassword, BCRYPT_SALT_ROUNDS);
    await pool.query(
      `INSERT INTO users (name, email, password_hash, role, sector, is_active)
       VALUES (?, ?, ?, 'ADMIN', NULL, TRUE)`,
      [adminName, adminEmail, passwordHash],
    );

    console.info(`[seed] Usuário ADMIN inicial criado com sucesso (${adminEmail}).`);
  } finally {
    await pool.end();
  }
}

runSeed().catch((error: unknown) => {
  console.error('[seed] Falha ao executar seed inicial:', error);
  process.exitCode = 1;
});
