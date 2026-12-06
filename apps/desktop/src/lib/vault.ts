import { invoke } from '@tauri-apps/api/core';

import { VaultError } from './errors';

let memoryToken: string | null = null;

/**
 * The production desktop runs inside Tauri and keeps the token in the OS vault.
 * Plain browser sessions (for UI development only) keep it in memory; never
 * localStorage.
 */
export function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

function toVaultError(error: unknown): VaultError {
  const detail = error instanceof Error ? error.message : String(error);
  return new VaultError(`Não foi possível acessar o cofre de credenciais do sistema. ${detail}`);
}

export async function saveSessionToken(token: string): Promise<void> {
  if (!isTauriRuntime()) {
    memoryToken = token;
    return;
  }

  try {
    await invoke('save_session_token', { token });
  } catch (error) {
    throw toVaultError(error);
  }
}

export async function loadSessionToken(): Promise<string | null> {
  if (!isTauriRuntime()) {
    return memoryToken;
  }

  try {
    return (await invoke<string | null>('load_session_token')) ?? null;
  } catch (error) {
    throw toVaultError(error);
  }
}

export async function clearSessionToken(): Promise<void> {
  memoryToken = null;

  if (!isTauriRuntime()) {
    return;
  }

  try {
    await invoke('clear_session_token');
  } catch (error) {
    throw toVaultError(error);
  }
}
