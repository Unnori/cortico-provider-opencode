/**
 * The live model list, and what the model catalogue states about each entry.
 *
 * Gateway declarations supply exact input MIME types, context limits and prices. Missing facts can
 * be supplemented from the account's models.dev section. Matched facts are cached for a day under
 * the endpoint directory; every explicit model-list read refreshes gateway declarations.
 *
 * Three-tier resilience:
 * 1. Live gateway query with in-flight deduplication, 20s timeout, redirect rejection and byte caps;
 * 2. Atomic 24h disk cache (0o700/0o600) + 5m backoff on models.dev failures + mtime-guarded reloads;
 * 3. Graceful degradation to the last valid cache or bundled gateway snapshot on 5xx / network loss
 *    (never swallowing 4xx auth refusals, redirects, timeouts, oversize bodies or invalid JSON).
 */
import { readFileSync, statSync } from 'node:fs';
import type { ListedModel } from 'cortico/providers/base.ts';
import { modelListUrl, parseCustomConnection, parseGateway } from './address.ts';
import { identityHeaders } from './identity.ts';
import { atomicWriteFileSync, auxiliarySignal, parseJsonText, readLimitedText } from './http.ts';
import type { Billing } from './pricing.ts';

import snapshot from './models-snapshot.json' with { type: 'json' };
import { factsOf, type ModelFacts } from './model-metadata.ts';
export type { ModelFacts } from './model-metadata.ts';

export interface CatalogOptions {
  baseUrl: string;
  billing: Billing;
  /** Where the matched subset is cached, inside the endpoint directory. */
  cacheFile: string;
  /**
   * The key for the list request. The gateway filters this listing by account: without a key it
   * answers with the whole catalog, which offers models the account cannot call.
   */
  apiKey?: () => string | undefined | Promise<string | undefined>;
  /** Extra workspace/auth headers (such as `x-org-id` on multi-workspace OAuth sessions). */
  extraHeaders?: () => Record<string, string> | undefined | Promise<Record<string, string> | undefined>;
}

export interface Catalog {
  listModels(): Promise<ListedModel[]>;
  /** Answers from what is already known; the editor calls this after a list has been fetched. */
  contextWindow(model: string): number | undefined;
  facts(model: string): ModelFacts | undefined;
  /** ISO timestamp when live catalog facts were last fetched, or null when using bundled snapshot only. */
  fetchedAt?(): string | null;
  /** Release per-instance tracking state when the provider stops. */
  stop?(): void;
}

const CATALOG_URL = 'https://models.dev/api.json';
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const FACTS_BACKOFF_MS = 5 * 60 * 1000;
const MAX_BYTES = 32 * 1024 * 1024;
const MODEL_LIST_MAX_BYTES = 2 * 1024 * 1024;
const MAX_CACHE_ENTRIES = 64;

class GatewayHttpError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
    this.name = 'GatewayHttpError';
  }
}

export function modelsUrl(baseUrl: string, billing: Billing): string {
  const custom = parseCustomConnection(baseUrl);
  if (custom) return `${custom.consoleOrigin}/console/api/v1/models`;
  const gateway = parseGateway(baseUrl);
  return gateway ? modelListUrl(gateway, billing) : `${baseUrl.replace(/\/+$/, '')}/models`;
}

function setBounded<K, V>(map: Map<K, V>, key: K, value: V): void {
  map.delete(key);
  map.set(key, value);
  while (map.size > MAX_CACHE_ENTRIES) {
    const oldest = map.keys().next();
    if (oldest.done) break;
    map.delete(oldest.value);
  }
}

function isRedirectFailure(error: unknown): boolean {
  const seen = [error, (error as { cause?: unknown } | null)?.cause];
  return seen.some((item) => /redirect/i.test(String(item ?? '')));
}

function isRetryableOfflineError(error: unknown): boolean {
  if (error instanceof GatewayHttpError) return error.status >= 500 && error.status <= 599;
  if (!(error instanceof Error)) return false;
  if (error.name === 'AbortError' || error.name === 'TimeoutError') return false;
  if (isRedirectFailure(error)) return false;
  return error instanceof TypeError;
}

async function gatewayRows(
  opts: CatalogOptions,
  key: string | undefined,
  extraHeaders?: Record<string, string>,
): Promise<Record<string, any>[]> {
  const response = await fetch(modelsUrl(opts.baseUrl, opts.billing), {
    signal: auxiliarySignal(),
    redirect: 'error',
    headers: {
      Accept: 'application/json',
      ...extraHeaders,
      ...(key ? { Authorization: `Bearer ${key}` } : {}),
      ...identityHeaders(''),
    },
  });
  if (!response.ok) {
    await response.body?.cancel().catch(() => {});
    throw new GatewayHttpError(response.status, `OpenCode model list: HTTP ${response.status}`);
  }
  const body = parseJsonText(
    await readLimitedText(response, MODEL_LIST_MAX_BYTES, 'OpenCode model list'),
    'OpenCode model list',
  ) as Record<string, unknown> | null;
  if (Array.isArray(body?.data)) {
    return body.data.flatMap((row) => {
      const id = row && typeof row === 'object' ? (row as { id?: unknown }).id : undefined;
      return typeof id === 'string' && id ? [row as Record<string, any>] : [];
    });
  }
  if (body && typeof body === 'object') {
    const isByok = Boolean(parseCustomConnection(opts.baseUrl));
    const entries = Object.entries(body).filter(
      ([, section]) => Boolean(section) && typeof section === 'object' && Boolean((section as { models?: unknown }).models),
    );
    entries.sort(([a], [b]) => {
      const rank = (k: string) => (isByok && k.startsWith('console-') ? 0 : k === 'opencode' ? 1 : k === 'opencode-go' ? 2 : 3);
      return rank(a) - rank(b);
    });
    const seen = new Set<string>();
    const out: Record<string, any>[] = [];
    for (const [, section] of entries) {
      const models = (section as { models?: Record<string, unknown> }).models;
      if (!models || typeof models !== 'object') continue;
      for (const [id, raw] of Object.entries(models)) {
        if (!id || seen.has(id) || !raw || typeof raw !== 'object') continue;
        seen.add(id);
        out.push({ ...(raw as Record<string, any>), id });
      }
    }
    return out;
  }
  return [];
}

/** The facts for the ids asked about: OpenCode's own section first, then any other that lists the id. */
export function pickFacts(catalog: Record<string, any>, ids: readonly string[], billing: Billing = 'balance'): Record<string, ModelFacts> {
  const wanted = new Set(ids);
  const found: Record<string, ModelFacts> = Object.create(null);
  const sections = [billing === 'go' ? catalog['opencode-go'] : catalog.opencode, catalog.opencode, ...Object.values(catalog)].filter(
    (section): section is Record<string, any> => Boolean(section) && typeof section === 'object' && Boolean(section.models),
  );
  for (const section of sections) {
    for (const id of wanted) {
      if (found[id]) continue;
      const raw = Object.hasOwn(section.models, id) ? section.models[id] : undefined;
      if (raw && typeof raw === 'object') found[id] = factsOf(raw);
    }
  }
  return found;
}

function readCache(file: string, scope?: string): { fetchedAt: string; models: Record<string, ModelFacts> } | null {
  try {
    const raw = JSON.parse(readFileSync(file, 'utf8')) as { fetchedAt?: unknown; models?: unknown };
    if (typeof raw.fetchedAt !== 'string' || !raw.models || typeof raw.models !== 'object') return null;
    if (!Number.isFinite(Date.parse(raw.fetchedAt)) || Date.now() - Date.parse(raw.fetchedAt) > CACHE_TTL_MS) return null;
    if (scope && (raw as { scope?: string }).scope && (raw as { scope?: string }).scope !== scope) return null;
    return { fetchedAt: raw.fetchedAt, models: raw.models as Record<string, ModelFacts> };
  } catch {
    return null;
  }
}

function fileSignature(file: string): string | null {
  try {
    const st = statSync(file);
    return st.isFile() ? `${st.mtimeMs}:${st.size}:${st.ctimeMs}` : null;
  } catch {
    return null;
  }
}

async function fetchFacts(ids: readonly string[], billing: Billing): Promise<Record<string, ModelFacts>> {
  const response = await fetch(CATALOG_URL, {
    headers: { Accept: 'application/json' },
    signal: auxiliarySignal(),
    redirect: 'error',
  });
  if (!response.ok) {
    await response.body?.cancel().catch(() => {});
    throw new Error(`models.dev: HTTP ${response.status}`);
  }
  const text = await readLimitedText(response, MAX_BYTES, 'models.dev');
  return pickFacts(parseJsonText(text, 'models.dev') as Record<string, any>, ids, billing);
}

/**
 * The facts one endpoint has learned, bounded and shared by cache file so an instance built before
 * the list was fetched still answers afterwards.
 */
const byEndpoint = new Map<string, Record<string, ModelFacts>>();
export function knownFacts(baseUrl: string, billing: Billing, model: string): ModelFacts | undefined {
  const known = byEndpoint.get(`${baseUrl.replace(/\/+$/, '')}|${billing}`)?.[model];
  const account = snapshot[billing] as Record<string, any>;
  const fallback = parseGateway(baseUrl) && Object.hasOwn(account, model) ? factsOf(account[model]) : undefined;
  return known ? { ...fallback, ...known } : fallback;
}

const shared = new Map<string, Record<string, ModelFacts>>();
const sharedFetchedAt = new Map<string, string>();
const diskSig = new Map<string, string>();
const inFlightLists = new Map<string, Promise<ListedModel[]>>();

function load(file: string, scope: string): Record<string, ModelFacts> {
  const key = `${file}|${scope}`;
  const existing = shared.get(key);
  if (existing) return existing;
  // Model ids are external dictionary keys, including names such as `constructor` or `__proto__`.
  // A null prototype also makes later Object.assign cache merges ordinary data writes.
  const sig = fileSignature(file);
  const cached = sig ? readCache(file, scope) : null;
  const fromDisk: Record<string, ModelFacts> = Object.assign(Object.create(null), cached?.models);
  if (cached?.fetchedAt) setBounded(sharedFetchedAt, key, cached.fetchedAt);
  if (sig) setBounded(diskSig, key, sig);
  setBounded(shared, key, fromDisk);
  return fromDisk;
}

function syncFromDisk(file: string, scope: string, known: Record<string, ModelFacts>): void {
  const key = `${file}|${scope}`;
  const sig = fileSignature(file);
  if (!sig || diskSig.get(key) === sig) return;
  const cached = readCache(file, scope);
  setBounded(diskSig, key, sig);
  if (cached?.fetchedAt) setBounded(sharedFetchedAt, key, cached.fetchedAt);
  if (cached?.models) Object.assign(known, cached.models);
}

function toListedModel(id: string, facts: ModelFacts | undefined): ListedModel {
  return {
    id,
    ...(facts?.name ? { displayName: facts.name } : {}),
    ...(facts?.context ? { contextWindow: facts.context } : {}),
    ...(facts?.output ? { maxOutputTokens: facts.output } : {}),
    ...(facts?.images === undefined ? {} : { inputImages: facts.images }),
  };
}

function degradedList(opts: CatalogOptions, known: Record<string, ModelFacts>): ListedModel[] | null {
  const cachedIds = Object.keys(known);
  if (cachedIds.length > 0) {
    return cachedIds.map((id) => toListedModel(id, known[id]));
  }
  if (!parseGateway(opts.baseUrl)) return null;
  const account = snapshot[opts.billing] as Record<string, any>;
  const snapshotIds = Object.keys(account);
  if (snapshotIds.length === 0) return null;
  return snapshotIds.map((id) => toListedModel(id, factsOf(account[id])));
}

export function createCatalog(opts: CatalogOptions): Catalog {
  const scope = `${opts.baseUrl.replace(/\/+$/, '')}|${opts.billing}`;
  const cacheKey = `${opts.cacheFile}|${scope}`;
  const known = load(opts.cacheFile, scope);
  setBounded(byEndpoint, scope, known);
  let factsBackoffUntil = 0;

  async function fetchLiveModels(key: string | undefined, extraHeaders?: Record<string, string>): Promise<ListedModel[]> {
    let rows: Record<string, any>[];
    try {
      rows = await gatewayRows(opts, key, extraHeaders);
    } catch (error) {
      if (isRetryableOfflineError(error)) {
        syncFromDisk(opts.cacheFile, scope, known);
        const fallback = degradedList(opts, known);
        if (fallback) return fallback;
      }
      throw error;
    }
    const ids = rows.map((row) => row.id as string);
    const needsSupplement = rows.some((row) => {
      const incoming = factsOf(row);
      return (['input', 'context', 'output', 'name', 'cost'] as const).some(
        (field) => incoming[field] === undefined && known[row.id]?.[field] === undefined,
      );
    });
    if (needsSupplement && Date.now() >= factsBackoffUntil) {
      try {
        Object.assign(known, await fetchFacts(ids, opts.billing));
        factsBackoffUntil = 0;
      } catch {
        // 5m backoff avoids repeatedly downloading a 32 MiB catalog while models.dev is down;
        // gateway ids remain usable with whatever fields the gateway itself stated.
        factsBackoffUntil = Date.now() + FACTS_BACKOFF_MS;
      }
    }
    for (const row of rows) known[row.id] = { ...known[row.id], ...factsOf(row) };
    const nowIso = new Date().toISOString();
    setBounded(sharedFetchedAt, cacheKey, nowIso);
    if (Object.values(known).some((facts) => Object.keys(facts).length)) {
      try {
        atomicWriteFileSync(
          opts.cacheFile,
          JSON.stringify({ fetchedAt: nowIso, scope, models: known }, null, 2),
        );
        const sig = fileSignature(opts.cacheFile);
        if (sig) setBounded(diskSig, cacheKey, sig);
      } catch {
        /* Cache is optional. */
      }
    }
    return ids.map((id) => toListedModel(id, known[id]));
  }

  return {
    async listModels(): Promise<ListedModel[]> {
      const [key, extraHeaders] = await Promise.all([opts.apiKey?.(), opts.extraHeaders?.()]);
      const orgTag = extraHeaders?.['x-org-id'] ?? '';
      const flightKey = `${cacheKey}|${key ?? ''}|${orgTag}`;
      const active = inFlightLists.get(flightKey);
      if (active) return active;
      const promise = fetchLiveModels(key, extraHeaders).finally(() => {
        if (inFlightLists.get(flightKey) === promise) inFlightLists.delete(flightKey);
      });
      inFlightLists.set(flightKey, promise);
      return promise;
    },
    facts(model: string) {
      syncFromDisk(opts.cacheFile, scope, known);
      const merged = knownFacts(opts.baseUrl, opts.billing, model);
      return known[model] ? { ...merged, ...known[model] } : merged;
    },
    fetchedAt() {
      syncFromDisk(opts.cacheFile, scope, known);
      return sharedFetchedAt.get(cacheKey) ?? null;
    },
    contextWindow(model: string): number | undefined {
      // The endpoint editor asks this right after a list was fetched, which may have happened after
      // this instance was built, so a miss checks whether the disk cache changed.
      if (known[model]?.context === undefined) {
        syncFromDisk(opts.cacheFile, scope, known);
      }
      return known[model]?.context;
    },
    stop() {
      factsBackoffUntil = 0;
    },
  };
}
