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

export const ROLE_LABELS: Record<UserRole, string> = {
  ADMIN: 'ADMIN',
  PCP: 'PCP',
  SUPERVISOR: 'SUPERVISOR',
};

export const ROLE_DESCRIPTIONS: Record<UserRole, string> = {
  ADMIN: 'Administrador (Diretor)',
  PCP: 'PCP (Gerente de Produção)',
  SUPERVISOR: 'Supervisor de Setor',
};

export const SECTOR_LABELS: Record<Sector, string> = {
  CORTE: 'Corte',
  COSTURA: 'Costura',
  ACABAMENTO: 'Acabamento',
  QUALIDADE: 'Qualidade',
  EXPEDICAO: 'Expedição',
};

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

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  token: string;
  user: User;
}

export interface CreateUserRequest {
  name: string;
  email: string;
  password: string;
  role: UserRole;
  sector: Sector | null;
}

export interface UpdateUserRequest {
  name?: string;
  role?: UserRole;
  sector?: Sector | null;
  isActive?: boolean;
}
