export const USER_ROLES = ['ADMIN', 'PCP', 'SUPERVISOR'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const SECTORS = [
  'CORTE',
  'COSTURA',
  'ACABAMENTO',
  'QUALIDADE',
  'EXPEDICAO',
] as const;
export type Sector = (typeof SECTORS)[number];

export function isUserRole(value: unknown): value is UserRole {
  return (
    typeof value === 'string' &&
    (USER_ROLES as readonly string[]).includes(value)
  );
}

export function isSector(value: unknown): value is Sector {
  return (
    typeof value === 'string' &&
    (SECTORS as readonly string[]).includes(value)
  );
}

export interface User {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  sector: Sector | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface UserWithPassword extends User {
  passwordHash: string;
}

export interface AuthenticatedUser {
  id: number;
  role: UserRole;
  sector: Sector | null;
}
