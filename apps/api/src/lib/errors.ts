import type { FieldError } from '@varejao-store/contracts';

export class AppError extends Error {
  readonly status: number;
  readonly code: string;
  readonly errors?: FieldError[];

  constructor(status: number, code: string, message: string, errors?: FieldError[]) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    this.errors = errors;
  }
}

export function unauthenticated(message = 'Authentication required'): AppError {
  return new AppError(401, 'UNAUTHENTICATED', message);
}

export function forbidden(message = 'You do not have permission to perform this action'): AppError {
  return new AppError(403, 'FORBIDDEN', message);
}

export function notFound(message = 'Resource not found'): AppError {
  return new AppError(404, 'NOT_FOUND', message);
}

export function conflict(message = 'The resource conflicts with the current state'): AppError {
  return new AppError(409, 'CONFLICT', message);
}

export function preconditionRequired(message = 'If-Match header is required'): AppError {
  return new AppError(428, 'PRECONDITION_REQUIRED', message);
}

export function preconditionFailed(message = 'Resource version does not match If-Match'): AppError {
  return new AppError(412, 'PRECONDITION_FAILED', message);
}
