import { randomBytes } from 'node:crypto';
import { mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { isIP } from 'node:net';
import { dirname, join } from 'node:path';

/** Bounds the small auxiliary reads that do not use the framework's generation transport. */
export const AUXILIARY_TIMEOUT_MS = 20_000;

function isLocalOrPrivateHost(hostname: string): boolean {
  const host = hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local')) return true;
  const ver = isIP(host);
  if (ver === 4) {
    const [a, b] = host.split('.').map(Number);
    if (a === 127 || a === 10 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    return false;
  }
  if (ver === 6) {
    return host === '::1' || host.startsWith('fc') || host.startsWith('fd') || host.startsWith('fe80:');
  }
  return false;
}

/** True when a URL sends credentials over plain HTTP to a non-local/public host. */
export function plainRemote(rawUrl: string): boolean {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return false;
  }
  return url.protocol === 'http:' && !isLocalOrPrivateHost(url.hostname);
}

/** A caller's cancellation can shorten the deadline, never remove it. */
export function auxiliarySignal(signal?: AbortSignal): AbortSignal {
  const deadline = AbortSignal.timeout(AUXILIARY_TIMEOUT_MS);
  return signal ? AbortSignal.any([signal, deadline]) : deadline;
}

/** Native JSON parser errors may quote the response, including a credential reflected by a gateway. */
export function parseJsonText(text: string, label: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`${label}: invalid JSON response`);
  }
}

/**
 * Count decoded response bytes while streaming, before retaining an unbounded body. Content-Length
 * is only an early rejection hint: chunked or compressed responses still need the byte counter.
 */
export async function readLimitedText(response: Response, maxBytes: number, label: string): Promise<string> {
  const tooLarge = (): Error => new Error(`${label}: response too large`);
  const declared = response.headers.get('content-length');
  if (declared !== null && Number(declared) > maxBytes) {
    await response.body?.cancel().catch(() => {});
    throw tooLarge();
  }
  if (!response.body) return '';
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  const parts: string[] = [];
  let bytes = 0;
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      bytes += chunk.value.byteLength;
      if (bytes > maxBytes) {
        await reader.cancel().catch(() => {});
        throw tooLarge();
      }
      parts.push(decoder.decode(chunk.value, { stream: true }));
    }
    parts.push(decoder.decode());
    return parts.join('');
  } finally {
    reader.releaseLock();
  }
}

const SECRET_PATTERNS: ReadonlyArray<RegExp> = [
  /\bBearer\s+[A-Za-z0-9._~+/-]+=*/gi,
  /\boc_(?:sk|at|rt)_[A-Za-z0-9_-]{8,}\b/g,
  /\bsk-[A-Za-z0-9_-]{12,}\b/g,
  /\bAIza[0-9A-Za-z_-]{20,}\b/g,
  /\bya29\.[0-9A-Za-z._-]{16,}\b/g,
  /\bGOCSPX-[0-9A-Za-z_-]{12,}\b/g,
  /\b1\/\/[0-9A-Za-z._-]{16,}\b/g,
  /([a-z][a-z0-9+.-]*:\/\/[^/\s:@]+:)[^@\s/]+@/gi,
];

/** Redact exact secrets, common token prefixes, proxy credentials and emails before truncating diagnostics. */
export function sanitizeUpstreamText(
  raw: string,
  secrets: readonly (string | undefined)[] = [],
  maxChars = 200,
): string {
  let clean = raw.replace(/[\r\n\t]+/g, ' ').replace(/[\u0000-\u001f\u007f]/g, '').trim();
  for (const secret of secrets) {
    if (secret && secret.length >= 4) clean = clean.replaceAll(secret, '[redacted]');
  }
  for (const pattern of SECRET_PATTERNS) {
    clean = clean.replace(pattern, (_match, prefix?: string) => (prefix ? `${prefix}[redacted]@` : '[redacted]'));
  }
  clean = clean.replace(/\b([A-Za-z0-9._%+-]{2})[A-Za-z0-9._%+-]*(@[A-Za-z0-9.-]+\.[A-Za-z]{2,})\b/g, '$1***$2');
  return clean.length > maxChars ? `${clean.slice(0, maxChars - 1)}…` : clean;
}

/** Atomic write with 0o700 directory and 0o600 exclusive temp file; always cleans up temp artifacts. */
export function atomicWriteFileSync(targetPath: string, content: string | Uint8Array): void {
  const dir = dirname(targetPath);
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const tmpPath = join(dir, `.tmp-${process.pid}-${randomBytes(6).toString('hex')}`);
  try {
    writeFileSync(tmpPath, content, { encoding: typeof content === 'string' ? 'utf8' : undefined, flag: 'wx', mode: 0o600 });
    renameSync(tmpPath, targetPath);
  } finally {
    rmSync(tmpPath, { force: true });
  }
}
