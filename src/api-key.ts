/**
 * Private endpoint-scoped API key vault (`0o700` dir, `0o600` atomic JSON file).
 *
 * Keys saved from the WebUI Connection Switchboard live strictly under the deployment's private
 * provider state directory (never in `config.json`). Unsaved `draft` connections stage their key
 * under an `options.oauthProfile` UUID directory under `<providersRoot>/.opencode-oauth/<profile>`
 * so testing connectivity, listing models, and saving the connection preserve the exact same secret
 * without copying or exposing it.
 */
import { copyFileSync, existsSync, lstatSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import type { LLMProviderEntry } from 'cortico/core/types.ts';
import { providersRoot } from 'cortico/paths.ts';
import { atomicWriteFileSync } from './http.ts';
import { OAUTH_PROFILE_PATTERN, optionsOf } from './options.ts';

export const STORED_KEY_SENTINEL = '__opencode_stored_api_key__';
export const VAULT_ROOT_DIR = '.opencode-oauth';
export const API_KEY_FILE = 'api-key.json';
export const OAUTH_TOKENS_FILE = 'tokens.json';

export interface StoredApiKeyInfo {
  configured: boolean;
  hint?: string;
  updatedAt?: string;
}

const knownVaultRoots = new Map<string, string>();

export function maskApiKeyHint(rawKey: string): string {
  const trimmed = rawKey.trim();
  if (!trimmed) return '';
  if (trimmed.length <= 8) return '•••';
  if (trimmed.length <= 14) return `${trimmed.slice(0, 3)}•••${trimmed.slice(-2)}`;
  return `${trimmed.slice(0, 6)}•••${trimmed.slice(-4)}`;
}

export function profileIdOf(entry: LLMProviderEntry): string {
  const profile = optionsOf(entry).oauthProfile;
  if (profile === undefined || profile === '') return '';
  if (typeof profile !== 'string' || !OAUTH_PROFILE_PATTERN.test(profile)) {
    throw new Error('Invalid OAuth profile identifier');
  }
  return profile;
}

function isDirectory(path: string): boolean {
  const info = lstatSync(path, { throwIfNoEntry: false });
  return Boolean(info?.isDirectory());
}

/**
 * Resolves the private credential directory for both OAuth tokens and panel-saved API keys.
 * When `options.oauthProfile` (UUID) is present, `<providersRoot>/.opencode-oauth/<uuid>` is shared
 * seamlessly between unsaved `draft` previews and the saved endpoint directory.
 */
export function resolveCredentialDir(stateDir: string, entry: LLMProviderEntry): string {
  const endpoint = resolve(stateDir);
  const root = dirname(endpoint);
  const profile = profileIdOf(entry);
  const name = basename(endpoint);

  if (profile) {
    knownVaultRoots.set(`profile:${profile}`, root);
    if (name.toLowerCase() !== 'draft') {
      knownVaultRoots.set(`endpoint:${name}`, root);
    }
    const profileDir = join(root, VAULT_ROOT_DIR, profile);
    const legacyDir = join(endpoint, VAULT_ROOT_DIR, 'default');
    const legacyProfileDir = join(endpoint, VAULT_ROOT_DIR, profile);
    for (const candidate of [legacyProfileDir, legacyDir]) {
      if (candidate === profileDir || !isDirectory(candidate)) continue;
      for (const fname of [OAUTH_TOKENS_FILE, API_KEY_FILE]) {
        const src = join(candidate, fname);
        const dst = join(profileDir, fname);
        if (existsSync(src) && !existsSync(dst)) {
          mkdirSync(profileDir, { recursive: true, mode: 0o700 });
          copyFileSync(src, dst);
        }
      }
    }
    return profileDir;
  }

  if (name.toLowerCase() !== 'draft') {
    knownVaultRoots.set(`endpoint:${name}`, root);
  }
  return join(endpoint, VAULT_ROOT_DIR, 'default');
}

export function resolveKnownCredentialDir(name: string, entry: LLMProviderEntry): string | undefined {
  let profile = '';
  try {
    profile = profileIdOf(entry);
  } catch {
    return undefined;
  }
  if (profile) {
    const root = knownVaultRoots.get(`profile:${profile}`)
      ?? knownVaultRoots.get(`endpoint:${name}`)
      ?? providersRoot();
    return join(resolve(root), VAULT_ROOT_DIR, profile);
  }
  if (!name || name.toLowerCase() === 'draft') return undefined;
  const root = knownVaultRoots.get(`endpoint:${name}`) ?? providersRoot();
  const endpoint = resolve(root, name);
  if (dirname(endpoint) !== resolve(root)) return undefined;
  return join(endpoint, VAULT_ROOT_DIR, 'default');
}

export class ApiKeyVault {
  constructor(public dir: string) {}

  private get file(): string {
    return join(this.dir, API_KEY_FILE);
  }

  read(): string | undefined {
    if (!existsSync(this.file)) return undefined;
    try {
      const raw = JSON.parse(readFileSync(this.file, 'utf8')) as { apiKey?: unknown } | null;
      const key = typeof raw?.apiKey === 'string' ? raw.apiKey.trim() : '';
      return key || undefined;
    } catch {
      return undefined;
    }
  }

  info(): StoredApiKeyInfo {
    if (!existsSync(this.file)) return { configured: false };
    try {
      const raw = JSON.parse(readFileSync(this.file, 'utf8')) as { apiKey?: unknown; updatedAt?: unknown } | null;
      const key = typeof raw?.apiKey === 'string' ? raw.apiKey.trim() : '';
      if (!key) return { configured: false };
      return {
        configured: true,
        hint: maskApiKeyHint(key),
        ...(typeof raw?.updatedAt === 'string' ? { updatedAt: raw.updatedAt } : {}),
      };
    } catch {
      return { configured: false };
    }
  }

  save(rawKey: string): StoredApiKeyInfo {
    const trimmed = rawKey.trim();
    if (!trimmed || trimmed.length > 4096 || /[\s\r\n\0]/.test(trimmed)) {
      throw new Error('API Key cannot be empty or contain whitespace');
    }
    const updatedAt = new Date().toISOString();
    atomicWriteFileSync(this.file, JSON.stringify({ apiKey: trimmed, updatedAt }, null, 2));
    return {
      configured: true,
      hint: maskApiKeyHint(trimmed),
      updatedAt,
    };
  }

  clear(): StoredApiKeyInfo {
    rmSync(this.file, { force: true });
    return { configured: false };
  }
}

export function endpointApiKey(stateDir: string, entry: LLMProviderEntry): ApiKeyVault {
  return new ApiKeyVault(resolveCredentialDir(stateDir, entry));
}

export function localApiKeyInfo(name: string, entry: LLMProviderEntry): StoredApiKeyInfo {
  const dir = resolveKnownCredentialDir(name, entry);
  if (!dir) return { configured: false };
  return new ApiKeyVault(dir).info();
}
