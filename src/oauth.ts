/**
 * OpenCode Console browser OAuth sign-in, multi-workspace (`x-org-id`) routing, automatic token
 * refresh, RFC 7009 revocation, and workspace introspection.
 *
 * Strictly follows OpenCode's official Console authentication contract
 * (`packages/core/src/plugin/provider/opencode.ts` & `packages/core/src/console-access.ts`):
 * - Browser OAuth sign-in uses `POST <console>/auth/device/code` with `{ client_id, supports_org_scope: true }`
 *   followed by `POST <console>/auth/device/token`, allowing multi-workspace accounts to pick their
 *   target workspace directly in OpenCode Console without localhost port-binding issues.
 * - OAuth workspace identity resolves via `GET <console>/api/user`, `GET <console>/api/orgs`, and
 *   `GET <console>/api/v2/config` (detecting `SsoRequired` and `opencode-go` entitlement), and sends
 *   `x-org-id: <orgId>` alongside `Authorization: Bearer <accessToken>` on Console/Inference requests.
 * - API keys (`oc_sk_...`, `sk-...`) introspect via `GET <console>/api/v2/me`.
 * - Tokens live strictly outside `config.json` (`0o700` dir, `0o600` atomic file) and are pinned to
 *   the Console origin that issued them so changing `baseUrl` never leaks an OpenCode token.
 */
import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import type { LLMProviderEntry } from 'cortico/core/types.ts';
import { consoleBaseUrlOf } from './address.ts';
import {
  OAUTH_TOKENS_FILE,
  profileIdOf,
  resolveCredentialDir,
  resolveKnownCredentialDir,
} from './api-key.ts';
import {
  atomicWriteFileSync,
  auxiliarySignal,
  parseJsonText,
  plainRemote,
  readLimitedText,
  sanitizeUpstreamText,
} from './http.ts';
import { identityHeaders } from './identity.ts';

export const DEFAULT_CONSOLE_BASE_URL = 'https://opencode.ai/console';
export const OAUTH_CLIENT_ID = 'cortico';
const OAUTH_MAX_BYTES = 64 * 1024;
const REFRESH_SKEW_MS = 2 * 60_000;
const MIN_POLL_MS = 50;
const MAX_POLL_MS = 60_000;

export interface ConsoleWorkspaceItem {
  id: string;
  name: string;
}

export interface ConsoleCredentialInfo {
  workspaceId: string;
  workspaceName: string;
  credentialKind: string;
  effectiveRole?: string;
  keyPrefix?: string;
  subjectName?: string;
  accountId?: string;
  workspaces?: ConsoleWorkspaceItem[];
  orgLocked?: boolean;
  goEntitled?: boolean;
  ssoUrl?: string;
  scopeCount?: number;
}

export interface OAuthTokens {
  origin: string;
  consoleBaseUrl: string;
  clientId: string;
  accessToken: string;
  refreshToken: string;
  expiresAtMs: number;
  orgId?: string;
  orgLocked?: boolean;
  accountId?: string;
  email?: string;
  workspaces?: ConsoleWorkspaceItem[];
  workspace?: ConsoleCredentialInfo;
  signedInAt: string;
}

export interface OAuthStatus {
  signedIn: boolean;
  pending: boolean;
  authorizeUrl?: string;
  userCode?: string;
  origin?: string;
  consoleBaseUrl?: string;
  orgId?: string;
  orgLocked?: boolean;
  email?: string;
  workspaces?: ConsoleWorkspaceItem[];
  workspace?: ConsoleCredentialInfo;
  expiresAtMs?: number;
  signedInAt?: string;
  error?: string;
  ssoUrl?: string;
  session?: string;
  draft: boolean;
}

class DiskTokenStore {
  constructor(
    public dir: string,
    public draft = false,
  ) {}

  private get file(): string {
    return join(this.dir, OAUTH_TOKENS_FILE);
  }

  read(): OAuthTokens | undefined {
    if (!existsSync(this.file)) return undefined;
    try {
      const raw = JSON.parse(readFileSync(this.file, 'utf8')) as Partial<OAuthTokens> & { resource?: unknown } | null;
      if (
        !raw
        || typeof raw.origin !== 'string'
        || typeof raw.consoleBaseUrl !== 'string'
        || typeof raw.clientId !== 'string'
        || typeof raw.accessToken !== 'string'
        || !raw.accessToken
        || typeof raw.refreshToken !== 'string'
        || !raw.refreshToken
        || typeof raw.expiresAtMs !== 'number'
        || !Number.isFinite(raw.expiresAtMs)
        || typeof raw.signedInAt !== 'string'
      ) {
        return undefined;
      }
      // Reject legacy MCP-only PKCE tokens (`resource: .../console/mcp`) that cannot call Console/Inference APIs.
      if (typeof raw.resource === 'string' && raw.resource.endsWith('/console/mcp')) {
        return undefined;
      }
      return raw as OAuthTokens;
    } catch {
      return undefined;
    }
  }

  write(tokens: OAuthTokens): void {
    atomicWriteFileSync(this.file, JSON.stringify(tokens, null, 2));
  }

  clear(): void {
    rmSync(this.file, { force: true });
  }
}

function originOf(rawUrl: string): string | null {
  try {
    const url = new URL(rawUrl);
    if ((url.protocol !== 'https:' && url.protocol !== 'http:') || url.username || url.password) return null;
    return url.origin;
  } catch {
    return null;
  }
}

export function originMatches(targetUrl: string, expectedOrigin: string): boolean {
  const actual = originOf(targetUrl);
  return actual !== null && actual === expectedOrigin;
}

function extractOAuthError(rawText: string, secrets: readonly (string | undefined)[] = []): string {
  try {
    const parsed = JSON.parse(rawText) as {
      error?: unknown;
      error_description?: unknown;
      message?: unknown;
    } | null;
    if (parsed && typeof parsed === 'object') {
      if (typeof parsed.error_description === 'string' && parsed.error_description.trim()) {
        return sanitizeUpstreamText(parsed.error_description, secrets, 200);
      }
      if (parsed.error && typeof parsed.error === 'object') {
        const nested = parsed.error as { code?: unknown; message?: unknown; hint?: unknown };
        const parts = [nested.code, nested.message, nested.hint].filter(
          (v): v is string => typeof v === 'string' && v.trim().length > 0,
        );
        if (parts.length) return sanitizeUpstreamText(parts.join(' — '), secrets, 200);
      }
      if (typeof parsed.error === 'string' && parsed.error.trim()) {
        return sanitizeUpstreamText(parsed.error, secrets, 200);
      }
      if (typeof parsed.message === 'string' && parsed.message.trim()) {
        return sanitizeUpstreamText(parsed.message, secrets, 200);
      }
    }
  } catch {
    /* non-JSON body */
  }
  return sanitizeUpstreamText(rawText, secrets, 200);
}

function buildSsoUrl(consoleBaseUrl: string, connectionId?: string): string {
  const base = consoleBaseUrl.replace(/\/+$/, '');
  const redirectTo = `${new URL(base).pathname.replace(/\/+$/, '')}/`;
  if (!connectionId) {
    return `${base}/login?next=${encodeURIComponent(redirectTo)}`;
  }
  return `${base}/auth/sso/${encodeURIComponent(connectionId)}/start?redirectTo=${encodeURIComponent(redirectTo)}`;
}

/**
 * Inspect an OpenCode Console API key (`oc_sk_...` / `sk-...`) via `GET <console>/api/v2/me`.
 */
export async function inspectConsoleCredential(
  consoleBaseUrl: string,
  bearerToken: string,
  request: typeof fetch = fetch,
  signal?: AbortSignal,
): Promise<ConsoleCredentialInfo> {
  if (plainRemote(consoleBaseUrl)) {
    throw new Error('Public Console URL must use HTTPS');
  }
  const url = `${consoleBaseUrl.replace(/\/+$/, '')}/api/v2/me`;
  const response = await request(url, {
    method: 'GET',
    redirect: 'error',
    signal: auxiliarySignal(signal),
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${bearerToken}`,
      ...identityHeaders(''),
    },
  });
  const text = await readLimitedText(response, OAUTH_MAX_BYTES, 'OpenCode Console /api/v2/me');
  if (!response.ok) {
    const detail = extractOAuthError(text, [bearerToken]);
    throw new Error(`OpenCode Console /api/v2/me: HTTP ${response.status}${detail ? ` — ${detail}` : ''}`);
  }
  const body = parseJsonText(text, 'OpenCode Console /api/v2/me') as {
    workspace?: { id?: unknown; name?: unknown };
    credential?: {
      kind?: unknown;
      key_prefix?: unknown;
      service_account?: { name?: unknown };
      member?: { name?: unknown; email?: unknown };
    };
    effective_role?: unknown;
    scopes?: unknown;
  } | null;
  const workspaceId = typeof body?.workspace?.id === 'string' ? body.workspace.id : '';
  const workspaceName = typeof body?.workspace?.name === 'string' ? body.workspace.name : '';
  if (!workspaceId && !workspaceName) {
    throw new Error('OpenCode Console /api/v2/me: workspace metadata missing');
  }
  const credentialKind = typeof body?.credential?.kind === 'string' ? body.credential.kind : 'personal_key';
  const subjectName = typeof body?.credential?.service_account?.name === 'string'
    ? body.credential.service_account.name
    : typeof body?.credential?.member?.name === 'string'
      ? body.credential.member.name
      : typeof body?.credential?.member?.email === 'string'
        ? body.credential.member.email
        : undefined;
  return {
    workspaceId,
    workspaceName: workspaceName || workspaceId,
    credentialKind,
    ...(typeof body?.effective_role === 'string' ? { effectiveRole: body.effective_role } : {}),
    ...(typeof body?.credential?.key_prefix === 'string' ? { keyPrefix: body.credential.key_prefix } : {}),
    ...(subjectName ? { subjectName } : {}),
    ...(Array.isArray(body?.scopes) ? { scopeCount: body.scopes.length } : {}),
  };
}

export interface OAuthIdentitySnapshot {
  accountId: string;
  email: string;
  orgId?: string;
  orgName?: string;
  orgLocked: boolean;
  workspaces: ConsoleWorkspaceItem[];
  goEntitled?: boolean;
  ssoUrl?: string;
  workspace: ConsoleCredentialInfo;
}

/**
 * Resolve an OpenCode OAuth access token's user, workspace list, selected workspace (`org_id`),
 * and optional SSO / Go entitlement status via OpenCode's official Console OAuth endpoints:
 * `GET <console>/api/user`, `GET <console>/api/orgs`, and `GET <console>/api/v2/config`.
 */
export async function inspectOAuthSession(
  consoleBaseUrl: string,
  accessToken: string,
  preferredOrgId: string | null | undefined,
  orgLocked: boolean,
  request: typeof fetch = fetch,
  signal?: AbortSignal,
): Promise<OAuthIdentitySnapshot> {
  const base = consoleBaseUrl.replace(/\/+$/, '');
  if (plainRemote(base)) {
    throw new Error('Public Console URL must use HTTPS');
  }
  const authHeaders = {
    Accept: 'application/json',
    Authorization: `Bearer ${accessToken}`,
    ...identityHeaders(''),
  };
  const [userRes, orgsRes] = await Promise.all([
    request(`${base}/api/user`, {
      method: 'GET',
      redirect: 'error',
      signal: auxiliarySignal(signal),
      headers: authHeaders,
    }),
    request(`${base}/api/orgs`, {
      method: 'GET',
      redirect: 'error',
      signal: auxiliarySignal(signal),
      headers: authHeaders,
    }),
  ]);

  const [userText, orgsText] = await Promise.all([
    readLimitedText(userRes, OAUTH_MAX_BYTES, 'OpenCode Console /api/user'),
    readLimitedText(orgsRes, OAUTH_MAX_BYTES, 'OpenCode Console /api/orgs'),
  ]);

  if (!userRes.ok) {
    const detail = extractOAuthError(userText, [accessToken]);
    throw new Error(`OpenCode Console /api/user: HTTP ${userRes.status}${detail ? ` — ${detail}` : ''}`);
  }
  if (!orgsRes.ok) {
    const detail = extractOAuthError(orgsText, [accessToken]);
    throw new Error(`OpenCode Console /api/orgs: HTTP ${orgsRes.status}${detail ? ` — ${detail}` : ''}`);
  }

  const rawUser = parseJsonText(userText, 'OpenCode Console /api/user') as { id?: unknown; email?: unknown } | null;
  const rawOrgs = parseJsonText(orgsText, 'OpenCode Console /api/orgs');
  const accountId = typeof rawUser?.id === 'string' ? rawUser.id.trim() : '';
  const email = typeof rawUser?.email === 'string' ? rawUser.email.trim() : '';
  if (!accountId && !email) {
    throw new Error('OpenCode Console /api/user: missing user identity');
  }
  if (!Array.isArray(rawOrgs)) {
    throw new Error('OpenCode Console /api/orgs: expected workspace array');
  }

  const workspaces: ConsoleWorkspaceItem[] = rawOrgs
    .flatMap((item) => {
      if (!item || typeof item !== 'object') return [];
      const row = item as { id?: unknown; name?: unknown };
      const id = typeof row.id === 'string' ? row.id.trim() : '';
      const name = typeof row.name === 'string' ? row.name.trim() : '';
      return id ? [{ id, name: name || id }] : [];
    })
    .sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));

  let chosen: ConsoleWorkspaceItem | undefined;
  if (preferredOrgId) {
    chosen = workspaces.find((w) => w.id === preferredOrgId);
    if (!chosen) {
      throw new Error(`OpenCode workspace ${preferredOrgId} was not found in your account`);
    }
  } else {
    chosen = workspaces[0];
  }

  let goEntitled: boolean | undefined;
  let ssoUrl: string | undefined;
  try {
    const cfgRes = await request(`${base}/api/v2/config`, {
      method: 'GET',
      redirect: 'error',
      signal: auxiliarySignal(signal),
      headers: {
        ...authHeaders,
        ...(chosen?.id ? { 'x-org-id': chosen.id } : {}),
      },
    });
    const cfgText = await readLimitedText(cfgRes, OAUTH_MAX_BYTES, 'OpenCode Console /api/v2/config');
    if (cfgRes.status === 401) {
      const parsed = JSON.parse(cfgText) as { _tag?: unknown } | null;
      if (parsed?._tag === 'Unauthorized') {
        throw new Error('OpenCode Console session expired or was revoked; sign in again.');
      }
    } else if (cfgRes.status === 403) {
      const parsed = JSON.parse(cfgText) as { _tag?: unknown; connectionId?: unknown } | null;
      if (parsed?._tag === 'SsoRequired') {
        ssoUrl = buildSsoUrl(base, typeof parsed.connectionId === 'string' ? parsed.connectionId : undefined);
      }
    } else if (cfgRes.ok) {
      const parsed = parseJsonText(cfgText, 'OpenCode Console /api/v2/config') as {
        providers?: Record<string, unknown>;
      } | null;
      if (parsed?.providers && typeof parsed.providers === 'object') {
        goEntitled = Object.hasOwn(parsed.providers, 'opencode-go');
      }
    }
  } catch (error) {
    if (error instanceof Error && /expired or was revoked/i.test(error.message)) {
      throw error;
    }
    /* `/api/v2/config` is optional enrichment; `/api/user` + `/api/orgs` already succeeded. */
  }

  const workspace: ConsoleCredentialInfo = {
    workspaceId: chosen?.id ?? '',
    workspaceName: chosen?.name ?? (email || accountId),
    credentialKind: 'oauth',
    ...(email ? { subjectName: email } : {}),
    ...(accountId ? { accountId } : {}),
    ...(workspaces.length > 0 ? { workspaces } : {}),
    orgLocked,
    ...(goEntitled !== undefined ? { goEntitled } : {}),
    ...(ssoUrl ? { ssoUrl } : {}),
  };

  return {
    accountId,
    email,
    ...(chosen ? { orgId: chosen.id, orgName: chosen.name } : {}),
    orgLocked,
    workspaces,
    ...(goEntitled !== undefined ? { goEntitled } : {}),
    ...(ssoUrl ? { ssoUrl } : {}),
    workspace,
  };
}

interface PendingDeviceLogin {
  epoch: number;
  consoleBaseUrl: string;
  origin: string;
  clientId: string;
  deviceCode: string;
  userCode: string;
  authorizeUrl: string;
  expiresAtMs: number;
  intervalMs: number;
  abort: AbortController;
}

const DEVICE_ERROR_MESSAGES: Record<string, string> = {
  access_denied: 'OpenCode Console sign-in was denied in the browser.',
  expired_token: 'OpenCode Console sign-in code expired; start sign-in again.',
};

export class OpenCodeOAuth {
  private tokens?: OAuthTokens;
  private pending?: PendingDeviceLogin;
  private pollTimer?: ReturnType<typeof setTimeout>;
  private refreshing?: Promise<string | undefined>;
  private epoch = 0;
  private lastError?: string;
  private lastSsoUrl?: string;
  private session = randomUUID();
  private revoking = false;

  constructor(
    public store: DiskTokenStore,
    private readonly request: typeof fetch = fetch,
    public draftProfile?: string,
  ) {
    this.tokens = this.store.read();
  }

  private syncFromStore(): void {
    const onDisk = this.store.read();
    if (onDisk) {
      this.tokens = onDisk;
    } else if (!this.pending) {
      this.tokens = undefined;
    }
  }

  status(): OAuthStatus {
    this.syncFromStore();
    const ssoUrl = this.lastSsoUrl ?? this.tokens?.workspace?.ssoUrl;
    return {
      signedIn: Boolean(this.tokens?.refreshToken && this.tokens?.accessToken),
      pending: Boolean(this.pending),
      ...(this.pending
        ? { authorizeUrl: this.pending.authorizeUrl, userCode: this.pending.userCode }
        : {}),
      ...(this.tokens
        ? {
            origin: this.tokens.origin,
            consoleBaseUrl: this.tokens.consoleBaseUrl,
            ...(this.tokens.orgId ? { orgId: this.tokens.orgId } : {}),
            ...(this.tokens.orgLocked !== undefined ? { orgLocked: this.tokens.orgLocked } : {}),
            ...(this.tokens.email ? { email: this.tokens.email } : {}),
            ...(this.tokens.workspaces ? { workspaces: this.tokens.workspaces } : {}),
            ...(this.tokens.workspace ? { workspace: this.tokens.workspace } : {}),
            expiresAtMs: this.tokens.expiresAtMs,
            signedInAt: this.tokens.signedInAt,
            session: this.session,
          }
        : {}),
      ...(this.lastError ? { error: this.lastError } : {}),
      ...(ssoUrl ? { ssoUrl } : {}),
      draft: this.store.draft,
    };
  }

  stopPending(): void {
    this.epoch += 1;
    if (this.pollTimer) clearTimeout(this.pollTimer);
    this.pollTimer = undefined;
    this.pending?.abort.abort();
    this.pending = undefined;
  }

  cancelLogin(): OAuthStatus {
    this.stopPending();
    this.lastError = undefined;
    return this.status();
  }

  logout(): OAuthStatus {
    if (this.revoking) throw new Error('Token revocation is in progress');
    this.stopPending();
    this.tokens = undefined;
    this.refreshing = undefined;
    this.lastError = undefined;
    this.lastSsoUrl = undefined;
    this.session = randomUUID();
    this.store.clear();
    return this.status();
  }

  async revoke(expectedSession?: string): Promise<OAuthStatus> {
    this.syncFromStore();
    if (!this.tokens || this.revoking) throw new Error('OAuth sign-in state changed; refresh and retry');
    if (expectedSession && expectedSession !== this.session) {
      throw new Error('OAuth sign-in state changed; refresh and retry');
    }
    const snapshot = this.tokens;
    this.revoking = true;
    this.stopPending();
    this.refreshing = undefined;
    try {
      const response = await this.request(`${snapshot.consoleBaseUrl}/auth/oauth/revoke`, {
        method: 'POST',
        redirect: 'error',
        signal: auxiliarySignal(),
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/x-www-form-urlencoded',
          ...identityHeaders(''),
        },
        body: new URLSearchParams({
          token: snapshot.refreshToken,
          token_type_hint: 'refresh_token',
          client_id: snapshot.clientId,
        }).toString(),
      });
      if (!response.ok) {
        const text = await readLimitedText(response, OAUTH_MAX_BYTES, 'OpenCode OAuth revoke');
        const detail = extractOAuthError(text, [snapshot.refreshToken, snapshot.accessToken]);
        throw new Error(`OpenCode OAuth revoke: HTTP ${response.status}${detail ? ` — ${detail}` : ''}`);
      }
      await response.body?.cancel().catch(() => {});
    } finally {
      this.revoking = false;
    }
    return this.logout();
  }

  async startLogin(
    baseUrl: string,
    opts?: { forceNew?: boolean },
  ): Promise<{ url: string; userCode: string }> {
    if (this.revoking) throw new Error('Token revocation is in progress');
    const consoleBaseUrl = (consoleBaseUrlOf(baseUrl) ?? DEFAULT_CONSOLE_BASE_URL).replace(/\/+$/, '');
    if (plainRemote(consoleBaseUrl)) {
      throw new Error('Public OpenCode Console URL must use HTTPS');
    }
    const origin = originOf(consoleBaseUrl);
    if (!origin) throw new Error('Invalid OpenCode Console URL');
    if (!opts?.forceNew && this.pending && this.pending.consoleBaseUrl === consoleBaseUrl && Date.now() < this.pending.expiresAtMs) {
      return { url: this.pending.authorizeUrl, userCode: this.pending.userCode };
    }

    this.stopPending();
    this.lastError = undefined;
    this.lastSsoUrl = undefined;
    const epoch = this.epoch;

    const response = await this.request(`${consoleBaseUrl}/auth/device/code`, {
      method: 'POST',
      redirect: 'error',
      signal: auxiliarySignal(),
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        ...identityHeaders(''),
      },
      body: JSON.stringify({
        client_id: OAUTH_CLIENT_ID,
        supports_org_scope: true,
      }),
    });
    const text = await readLimitedText(response, OAUTH_MAX_BYTES, 'OpenCode Console /auth/device/code');
    if (!response.ok) {
      const detail = extractOAuthError(text);
      throw new Error(`OpenCode Console /auth/device/code: HTTP ${response.status}${detail ? ` — ${detail}` : ''}`);
    }
    if (epoch !== this.epoch) {
      throw new Error('OpenCode OAuth login was cancelled');
    }

    const payload = parseJsonText(text, 'OpenCode Console /auth/device/code') as {
      device_code?: unknown;
      user_code?: unknown;
      verification_uri?: unknown;
      verification_uri_complete?: unknown;
      expires_in?: unknown;
      interval?: unknown;
    } | null;

    const deviceCode = typeof payload?.device_code === 'string' ? payload.device_code.trim() : '';
    const userCode = typeof payload?.user_code === 'string' ? payload.user_code.trim() : '';
    const rawLink = typeof payload?.verification_uri_complete === 'string' && payload.verification_uri_complete.trim()
      ? payload.verification_uri_complete.trim()
      : typeof payload?.verification_uri === 'string'
        ? payload.verification_uri.trim()
        : '';
    const expiresInSec = typeof payload?.expires_in === 'number' && Number.isFinite(payload.expires_in) && payload.expires_in > 0
      ? payload.expires_in
      : 600;
    const intervalSec = typeof payload?.interval === 'number' && Number.isFinite(payload.interval) && payload.interval >= 0
      ? payload.interval
      : 5;

    if (!deviceCode || !userCode || !rawLink) {
      throw new Error('OpenCode Console returned an invalid device authorization response');
    }
    const verifyUrl = URL.parse(rawLink, `${consoleBaseUrl}/`);
    const baseVerifyUrl = typeof payload?.verification_uri === 'string'
      ? URL.parse(payload.verification_uri, `${consoleBaseUrl}/`)
      : verifyUrl;
    if (
      !verifyUrl
      || verifyUrl.origin !== origin
      || verifyUrl.username
      || verifyUrl.password
      || (baseVerifyUrl && baseVerifyUrl.origin !== origin)
    ) {
      throw new Error('OpenCode Console returned a verification URL outside the Console origin');
    }

    const intervalMs = Math.min(Math.max(Math.ceil(intervalSec * 1000), MIN_POLL_MS), MAX_POLL_MS);
    const pending: PendingDeviceLogin = {
      epoch,
      consoleBaseUrl,
      origin,
      clientId: OAUTH_CLIENT_ID,
      deviceCode,
      userCode,
      authorizeUrl: verifyUrl.href,
      expiresAtMs: Date.now() + Math.floor(expiresInSec * 1000),
      intervalMs,
      abort: new AbortController(),
    };
    this.pending = pending;
    this.scheduleDevicePoll(pending, pending.intervalMs);

    return { url: verifyUrl.href, userCode };
  }

  private scheduleDevicePoll(pending: PendingDeviceLogin, waitMs: number): void {
    if (this.epoch !== pending.epoch) return;
    const remaining = pending.expiresAtMs - Date.now();
    if (remaining <= 0) {
      this.stopPending();
      this.lastError = DEVICE_ERROR_MESSAGES.expired_token;
      return;
    }
    this.pollTimer = setTimeout(() => {
      this.pollTimer = undefined;
      void this.pollDeviceOnce(pending);
    }, Math.min(waitMs, remaining));
    this.pollTimer.unref?.();
  }

  private async pollDeviceOnce(pending: PendingDeviceLogin): Promise<void> {
    if (this.epoch !== pending.epoch) return;
    if (Date.now() >= pending.expiresAtMs) {
      this.stopPending();
      this.lastError = DEVICE_ERROR_MESSAGES.expired_token;
      return;
    }
    try {
      const response = await this.request(`${pending.consoleBaseUrl}/auth/device/token`, {
        method: 'POST',
        redirect: 'error',
        signal: auxiliarySignal(pending.abort.signal),
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          ...identityHeaders(''),
        },
        body: JSON.stringify({
          client_id: pending.clientId,
          grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
          device_code: pending.deviceCode,
        }),
      });
      const text = await readLimitedText(response, OAUTH_MAX_BYTES, 'OpenCode Console /auth/device/token');
      if (this.epoch !== pending.epoch) return;

      interface DeviceTokenPayload {
        access_token?: unknown;
        refresh_token?: unknown;
        expires_in?: unknown;
        org_id?: unknown;
        error?: unknown;
      }
      let data: DeviceTokenPayload | null = null;
      try {
        data = parseJsonText(text, 'OpenCode Console /auth/device/token') as DeviceTokenPayload | null;
      } catch (parseErr) {
        if (!response.ok) {
          throw new Error(
            `OpenCode Console /auth/device/token: HTTP ${response.status} — ${sanitizeUpstreamText(text, [pending.deviceCode], 180)}`,
          );
        }
        throw parseErr;
      }

      const errCode = typeof data?.error === 'string' ? data.error.trim() : '';
      if (errCode === 'authorization_pending') {
        this.scheduleDevicePoll(pending, pending.intervalMs);
        return;
      }
      if (errCode === 'slow_down') {
        pending.intervalMs = Math.min(pending.intervalMs + 5000, MAX_POLL_MS);
        this.scheduleDevicePoll(pending, pending.intervalMs);
        return;
      }
      if (errCode) {
        const message = DEVICE_ERROR_MESSAGES[errCode]
          ?? `OpenCode Console refused sign-in (${sanitizeUpstreamText(errCode, [], 80)})`;
        this.stopPending();
        this.lastError = message;
        return;
      }
      if (!response.ok) {
        const detail = extractOAuthError(text, [pending.deviceCode]);
        throw new Error(`OpenCode Console /auth/device/token: HTTP ${response.status}${detail ? ` — ${detail}` : ''}`);
      }

      const accessToken = typeof data?.access_token === 'string' ? data.access_token.trim() : '';
      const refreshToken = typeof data?.refresh_token === 'string' ? data.refresh_token.trim() : '';
      const expiresInSec = typeof data?.expires_in === 'number' && Number.isFinite(data.expires_in) && data.expires_in > 0
        ? data.expires_in
        : 3600;
      const rawOrgId = typeof data?.org_id === 'string' && data.org_id.trim() ? data.org_id.trim() : undefined;
      const orgLocked = rawOrgId !== undefined;

      if (!accessToken || !refreshToken) {
        throw new Error('OpenCode Console returned incomplete OAuth credentials');
      }

      let snapshot: OAuthIdentitySnapshot | undefined;
      try {
        snapshot = await inspectOAuthSession(
          pending.consoleBaseUrl,
          accessToken,
          rawOrgId,
          orgLocked,
          this.request,
          pending.abort.signal,
        );
      } catch (inspectError) {
        // Fail closed when Console named an explicit org_id that could not be verified as belonging to user,
        // while tolerating temporary 5xx outages on `/api/user` or `/api/orgs` by keeping `rawOrgId`.
        if (inspectError instanceof Error && /was not found in your account|expired or was revoked/i.test(inspectError.message)) {
          throw inspectError;
        }
      }
      if (this.epoch !== pending.epoch) return;

      const resolvedOrgId = snapshot?.orgId ?? rawOrgId;
      const nextTokens: OAuthTokens = {
        origin: pending.origin,
        consoleBaseUrl: pending.consoleBaseUrl,
        clientId: pending.clientId,
        accessToken,
        refreshToken,
        expiresAtMs: Date.now() + Math.floor(expiresInSec * 1000),
        ...(resolvedOrgId ? { orgId: resolvedOrgId } : {}),
        orgLocked,
        ...(snapshot?.accountId ? { accountId: snapshot.accountId } : {}),
        ...(snapshot?.email ? { email: snapshot.email } : {}),
        ...(snapshot?.workspaces?.length ? { workspaces: snapshot.workspaces } : {}),
        ...(snapshot?.workspace
          ? { workspace: snapshot.workspace }
          : resolvedOrgId
            ? {
                workspace: {
                  workspaceId: resolvedOrgId,
                  workspaceName: resolvedOrgId,
                  credentialKind: 'oauth',
                  orgLocked,
                },
              }
            : {}),
        signedInAt: new Date().toISOString(),
      };

      this.store.write(nextTokens);
      this.tokens = nextTokens;
      this.lastError = snapshot?.ssoUrl
        ? `Sign in with SSO in your browser to access ${snapshot.orgName ?? 'this OpenCode workspace'}.`
        : undefined;
      this.lastSsoUrl = snapshot?.ssoUrl;
      this.session = randomUUID();
      this.stopPending();
    } catch (error) {
      if (this.epoch !== pending.epoch || pending.abort.signal.aborted) return;
      this.stopPending();
      this.lastError = error instanceof Error ? error.message : String(error);
    }
  }

  private async refreshNow(): Promise<string | undefined> {
    this.syncFromStore();
    const current = this.tokens;
    if (!current) return undefined;
    const epoch = this.epoch;
    try {
      const response = await this.request(`${current.consoleBaseUrl}/auth/device/token`, {
        method: 'POST',
        redirect: 'error',
        signal: auxiliarySignal(),
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          ...identityHeaders(''),
        },
        body: JSON.stringify({
          grant_type: 'refresh_token',
          refresh_token: current.refreshToken,
          client_id: current.clientId,
        }),
      });
      const text = await readLimitedText(response, OAUTH_MAX_BYTES, 'OpenCode OAuth refresh');
      if (!response.ok) {
        let oauthError: string | undefined;
        try {
          const parsed = JSON.parse(text) as { error?: unknown } | null;
          if (typeof parsed?.error === 'string') oauthError = parsed.error;
        } catch {
          /* non-JSON */
        }
        const detail = extractOAuthError(text, [current.refreshToken, current.accessToken]);
        const err = new Error(`OpenCode OAuth refresh: HTTP ${response.status}${detail ? ` — ${detail}` : ''}`) as Error & {
          status?: number;
          oauthError?: string;
        };
        err.status = response.status;
        err.oauthError = oauthError;
        throw err;
      }

      const data = parseJsonText(text, 'OpenCode OAuth refresh') as {
        access_token?: unknown;
        refresh_token?: unknown;
        expires_in?: unknown;
        org_id?: unknown;
      } | null;
      const accessToken = typeof data?.access_token === 'string' ? data.access_token.trim() : '';
      const refreshToken = typeof data?.refresh_token === 'string' && data.refresh_token.trim()
        ? data.refresh_token.trim()
        : current.refreshToken;
      const expiresInSec = typeof data?.expires_in === 'number' && Number.isFinite(data.expires_in) && data.expires_in > 0
        ? data.expires_in
        : 3600;
      if (!accessToken || !refreshToken) {
        throw new Error('OpenCode OAuth refresh: missing access_token or refresh_token');
      }
      if (epoch !== this.epoch || !this.tokens) return this.tokens?.accessToken;

      const nextOrgId = typeof data?.org_id === 'string' && data.org_id.trim()
        ? data.org_id.trim()
        : this.tokens.orgId;
      const matchedWs = nextOrgId ? this.tokens.workspaces?.find((w) => w.id === nextOrgId) : undefined;
      const updated: OAuthTokens = {
        ...this.tokens,
        accessToken,
        refreshToken,
        expiresAtMs: Date.now() + Math.floor(expiresInSec * 1000),
        ...(nextOrgId ? { orgId: nextOrgId } : {}),
        ...(this.tokens.workspace && nextOrgId && nextOrgId !== this.tokens.workspace.workspaceId
          ? {
              workspace: {
                ...this.tokens.workspace,
                workspaceId: nextOrgId,
                workspaceName: matchedWs?.name ?? nextOrgId,
              },
            }
          : {}),
      };
      this.store.write(updated);
      this.tokens = updated;
      this.lastError = undefined;
      return updated.accessToken;
    } catch (error) {
      const status = (error as { status?: number })?.status;
      const code = (error as { oauthError?: string })?.oauthError;
      if (code === 'invalid_grant' || status === 401) {
        this.tokens = undefined;
        this.store.clear();
        this.lastError = 'OpenCode OAuth session expired or was revoked; sign in again.';
      } else {
        this.lastError = error instanceof Error ? error.message : String(error);
      }
      throw error;
    }
  }

  currentTokenFor(targetBaseUrl: string): string | undefined {
    this.syncFromStore();
    if (!this.tokens || !originMatches(targetBaseUrl, this.tokens.origin)) return undefined;
    return this.tokens.accessToken;
  }

  orgIdFor(targetBaseUrl: string): string | undefined {
    this.syncFromStore();
    if (!this.tokens || !originMatches(targetBaseUrl, this.tokens.origin)) return undefined;
    return this.tokens.orgId;
  }

  extraHeadersFor(targetBaseUrl: string): Record<string, string> | undefined {
    const orgId = this.orgIdFor(targetBaseUrl);
    return orgId ? { 'x-org-id': orgId } : undefined;
  }

  async tokenFor(targetBaseUrl: string): Promise<string | undefined> {
    this.syncFromStore();
    if (!this.tokens || !originMatches(targetBaseUrl, this.tokens.origin)) return undefined;
    if (Date.now() < this.tokens.expiresAtMs - REFRESH_SKEW_MS) {
      return this.tokens.accessToken;
    }
    this.refreshing ??= this.refreshNow().finally(() => {
      this.refreshing = undefined;
    });
    return this.refreshing;
  }

  async refreshOnAuthError(targetBaseUrl: string, attemptedToken: string): Promise<string | undefined> {
    this.syncFromStore();
    if (!this.tokens || !originMatches(targetBaseUrl, this.tokens.origin)) return undefined;
    if (this.tokens.accessToken !== attemptedToken) {
      return this.tokens.accessToken;
    }
    this.refreshing ??= this.refreshNow().finally(() => {
      this.refreshing = undefined;
    });
    try {
      return await this.refreshing;
    } catch {
      return undefined;
    }
  }

  async refreshWorkspace(): Promise<OAuthStatus> {
    this.syncFromStore();
    if (!this.tokens) throw new Error('Not signed in with OpenCode OAuth');
    const token = await this.tokenFor(this.tokens.consoleBaseUrl);
    if (!token || !this.tokens) throw new Error('Not signed in with OpenCode OAuth');
    const snapshot = await inspectOAuthSession(
      this.tokens.consoleBaseUrl,
      token,
      this.tokens.orgId,
      Boolean(this.tokens.orgLocked),
      this.request,
    );
    this.tokens = {
      ...this.tokens,
      ...(snapshot.orgId ? { orgId: snapshot.orgId } : {}),
      ...(snapshot.accountId ? { accountId: snapshot.accountId } : {}),
      ...(snapshot.email ? { email: snapshot.email } : {}),
      workspaces: snapshot.workspaces,
      workspace: snapshot.workspace,
    };
    this.lastSsoUrl = snapshot.ssoUrl;
    this.lastError = snapshot.ssoUrl
      ? `Sign in with SSO in your browser to access ${snapshot.orgName ?? 'this OpenCode workspace'}.`
      : undefined;
    this.store.write(this.tokens);
    return this.status();
  }

  async selectWorkspace(workspaceId: string): Promise<OAuthStatus> {
    this.syncFromStore();
    if (!this.tokens) throw new Error('Not signed in with OpenCode OAuth');
    const targetId = workspaceId.trim();
    if (!targetId) throw new Error('Workspace ID is required');
    if (this.tokens.orgLocked && this.tokens.orgId && this.tokens.orgId !== targetId) {
      throw new Error('This token is scoped to a single workspace; click Switch Workspace to authorize another workspace in the browser.');
    }
    const token = await this.tokenFor(this.tokens.consoleBaseUrl);
    if (!token || !this.tokens) throw new Error('Not signed in with OpenCode OAuth');
    const snapshot = await inspectOAuthSession(
      this.tokens.consoleBaseUrl,
      token,
      targetId,
      Boolean(this.tokens.orgLocked),
      this.request,
    );
    this.tokens = {
      ...this.tokens,
      orgId: snapshot.orgId ?? targetId,
      workspaces: snapshot.workspaces,
      workspace: snapshot.workspace,
    };
    this.lastSsoUrl = snapshot.ssoUrl;
    this.lastError = snapshot.ssoUrl
      ? `Sign in with SSO in your browser to access ${snapshot.orgName ?? 'this OpenCode workspace'}.`
      : undefined;
    this.store.write(this.tokens);
    return this.status();
  }
}

const oauthControllers = new Map<string, OpenCodeOAuth>();

export function endpointOAuth(stateDir: string, entry: LLMProviderEntry, request?: typeof fetch): OpenCodeOAuth {
  const endpoint = resolve(stateDir);
  const isDraftEndpoint = basename(endpoint).toLowerCase() === 'draft';
  let effectiveEntry = entry;
  let draftProfile: string | undefined;
  if (isDraftEndpoint && !profileIdOf(entry)) {
    draftProfile = randomUUID();
    effectiveEntry = { ...entry, options: { ...entry.options, oauthProfile: draftProfile } };
  } else if (isDraftEndpoint) {
    draftProfile = profileIdOf(entry);
  }
  const dir = resolveCredentialDir(endpoint, effectiveEntry);
  const key = resolve(dir);
  const existing = oauthControllers.get(key);
  if (existing) {
    existing.store.dir = dir;
    existing.store.draft = isDraftEndpoint;
    if (isDraftEndpoint && draftProfile) existing.draftProfile = draftProfile;
    else if (!isDraftEndpoint) existing.draftProfile = undefined;
    return existing;
  }
  const store = new DiskTokenStore(dir, isDraftEndpoint);
  const controller = new OpenCodeOAuth(store, request, draftProfile);
  oauthControllers.set(key, controller);
  return controller;
}

export function localOAuthStatus(name: string, entry: LLMProviderEntry): OAuthStatus | undefined {
  const dir = resolveKnownCredentialDir(name, entry);
  if (!dir) return undefined;
  const key = resolve(dir);
  const existing = oauthControllers.get(key);
  if (existing) return existing.status();
  const store = new DiskTokenStore(dir, false);
  const tokens = store.read();
  if (!tokens) return { signedIn: false, pending: false, draft: false };
  return new OpenCodeOAuth(store).status();
}
