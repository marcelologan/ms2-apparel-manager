import { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../database/pool';
import { ListReferencesQueryDto } from '../dtos/reference.dto';
import { ProductReference } from '../types/reference';

interface ReferenceRow extends RowDataPacket {
  id: number;
  code: string;
  name: string;
  category: string;
  cost_price: string | number;
  sale_price: string | number;
  technical_notes: string | null;
  is_active: number | boolean;
  created_by: number;
  created_at: Date | string;
  updated_at: Date | string;
}

export interface CreateReferenceRecord {
  code: string;
  name: string;
  category: string;
  costPrice: number;
  salePrice: number;
  technicalNotes: string | null;
  createdBy: number;
}

export interface UpdateReferenceRecord {
  code: string;
  name: string;
  category: string;
  costPrice: number;
  salePrice: number;
  technicalNotes: string | null;
  isActive: boolean;
}

type SqlExecutor = Pick<PoolConnection, 'query'>;

function getExecutor(connection?: PoolConnection): SqlExecutor {
  return connection ?? pool;
}

function toIsoString(value: Date | string): string {
  return value instanceof Date
    ? value.toISOString()
    : new Date(value).toISOString();
}

function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&');
}

function mapRowToReference(row: ReferenceRow): ProductReference {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    category: row.category,
    costPrice: Number(row.cost_price),
    salePrice: Number(row.sale_price),
    technicalNotes: row.technical_notes ?? null,
    isActive: Boolean(row.is_active),
    createdBy: row.created_by,
    createdAt: toIsoString(row.created_at),
    updatedAt: toIsoString(row.updated_at),
  };
}

const BASE_REFERENCE_COLUMNS = `
  id,
  code,
  name,
  category,
  cost_price,
  sale_price,
  technical_notes,
  is_active,
  created_by,
  created_at,
  updated_at
`;

export const referenceRepository = {
  async findAll(
    query: ListReferencesQueryDto = {},
    connection?: PoolConnection,
  ): Promise<ProductReference[]> {
    const executor = getExecutor(connection);
    const conditions: string[] = [];
    const params: Array<boolean | string> = [];

    if (query.isActive !== undefined) {
      conditions.push('is_active = ?');
      params.push(query.isActive);
    }

    const trimmedSearch = query.search?.trim();
    if (trimmedSearch) {
      const pattern = `%${escapeLikePattern(trimmedSearch)}%`;
      conditions.push(
        "(code LIKE ? ESCAPE '\\\\' OR name LIKE ? ESCAPE '\\\\' OR category LIKE ? ESCAPE '\\\\')",
      );
      params.push(pattern, pattern, pattern);
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const [rows] = await executor.query<ReferenceRow[]>(
      `SELECT ${BASE_REFERENCE_COLUMNS}
       FROM product_references
       ${whereClause}
       ORDER BY created_at DESC, id DESC`,
      params,
    );

    return rows.map(mapRowToReference);
  },

  async findById(
    id: number,
    connection?: PoolConnection,
  ): Promise<ProductReference | null> {
    const executor = getExecutor(connection);
    const [rows] = await executor.query<ReferenceRow[]>(
      `SELECT ${BASE_REFERENCE_COLUMNS}
       FROM product_references
       WHERE id = ?
       LIMIT 1`,
      [id],
    );

    const row = rows[0];
    return row ? mapRowToReference(row) : null;
  },

  async findByCode(
    code: string,
    connection?: PoolConnection,
  ): Promise<ProductReference | null> {
    const executor = getExecutor(connection);
    const [rows] = await executor.query<ReferenceRow[]>(
      `SELECT ${BASE_REFERENCE_COLUMNS}
       FROM product_references
       WHERE code = ?
       LIMIT 1`,
      [code],
    );

    const row = rows[0];
    return row ? mapRowToReference(row) : null;
  },

  async create(
    data: CreateReferenceRecord,
    connection?: PoolConnection,
  ): Promise<ProductReference> {
    const executor = getExecutor(connection);
    const [result] = await executor.query<ResultSetHeader>(
      `INSERT INTO product_references (
        code,
        name,
        category,
        cost_price,
        sale_price,
        technical_notes,
        is_active,
        created_by
      ) VALUES (?, ?, ?, ?, ?, ?, TRUE, ?)`,
      [
        data.code,
        data.name,
        data.category,
        data.costPrice.toFixed(2),
        data.salePrice.toFixed(2),
        data.technicalNotes,
        data.createdBy,
      ],
    );

    const created = await this.findById(result.insertId, connection);
    if (!created) {
      throw new Error('Falha ao carregar referência recém-criada.');
    }

    return created;
  },

  async update(
    id: number,
    data: UpdateReferenceRecord,
    connection?: PoolConnection,
  ): Promise<ProductReference> {
    const executor = getExecutor(connection);
    await executor.query<ResultSetHeader>(
      `UPDATE product_references
       SET code = ?,
           name = ?,
           category = ?,
           cost_price = ?,
           sale_price = ?,
           technical_notes = ?,
           is_active = ?
       WHERE id = ?`,
      [
        data.code,
        data.name,
        data.category,
        data.costPrice.toFixed(2),
        data.salePrice.toFixed(2),
        data.technicalNotes,
        data.isActive,
        id,
      ],
    );

    const updated = await this.findById(id, connection);
    if (!updated) {
      throw new Error('Falha ao carregar referência atualizada.');
    }

    return updated;
  },
};
