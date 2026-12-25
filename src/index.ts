/**
 * OpenCode as a Cortico provider. An endpoint is one OpenCode gateway endpoint: its base URL names the
 * gateway, `options.protocol` picks Responses, Chat Completions, Messages or Gemini, and
 * `options.billing` picks the account — a Go subscription by default, or the Console balance.
 * Console translates every text model to the API it is asked on, so one endpoint reaches the whole
 * catalogue.
 *
 * The model list comes from the gateway root, the prices from the page describing the account the
 * endpoint bills, and the allowance panel reads the Go windows the gateway reports. Nothing about a
 * model is hard-coded: an id is accepted whether or not the list mentions it.
 */
import { dirname, join } from 'node:path';
import type { ProviderModule, ProviderInstance } from 'cortico/providers/base.ts';
import type { ConfigGroup, LLMProviderEntry, ReasoningTier } from 'cortico/core/types.ts';
import type { Language } from 'cortico/core/language.ts';
import { consoleBaseUrlOf, parseGateway, PROTOCOLS, resolvedBaseUrlOf, type Protocol } from './address.ts';
import {
  ACCESS_MODES,
  accessModeOf,
  AUTH_MODES,
  authModeOf,
  BILLING_OPTIONS,
  billingOf,
  DEFAULT_MAX_TOKENS,
  DEFAULT_TEMPERATURE,
  keyNamesOf,
  OAUTH_PROFILE_PATTERN,
  optionsOf,
  protocolOf,
} from './options.ts';
import {
  endpointApiKey,
  maskApiKeyHint,
  STORED_KEY_SENTINEL,
} from './api-key.ts';
import { endpointOAuth, inspectConsoleCredential, localOAuthStatus } from './oauth.ts';
import { createKeyCursor } from './rotation.ts';
import { guardedMedia } from './images.ts';
import { supportsAttachment } from './attachments.ts';
import { metadataPrice } from './model-metadata.ts';
import { createCatalog, knownFacts } from './catalog.ts';
import { isOpenCodeContextOverflow, OpenCodeProvider, SpendLedger } from './native.ts';
import { prices, type UsageWindow } from './pricing.ts';
import { advancePercent, readUsage, type UsageControl } from './usage.ts';
import { newSession } from './identity.ts';
import { plainRemote } from './http.ts';
import { setLocaleStateRoot } from './locales/index.ts';
import { opencodeText, type OpenCodeText } from './strings.ts';
import { opencodeWebUi } from './webui/server.ts';

export type { Protocol };
export {
  ACCESS_MODES,
  accessModeOf,
  AUTH_MODES,
  authModeOf,
  BILLING_OPTIONS,
  DEFAULT_AUTH_MODE,
  DEFAULT_BILLING,
  billingOf,
  protocolOf,
  type AccessMode,
  type AuthMode,
  type OpenCodeOptions,
} from './options.ts';
export { isOpenCodeContextOverflow } from './native.ts';

const GO_PLANS = ['go', 'go-plus', 'go-teams'] as const;
const ATTACHMENT_MODES = ['auto', 'off'] as const;

function optionsGroup(name: string, language: Language): ConfigGroup {
  const t = opencodeText(language);
  return {
    id: `llm.opencode.${name}`,
    owner: 'provider:opencode',
    schema: {
      type: 'object',
      title: t.title,
      properties: {
        [`providers.${name}.options.protocol`]: { type: 'string', enum: [...PROTOCOLS], title: t.protocol, description: t.protocolHint },
        [`providers.${name}.options.billing`]: { type: 'string', enum: [...BILLING_OPTIONS], title: t.billing, description: t.billingHint },
        [`providers.${name}.options.authMode`]: { type: 'string', enum: [...AUTH_MODES], title: t.authMode, description: t.authModeHint },
        [`providers.${name}.options.attachments`]: { type: 'string', enum: [...ATTACHMENT_MODES], title: t.attachments, description: t.attachmentsHint },
        [`providers.${name}.options.keys`]: { type: 'string', title: t.keys, description: t.keysHint },
      },
    },
  };
}

/**
 * Two things the editor cannot state for a new endpoint are filled here. An endpoint whose model field
 * is still empty arrives as a spec with no name, which `validateEntry` refuses; dropping it is what lets
 * the model list be fetched before a model is picked. A picked model then gets the defaults OpenCode's
 * own examples use, so the endpoint is usable without hand-filling temperature and the output cap.
 */
function normalize(entry: LLMProviderEntry): LLMProviderEntry {
  const options: Record<string, unknown> = { ...entry.options };
  for (const key of ['protocol', 'billing', 'authMode', 'accessMode', 'oauthProfile', 'customBaseUrl']) {
    if (options[key] === '') delete options[key];
  }
  const spec = entry.spec;
  if (spec === undefined) return { ...entry, options };
  const model = (spec as { model?: unknown }).model;
  if (typeof model !== 'string' || !model.trim()) return { ...entry, options, spec: undefined };
  // `validateSpec` refuses an output cap at or above the context window, so a small model gets half its
  // window instead of the default; the operator can still raise it.
  const contextWindow = spec.contextWindow;
  const cap = spec.maxTokens
    ?? (contextWindow !== undefined && contextWindow <= DEFAULT_MAX_TOKENS
      ? Math.max(1, Math.floor(contextWindow / 2))
      : DEFAULT_MAX_TOKENS);
  return {
    ...entry,
    options,
    spec: {
      ...spec,
      temperature: spec.temperature ?? DEFAULT_TEMPERATURE,
      maxTokens: cap,
    },
  };
}

/** The thinking levels the endpoint offers; the effort strings are the ones the gateway takes. */
const tiers = (t: OpenCodeText): ReasoningTier[] => [
  { id: 'off', label: t.tierOff, thinking: false },
  { id: 'low', label: t.tierLow, thinking: true, effort: 'low' },
  { id: 'medium', label: t.tierMedium, thinking: true, effort: 'medium' },
  { id: 'high', label: t.tierHigh, thinking: true, effort: 'high' },
];

export const OPENCODE = {
  id: 'opencode',
  title: 'OpenCode',
  description: opencodeText('zh').description,
  describe: { protocols: ['openai-responses', 'openai-chat', 'anthropic-messages', 'gemini'], auth: ['oauth', 'api-key'], local: false, input: ['text', 'image', 'audio', 'video'] },
  defaultBaseUrl: 'https://opencode.ai/inference/go/openai/v1',
  baseUrlSuggestions: [
    'https://opencode.ai/inference/go/openai/v1',
    'https://opencode.ai/inference/openai/v1',
  ],
  localize: (language: Language) => {
    const t = opencodeText(language);
    return { title: t.title, description: t.description, reasoningTiers: tiers(t) };
  },
  // 静态表用中文：describe.json 与市场卡片按这一份导出，中文及多语界面另有 localize() 覆盖。
  reasoningTiers: tiers(opencodeText('zh')),
  serviceTiers: [],
  normalize,
  config: (name: string, _entry: LLMProviderEntry, language: Language) => [optionsGroup(name, language)],
  validateEntry: (entry: LLMProviderEntry, language: Language) => {
    const t = opencodeText(language);
    if (entry.baseUrl && plainRemote(entry.baseUrl)) throw new Error(t.plainHttp);
    const opts = optionsOf(entry);
    const {
      protocol,
      billing,
      authMode,
      accessMode,
      customBaseUrl,
      apiKeyConfigured,
      oauthProfile,
      mirrorGoSpend,
      attachments,
      goPlan,
    } = opts;
    if (protocol !== undefined && !PROTOCOLS.includes(protocol)) throw new Error(t.badProtocol(PROTOCOLS.join(' / ')));
    if (accessMode !== undefined && !ACCESS_MODES.includes(accessMode)) {
      throw new Error(t.badAccessMode(ACCESS_MODES.join(' / ')));
    }
    if (customBaseUrl !== undefined) {
      if (typeof customBaseUrl !== 'string') throw new Error('Invalid customBaseUrl');
      if (customBaseUrl.trim() && plainRemote(customBaseUrl.trim())) throw new Error(t.plainHttp);
    }
    if (apiKeyConfigured !== undefined && typeof apiKeyConfigured !== 'boolean') {
      throw new Error(t.booleanRequired('apiKeyConfigured'));
    }
    if (authMode !== undefined && !AUTH_MODES.includes(authMode)) throw new Error(t.badAuthMode(AUTH_MODES.join(' / ')));
    if (oauthProfile !== undefined && (typeof oauthProfile !== 'string' || !OAUTH_PROFILE_PATTERN.test(oauthProfile))) {
      throw new Error(t.badOauthProfile);
    }
    if (mirrorGoSpend !== undefined && typeof mirrorGoSpend !== 'boolean') throw new Error(t.booleanRequired('mirrorGoSpend'));
    if (attachments !== undefined && !(ATTACHMENT_MODES as readonly string[]).includes(attachments)) {
      throw new Error(t.badAttachments(ATTACHMENT_MODES.join(' / ')));
    }
    if (goPlan !== undefined && !(GO_PLANS as readonly string[]).includes(goPlan)) {
      throw new Error(t.badGoPlan(GO_PLANS.join(' / ')));
    }
    for (const key of ['inputAudio', 'inputVideo', 'inputFiles'] as const) {
      if (opts[key] !== undefined && typeof opts[key] !== 'boolean') throw new Error(t.booleanRequired(key));
    }
    if (billing !== undefined && !BILLING_OPTIONS.includes(billing)) throw new Error(t.badBilling(BILLING_OPTIONS.join(' / ')));
  },
  availability: (name: string, entry: LLMProviderEntry, language: Language) => {
    if (authModeOf(entry) !== 'oauth') return { ready: true };
    const t = opencodeText(language);
    if (name.toLowerCase() === 'draft') return { ready: false, reason: t.notSaved };
    if (!consoleBaseUrlOf(entry.baseUrl)) return { ready: false, reason: t.oauthNotConsole };
    const status = localOAuthStatus(name, entry);
    if (!status?.signedIn) return { ready: false, reason: t.oauthNotSignedIn };
    return { ready: true };
  },
  accepts: (entry: LLMProviderEntry, spec, mime: string) => supportsAttachment({
    facts: knownFacts(entry.baseUrl, billingOf(entry), spec.model), protocol: protocolOf(entry),
    images: entry.multimodal, enabled: optionsOf(entry).attachments !== 'off',
    audio: optionsOf(entry).inputAudio, video: optionsOf(entry).inputVideo, files: optionsOf(entry).inputFiles,
  }, mime),
  prices: (entry: LLMProviderEntry, request, at) => {
    const billing = billingOf(entry);
    const model = request.model ?? '';
    const builtIn = prices(billing, at.startedAt);
    const live = metadataPrice(model, knownFacts(entry.baseUrl, billing, model), billing, at.startedAt);
    const defaults = live ? [...builtIn.filter((price) => !price.models.includes(model)), live] : builtIn;
    if (billing !== 'go' || optionsOf(entry).mirrorGoSpend !== true || !model) return defaults;

    // Follow the same last matching override as Core and leave explicit marginal quotes to Core.
    let equivalent = live ?? defaults.find((price) => price.models.includes(model));
    for (const definition of entry.pricing ?? []) {
      if (!definition.models.includes(model) && !definition.models.includes('*')) continue;
      if (definition.basis === 'marginal') return defaults;
      equivalent = definition;
    }
    if (!equivalent) return defaults;
    return [...defaults, {
      ...equivalent,
      models: [model],
      basis: 'marginal',
      source: `OpenCode Go subscription estimate · ${equivalent.source}`,
    }];
  },
  contextOverflow: isOpenCodeContextOverflow,
  webUi: opencodeWebUi,
  create(name: string, entry: LLMProviderEntry, host): ProviderInstance {
    if (host.stateDir) setLocaleStateRoot(dirname(host.stateDir));
    const gateway = parseGateway(entry.baseUrl);
    const billing = billingOf(entry);
    const protocol = protocolOf(entry);
    const targetBaseUrl = resolvedBaseUrlOf(entry.baseUrl, billing, protocol);
    const ledger = new SpendLedger();
    const session = newSession();
    const currentEntry = () => host.currentEntry?.() ?? entry;
    const oauth = endpointOAuth(host.stateDir, entry);
    const apiKeyVault = endpointApiKey(host.stateDir, entry);
    const isOAuth = () => authModeOf(currentEntry()) === 'oauth';
    // Panel-saved private vault key takes priority, falling back seamlessly to `.env` `entry.secret`
    // and `options.keys` rotation.
    const cursor = createKeyCursor({
      names: () => [STORED_KEY_SENTINEL, ...keyNamesOf(currentEntry())],
      read: (keyName) => (keyName === STORED_KEY_SENTINEL ? apiKeyVault.read() ?? '' : host.secret(keyName)),
    });
    const resolveBearer = async (): Promise<string | undefined> =>
      isOAuth() ? oauth.tokenFor(targetBaseUrl) : cursor.current()?.value;
    const resolveExtraHeaders = (): Record<string, string> | undefined =>
      isOAuth() ? oauth.extraHeadersFor(targetBaseUrl) : undefined;
    const catalog = createCatalog({
      baseUrl: entry.baseUrl,
      billing,
      cacheFile: join(host.stateDir, 'models.json'),
      // Read per request: the gateway filters its listing by account, and a key or OAuth session saved
      // after this instance was built must still narrow the list.
      apiKey: resolveBearer,
      extraHeaders: resolveExtraHeaders,
    });
    const provider = new OpenCodeProvider({
      baseUrl: targetBaseUrl,
      protocol,
      keyCursor: cursor,
      oauth: {
        active: isOAuth,
        currentToken: () => oauth.currentTokenFor(targetBaseUrl),
        orgId: () => oauth.orgIdFor(targetBaseUrl),
        token: () => oauth.tokenFor(targetBaseUrl),
        refreshOnAuthError: (attempted) => oauth.refreshOnAuthError(targetBaseUrl, attempted),
      },
      log: host.log,
      media: guardedMedia({
        enabled: () => currentEntry().multimodal === true,
        read: host.readBlob,
        onDropped: (info) => host.log.warn('opencode: image left out of the request', {
          handle: info.handle, reason: info.reason, mime: info.mime,
          ...(info.reason === 'dimensions' ? { width: info.size.width, height: info.size.height, limit: info.limit, count: info.count } : {}),
        }),
      }),
      attachments: (model) => ({
        facts: catalog.facts(model), protocol, images: currentEntry().multimodal,
        enabled: optionsOf(currentEntry()).attachments !== 'off', read: host.readBlob,
        audio: optionsOf(currentEntry()).inputAudio, video: optionsOf(currentEntry()).inputVideo, files: optionsOf(currentEntry()).inputFiles,
        dropped: (reason, mime) => host.log.warn('opencode: attachment omitted', { reason, mime }),
      }),
      keepThinking: host.keepThinking,
      ledger,
    });
    const apiKeyStatus = (): { configured: boolean; source: 'stored' | 'env' | 'none'; hint?: string } => {
      const stored = apiKeyVault.info();
      if (stored.configured) {
        return { configured: true, source: 'stored', ...(stored.hint ? { hint: stored.hint } : {}) };
      }
      for (const envName of keyNamesOf(currentEntry())) {
        const val = host.secret(envName);
        if (val) {
          return { configured: true, source: 'env', hint: maskApiKeyHint(val) };
        }
      }
      return { configured: false, source: 'none' };
    };
    const control: UsageControl = {
      apiKeyVault,
      apiKeyStatus,
      oauth,
      hasKey: () => (isOAuth() ? Boolean(oauth.currentTokenFor(targetBaseUrl)) : cursor.current() !== null),
      read: async () => {
        const key = await resolveBearer();
        const usage = await readUsage(gateway!, key, session, undefined, resolveExtraHeaders());
        ledger.clear();
        return usage;
      },
      inspectWorkspace: async () => {
        const consoleBase = consoleBaseUrlOf(currentEntry().baseUrl);
        if (!consoleBase) return null;
        if (isOAuth()) {
          const st = await oauth.refreshWorkspace();
          return st.workspace ?? null;
        }
        const key = await resolveBearer();
        if (!key) return null;
        return inspectConsoleCredential(consoleBase, key);
      },
      facts: (model: string) => catalog.facts(model),
      catalogFetchedAt: () => catalog.fetchedAt?.() ?? null,
      refreshCatalog: async () => {
        const listed = await catalog.listModels();
        return listed.length;
      },
      detectedGoPlan: () => ledger.detectedPlan(),
      spend: () => ledger.snapshot(),
      advance: (window: UsageWindow) =>
        advancePercent(ledger.snapshot(), window, ledger.detectedPlan() ?? optionsOf(currentEntry()).goPlan),
    };
    // Declare `handlesRefusedAttachments: true` (supported on Cortico >= 0.2.15) so ProviderRegistry.bind
    // does not wrap an outer AttachmentFallback that ignores this provider's latest-batch attachmentWindow.
    const instance: ProviderInstance & { handlesRefusedAttachments?: boolean } = {
      client: provider,
      handlesRefusedAttachments: true,
      control,
      compatibilityKey: () => [name, protocol, billing],
      listModels: () => catalog.listModels(),
      contextWindow: (model: string) => catalog.contextWindow(model),
      stop: async () => {
        ledger.clear();
        catalog.stop?.();
        oauth.stopPending();
      },
    };
    return instance;
  },
} satisfies ProviderModule;

export default OPENCODE;
export type { UsageControl };
