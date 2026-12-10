import { Sector, UserRole } from '../types/user';

export interface ListUsersQueryDto {
  isActive?: boolean;
}

export interface CreateUserDto {
  name: string;
  email: string;
  password: string;
  role: UserRole;
  sector: Sector | null;
}

export interface UpdateUserDto {
  name?: string;
  role?: UserRole;
  sector?: Sector | null;
  isActive?: boolean;
}
