import { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../database/pool';
import { ListUsersQueryDto } from '../dtos/user.dto';
import { Sector, User, UserRole, UserWithPassword } from '../types/user';

interface UserRow extends RowDataPacket {
  id: number;
  name: string;
  email: string;
  password_hash: string;
  role: UserRole;
  sector: Sector | null;
  is_active: number | boolean;
  created_at: Date | string;
  updated_at: Date | string;
}

export interface CreateUserRecord {
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  sector: Sector | null;
}

export interface UpdateUserRecord {
  name: string;
  role: UserRole;
  sector: Sector | null;
  isActive: boolean;
}

type SqlExecutor = Pick<PoolConnection, 'query'>;

function getExecutor(connection?: PoolConnection): SqlExecutor {
  return connection ?? pool;
}

function toIsoString(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function mapRowToUser(row: UserRow): User {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    sector: row.sector ?? null,
    isActive: Boolean(row.is_active),
    createdAt: toIsoString(row.created_at),
    updatedAt: toIsoString(row.updated_at),
  };
}

function mapRowToUserWithPassword(row: UserRow): UserWithPassword {
  return {
    ...mapRowToUser(row),
    passwordHash: row.password_hash,
  };
}

const BASE_USER_COLUMNS = `
  id,
  name,
  email,
  role,
  sector,
  is_active,
  created_at,
  updated_at
`;

export const userRepository = {
  async findAll(
    query: ListUsersQueryDto = {},
    connection?: PoolConnection,
  ): Promise<User[]> {
    const executor = getExecutor(connection);
    const params: boolean[] = [];
    let whereClause = '';

    if (query.isActive !== undefined) {
      whereClause = 'WHERE is_active = ?';
      params.push(query.isActive);
    }

    const [rows] = await executor.query<UserRow[]>(
      `SELECT ${BASE_USER_COLUMNS}
       FROM users
       ${whereClause}
       ORDER BY created_at DESC, id DESC`,
      params,
    );

    return rows.map(mapRowToUser);
  },

  async findById(
    id: number,
    connection?: PoolConnection,
  ): Promise<User | null> {
    const executor = getExecutor(connection);
    const [rows] = await executor.query<UserRow[]>(
      `SELECT ${BASE_USER_COLUMNS}
       FROM users
       WHERE id = ?
       LIMIT 1`,
      [id],
    );

    const row = rows[0];
    return row ? mapRowToUser(row) : null;
  },

  async findByEmail(
    email: string,
    connection?: PoolConnection,
  ): Promise<User | null> {
    const executor = getExecutor(connection);
    const [rows] = await executor.query<UserRow[]>(
      `SELECT ${BASE_USER_COLUMNS}
       FROM users
       WHERE email = ?
       LIMIT 1`,
      [email],
    );

    const row = rows[0];
    return row ? mapRowToUser(row) : null;
  },

  async findByEmailWithPassword(
    email: string,
    connection?: PoolConnection,
  ): Promise<UserWithPassword | null> {
    const executor = getExecutor(connection);
    const [rows] = await executor.query<UserRow[]>(
      `SELECT ${BASE_USER_COLUMNS}, password_hash
       FROM users
       WHERE email = ?
       LIMIT 1`,
      [email],
    );

    const row = rows[0];
    return row ? mapRowToUserWithPassword(row) : null;
  },

  async create(
    data: CreateUserRecord,
    connection?: PoolConnection,
  ): Promise<User> {
    const executor = getExecutor(connection);
    const [result] = await executor.query<ResultSetHeader>(
      `INSERT INTO users (name, email, password_hash, role, sector, is_active)
       VALUES (?, ?, ?, ?, ?, TRUE)`,
      [data.name, data.email, data.passwordHash, data.role, data.sector],
    );

    const created = await this.findById(result.insertId, connection);
    if (!created) {
      throw new Error('Falha ao carregar usuário recém-criado.');
    }

    return created;
  },

  async update(
    id: number,
    data: UpdateUserRecord,
    connection?: PoolConnection,
  ): Promise<User> {
    const executor = getExecutor(connection);
    await executor.query<ResultSetHeader>(
      `UPDATE users
       SET name = ?, role = ?, sector = ?, is_active = ?
       WHERE id = ?`,
      [data.name, data.role, data.sector, data.isActive, id],
    );

    const updated = await this.findById(id, connection);
    if (!updated) {
      throw new Error('Falha ao carregar usuário atualizado.');
    }

    return updated;
  },
};
