import bcrypt from 'bcrypt';
import {
  CreateUserDto,
  ListUsersQueryDto,
  UpdateUserDto,
} from '../dtos/user.dto';
import { userRepository } from '../repositories/user.repository';
import { AppError } from '../types/AppError';
import {
  isSector,
  isUserRole,
  Sector,
  User,
  UserRole,
} from '../types/user';

const BCRYPT_SALT_ROUNDS = 10;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isDuplicateEntryError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) {
    return false;
  }

  const candidate = error as { code?: unknown };
  return candidate.code === 'ER_DUP_ENTRY';
}

function validateName(rawName: string): string {
  const trimmed = rawName.trim();
  if (trimmed.length < 2 || trimmed.length > 120) {
    throw new AppError(
      'Nome deve ter entre 2 e 120 caracteres.',
      400,
      'VALIDATION_ERROR',
    );
  }

  return trimmed;
}

function validateEmail(rawEmail: string): string {
  const normalized = rawEmail.trim().toLowerCase();
  if (
    !normalized ||
    normalized.length > 160 ||
    !EMAIL_REGEX.test(normalized)
  ) {
    throw new AppError(
      'Informe um e-mail válido (máximo 160 caracteres).',
      400,
      'VALIDATION_ERROR',
    );
  }

  return normalized;
}

function validatePassword(rawPassword: string): string {
  if (rawPassword.length < 6 || rawPassword.length > 128) {
    throw new AppError(
      'Senha deve ter entre 6 e 128 caracteres.',
      400,
      'VALIDATION_ERROR',
    );
  }

  return rawPassword;
}

function validateRoleAndSector(
  role: UserRole,
  sector: Sector | null,
): Sector | null {
  if (!isUserRole(role)) {
    throw new AppError('Perfil de usuário inválido.', 400, 'VALIDATION_ERROR');
  }

  if (role === 'SUPERVISOR') {
    if (!isSector(sector)) {
      throw new AppError(
        'Usuários com perfil SUPERVISOR devem possuir um setor válido (RN01).',
        400,
        'INVALID_SECTOR',
      );
    }

    return sector;
  }

  if (sector !== null) {
    throw new AppError(
      'Usuários ADMIN e PCP não podem possuir setor vinculado (RN01).',
      400,
      'INVALID_SECTOR',
    );
  }

  return null;
}

export const userService = {
  async list(query: ListUsersQueryDto): Promise<User[]> {
    return userRepository.findAll(query);
  },

  async create(input: CreateUserDto): Promise<User> {
    const name = validateName(input.name);
    const email = validateEmail(input.email);
    const password = validatePassword(input.password);
    const validatedSector = validateRoleAndSector(input.role, input.sector);

    const existing = await userRepository.findByEmail(email);
    if (existing) {
      throw new AppError(
        'Já existe um usuário cadastrado com este e-mail.',
        409,
        'EMAIL_ALREADY_EXISTS',
      );
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);

    try {
      return await userRepository.create({
        name,
        email,
        passwordHash,
        role: input.role,
        sector: validatedSector,
      });
    } catch (error: unknown) {
      if (isDuplicateEntryError(error)) {
        throw new AppError(
          'Já existe um usuário cadastrado com este e-mail.',
          409,
          'EMAIL_ALREADY_EXISTS',
        );
      }

      throw error;
    }
  },

  async update(
    id: number,
    input: UpdateUserDto,
    actorUserId: number,
  ): Promise<User> {
    if (!Number.isInteger(id) || id <= 0) {
      throw new AppError('ID de usuário inválido.', 400, 'VALIDATION_ERROR');
    }

    const hasAnyField =
      input.name !== undefined ||
      input.role !== undefined ||
      input.sector !== undefined ||
      input.isActive !== undefined;

    if (!hasAnyField) {
      throw new AppError(
        'Informe ao menos um campo para atualização.',
        400,
        'VALIDATION_ERROR',
      );
    }

    const existing = await userRepository.findById(id);
    if (!existing) {
      throw new AppError('Usuário não encontrado.', 404, 'USER_NOT_FOUND');
    }

    const nextName =
      input.name !== undefined ? validateName(input.name) : existing.name;
    const nextRole = input.role ?? existing.role;
    const nextSectorCandidate =
      input.sector !== undefined ? input.sector : existing.sector;
    const nextSector = validateRoleAndSector(nextRole, nextSectorCandidate);
    const nextIsActive =
      input.isActive !== undefined ? input.isActive : existing.isActive;

    if (id === actorUserId && nextIsActive === false) {
      throw new AppError(
        'Não é permitido inativar o próprio usuário autenticado.',
        400,
        'SELF_DEACTIVATION_FORBIDDEN',
      );
    }

    if (id === actorUserId && nextRole !== 'ADMIN') {
      throw new AppError(
        'Não é permitido remover o próprio perfil ADMIN.',
        400,
        'SELF_DEMOTION_FORBIDDEN',
      );
    }

    return userRepository.update(id, {
      name: nextName,
      role: nextRole,
      sector: nextSector,
      isActive: nextIsActive,
    });
  },
};
