/**
 * One gateway serves every OpenCode API family, and a Go subscription reaches the same families under
 * an extra `/go` segment: `/inference/go/openai/v1` bills the subscription while
 * `/inference/openai/v1` bills the Console balance. An endpoint's base URL names the gateway; the
 * protocol option picks the family path and the billing option picks the segment, so the three
 * families are reachable from one address.
 */
import type { Billing } from './pricing.ts';

export type Protocol = 'responses' | 'chat' | 'anthropic' | 'gemini';

export const PROTOCOLS: readonly Protocol[] = ['responses', 'chat', 'anthropic', 'gemini'];

export interface Gateway {
  /** Origin and the `/inference` prefix, without a trailing slash. */
  root: string;
}

/**
 * An OpenCode Console workspace BYOK connection (`https://opencode.ai/inference/custom/<connection_id>`).
 * Unlike `/inference` and `/inference/go`, protocol paths append directly without `/openai/v1`,
 * `/anthropic/v1`, or `/google/v1beta`.
 */
export interface CustomConnection {
  /** Origin and `/inference/custom/<connection_id>`, without a trailing slash. */
  root: string;
  /** Origin (plus any subpath prefix before `/inference`), without a trailing slash. */
  consoleOrigin: string;
  connectionId: string;
}

export type AddressClassification =
  | { kind: 'gateway'; gateway: Gateway }
  | { kind: 'byok'; custom: CustomConnection }
  | { kind: 'custom'; baseUrl: string };

const MARKER = '/inference';
const CUSTOM_MARKER = '/inference/custom/';

/** The two OpenAI protocols share a family path; Messages and Gemini each have their own. */
export function familyOf(protocol: Protocol): string {
  if (protocol === 'anthropic') return 'anthropic/v1';
  if (protocol === 'gemini') return 'google/v1beta';
  return 'openai/v1';
}

/**
 * Recognizes an OpenCode Console BYOK connection URL (`.../inference/custom/<connection_id>[/...]`)
 * and strips any accidentally pasted endpoint suffix (`/chat/completions`, `/responses`, `/messages`,
 * `/models/...`) back to the connection root.
 */
export function parseCustomConnection(baseUrl: string): CustomConnection | null {
  let url: URL;
  try { url = new URL(baseUrl); } catch { return null; }
  const at = url.pathname.indexOf(CUSTOM_MARKER);
  if (at < 0) return null;
  const after = url.pathname.slice(at + CUSTOM_MARKER.length);
  const [connectionId = ''] = after.split('/');
  if (!connectionId || connectionId === '.' || connectionId === '..' || !/^[A-Za-z0-9._:-]+$/.test(connectionId)) {
    return null;
  }
  const consoleOrigin = `${url.origin}${url.pathname.slice(0, at)}`.replace(/\/+$/, '');
  return {
    root: `${consoleOrigin}${CUSTOM_MARKER}${connectionId}`,
    consoleOrigin,
    connectionId,
  };
}

/**
 * The gateway an endpoint URL points at, or null for BYOK `/inference/custom/<id>` and any third-party
 * proxy or self-hosted gateway — those keep their own routing rules.
 */
export function parseGateway(baseUrl: string): Gateway | null {
  if (parseCustomConnection(baseUrl)) return null;
  let url: URL;
  try { url = new URL(baseUrl); } catch { return null; }
  const at = url.pathname.indexOf(MARKER);
  if (at < 0) return null;
  const rest = url.pathname.slice(at + MARKER.length);
  if (rest === '/custom' || rest.startsWith('/custom/')) return null;
  return { root: `${url.origin}${url.pathname.slice(0, at + MARKER.length)}`.replace(/\/+$/, '') };
}

export function classifyAddress(baseUrl: string): AddressClassification {
  const custom = parseCustomConnection(baseUrl);
  if (custom) return { kind: 'byok', custom };
  const gateway = parseGateway(baseUrl);
  if (gateway) return { kind: 'gateway', gateway };
  return { kind: 'custom', baseUrl };
}

/** The OpenCode Console base URL (`.../console`) for an official or BYOK endpoint, or null for a foreign proxy. */
export function consoleBaseUrlOf(baseUrl: string): string | null {
  const custom = parseCustomConnection(baseUrl);
  if (custom) return `${custom.consoleOrigin}/console`;
  const gateway = parseGateway(baseUrl);
  if (gateway) return `${gateway.root.slice(0, -MARKER.length)}/console`;
  return null;
}

/** The base URL one account and protocol are reached at; the framework appends the request path. */
export function baseUrlOf(gateway: Gateway, billing: Billing, protocol: Protocol): string {
  return `${gateway.root}${billing === 'go' ? '/go' : ''}/${familyOf(protocol)}`;
}

/** Effective inference base URL across standard OpenCode gateway, BYOK connection, and custom proxy URLs. */
export function resolvedBaseUrlOf(baseUrl: string, billing: Billing, protocol: Protocol): string {
  const custom = parseCustomConnection(baseUrl);
  if (custom) return custom.root;
  const gateway = parseGateway(baseUrl);
  if (gateway) return baseUrlOf(gateway, billing, protocol);
  return baseUrl;
}

/** The model list sits on the gateway root rather than under the family path: `<root>/v1/models`. */
export function modelListUrl(gateway: Gateway, billing: Billing): string {
  return `${gateway.root}${billing === 'go' ? '/go' : ''}/v1/models`;
}

/** Only a Go subscription has allowance windows to read. */
export function usageUrl(gateway: Gateway): string {
  return `${gateway.root}/go/v1/usage`;
}

/**
 * Which account a pasted address names, or null when the address is only the gateway root and says
 * nothing about the account.
 *
 * Every path under `/inference` reduces to the same root in `parseGateway`, so without this an operator
 * who pastes a balance address still reaches the subscription and sees its models.
 */
export function billingHintOf(baseUrl: string): Billing | null {
  if (parseCustomConnection(baseUrl)) return 'balance';
  if (!parseGateway(baseUrl)) return null;
  const pathname = new URL(baseUrl).pathname;
  const path = pathname.slice(pathname.indexOf(MARKER));
  if (/(^|\/)go(\/|$)/.test(path)) return 'go';
  // A family path without `/go` is the balance form of the same gateway.
  if (/\/(openai\/v1|anthropic\/v1|google\/v1beta|v1\/models)(\/|$|\?)/.test(path)) return 'balance';
  return null;
}

/** Inferred protocol hint from a pasted URL path, if explicitly present. */
export function protocolHintOf(baseUrl: string): Protocol | null {
  let pathname: string;
  try { pathname = new URL(baseUrl).pathname; } catch { return null; }
  if (/\/anthropic\/v1(\/|$)|\/messages\/?$/.test(pathname)) return 'anthropic';
  if (/\/google\/v1beta(\/|$)|:generateContent|:streamGenerateContent/.test(pathname)) return 'gemini';
  if (/\/responses\/?$/.test(pathname)) return 'responses';
  if (/\/chat\/completions\/?$/.test(pathname)) return 'chat';
  return null;
}
