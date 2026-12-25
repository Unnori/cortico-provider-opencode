/**
 * Connection switchboard, subscription allowance, model input declarations and official/custom pricing panels.
 *
 * `connection` drives the 3-mode top-level tabs (`Go 订阅` | `按量付费` | `自定义`), wire protocol selector,
 * self-contained private API Key vault (replacing the duplicate host `blocks.endpoint` section),
 * OpenCode Console multi-workspace browser OAuth (`supports_org_scope: true` + `x-org-id`),
 * workspace introspection, and inline connectivity testing.
 */
import { randomUUID } from 'node:crypto';
import type { LLMProviderEntry } from 'cortico/core/types.ts';
import type { WebUiPageContribution } from 'cortico/web/shared/webui-protocol.ts';
import type { ProviderWebUiHost } from 'cortico/providers/webui/types.ts';
import { connectionBlocks } from 'cortico/providers/webui/config.ts';
import { validatePrices } from 'cortico/providers/pricebook.ts';
import {
  MODEL_SETTINGS_PANEL,
  inputCapabilities,
  modelSettings,
  type InputCapabilities,
  type ModelSettings,
} from './model-settings.ts';
import {
  ACCESS_MODES,
  accessModeOf,
  AUTH_MODES,
  authModeOf,
  BILLING_OPTIONS,
  billingOf,
  optionsOf,
  protocolOf,
  type AccessMode,
  type AuthMode,
} from '../options.ts';
import {
  baseUrlOf,
  classifyAddress,
  consoleBaseUrlOf,
  parseCustomConnection,
  parseGateway,
  PROTOCOLS,
  resolvedBaseUrlOf,
  type Protocol,
} from '../address.ts';
import { plainRemote } from '../http.ts';
import type { ConsoleCredentialInfo, OAuthStatus } from '../oauth.ts';
import { monthlyLimit, prices, type Billing, type UsageWindow } from '../pricing.ts';
import type { GoUsage, LocalSpend, UsageControl } from '../usage.ts';
import { opencodeI18n } from '../locales/index.ts';
import { opencodeText, type OpenCodeText } from '../strings.ts';

export const CONNECTION_PANEL = 'connection';
export const ALLOWANCE_PANEL = 'allowance';

export type GoPlan = 'go' | 'go-plus' | 'go-teams';

export interface ConnectionState {
  saved: boolean;
  accessMode: AccessMode;
  baseUrl: string;
  customBaseUrl: string;
  officialBaseUrl: string;
  resolvedBaseUrl: string;
  addressKind: 'gateway' | 'byok' | 'custom';
  byokConnectionId: string | null;
  consoleSupported: boolean;
  billing: Billing;
  protocol: Protocol;
  authMode: AuthMode;
  detectedGoPlan?: GoPlan;
  apiKeyConfigured: boolean;
  apiKeySource: 'stored' | 'env' | 'none';
  apiKeyHint?: string;
  secretVar: string;
  keys: string;
  hasSavedKey: boolean;
  oauth: OAuthStatus;
  localeOverlay?: Record<string, string>;
}

export interface OAuthLoginStartResponse {
  url: string;
  userCode: string;
  state: ConnectionState;
}

export interface WorkspaceVerifyResponse {
  workspace: ConsoleCredentialInfo | null;
  needsSave?: boolean;
  state: ConnectionState;
}

export interface ConnectionTestResponse {
  ok: boolean;
  elapsedMs: number;
  modelCount: number;
  sampleModels: string[];
  state: ConnectionState;
}

export interface CatalogRefreshResponse {
  modelCount: number;
  settings: ModelSettingsResponse;
}

/** What one read of the allowance section returns. */
export interface AllowanceState {
  usage: GoUsage;
  /** Dollars this process spent per model since the previous read. */
  spend: LocalSpend;
  /** Percent each window moves by on that spend alone, or null when it cannot be attributed. */
  advance: Record<UsageWindow, number | null>;
  readAt: string;
}

/** The same ledger without a network read, for the seconds between reads. */
export interface LocalState {
  spend: LocalSpend;
  advance: Record<UsageWindow, number | null>;
}

/** Whether a read can be attempted at all, answered without touching the network. */
export interface ReadyState {
  ready: boolean;
  /** Why not, worded for the WebUI language; null when a read can go ahead. */
  reason: string | null;
  /** Optional sanitized user-provided external locale overlay for the browser panel. */
  localeOverlay?: Record<string, string>;
}

/** The chosen model's own facts: what it takes, and what the module charges for it. */
export interface ModelState {
  model: string;
  /** The line the panel prints, worded for the WebUI language. */
  line: string;
  contextWindow: number | null;
  monthlyLimit: number | null;
  rates: {
    input: number | null;
    output: number | null;
    cachedInput: number | null;
    cacheWrite: number | null;
  };
}

export type ModelSettingsResponse = ModelSettings & {
  localeOverlay?: Record<string, string>;
};

type PanelReply =
  | ConnectionState
  | OAuthLoginStartResponse
  | WorkspaceVerifyResponse
  | ConnectionTestResponse
  | CatalogRefreshResponse
  | AllowanceState
  | LocalState
  | ModelState
  | ReadyState
  | ModelSettingsResponse
  | InputCapabilities;

function nameOf(args: unknown[], t: OpenCodeText): string {
  const [raw] = args;
  const value = raw as { name?: unknown } | null;
  if (!value || typeof value.name !== 'string' || !value.name) throw new Error(t.instanceRequired);
  return value.name;
}

function officialGatewayOf(baseUrl: string): { root: string } {
  const gateway = parseGateway(baseUrl);
  if (gateway) return gateway;
  const custom = parseCustomConnection(baseUrl);
  if (custom) return { root: `${custom.consoleOrigin}/inference` };
  return { root: 'https://opencode.ai/inference' };
}

function validateHttpUrl(candidate: string, t: OpenCodeText): string {
  const trimmed = candidate.trim();
  const parsed = new URL(trimmed);
  if (!['https:', 'http:'].includes(parsed.protocol) || parsed.username || parsed.password) {
    throw new Error('Invalid endpoint URL');
  }
  if (plainRemote(trimmed)) throw new Error(t.plainHttp);
  return trimmed;
}

export function opencodeWebUi(host: ProviderWebUiHost): Partial<WebUiPageContribution> {
  const t = opencodeText(host.language);
  const blocks = connectionBlocks(host.language);

  const buildConnectionState = (
    name: string,
    entry: LLMProviderEntry,
    control?: UsageControl,
  ): ConnectionState => {
    const accessMode = accessModeOf(entry);
    const billing = billingOf(entry);
    const protocol = protocolOf(entry);
    const authMode = authModeOf(entry);
    const opts = optionsOf(entry);
    const classified = classifyAddress(entry.baseUrl);
    const officialBaseUrl = baseUrlOf(officialGatewayOf(entry.baseUrl), billing, protocol);
    const resolvedBaseUrl = resolvedBaseUrlOf(entry.baseUrl, billing, protocol);
    const customBaseUrl = typeof opts.customBaseUrl === 'string' && opts.customBaseUrl.trim()
      ? opts.customBaseUrl.trim()
      : classified.kind !== 'gateway'
        ? entry.baseUrl
        : '';
    const keyStatus = control?.apiKeyStatus?.() ?? {
      configured: Boolean(opts.apiKeyConfigured || entry.secret || opts.keys),
      source: opts.apiKeyConfigured ? ('stored' as const) : entry.secret || opts.keys ? ('env' as const) : ('none' as const),
    };
    const oauthStatus: OAuthStatus = control?.oauth?.status() ?? {
      signedIn: false,
      pending: false,
      draft: Boolean(host.editing),
    };
    const detectedGoPlan = control?.detectedGoPlan?.();
    const overlay = opencodeI18n.clientOverlay(host.language);
    return {
      saved: !host.editing && name.toLowerCase() !== 'draft',
      accessMode,
      baseUrl: entry.baseUrl,
      customBaseUrl,
      officialBaseUrl,
      resolvedBaseUrl,
      addressKind: classified.kind,
      byokConnectionId: classified.kind === 'byok' ? classified.custom.connectionId : null,
      consoleSupported: Boolean(consoleBaseUrlOf(entry.baseUrl)),
      billing,
      protocol,
      authMode,
      ...(detectedGoPlan ? { detectedGoPlan } : {}),
      apiKeyConfigured: keyStatus.configured,
      apiKeySource: keyStatus.source,
      ...(keyStatus.hint ? { apiKeyHint: keyStatus.hint } : {}),
      secretVar: typeof entry.secret === 'string' ? entry.secret : '',
      keys: typeof opts.keys === 'string' ? opts.keys : '',
      hasSavedKey: Boolean(control?.hasKey()),
      oauth: oauthStatus,
      ...(overlay ? { localeOverlay: overlay } : {}),
    };
  };

  return {
    config: [],
    panels: [
      {
        id: CONNECTION_PANEL,
        title: t.connectionPanel,
        defaultOpen: true,
        getMethods: ['connection-state'],
      },
      blocks.model,
      {
        id: ALLOWANCE_PANEL,
        title: t.allowancePanel,
        defaultOpen: true,
        getMethods: ['state', 'local', 'model'],
      },
      {
        id: MODEL_SETTINGS_PANEL,
        title: t.modelSettingsPanel,
        description: t.modelSettingsPanelHint,
        defaultOpen: true,
        // `pricing-state` remains POST-only because it seeds `mirrorGoSpend: true` on brand-new Go drafts.
        getMethods: ['input-capabilities'],
      },
      blocks.protocol,
    ],
    invoke: async (panel, method, args): Promise<PanelReply> => {
      if (panel === CONNECTION_PANEL) {
        const name = nameOf(args, t);
        let entry = host.entries().find((item) => item.name === name)?.entry;
        if (!entry) throw new Error(t.instanceRequired);
        let control = host.instance(name).control as UsageControl | undefined;

        const ensureProfileForVault = (base: LLMProviderEntry): LLMProviderEntry => {
          const currentProfile = optionsOf(base).oauthProfile;
          if (currentProfile) return base;
          if (!host.editing && name.toLowerCase() !== 'draft') return base;
          const profile = control?.oauth?.draftProfile ?? randomUUID();
          const staged: LLMProviderEntry = {
            ...base,
            options: { ...base.options, oauthProfile: profile },
          };
          host.save(name, staged);
          const refreshed = host.entries().find((item) => item.name === name)?.entry ?? staged;
          control = host.instance(name).control as UsageControl | undefined;
          return refreshed;
        };

        if (method === 'connection-state') {
          return buildConnectionState(name, entry, control);
        }

        const raw = (args[0] ?? {}) as Record<string, unknown>;

        if (method === 'set-connection') {
          const nextOptions: Record<string, unknown> = { ...entry.options };
          if (raw.accessMode !== undefined) {
            if (typeof raw.accessMode !== 'string' || !ACCESS_MODES.includes(raw.accessMode as AccessMode)) {
              throw new Error(t.badAccessMode(ACCESS_MODES.join(' / ')));
            }
            nextOptions.accessMode = raw.accessMode;
          }
          if (raw.billing !== undefined) {
            if (typeof raw.billing !== 'string' || !BILLING_OPTIONS.includes(raw.billing as Billing)) {
              throw new Error(t.badBilling(BILLING_OPTIONS.join(' / ')));
            }
            nextOptions.billing = raw.billing;
          }
          if (raw.protocol !== undefined) {
            if (typeof raw.protocol !== 'string' || !PROTOCOLS.includes(raw.protocol as Protocol)) {
              throw new Error(t.badProtocol(PROTOCOLS.join(' / ')));
            }
            nextOptions.protocol = raw.protocol;
          }
          if (raw.authMode !== undefined) {
            if (typeof raw.authMode !== 'string' || !AUTH_MODES.includes(raw.authMode as AuthMode)) {
              throw new Error(t.badAuthMode(AUTH_MODES.join(' / ')));
            }
            nextOptions.authMode = raw.authMode;
          }
          if (raw.keys !== undefined) {
            if (typeof raw.keys !== 'string' || raw.keys.length > 1024) {
              throw new Error('Invalid fallback keys');
            }
            const trimmed = raw.keys.trim();
            if (trimmed) nextOptions.keys = trimmed;
            else delete nextOptions.keys;
          }

          let nextSecret = entry.secret;
          if (raw.secretVar !== undefined) {
            if (typeof raw.secretVar !== 'string' || raw.secretVar.length > 256) {
              throw new Error('Invalid secret variable name');
            }
            const trimmedSecret = raw.secretVar.trim();
            nextSecret = trimmedSecret || undefined;
          }

          const targetMode: AccessMode = (nextOptions.accessMode as AccessMode | undefined) ?? accessModeOf(entry);
          const targetProtocol: Protocol = (nextOptions.protocol as Protocol | undefined) ?? protocolOf(entry);
          let nextBaseUrl = entry.baseUrl;

          if (targetMode === 'custom') {
            nextOptions.accessMode = 'custom';
            nextOptions.billing = 'balance';
            nextOptions.authMode = 'api-key';
            if (typeof raw.baseUrl === 'string' && raw.baseUrl.trim()) {
              nextBaseUrl = validateHttpUrl(raw.baseUrl, t);
              nextOptions.customBaseUrl = nextBaseUrl;
            } else if (typeof raw.customBaseUrl === 'string' && raw.customBaseUrl.trim()) {
              nextBaseUrl = validateHttpUrl(raw.customBaseUrl, t);
              nextOptions.customBaseUrl = nextBaseUrl;
            } else if (typeof nextOptions.customBaseUrl === 'string' && (nextOptions.customBaseUrl as string).trim()) {
              nextBaseUrl = validateHttpUrl(nextOptions.customBaseUrl as string, t);
            }
          } else {
            nextOptions.accessMode = targetMode;
            nextOptions.billing = targetMode;
            if (classifyAddress(entry.baseUrl).kind !== 'gateway') {
              nextOptions.customBaseUrl = entry.baseUrl;
            }
            if (typeof raw.baseUrl === 'string' && raw.baseUrl.trim()) {
              nextBaseUrl = validateHttpUrl(raw.baseUrl, t);
            } else {
              nextBaseUrl = baseUrlOf(officialGatewayOf(entry.baseUrl), targetMode, targetProtocol);
            }
          }

          const updated: LLMProviderEntry = {
            ...entry,
            baseUrl: nextBaseUrl,
            ...(nextSecret ? { secret: nextSecret } : { secret: undefined }),
            options: nextOptions,
          };
          host.save(name, updated);
          entry = host.entries().find((item) => item.name === name)?.entry ?? updated;
          control = host.instance(name).control as UsageControl | undefined;
          return buildConnectionState(name, entry, control);
        }

        if (method === 'save-api-key') {
          const typedKey = typeof raw.apiKey === 'string' ? raw.apiKey.trim() : '';
          const hasSecretVarUpdate = raw.secretVar !== undefined;
          const hasKeysUpdate = raw.keys !== undefined;
          if (!typedKey && !hasSecretVarUpdate && !hasKeysUpdate) {
            throw new Error(t.noKeyYet);
          }
          entry = ensureProfileForVault(entry);
          const nextOptions: Record<string, unknown> = { ...entry.options };
          if (typedKey) {
            if (!control?.apiKeyVault) throw new Error(t.instanceRequired);
            control.apiKeyVault.save(typedKey);
            nextOptions.apiKeyConfigured = true;
          }
          let nextSecret = entry.secret;
          if (hasSecretVarUpdate) {
            if (typeof raw.secretVar !== 'string' || raw.secretVar.length > 256) {
              throw new Error('Invalid secret variable name');
            }
            nextSecret = raw.secretVar.trim() || undefined;
          }
          if (hasKeysUpdate) {
            if (typeof raw.keys !== 'string' || raw.keys.length > 1024) {
              throw new Error('Invalid fallback keys');
            }
            const trimmedKeys = raw.keys.trim();
            if (trimmedKeys) nextOptions.keys = trimmedKeys;
            else delete nextOptions.keys;
          }
          const updated: LLMProviderEntry = {
            ...entry,
            ...(nextSecret ? { secret: nextSecret } : { secret: undefined }),
            options: nextOptions,
          };
          host.save(name, updated);
          entry = host.entries().find((item) => item.name === name)?.entry ?? updated;
          control = host.instance(name).control as UsageControl | undefined;
          return buildConnectionState(name, entry, control);
        }

        if (method === 'clear-api-key') {
          control?.apiKeyVault?.clear();
          const nextOptions: Record<string, unknown> = { ...entry.options };
          delete nextOptions.apiKeyConfigured;
          const updated: LLMProviderEntry = { ...entry, options: nextOptions };
          host.save(name, updated);
          entry = host.entries().find((item) => item.name === name)?.entry ?? updated;
          control = host.instance(name).control as UsageControl | undefined;
          return buildConnectionState(name, entry, control);
        }

        if (method === 'test-connection') {
          const instance = host.instance(name);
          control = instance.control as UsageControl | undefined;
          if (authModeOf(entry) === 'oauth') {
            if (!control?.oauth?.status().signedIn) throw new Error(t.oauthNotSignedIn);
          } else if (!control?.hasKey()) {
            throw new Error(t.noKeyYet);
          }
          const started = Date.now();
          const listed = (await instance.listModels?.()) ?? [];
          const elapsedMs = Math.max(1, Date.now() - started);
          return {
            ok: true,
            elapsedMs,
            modelCount: listed.length,
            sampleModels: listed.slice(0, 3).map((m) => m.id),
            state: buildConnectionState(name, entry, control),
          };
        }

        if (method === 'oauth-login') {
          if (accessModeOf(entry) === 'custom') throw new Error(t.oauthNotConsole);
          if (!consoleBaseUrlOf(entry.baseUrl)) throw new Error(t.oauthNotConsole);
          entry = ensureProfileForVault({
            ...entry,
            options: { ...entry.options, authMode: 'oauth' },
          });
          host.save(name, entry);
          entry = host.entries().find((item) => item.name === name)?.entry ?? entry;
          control = host.instance(name).control as UsageControl | undefined;
          const oauth = control?.oauth;
          if (!oauth) throw new Error(t.instanceRequired);
          const login = await oauth.startLogin(entry.baseUrl, { forceNew: Boolean(raw.forceNew) });
          return {
            url: login.url,
            userCode: login.userCode,
            state: buildConnectionState(name, entry, control),
          };
        }

        if (method === 'oauth-select-workspace') {
          const oauth = control?.oauth;
          if (!oauth) throw new Error(t.instanceRequired);
          const workspaceId = typeof raw.workspaceId === 'string' ? raw.workspaceId : '';
          await oauth.selectWorkspace(workspaceId);
          return buildConnectionState(name, entry, control);
        }

        if (method === 'oauth-cancel') {
          control?.oauth?.cancelLogin();
          return buildConnectionState(name, entry, control);
        }

        if (method === 'oauth-logout') {
          control?.oauth?.logout();
          return buildConnectionState(name, entry, control);
        }

        if (method === 'oauth-revoke') {
          const oauth = control?.oauth;
          if (!oauth) throw new Error(t.instanceRequired);
          const session = typeof raw.session === 'string' ? raw.session : undefined;
          await oauth.revoke(session);
          return buildConnectionState(name, entry, control);
        }

        if (method === 'verify-workspace') {
          if (!consoleBaseUrlOf(entry.baseUrl)) throw new Error(t.oauthNotConsole);
          if (authModeOf(entry) === 'oauth') {
            const oauth = control?.oauth;
            if (!oauth) throw new Error(t.instanceRequired);
            const status = await oauth.refreshWorkspace();
            return {
              workspace: status.workspace ?? null,
              state: buildConnectionState(name, entry, control),
            };
          }
          if (!control?.hasKey()) {
            return {
              workspace: null,
              needsSave: true,
              state: buildConnectionState(name, entry, control),
            };
          }
          const workspace = (await control.inspectWorkspace?.()) ?? null;
          return {
            workspace,
            state: buildConnectionState(name, entry, control),
          };
        }

        throw new Error(t.unknownMethod(method));
      }

      if (panel === MODEL_SETTINGS_PANEL) {
        const name = nameOf(args, t);
        const entry = host.entries().find((item) => item.name === name)?.entry;
        if (!entry) throw new Error(t.instanceRequired);
        const control = host.instance(name).control as UsageControl | undefined;
        const modelName = entry.spec?.model ?? '';
        const readFacts = () => control?.facts?.(modelName);
        const readFetchedAt = () => control?.catalogFetchedAt?.() ?? null;
        const withOverlay = (settings: ModelSettings): ModelSettingsResponse => {
          const overlay = opencodeI18n.clientOverlay(host.language);
          return overlay ? { ...settings, localeOverlay: overlay } : settings;
        };
        if (method === 'input-capabilities') {
          const { mimes = [] } = args[0] as { mimes?: unknown };
          if (
            !Array.isArray(mimes)
            || mimes.length > 128
            || mimes.some((mime) => typeof mime !== 'string' || !mime.includes('/') || mime.length > 256)
          ) {
            throw new Error(t.invalidMimeQuery);
          }
          return inputCapabilities(entry, readFacts(), mimes);
        }
        if (method === 'pricing-state') {
          // The connection editor uses "draft" for new entries. Saved OpenCode entries
          // already have an options object, even when no setting was explicitly chosen.
          if (host.editing && name === 'draft' && entry.options === undefined && billingOf(entry) === 'go') {
            const draft = { ...entry, options: { mirrorGoSpend: true } };
            host.save(name, draft);
            return withOverlay(modelSettings(draft, readFacts(), undefined, readFetchedAt()));
          }
          return withOverlay(modelSettings(entry, readFacts(), undefined, readFetchedAt()));
        }
        if (method === 'refresh-catalog') {
          const modelCount = (await control?.refreshCatalog?.()) ?? 0;
          const refreshedEntry = host.entries().find((item) => item.name === name)?.entry ?? entry;
          return {
            modelCount,
            settings: withOverlay(modelSettings(refreshedEntry, readFacts(), undefined, readFetchedAt())),
          };
        }
        const raw = args[0] as { model?: unknown; definitions?: unknown };
        if (method !== 'pricing-mirror' && raw.model !== entry.spec?.model) throw new Error(t.modelChanged);
        if (method === 'pricing-mirror') {
          const { enabled } = args[0] as { enabled?: unknown };
          if (billingOf(entry) !== 'go' || typeof enabled !== 'boolean') throw new Error(t.invalidGoMirror);
          host.save(name, { ...entry, options: { ...entry.options, mirrorGoSpend: enabled } });
        } else if (method === 'input-save') {
          const value = args[0] as { kind?: unknown; enabled?: unknown };
          if (!['image', 'audio', 'video', 'file'].includes(String(value.kind)) || typeof value.enabled !== 'boolean') {
            throw new Error(t.invalidInputSetting);
          }
          const state = modelSettings(entry, readFacts(), undefined, readFetchedAt());
          if (value.enabled && !state.inputs.find((input) => input.kind === value.kind)?.available) {
            throw new Error(t.unsupportedInput);
          }
          const options = { ...entry.options };
          if (value.enabled) options.attachments = 'auto';
          if (value.kind !== 'image') {
            options[value.kind === 'audio' ? 'inputAudio' : value.kind === 'video' ? 'inputVideo' : 'inputFiles'] = value.enabled;
          }
          host.save(name, { ...entry, options, ...(value.kind === 'image' ? { multimodal: value.enabled } : {}) });
        } else if (method === 'pricing-reset') {
          host.save(name, {
            ...entry,
            pricing: (entry.pricing ?? []).filter(
              (definition) => !definition.models.includes(String(raw.model)) && !definition.models.includes('*'),
            ),
          });
        } else if (method === 'pricing-save') {
          const definitions = validatePrices(raw.definitions, host.language);
          if (definitions.some((definition) => definition.models.length !== 1 || definition.models[0] !== raw.model)) {
            throw new Error(t.customPricesModelMismatch);
          }
          host.save(name, {
            ...entry,
            pricing: [
              ...(entry.pricing ?? []).filter(
                (definition) => !definition.models.includes(String(raw.model)) && !definition.models.includes('*'),
              ),
              ...definitions,
            ],
          });
        } else throw new Error(t.unknownMethod(method));
        const latest = host.entries().find((item) => item.name === name)!.entry;
        return withOverlay(modelSettings(latest, control?.facts?.(latest.spec?.model ?? ''), undefined, readFetchedAt()));
      }

      if (panel !== ALLOWANCE_PANEL) throw new Error(t.unknownMethod(panel));
      if (method !== 'read' && method !== 'local' && method !== 'model' && method !== 'state') {
        throw new Error(t.unknownMethod(method));
      }
      const name = nameOf(args, t);
      const entry = host.entries().find((item) => item.name === name)?.entry;
      if (!entry) throw new Error(t.instanceRequired);

      if (method === 'model') {
        const model = entry.spec?.model;
        if (!model) throw new Error(t.noModelPicked);
        const control = host.instance(name).control as UsageControl | undefined;
        const definition = prices(billingOf(entry), new Date().toISOString()).find((item) => item.models.includes(model));
        const rate = (meter: string): number | null =>
          definition?.rules.find((rule) => rule.meter === meter)?.perMillion ?? null;
        const contextWindow = host.instance(name).contextWindow?.(model) ?? null;
        const input = rate('uncachedInput');
        const output = rate('output');
        const money = (value: number | null): string | null => (value === null ? null : `$${value}`);
        const effectivePlan = control?.detectedGoPlan?.() ?? optionsOf(entry).goPlan;
        return {
          model,
          line: t.modelRates(
            model,
            contextWindow === null ? null : `${contextWindow.toLocaleString('en-US')} tokens`,
            money(input),
            money(output),
          ),
          contextWindow,
          monthlyLimit: monthlyLimit(model, effectivePlan),
          rates: {
            input,
            output,
            cachedInput: rate('cachedInput'),
            cacheWrite: rate('detail:cache_write'),
          },
        };
      }

      // Everything below reads allowance, so the reasons it cannot be read are stated as a value rather
      // than thrown: the panel shows them calmly, and a fresh endpoint shows no error at all.
      const overlay = opencodeI18n.clientOverlay(host.language);
      const blocked = (reason: string): ReadyState =>
        overlay ? { ready: false, reason, localeOverlay: overlay } : { ready: false, reason };
      const control = host.instance(name).control as UsageControl | undefined;
      if (method === 'state') {
        if (parseCustomConnection(entry.baseUrl)) return blocked(t.byokAllowanceNote);
        if (!parseGateway(entry.baseUrl)) return blocked(t.notGateway);
        if (billingOf(entry) !== 'go') return blocked(t.notGo);
        if (!control) return blocked(t.instanceRequired);
        if (host.editing) return blocked(t.notSaved);
        if (authModeOf(entry) === 'oauth') {
          if (!control.hasKey()) return blocked(t.oauthNotSignedIn);
        } else if (!control.hasKey()) {
          if (!entry.secret && !optionsOf(entry).keys) return blocked(t.noSecretName);
          return blocked(t.noSecretValue);
        }
        return overlay ? { ready: true, reason: null, localeOverlay: overlay } : { ready: true, reason: null };
      }

      if (parseCustomConnection(entry.baseUrl)) throw new Error(t.byokAllowanceNote);
      if (!parseGateway(entry.baseUrl)) throw new Error(t.notGateway);
      if (billingOf(entry) !== 'go') throw new Error(t.notGo);
      if (!control) throw new Error(t.instanceRequired);
      const advance = (): Record<UsageWindow, number | null> => ({
        rolling: control.advance('rolling'),
        weekly: control.advance('weekly'),
        monthly: control.advance('monthly'),
      });
      if (method === 'local') return { spend: control.spend(), advance: advance() };
      if (!control.hasKey()) throw new Error(authModeOf(entry) === 'oauth' ? t.oauthNotSignedIn : t.noKeyYet);
      const usage = await control.read();
      return { usage, spend: control.spend(), advance: advance(), readAt: new Date().toISOString() };
    },
  };
}
