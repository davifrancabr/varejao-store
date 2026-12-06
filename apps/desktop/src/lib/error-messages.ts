import { ApiError, NetworkError, VaultError } from './errors';

const codeMessages: Record<string, string> = {
  UNAUTHENTICATED: 'Sua sessão expirou. Entre novamente.',
  FORBIDDEN: 'Seu perfil não tem permissão para esta ação.',
  NOT_FOUND: 'O registro não foi encontrado.',
  CONFLICT: 'A operação conflita com o estado atual. Atualize os dados e tente novamente.',
  VALIDATION_ERROR: 'Confira os campos informados e tente novamente.',
  RATE_LIMITED: 'Muitas tentativas. Aguarde um instante e tente novamente.',
  INTERNAL_ERROR: 'A API encontrou um erro inesperado. Tente novamente em instantes.'
};

export function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    const fieldErrors = error.problem?.errors?.map(item => item.message).filter(Boolean) ?? [];

    if (fieldErrors.length > 0) {
      return fieldErrors.join(' ');
    }

    return codeMessages[error.code] ?? error.problem?.detail ?? error.message;
  }

  if (error instanceof NetworkError || error instanceof VaultError) {
    return error.message;
  }

  if (error instanceof Error && error.message.length > 0) {
    return error.message;
  }

  return 'Ocorreu um erro inesperado. Tente novamente.';
}
