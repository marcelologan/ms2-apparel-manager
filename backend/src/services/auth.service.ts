import bcrypt from 'bcrypt';
import jwt, { SignOptions } from 'jsonwebtoken';
import { env } from '../config/env';
import { LoginRequestDto, LoginResponseDto } from '../dtos/auth.dto';
import { userRepository } from '../repositories/user.repository';
import { AppError } from '../types/AppError';
import { User, UserWithPassword } from '../types/user';

function stripPasswordHash(userWithPassword: UserWithPassword): User {
  return {
    id: userWithPassword.id,
    name: userWithPassword.name,
    email: userWithPassword.email,
    role: userWithPassword.role,
    sector: userWithPassword.sector,
    isActive: userWithPassword.isActive,
    createdAt: userWithPassword.createdAt,
    updatedAt: userWithPassword.updatedAt,
  };
}

export const authService = {
  async login(input: LoginRequestDto): Promise<LoginResponseDto> {
    const email = input.email.trim().toLowerCase();
    const password = input.password;

    if (!email || !password) {
      throw new AppError(
        'E-mail e senha são obrigatórios.',
        400,
        'VALIDATION_ERROR',
      );
    }

    const foundUser = await userRepository.findByEmailWithPassword(email);
    if (!foundUser) {
      throw new AppError(
        'E-mail ou senha inválidos.',
        401,
        'INVALID_CREDENTIALS',
      );
    }

    const passwordMatches = await bcrypt.compare(
      password,
      foundUser.passwordHash,
    );
    if (!passwordMatches) {
      throw new AppError(
        'E-mail ou senha inválidos.',
        401,
        'INVALID_CREDENTIALS',
      );
    }

    if (!foundUser.isActive) {
      throw new AppError(
        'Usuário inativo. Contate o administrador.',
        401,
        'INACTIVE_USER',
      );
    }

    const signOptions: SignOptions = {
      expiresIn: env.jwtExpiresIn as SignOptions['expiresIn'],
    };

    const token = jwt.sign(
      {
        id: foundUser.id,
        role: foundUser.role,
        sector: foundUser.sector,
      },
      env.jwtSecret,
      signOptions,
    );

    return {
      token,
      user: stripPasswordHash(foundUser),
    };
  },
};
