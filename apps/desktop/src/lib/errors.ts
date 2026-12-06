import { problemDetailsSchema, type ProblemDetails } from '@varejao-store/contracts/errors';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly problem: ProblemDetails | null;

  constructor(status: number, code: string, message: string, problem: ProblemDetails | null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.problem = problem;
  }
}

export class NetworkError extends Error {
  constructor(message = 'Não foi possível falar com a API. Verifique a conexão.') {
    super(message);
    this.name = 'NetworkError';
  }
}

export class VaultError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'VaultError';
  }
}

export async function readProblemDetails(response: Response): Promise<ProblemDetails | null> {
  const contentType = response.headers.get('content-type') ?? '';

  if (!contentType.includes('json')) {
    return null;
  }

  try {
    const body: unknown = await response.json();
    const parsed = problemDetailsSchema.safeParse(body);

    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function createApiError(response: Response, problem: ProblemDetails | null): ApiError {
  const message =
    problem?.detail ?? problem?.title ?? `A API respondeu com o status ${response.status}.`;

  return new ApiError(response.status, problem?.code ?? 'UNKNOWN_ERROR', message, problem);
}
