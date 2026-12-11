import 'dotenv/config';

function parsePort(value: string | undefined, fallback: number): number {
  if (!value) {
    return fallback;
  }

  const parsed = Number.parseInt(value, 10);
  if (Number.isNaN(parsed) || parsed <= 0 || parsed > 65535) {
    return fallback;
  }

  return parsed;
}

function parseBoolean(
  value: string | undefined,
  fallback: boolean,
): boolean {
  if (value === 'true') {
    return true;
  }

  if (value === 'false') {
    return false;
  }

  return fallback;
}

const nodeEnv = process.env.NODE_ENV ?? 'development';

export interface EnvConfig {
  readonly nodeEnv: string;
  readonly port: number;
  readonly corsOrigin: string;
  readonly jwtSecret: string;
  readonly jwtExpiresIn: string;
  readonly seedAdmin: {
    readonly name: string;
    readonly email: string;
    readonly password: string;
  };
  readonly db: {
    readonly host: string;
    readonly port: number;
    readonly user: string;
    readonly password: string;
    readonly database: string;
    readonly allowPublicKeyRetrieval: boolean;
  };
}

export const env: EnvConfig = {
  nodeEnv,
  port: parsePort(process.env.PORT, 3333),
  corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
  jwtSecret: process.env.JWT_SECRET ?? 'change-me-in-production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '8h',
  seedAdmin: {
    name: process.env.SEED_ADMIN_NAME ?? 'Administrador MS2',
    email: process.env.SEED_ADMIN_EMAIL ?? 'admin@ms2apparel.local',
    password: process.env.SEED_ADMIN_PASSWORD ?? 'Admin@123',
  },
  db: {
    host: process.env.DB_HOST ?? 'localhost',
    port: parsePort(process.env.DB_PORT, 3306),
    user: process.env.DB_USER ?? 'root',
    password: process.env.DB_PASSWORD ?? '',
    database: process.env.DB_NAME ?? 'ms2_apparel_manager',
    allowPublicKeyRetrieval: parseBoolean(
      process.env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL,
      nodeEnv !== 'production',
    ),
  },
};
