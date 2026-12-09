import { ErrorRequestHandler } from 'express';
import { AppError } from '../types/AppError';

function isMalformedJsonError(err: unknown): boolean {
  if (!(err instanceof SyntaxError)) {
    return false;
  }

  const candidate = err as SyntaxError & { status?: unknown };
  return candidate.status === 400;
}

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: {
        message: err.message,
        ...(err.code ? { code: err.code } : {}),
      },
    });
    return;
  }

  if (isMalformedJsonError(err)) {
    res.status(400).json({
      error: {
        message: 'Payload JSON inválido.',
      },
    });
    return;
  }

  console.error(err);
  res.status(500).json({
    error: {
      message: 'Erro interno do servidor.',
    },
  });
};
