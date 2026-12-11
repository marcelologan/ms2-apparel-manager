import {
  CreateReferenceDto,
  ListReferencesQueryDto,
  UpdateReferenceDto,
} from '../dtos/reference.dto';
import { referenceRepository } from '../repositories/reference.repository';
import { AppError } from '../types/AppError';
import {
  ProductReference,
  ProductReferenceBase,
  ProductReferenceListItem,
} from '../types/reference';
import { UserRole } from '../types/user';

const MAX_DECIMAL_12_2 = 9999999999.99;

function isDuplicateEntryError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) {
    return false;
  }

  const candidate = error as { code?: unknown };
  return candidate.code === 'ER_DUP_ENTRY';
}

function validateCode(rawCode: string): string {
  const normalized = rawCode.trim().toUpperCase();
  if (normalized.length < 2 || normalized.length > 50) {
    throw new AppError(
      'Código da referência deve ter entre 2 e 50 caracteres.',
      400,
      'VALIDATION_ERROR',
    );
  }

  return normalized;
}

function validateName(rawName: string): string {
  const trimmed = rawName.trim();
  if (trimmed.length < 2 || trimmed.length > 150) {
    throw new AppError(
      'Nome da referência deve ter entre 2 e 150 caracteres.',
      400,
      'VALIDATION_ERROR',
    );
  }

  return trimmed;
}

function validateCategory(rawCategory: string): string {
  const trimmed = rawCategory.trim();
  if (trimmed.length < 2 || trimmed.length > 100) {
    throw new AppError(
      'Categoria deve ter entre 2 e 100 caracteres.',
      400,
      'VALIDATION_ERROR',
    );
  }

  return trimmed;
}

function validatePrice(value: number, fieldLabel: string): number {
  if (
    typeof value !== 'number' ||
    !Number.isFinite(value) ||
    value <= 0 ||
    value > MAX_DECIMAL_12_2
  ) {
    throw new AppError(
      `${fieldLabel} deve ser um valor numérico maior que zero.`,
      400,
      'VALIDATION_ERROR',
    );
  }

  if (Math.abs(value * 100 - Math.round(value * 100)) >= 1e-6) {
    throw new AppError(
      `${fieldLabel} deve possuir no máximo 2 casas decimais.`,
      400,
      'VALIDATION_ERROR',
    );
  }

  return Number(value.toFixed(2));
}

function validateTechnicalNotes(rawNotes: string | null | undefined): string | null {
  if (rawNotes === null || rawNotes === undefined) {
    return null;
  }

  const trimmed = rawNotes.trim();
  if (!trimmed) {
    return null;
  }

  if (trimmed.length > 5000) {
    throw new AppError(
      'Observações técnicas devem ter no máximo 5000 caracteres.',
      400,
      'VALIDATION_ERROR',
    );
  }

  return trimmed;
}

function omitFinancialFields(
  reference: ProductReference,
): ProductReferenceBase {
  return {
    id: reference.id,
    code: reference.code,
    name: reference.name,
    category: reference.category,
    technicalNotes: reference.technicalNotes,
    isActive: reference.isActive,
    createdBy: reference.createdBy,
    createdAt: reference.createdAt,
    updatedAt: reference.updatedAt,
  };
}

export const referenceService = {
  async list(
    query: ListReferencesQueryDto,
    actorRole: UserRole,
  ): Promise<ProductReferenceListItem[]> {
    const trimmedSearch = query.search?.trim();
    const references = await referenceRepository.findAll({
      search: trimmedSearch ? trimmedSearch : undefined,
      isActive: query.isActive,
    });

    if (actorRole === 'SUPERVISOR') {
      return references.map(omitFinancialFields);
    }

    return references;
  },

  async create(
    input: CreateReferenceDto,
    actorUserId: number,
  ): Promise<ProductReference> {
    if (!Number.isInteger(actorUserId) || actorUserId <= 0) {
      throw new AppError('Usuário autenticado inválido.', 401, 'UNAUTHORIZED');
    }

    const code = validateCode(input.code);
    const name = validateName(input.name);
    const category = validateCategory(input.category);
    const costPrice = validatePrice(input.costPrice, 'Preço de custo');
    const salePrice = validatePrice(input.salePrice, 'Preço de venda');
    const technicalNotes = validateTechnicalNotes(input.technicalNotes);

    const existing = await referenceRepository.findByCode(code);
    if (existing) {
      throw new AppError(
        'Já existe uma referência cadastrada com este código.',
        409,
        'REFERENCE_CODE_ALREADY_EXISTS',
      );
    }

    try {
      return await referenceRepository.create({
        code,
        name,
        category,
        costPrice,
        salePrice,
        technicalNotes,
        createdBy: actorUserId,
      });
    } catch (error: unknown) {
      if (isDuplicateEntryError(error)) {
        throw new AppError(
          'Já existe uma referência cadastrada com este código.',
          409,
          'REFERENCE_CODE_ALREADY_EXISTS',
        );
      }

      throw error;
    }
  },

  async update(
    id: number,
    input: UpdateReferenceDto,
  ): Promise<ProductReference> {
    if (!Number.isInteger(id) || id <= 0) {
      throw new AppError(
        'ID de referência inválido.',
        400,
        'VALIDATION_ERROR',
      );
    }

    const hasAnyField =
      input.code !== undefined ||
      input.name !== undefined ||
      input.category !== undefined ||
      input.costPrice !== undefined ||
      input.salePrice !== undefined ||
      input.technicalNotes !== undefined ||
      input.isActive !== undefined;

    if (!hasAnyField) {
      throw new AppError(
        'Informe ao menos um campo para atualização.',
        400,
        'VALIDATION_ERROR',
      );
    }

    const existing = await referenceRepository.findById(id);
    if (!existing) {
      throw new AppError(
        'Referência não encontrada.',
        404,
        'REFERENCE_NOT_FOUND',
      );
    }

    const nextCode =
      input.code !== undefined ? validateCode(input.code) : existing.code;
    const nextName =
      input.name !== undefined ? validateName(input.name) : existing.name;
    const nextCategory =
      input.category !== undefined
        ? validateCategory(input.category)
        : existing.category;
    const nextCostPrice =
      input.costPrice !== undefined
        ? validatePrice(input.costPrice, 'Preço de custo')
        : existing.costPrice;
    const nextSalePrice =
      input.salePrice !== undefined
        ? validatePrice(input.salePrice, 'Preço de venda')
        : existing.salePrice;
    const nextTechnicalNotes =
      input.technicalNotes !== undefined
        ? validateTechnicalNotes(input.technicalNotes)
        : existing.technicalNotes;
    const nextIsActive =
      input.isActive !== undefined ? input.isActive : existing.isActive;

    if (nextCode !== existing.code) {
      const duplicate = await referenceRepository.findByCode(nextCode);
      if (duplicate && duplicate.id !== id) {
        throw new AppError(
          'Já existe uma referência cadastrada com este código.',
          409,
          'REFERENCE_CODE_ALREADY_EXISTS',
        );
      }
    }

    try {
      return await referenceRepository.update(id, {
        code: nextCode,
        name: nextName,
        category: nextCategory,
        costPrice: nextCostPrice,
        salePrice: nextSalePrice,
        technicalNotes: nextTechnicalNotes,
        isActive: nextIsActive,
      });
    } catch (error: unknown) {
      if (isDuplicateEntryError(error)) {
        throw new AppError(
          'Já existe uma referência cadastrada com este código.',
          409,
          'REFERENCE_CODE_ALREADY_EXISTS',
        );
      }

      throw error;
    }
  },
};
