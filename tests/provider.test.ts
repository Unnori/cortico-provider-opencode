import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { dryMountProvider } from 'cortico/extensions/dry-mount.ts';
import { aggregateUsage } from 'cortico/core/cost.ts';
import { CORE_DEFAULTS } from 'cortico/core/config.ts';
import { quotePrices, type PriceDefinition } from 'cortico/providers/pricebook.ts';
import { ProviderRegistry } from 'cortico/providers/registry.ts';
import { ProviderHub } from 'cortico/providers/webui/hub.ts';
import { ProviderSettings } from 'cortico/providers/webui/settings.ts';
import type { LLMProviderEntry } from 'cortico/core/types.ts';
import type { ProviderHost } from 'cortico/providers/base.ts';
import type { ProviderWebUiHost } from 'cortico/providers/webui/types.ts';
import type { GenerateOptions } from 'cortico/core/generation.ts';
import type { Request } from 'cortico/protocol/open-responses/index.ts';
import { message } from 'cortico/protocol/open-responses/context.ts';
import { usageCounters } from 'cortico/protocol/open-responses/context-helpers.ts';
import OPENCODE, { BILLING_OPTIONS, DEFAULT_BILLING, billingOf, protocolOf } from '../src/index.ts';
import { DEFAULT_PROTOCOL, keyNamesOf } from '../src/options.ts';
import { createKeyCursor } from '../src/rotation.ts';
import { baseUrlOf, familyOf, modelListUrl, parseGateway, PROTOCOLS, usageUrl } from '../src/address.ts';
import { modelsUrl } from '../src/catalog.ts';
import { USER_AGENT } from '../src/identity.ts';
import { GO_ROWS, CONSOLE_ROWS, monthlyLimit, prices, WINDOW_SHARE } from '../src/pricing.ts';
import { advancePercent, parseUsage } from '../src/usage.ts';
import { buildMessagesBody, MessagesAssembly } from '../src/anthropic.ts';
import { buildGeminiBody, GeminiAssembly, parseGeminiResponse } from '../src/gemini.ts';
import { SignatureStore } from '../src/signatures.ts';
import { opencodeWebUi, ALLOWANCE_PANEL } from '../src/webui/server.ts';
import { MODEL_SETTINGS_PANEL } from '../src/webui/model-settings.ts';
import { OpenCodeChat, OpenCodeProvider, OpenCodeResponses, SpendLedger } from '../src/native.ts';
import { guardedMedia, type DroppedImage } from '../src/images.ts';
import { createCatalog, pickFacts } from '../src/catalog.ts';
import { readUsage } from '../src/usage.ts';
import type { UsageControl } from '../src/usage.ts';
import { createServer } from 'node:http';
import { mkdirSync, writeFileSync } from 'node:fs';

let scratchDir: string;
beforeEach(() => { scratchDir = mkdtempSync(join(tmpdir(), 'opencode-provider-')); });
afterEach(() => rmSync(scratchDir, { recursive: true, force: true }));

const entry = (overrides: Partial<LLMProviderEntry> = {}): LLMProviderEntry => ({
  kind: 'opencode',
  baseUrl: 'https://opencode.ai/inference/go/openai/v1',
  secret: 'OPENCODE_KEY',
  ...overrides,
});

const host = (): ProviderHost => ({
  stateDir: scratchDir,
  secret: () => 'test-key',
  readBlob: () => null,
  keepThinking: () => true,
  log: { debug() {}, info() {}, warn() {}, error() {} },
} as unknown as ProviderHost);

describe('OpenCode provider', () => {
  it('accepts only PNG, JPEG and WebP when multimodal input is enabled', () => {
    const spec = { model: 'test', thinking: false };
    for (const mime of ['image/png', 'image/jpeg', 'image/webp']) {
      expect(OPENCODE.accepts(entry({ multimodal: true }), spec, mime)).toBe(true);
      expect(OPENCODE.accepts(entry({ multimodal: false }), spec, mime)).toBe(false);
    }
    for (const mime of ['image/gif', 'image/svg+xml', 'image/bmp', 'image/avif', 'text/plain']) {
      expect(OPENCODE.accepts(entry({ multimodal: true }), spec, mime)).toBe(false);
    }
  });
  it('dry mount reports no failures: the loader accepts it', () => {
    expect(dryMountProvider(OPENCODE, { scratchDir }).failures).toEqual([]);
  });

  it('declares the four dialects it speaks and its OAuth + API-key auth modes', () => {
    expect(OPENCODE.describe?.protocols).toEqual(['openai-responses', 'openai-chat', 'anthropic-messages', 'gemini']);
    expect(OPENCODE.describe?.auth).toEqual(['oauth', 'api-key']);
    expect(OPENCODE.describe?.local).toBe(false);
  });

  it('starts a new endpoint on a Go subscription over Chat, the native path for most models', () => {
    expect(DEFAULT_BILLING).toBe('go');
    expect(DEFAULT_PROTOCOL).toBe('chat');
    expect(protocolOf(entry())).toBe('chat');
    expect(billingOf(entry())).toBe('go');
    expect(OPENCODE.defaultBaseUrl).toBe('https://opencode.ai/inference/go/openai/v1');
  });

  it('rejects a protocol or account outside the declared values', () => {
    expect(() => OPENCODE.validateEntry?.(entry({ options: { protocol: 'grpc' } }), 'en')).toThrow(/responses \/ chat \/ anthropic \/ gemini/);
    expect(() => OPENCODE.validateEntry?.(entry({ options: { billing: 'auto' } }), 'en')).toThrow(/go \/ balance/);
    expect(() => OPENCODE.validateEntry?.(entry({ options: { protocol: 'anthropic', billing: 'balance' } }), 'en')).not.toThrow();
  });

  it('drops an option left empty rather than failing on it', () => {
    expect(OPENCODE.normalize?.(entry({ options: { protocol: '', billing: '' } })).options).toEqual({});
  });

  it('offers the four thinking levels, with the effort strings the gateway takes', () => {
    expect(OPENCODE.reasoningTiers.map((tier) => [tier.id, tier.thinking, tier.effort ?? null])).toEqual([
      ['off', false, null],
      ['low', true, 'low'],
      ['medium', true, 'medium'],
      ['high', true, 'high'],
    ]);
  });

  it('keeps the output cap below a small context window so the endpoint still validates', () => {
    const small = OPENCODE.normalize?.(entry({ spec: { model: 'tiny', thinking: false, contextWindow: 4000 } }));
    expect(small?.spec?.maxTokens).toBe(2000);
    expect(() => OPENCODE.validateEntry?.(small!, 'en')).not.toThrow();
  });

  it('fills the temperature and output cap a picked model starts with', () => {
    const filled = OPENCODE.normalize?.(entry({ spec: { model: 'glm-5.3', thinking: false } }));
    expect(filled?.spec?.temperature).toBe(1);
    expect(filled?.spec?.maxTokens).toBe(8192);
    // An operator's own values are kept.
    const kept = OPENCODE.normalize?.(entry({ spec: { model: 'glm-5.3', thinking: false, temperature: 0.2, maxTokens: 2048 } }));
    expect(kept?.spec?.temperature).toBe(0.2);
    expect(kept?.spec?.maxTokens).toBe(2048);
  });
});

describe('multimodal history replay', () => {
  class InspectableChat extends OpenCodeChat {
    body(request: Request, options: GenerateOptions): Record<string, unknown> { return this.buildResponseBody(request, options); }
  }
  class InspectableResponses extends OpenCodeResponses {
    body(request: Request, options: GenerateOptions): Record<string, unknown> { return this.buildResponseBody(request, options); }
  }

  function bodyBuilder(protocol: 'chat' | 'responses' | 'anthropic' | 'gemini', media: ReturnType<typeof guardedMedia>) {
    const clientOptions = { baseUrl: 'https://example.invalid/v1', media };
    const chat = new InspectableChat(clientOptions);
    const responses = new InspectableResponses(clientOptions);
    return (request: Request, options: GenerateOptions): Record<string, unknown> => {
      if (protocol === 'chat') return chat.body(request, options);
      if (protocol === 'responses') return responses.body(request, options);
      if (protocol === 'anthropic') return buildMessagesBody(request, options, media);
      return buildGeminiBody(request, options, media);
    };
  }

  it.each(['chat', 'responses', 'anthropic', 'gemini'] as const)('keeps %s requests usable when history contains GIFs, including mislabeled ones', (protocol) => {
    const gif = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a6ioAAAAASUVORK5CYII=', 'base64');
    const blobs = new Map([['gif', gif], ['mislabeled', gif], ['png', png]]);
    const dropped: DroppedImage[] = [];
    const media = guardedMedia({ enabled: () => true, read: (handle) => blobs.get(handle) ?? null, onDropped: (info) => dropped.push(info) });
    const build = bodyBuilder(protocol, media);
    const history = [message('user', 'saved GIF fallback; mislabeled GIF fallback; valid PNG fallback', { blobs: [
      { handle: 'gif', mime: 'image/gif', fallbackText: 'saved GIF fallback' },
      { handle: 'mislabeled', mime: 'image/png', fallbackText: 'mislabeled GIF fallback' },
      { handle: 'png', mime: 'image/png', fallbackText: 'valid PNG fallback' },
    ] })];
    const original = structuredClone(history[0]);
    for (let turn = 0; turn < 3; turn++) {
      history.push(message('user', `follow-up ${turn}`));
      const body = JSON.stringify(build({ model: 'test', input: [] }, {
        nativeSpec: { model: 'test', thinking: false }, context: history,
      }));
      expect(body).toContain('saved GIF fallback');
      expect(body).toContain('mislabeled GIF fallback');
      expect(body).toContain(`follow-up ${turn}`);
      expect(body).toContain(png.toString('base64'));
      expect(body).not.toContain(gif.toString('base64'));
      expect(body).not.toContain('data:image/gif;base64,');
    }
    expect(history[0]).toEqual(original);
    expect(dropped).toHaveLength(6);
    expect(dropped.every((info) => info.reason === 'unsupported-format' && info.mime === 'image/gif')).toBe(true);
  });

  it.each(['chat', 'responses', 'anthropic', 'gemini'] as const)('applies %s crowded limits to the first image, counts duplicate handles and resets per request', (protocol) => {
    const small = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a6ioAAAAASUVORK5CYII=', 'base64');
    const large = Buffer.from(small);
    large.writeUInt32BE(8192, 16);
    const media = guardedMedia({ enabled: () => true, read: (handle) => handle === 'large' ? large : small });
    const build = bodyBuilder(protocol, media);
    const blobs = [
      { handle: 'large', mime: 'image/png', fallbackText: 'large fallback' },
      ...Array.from({ length: 14 }, () => ({ handle: 'same-small', mime: 'image/png', fallbackText: 'small' })),
    ];
    const options = { nativeSpec: { model: 'test', thinking: false }, context: [message('user', 'large fallback', { blobs })] };
    const crowded = JSON.stringify(build({ model: 'test', input: [] }, options));
    expect(crowded).not.toContain(large.toString('base64'));
    expect(crowded).toContain(small.toString('base64'));
    expect(crowded).toContain('large fallback');
    const next = JSON.stringify(build({ model: 'test', input: [] }, {
      ...options, context: [message('user', 'one image', { blobs: [blobs[0]] })],
    }));
    expect(next).toContain(large.toString('base64'));
    expect(JSON.stringify(build({ model: 'test', input: [] }, options))).not.toContain(large.toString('base64'));
  });

  it.each(['chat', 'responses', 'anthropic', 'gemini'] as const)('filters native inline GIFs before the %s transport sends a request', async (protocol) => {
    const gif = 'R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
    const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a6ioAAAAASUVORK5CYII=';
    const replies = {
      chat: { id: 'chat_1', model: 'test', choices: [{ index: 0, message: { role: 'assistant', content: 'ok' }, finish_reason: 'stop' }] },
      responses: { id: 'resp_1', model: 'test', status: 'completed', output: [{ type: 'message', id: 'msg_1', role: 'assistant', status: 'completed', content: [{ type: 'output_text', text: 'ok', annotations: [] }] }] },
      anthropic: { id: 'msg_1', type: 'message', model: 'test', role: 'assistant', content: [{ type: 'text', text: 'ok' }], stop_reason: 'end_turn' },
      gemini: { candidates: [{ content: { role: 'model', parts: [{ text: 'ok' }] }, finishReason: 'STOP' }] },
    };
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify(replies[protocol]), {
      headers: { 'Content-Type': 'application/json' },
    }));
    try {
      const instance = OPENCODE.create('inline', entry({ multimodal: true, options: { protocol } }), host());
      const request: Request = { model: 'test', input: [{ type: 'message', role: 'user', content: [
        { type: 'input_text', text: 'keep talking' },
        { type: 'input_image', image_url: `data:image/png;base64,${gif}` },
        { type: 'input_image', image_url: `data:image/gif;base64,${png}` },
      ] }] };
      const original = structuredClone(request);
      await instance.client.respond(request, { nativeSpec: { model: 'test', thinking: false } });
      expect(fetchMock).toHaveBeenCalledOnce();
      const body = String(fetchMock.mock.calls[0][1]?.body);
      expect(body).toContain('keep talking');
      expect(body).toContain('Attachment omitted');
      expect(body).toContain(png);
      expect(body).not.toContain(gif);
      expect(body).not.toContain('data:image/gif;base64,');
      expect(request).toEqual(original);
    } finally {
      fetchMock.mockRestore();
    }
  });
});

describe('gateway address', () => {
  it('reads the gateway root and ignores the family the URL happens to name', () => {
    expect(parseGateway('https://opencode.ai/inference/go/openai/v1')).toEqual({ root: 'https://opencode.ai/inference' });
    expect(parseGateway('https://opencode.ai/inference/anthropic/v1')).toEqual({ root: 'https://opencode.ai/inference' });
    expect(parseGateway('https://proxy.example.com/v1')).toBeNull();
  });

  it('takes the family from the protocol and the segment from the account', () => {
    const gateway = parseGateway('https://opencode.ai/inference/go/openai/v1')!;
    expect(familyOf('responses')).toBe('openai/v1');
    expect(familyOf('chat')).toBe('openai/v1');
    expect(familyOf('anthropic')).toBe('anthropic/v1');
    expect(baseUrlOf(gateway, 'go', 'responses')).toBe('https://opencode.ai/inference/go/openai/v1');
    expect(baseUrlOf(gateway, 'balance', 'responses')).toBe('https://opencode.ai/inference/openai/v1');
    expect(baseUrlOf(gateway, 'go', 'anthropic')).toBe('https://opencode.ai/inference/go/anthropic/v1');
  });

  it('asks the gateway root for the model list and the Go usage windows', () => {
    const gateway = parseGateway('https://opencode.ai/inference/go/openai/v1')!;
    expect(modelListUrl(gateway, 'go')).toBe('https://opencode.ai/inference/go/v1/models');
    expect(modelListUrl(gateway, 'balance')).toBe('https://opencode.ai/inference/v1/models');
    expect(usageUrl(gateway)).toBe('https://opencode.ai/inference/go/v1/usage');
    expect(modelsUrl('https://proxy.example.com/v1/', 'go')).toBe('https://proxy.example.com/v1/models');
  });

  it('declares exactly three protocols and two accounts', () => {
    expect([...PROTOCOLS]).toEqual(['responses', 'chat', 'anthropic', 'gemini']);
    expect([...BILLING_OPTIONS]).toEqual(['go', 'balance']);
  });
});

describe('endpoint wiring', () => {
  it('offers a client, a control object and the model list', () => {
    const instance = OPENCODE.create('main', entry(), host());
    expect(instance.client).toBeDefined();
    expect(instance.control).toBeDefined();
    expect(typeof instance.listModels).toBe('function');
  });

  it('keys compatibility by endpoint, protocol and account', () => {
    const instance = OPENCODE.create('main', entry({ options: { protocol: 'chat', billing: 'balance' } }), host());
    expect(instance.compatibilityKey?.()).toEqual(['main', 'chat', 'balance']);
  });

  it('identifies itself to the gateway', () => {
    expect(USER_AGENT).toMatch(/^cortico-provider-opencode\//);
  });
});

describe('prices', () => {
  const at = '2026-10-28T00:00:00.000Z';

  it('prices a balance request as money spent and a Go request as allowance consumed', () => {
    expect(prices('balance', at).every((definition) => definition.basis === 'marginal')).toBe(true);
    expect(prices('go', at).every((definition) => definition.basis === 'equivalent')).toBe(true);
  });

  it('mirrors the effective Go quote on opt-in and preserves manual marginal prices', () => {
    const request = { model: 'gemini-4-argon' };
    const time = { startedAt: at, requestedServiceTier: null };
    const quotes = (connection: LLMProviderEntry, model = request.model) =>
      quotePrices(connection, { model }, time, OPENCODE.prices(connection, { model }, time));
    const enabled = entry({ options: { mirrorGoSpend: true } });
    expect(quotes(entry()).map(q => q.basis)).toEqual(['equivalent']);
    expect(quotes(enabled).map(q => q.basis)).toEqual(['equivalent', 'marginal']);
    expect(quotes({ ...enabled, options: { ...enabled.options, billing: 'balance' } }).map(q => q.basis)).toEqual(['marginal']);
    expect(quotes(enabled, 'unknown-model')).toEqual([]);

    const custom: PriceDefinition = {
      models: ['*'], currency: 'USD', basis: 'equivalent', source: 'custom', rules: [{ meter: 'output', perMillion: 8 }],
      inputBands: [{ from: 100, rules: [{ meter: 'output', perMillion: 20 }] }],
    };
    const overridden = { ...enabled, pricing: [custom] };
    const [equivalent, mirrored] = quotes(overridden);
    expect(mirrored).toMatchObject({ rules: equivalent.rules, inputBands: equivalent.inputBands });
    expect(mirrored.source).toContain('OpenCode Go subscription estimate');
    const marginal: PriceDefinition = { ...custom, basis: 'marginal', rules: [{ meter: 'output', perMillion: 3 }] };
    expect(quotes({ ...overridden, pricing: [custom, marginal] })[1]).toMatchObject({ source: 'custom', rules: marginal.rules });
  });

  it('saves the Go report setting in the endpoint draft and prices new host calls without doubling allowance', async () => {
    const model = 'gemini-4-argon';
    let connection = entry({ spec: { model, thinking: false } });
    const panel = opencodeWebUi({
      language: 'zh', editing: true, entries: () => [{ name: 'test', entry: connection }],
      instance: () => ({ client: {} as never }), save: (_name, next) => { connection = next; },
    });
    const setting = (enabled: unknown) => panel.invoke!(MODEL_SETTINGS_PANEL, 'pricing-mirror', [{ name: 'test', model, enabled }]);
    await expect(setting('true')).rejects.toThrow('无效的 Go 折算同步设置');
    await expect(setting(true)).resolves.toMatchObject({ mirrorGoSpend: true });
    expect(connection.options?.mirrorGoSpend).toBe(true);
    expect(connection.pricing).toBeUndefined();

    const registry = new ProviderRegistry(() => ({ test: connection }), { ...host(), stateRoot: scratchDir }, [OPENCODE], { OPENCODE_KEY: 'test-key' });
    const fetch = vi.fn(async () => Response.json({
      id: 'chat_pricing', model, choices: [{ index: 0, message: { role: 'assistant', content: 'ok' }, finish_reason: 'stop' }],
      usage: { prompt_tokens: 5000, completion_tokens: 1000, total_tokens: 6000, prompt_tokens_details: { cached_tokens: 0 }, cost: 0 },
    }));
    vi.stubGlobal('fetch', fetch);
    try {
      const { attempts: [attempt] } = await registry.bind('test').respond!({ model, input: 'hello' });
      expect(fetch).toHaveBeenCalledOnce();
      expect(attempt.charges).toHaveLength(2);
      const amount = attempt.charges.find(charge => charge.quote.basis === 'equivalent')?.amount;
      expect(amount).toBeCloseTo(.04);
      expect((registry.resolve('test').control as UsageControl).spend()[model]).toBeCloseTo(.04);
      const usage = usageCounters(attempt.meters);
      const rows = [{ ...usage, reasoningTokens: usage.reasoningTokens ?? 0, attempt, model, ts: attempt.startedAt, sessionId: 'main', role: 'main', label: 'main' }];
      expect(aggregateUsage(rows, { bucket: 'day' }).totals.cost).toBeCloseTo(.04);
      expect(aggregateUsage(rows, { bucket: 'day', basis: 'equivalent' }).totals.cost).toBeCloseTo(.04);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('defaults new Go editor drafts to mirroring and preserves saved choices', async () => {
    const root = join(scratchDir, 'providers');
    const configFile = join(scratchDir, 'config.json');
    mkdirSync(root);
    writeFileSync(configFile, '{}');
    const config = structuredClone(CORE_DEFAULTS);
    const registry = new ProviderRegistry(() => config.providers, { ...host(), stateRoot: root }, [OPENCODE]);
    const settings = new ProviderSettings(config, registry, configFile, root, [OPENCODE]);
    const hub = new ProviderHub(config, registry, settings, configFile, root, [OPENCODE]);
    const fresh = { kind: 'opencode', baseUrl: OPENCODE.defaultBaseUrl, spec: { model: '', thinking: false } };
    const preview = (connection: LLMProviderEntry) => hub.preview('draft', connection, MODEL_SETTINGS_PANEL, 'pricing-state', [{ name: 'draft' }], 'en');

    const draft = await preview(fresh);
    expect(draft.result).toMatchObject({ mirrorGoSpend: true });
    expect(draft.entry.options).toEqual({ mirrorGoSpend: true });
    expect(hub.list('en').providers).toHaveLength(0);
    const spec = { model: 'gemini-4-argon', thinking: false };
    const saved = hub.save(null, { name: 'Go', entry: { ...draft.entry, spec }, secretValue: 'fixture-key' }, 'en');
    expect(saved.quotes[0].quotes.map(quote => quote.basis)).toEqual(['equivalent', 'marginal']);

    const disabled = await hub.preview('draft', draft.entry, MODEL_SETTINGS_PANEL, 'pricing-mirror', [{ name: 'draft', enabled: false }], 'en');
    expect((await preview(disabled.entry)).entry.options).toEqual({ mirrorGoSpend: false });
    const legacy = hub.save(null, { name: 'draft', entry: { ...fresh, spec }, secretValue: 'fixture-key' }, 'en');
    expect((await preview(legacy.entry)).result).toMatchObject({ mirrorGoSpend: false });
    expect((await preview({ ...fresh, baseUrl: 'https://opencode.ai/inference/openai/v1' })).result).toMatchObject({ mirrorGoSpend: null });
  });

  it.each([false, true])('records a Go balance fallback at the reported charge with mirroring set to %s', async mirrorGoSpend => {
    const model = 'gemini-4-argon';
    const request = { model, input: 'hello' };
    const connection = entry({ options: { mirrorGoSpend } });
    const ledger = new SpendLedger();
    const client = new OpenCodeProvider({ baseUrl: 'https://fixture.invalid', protocol: 'chat', ledger, keepThinking: () => false });
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({
      id: 'chat_balance', model, choices: [{ index: 0, message: { role: 'assistant', content: 'ok' }, finish_reason: 'stop' }],
      usage: {
        cost: 0.075, prompt_tokens: 10000, completion_tokens: 1000, total_tokens: 11000,
        opencode: { billing_source: 'balance', list_cost: 0.075, tokens: { input: 10000, output: 1000, cache_read: 0 } },
      },
    })));
    try {
      const { attempts: [attempt] } = await client.respond(request, {
        quote: at => quotePrices(connection, request, at, OPENCODE.prices(connection, request, at)),
      });
      expect(attempt.charges.map(charge => charge.quote.basis)).toEqual(['equivalent', 'marginal']);
      const [estimate, actual] = attempt.charges;
      expect(actual).toMatchObject({ amount: 0.075, knownAmount: 0.075, missing: [], quote: { currency: 'USD', source: 'OpenCode reported balance charge' } });
      expect(actual.lines).toMatchObject([{ meter: 'detail:opencode_balance_charge', quantity: 0.075, unit: 'USD', amount: 0.075 }]);
      expect(estimate.amount).toBeCloseTo(0.06);
      expect(ledger.snapshot()).toEqual({});
      const usage = usageCounters(attempt.meters);
      const rows = [{ ...usage, reasoningTokens: usage.reasoningTokens ?? 0, attempt, model, ts: attempt.startedAt, sessionId: 'main', role: 'main', label: 'main' }];
      expect(aggregateUsage(rows, { bucket: 'day' }).totals.cost).toBe(0.075);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('keeps a reported balance debit on a failed response before it reaches the host ledger', async () => {
    const model = 'fixture';
    const client = new OpenCodeProvider({ baseUrl: 'https://fixture.invalid', protocol: 'responses', keepThinking: () => false });
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({
      id: 'resp_failed', model, output: [], status: 'failed', error: { code: 'server_error', message: 'fixture failure' },
      usage: { cost: 0.0125, opencode: { billing_source: 'balance' } },
    })));
    try {
      await expect(client.respond({ model, input: 'hello' }, { diagnostic: true })).rejects.toMatchObject({
        attempts: [{ outcome: 'failed', charges: [{ amount: 0.0125, quote: { basis: 'marginal' } }] }],
      });
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('keeps the two pages apart, because they list different models at different rates', () => {
    const consoleModels = new Set(CONSOLE_ROWS.map((row) => row.id));
    const goModels = new Set(GO_ROWS.map((row) => row.id));
    expect([...goModels].some((model) => !consoleModels.has(model))).toBe(true);
    expect(consoleModels.size).toBeGreaterThan(goModels.size);
  });

  it('states every rate in USD per model, and no model twice', () => {
    for (const billing of ['balance', 'go'] as const) {
      const definitions = prices(billing, at);
      expect(definitions.every((definition) => definition.currency === 'USD')).toBe(true);
      const models = definitions.flatMap((definition) => definition.models);
      expect(new Set(models).size).toBe(models.length);
      expect(definitions.every((definition) => definition.rules.length > 0)).toBe(true);
    }
  });

  it('moves a long prompt onto the band the page states', () => {
    const haiku = prices('go', at).find((definition) => definition.models.includes('claude-haiku-5-5'));
    expect(haiku?.inputBands?.[0]?.from).toBe(100_001);
  });

  it('bills Go DeepSeek at peak hours only, the rest of the week off-peak', () => {
    const rate = (date: string) => prices('go', date).find(definition => definition.models.includes('deepseek-v4-pro'))?.rules.find(rule => rule.meter === 'uncachedInput')?.perMillion;
    expect(rate('2026-11-16T02:00:00Z')).toBe(1.32);
    expect(rate('2026-11-16T05:00:00Z')).toBe(0.66);
    expect(rate('2026-11-15T02:00:00Z')).toBe(0.66);
  });

  it('uses current list price for expired promos and applies active dated discount windows', () => {
    const rateAt = (model: string, date: string) => prices('balance', date)
      .find((definition) => definition.models.includes(model))
      ?.rules.find((rule) => rule.meter === 'uncachedInput')?.perMillion;
    expect(rateAt('gemini-4-argon', '2026-12-02T00:00:00.000Z')).toBe(4);
    expect(rateAt('gemini-3.6-flash', '2026-12-02T00:00:00.000Z')).toBe(0.75);
    expect(rateAt('gemini-3.6-flash', '2027-01-01T00:00:00.000Z')).toBe(1.5);
  });

  it('states the monthly allowance the Go page gives each model', () => {
    expect(monthlyLimit('claude-haiku-5-5')).toBe(15);
    expect(monthlyLimit('deepseek-v4.1-flash')).toBe(100);
    expect(monthlyLimit('not-a-model')).toBeNull();
  });
});

describe('allowance', () => {
  it('reads the three windows and their reset times', () => {
    const usage = parseUsage({
      usage: {
        rolling: { status: 'ok', percent: 12.5, resetsAt: '2026-10-28T05:00:00.000Z' },
        weekly: { status: 'ok', percent: 40, resetsAt: '2026-11-02T00:00:00.000Z' },
        monthly: { status: 'rate-limited', percent: 100, resetsAt: '2026-11-01T00:00:00.000Z' },
      },
    });
    expect(usage.rolling.percent).toBe(12.5);
    expect(usage.monthly.status).toBe('rate-limited');
  });

  it('refuses a window without a percentage or a reset time', () => {
    const window = { status: 'ok', percent: 10, resetsAt: '2026-10-28T05:00:00.000Z' };
    expect(() => parseUsage({ usage: { rolling: window, weekly: { ...window, percent: 'ten' }, monthly: window } })).toThrow(/percentage/);
    expect(() => parseUsage({ usage: { rolling: window, weekly: window, monthly: { ...window, resetsAt: 'soon' } } })).toThrow(/reset/);
    expect(() => parseUsage({})).toThrow(/usage object/);
  });

  it('turns local spend into a share of each window, using the model’s monthly allowance', () => {
    // $3 of a $15 monthly allowance is 100% of the 5-hour window, 40% of the week and 20% of the month.
    const spend = { 'claude-haiku-5-5': 3 };
    expect(WINDOW_SHARE).toEqual({ rolling: 0.2, weekly: 0.5, monthly: 1 });
    expect(advancePercent(spend, 'rolling')).toBeCloseTo(100, 6);
    expect(advancePercent(spend, 'weekly')).toBeCloseTo(40, 6);
    expect(advancePercent(spend, 'monthly')).toBeCloseTo(20, 6);
  });

  it('attributes nothing when no model in the ledger states an allowance', () => {
    expect(advancePercent({ 'not-a-model': 3 }, 'monthly')).toBeNull();
    expect(advancePercent({}, 'monthly')).toBeNull();
  });

  it('keeps the ledger per model and clears it after a read', () => {
    const ledger = new SpendLedger();
    ledger.add('glm-5.3', 0.25);
    ledger.add('glm-5.3', 0.25);
    ledger.add('kimi-k3', 1);
    expect(ledger.snapshot()).toEqual({ 'glm-5.3': 0.5, 'kimi-k3': 1 });
    ledger.clear();
    expect(ledger.snapshot()).toEqual({});
  });
});

describe('allowance panel', () => {
  const webUiHost = (entries: LLMProviderEntry[], control: unknown): ProviderWebUiHost => ({
    language: 'en',
    entries: () => entries.map((value, index) => ({ name: index === 0 ? 'main' : `other${index}`, entry: value })),
    instance: () => ({ client: {} as never, control }),
    save: () => {},
  });

  it('lists the connection switchboard and host blocks without duplicate endpoint section', () => {
    const panels = opencodeWebUi(webUiHost([entry()], {})).panels ?? [];
    expect(panels.map((panel) => panel.id)).toEqual(['connection', 'model', ALLOWANCE_PANEL, 'model-settings', 'protocol']);
    expect(opencodeWebUi(webUiHost([entry()], {})).config).toEqual([]);
  });

  it('answers a local read without touching the gateway', async () => {
    const control = {
      read: async () => { throw new Error('network must not be reached'); },
      spend: () => ({ 'glm-5.3': 0.5 }),
      advance: (window: string) => (window === 'monthly' ? 1.5 : null),
    };
    const contribution = opencodeWebUi(webUiHost([entry()], control));
    const state = await contribution.invoke?.(ALLOWANCE_PANEL, 'local', [{ name: 'main' }]);
    expect(state).toEqual({ spend: { 'glm-5.3': 0.5 }, advance: { rolling: null, weekly: null, monthly: 1.5 } });
  });

  it('refuses a balance endpoint instead of drawing empty bars', async () => {
    const contribution = opencodeWebUi(webUiHost([entry({ options: { billing: 'balance' } })], {}));
    await expect(contribution.invoke?.(ALLOWANCE_PANEL, 'read', [{ name: 'main' }])).rejects.toThrow(/balance/);
  });

  it('refuses an address that is not an OpenCode gateway', async () => {
    const contribution = opencodeWebUi(webUiHost([entry({ baseUrl: 'https://proxy.example.com/v1' })], {}));
    await expect(contribution.invoke?.(ALLOWANCE_PANEL, 'read', [{ name: 'main' }])).rejects.toThrow(/gateway/);
  });

  it('refuses a method it does not have', async () => {
    const contribution = opencodeWebUi(webUiHost([entry()], {}));
    await expect(contribution.invoke?.(ALLOWANCE_PANEL, 'reset', [{ name: 'main' }])).rejects.toThrow(/reset/);
  });
});

describe('Messages dialect', () => {
  const request = {
    model: 'claude-sonnet-5-5',
    instructions: 'be brief',
    input: [
      { type: 'message', role: 'user', content: [{ type: 'input_text', text: 'hi' }] },
    ],
  } as never;
  const options = { nativeSpec: { model: 'claude-sonnet-5-5', thinking: false, maxTokens: 256 } } as never;

  it('sends instructions as the system prompt and states a max_tokens', () => {
    const body = buildMessagesBody(request, options) as Record<string, unknown>;
    expect(body.model).toBe('claude-sonnet-5-5');
    expect(body.system).toBe('be brief');
    expect(body.max_tokens).toBe(256);
    expect(Array.isArray(body.messages)).toBe(true);
  });

  it('defaults max_tokens when the endpoint states none', () => {
    const body = buildMessagesBody(request, { nativeSpec: { model: 'm', thinking: false } } as never) as Record<string, unknown>;
    expect(typeof body.max_tokens).toBe('number');
  });

  it('translates a text stream into items and meters', () => {
    const assembly = new MessagesAssembly(request);
    const events: unknown[] = [];
    const emit = (event: unknown): void => { events.push(event); };
    assembly.feed({ type: 'message_start', message: { id: 'msg_1', model: 'claude-sonnet-5-5' } }, emit as never);
    assembly.feed({ type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } }, emit as never);
    assembly.feed({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: 'hello' } }, emit as never);
    assembly.feed({ type: 'content_block_stop', index: 0 }, emit as never);
    assembly.feed({ type: 'message_delta', delta: { stop_reason: 'end_turn' }, usage: { input_tokens: 10, output_tokens: 2 } }, emit as never);
    const response = assembly.finish(emit as never);
    expect(response.status).toBe('completed');
    const message = response.output.find((item) => item.type === 'message') as { content: Array<{ text: string }> } | undefined;
    expect(message?.content[0].text).toBe('hello');
    expect(assembly.meters().output).toBe(2);
    expect(events.length).toBeGreaterThan(0);
  });

  it('closes a tool call with its complete arguments', () => {
    const assembly = new MessagesAssembly(request);
    const emit = (): void => {};
    assembly.feed({ type: 'message_start', message: { id: 'msg_2', model: 'm' } }, emit as never);
    assembly.feed({ type: 'content_block_start', index: 0, content_block: { type: 'tool_use', id: 'toolu_1', name: 'echo' } }, emit as never);
    assembly.feed({ type: 'content_block_delta', index: 0, delta: { type: 'input_json_delta', partial_json: '{"a":' } }, emit as never);
    assembly.feed({ type: 'content_block_delta', index: 0, delta: { type: 'input_json_delta', partial_json: '1}' } }, emit as never);
    assembly.feed({ type: 'content_block_stop', index: 0 }, emit as never);
    assembly.feed({ type: 'message_delta', delta: { stop_reason: 'tool_use' }, usage: { input_tokens: 5, output_tokens: 3 } }, emit as never);
    const response = assembly.finish(emit as never);
    const call = response.output.find((item) => item.type === 'function_call') as { name: string; arguments: string } | undefined;
    expect(call?.name).toBe('echo');
    expect(JSON.parse(call!.arguments)).toEqual({ a: 1 });
  });
});

describe('Gemini dialect', () => {
  const request = {
    model: 'gemini-3-flash',
    instructions: 'be brief',
    input: [{ type: 'message', role: 'user', content: [{ type: 'input_text', text: 'hi' }] }],
  } as never;

  it('takes its own family path, with the model and the method in the request path', () => {
    const gateway = parseGateway('https://opencode.ai/inference/go/openai/v1')!;
    expect(familyOf('gemini')).toBe('google/v1beta');
    expect(baseUrlOf(gateway, 'go', 'gemini')).toBe('https://opencode.ai/inference/go/google/v1beta');
    expect(baseUrlOf(gateway, 'balance', 'gemini')).toBe('https://opencode.ai/inference/google/v1beta');
  });

  it('sends contents, a system instruction and a token limit', () => {
    const body = buildGeminiBody(request, { nativeSpec: { model: 'gemini-3-flash', thinking: false, maxTokens: 128 } } as never) as Record<string, any>;
    expect(body.systemInstruction.parts[0].text).toBe('be brief');
    expect(body.generationConfig.maxOutputTokens).toBe(128);
    expect(body.contents[0].role).toBe('user');
    expect(body.contents[0].parts[0].text).toBe('hi');
  });

  it('names a tool result after the call it answers', () => {
    const withTool = {
      model: 'm',
      input: [
        { type: 'message', role: 'user', content: [{ type: 'input_text', text: 'go' }] },
        { type: 'function_call', call_id: 'call_9', name: 'echo', arguments: '{"a":1}' },
        { type: 'function_call_output', call_id: 'call_9', output: 'done' },
      ],
    } as never;
    const body = buildGeminiBody(withTool, { nativeSpec: { model: 'm', thinking: false } } as never) as Record<string, any>;
    const model = body.contents.find((turn: any) => turn.role === 'model');
    expect(model.parts[0].functionCall).toEqual({ name: 'echo', args: { a: 1 } });
    const user = body.contents[body.contents.length - 1];
    expect(user.parts[0].functionResponse.name).toBe('echo');
  });

  it('translates a stream into text, thinking, a tool call and meters', () => {
    const assembly = new GeminiAssembly(request);
    const emit = (): void => {};
    assembly.feed({ candidates: [{ content: { parts: [{ text: 'hel' }] } }] }, emit as never);
    assembly.feed({ candidates: [{ content: { parts: [{ text: 'lo' }] } }] }, emit as never);
    assembly.feed({ candidates: [{ content: { parts: [{ text: 'why', thought: true }] } }] }, emit as never);
    assembly.feed({ candidates: [{ content: { parts: [{ functionCall: { name: 'echo', args: { a: 1 } } }] } }] }, emit as never);
    assembly.feed({ candidates: [{ content: { parts: [] }, finishReason: 'STOP' }], usageMetadata: { promptTokenCount: 7, candidatesTokenCount: 4 } }, emit as never);
    const response = assembly.finish(emit as never);
    expect(response.status).toBe('completed');
    const message = response.output.find((item) => item.type === 'message') as any;
    expect(message.content[0].text).toBe('hello');
    const call = response.output.find((item) => item.type === 'function_call') as any;
    expect(call.name).toBe('echo');
    expect(assembly.meters().output).toBe(4);
  });

  it('reports a stream cut without a finish reason', () => {
    const assembly = new GeminiAssembly(request);
    const emit = (): void => {};
    assembly.feed({ candidates: [{ content: { parts: [{ text: 'done' }] } }] }, emit as never);
    expect(() => assembly.finish(emit as never)).toThrow('without finishReason');
  });

  it('maps a token-limit stop to an incomplete response', () => {
    const assembly = new GeminiAssembly(request);
    const emit = (): void => {};
    assembly.feed({ candidates: [{ content: { parts: [{ text: 'cut' }] }, finishReason: 'MAX_TOKENS' }] }, emit as never);
    const response = assembly.finish(emit as never);
    expect(response.status).toBe('incomplete');
    expect(response.incomplete_details?.reason).toBe('max_output_tokens');
  });

  it('reads a whole response the same way as a stream', () => {
    const parsed = parseGeminiResponse({
      candidates: [{ content: { parts: [{ text: 'hi there' }] }, finishReason: 'STOP' }],
      usageMetadata: { promptTokenCount: 3, candidatesTokenCount: 2 },
    }, request);
    expect(parsed.response.status).toBe('completed');
    expect(parsed.meters.output).toBe(2);
  });
});
describe('the fixes the first field test needed', () => {
  it('drops an empty model so the list can be fetched before a model is picked', () => {
    const empty = entry({ spec: { model: '', thinking: false } as never });
    expect(OPENCODE.normalize?.(empty).spec).toBeUndefined();
    const picked = entry({ spec: { model: 'glm-5.3', thinking: false } });
    expect(OPENCODE.normalize?.(picked).spec?.model).toBe('glm-5.3');
  });

  it('accepts an endpoint with no model at all', () => {
    expect(() => OPENCODE.validateEntry?.(OPENCODE.normalize?.(entry()) ?? entry(), 'en')).not.toThrow();
  });

  it('always sends a session id, because the Go endpoints refuse a request without one', async () => {
    const seen: Record<string, string | string[] | undefined> = {};
    const server = createServer((req, res) => {
      seen['x-opencode-session'] = req.headers['x-opencode-session'];
      seen['user-agent'] = req.headers['user-agent'];
      seen.authorization = req.headers.authorization;
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ id: 'resp_1', model: 'm', output: [], status: 'completed' }));
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    const port = typeof address === 'object' && address ? address.port : 0;
    try {
      const client = new OpenCodeResponses({ baseUrl: `http://127.0.0.1:${port}`, apiKey: 'test-key' });
      // The connectivity probe passes no sessionId; the header must still be there.
      await client.respond({ model: 'm', input: [] } as never, { diagnostic: true });
      expect(typeof seen['x-opencode-session']).toBe('string');
      expect(String(seen['x-opencode-session'])).not.toHaveLength(0);
      expect(seen['user-agent']).toBe(USER_AGENT);
      expect(seen.authorization).toBe('Bearer test-key');
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it('reports why the usage read failed instead of a bare status', async () => {
    const server = createServer((req, res) => {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: { message: 'this key has no Go subscription' } }));
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    const port = typeof address === 'object' && address ? address.port : 0;
    try {
      const gateway = { root: `http://127.0.0.1:${port}` };
      await expect(readUsage(gateway, 'test-key', 'session-1')).rejects.toThrow(/401.*no Go subscription/);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it('reads facts for a model from the catalogue, OpenCode’s section first', () => {
    const catalog = {
      other: { models: { 'glm-5.3': { name: 'Wrong', limit: { context: 1, output: 1 } } } },
      opencode: { models: { 'glm-5.3': { name: 'GLM 5.3', limit: { context: 200_000, output: 8_192 }, modalities: { input: ['text', 'image'] } } } },
    };
    const facts = pickFacts(catalog, ['glm-5.3', 'missing']);
    expect(facts['glm-5.3']).toEqual({ name: 'GLM 5.3', context: 200_000, output: 8_192, images: true, input: ['text', 'image'] });
    expect(facts.missing).toBeUndefined();
  });
});
describe('catalogue cache timing', () => {
  it('answers a context window that another instance wrote after this one was built', async () => {
    const cacheFile = join(scratchDir, 'models.json');
    const before = createCatalog({ baseUrl: 'https://opencode.ai/inference/go/openai/v1', billing: 'go', cacheFile });
    // The endpoint editor asks this right after a list was fetched; here the list wrote the file later.
    expect(before.contextWindow('glm-5.3')).toBeUndefined();
    writeFileSync(cacheFile, JSON.stringify({
      fetchedAt: new Date().toISOString(),
      models: { 'glm-5.3': { name: 'GLM 5.3', context: 1_000_000, output: 131_072, images: false } },
    }));
    expect(before.contextWindow('glm-5.3')).toBe(1_000_000);
  });
});
describe('usage authentication', () => {
  it('retries a rejected key with the other header and remembers the one that worked', async () => {
    let bearerTries = 0;
    let keyTries = 0;
    const server = createServer((req, res) => {
      const viaKey = typeof req.headers['x-api-key'] === 'string';
      if (viaKey) keyTries++; else bearerTries++;
      if (!viaKey) {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: { type: 'AuthError', message: 'Unauthorized' } }));
        return;
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        usage: {
          rolling: { status: 'ok', percent: 10, resetsAt: '2026-10-28T05:00:00.000Z' },
          weekly: { status: 'ok', percent: 20, resetsAt: '2026-11-02T00:00:00.000Z' },
          monthly: { status: 'ok', percent: 30, resetsAt: '2026-11-01T00:00:00.000Z' },
        },
      }));
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    const port = typeof address === 'object' && address ? address.port : 0;
    const gateway = { root: `http://127.0.0.1:${port}` };
    try {
      const first = await readUsage(gateway, 'oc_sk_test_key', 'session-1');
      expect(first.rolling.percent).toBe(10);
      expect(bearerTries).toBe(1);
      expect(keyTries).toBe(1);
      // The accepted header is remembered, so the next read does not spend a request finding out.
      await readUsage(gateway, 'oc_sk_test_key', 'session-1');
      expect(bearerTries).toBe(1);
      expect(keyTries).toBe(2);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
describe('allowance readiness', () => {
  const webUiHost = (entries: LLMProviderEntry[], control: unknown): ProviderWebUiHost => ({
    language: 'en',
    entries: () => entries.map((value) => ({ name: 'main', entry: value })),
    instance: () => ({ client: {} as never, control }),
    save: () => {},
  });

  it('says the key value is not saved instead of asking the gateway', async () => {
    const control = { hasKey: () => false, read: async () => { throw new Error('network must not be reached'); } };
    const contribution = opencodeWebUi(webUiHost([entry()], control));
    const state = await contribution.invoke?.(ALLOWANCE_PANEL, 'state', [{ name: 'main' }]);
    expect(state).toMatchObject({ ready: false });
    expect(String((state as { reason: string }).reason)).toMatch(/key value/i);
  });

  it('says the endpoint is unsaved when the page is a draft', async () => {
    const control = { hasKey: () => true, read: async () => ({}) };
    const contribution = opencodeWebUi({ ...webUiHost([entry()], control), editing: true });
    const state = await contribution.invoke?.(ALLOWANCE_PANEL, 'state', [{ name: 'main' }]);
    expect(String((state as { reason: string }).reason)).toMatch(/not saved/i);
  });

  it('names a missing secret variable separately from a missing value', async () => {
    const control = { hasKey: () => false, read: async () => ({}) };
    const contribution = opencodeWebUi(webUiHost([entry({ secret: undefined })], control));
    const state = await contribution.invoke?.(ALLOWANCE_PANEL, 'state', [{ name: 'main' }]);
    expect(String((state as { reason: string }).reason)).toMatch(/variable name/i);
  });

  it('is ready once the key is there', async () => {
    const control = { hasKey: () => true, read: async () => ({}) };
    const contribution = opencodeWebUi(webUiHost([entry()], control));
    expect(await contribution.invoke?.(ALLOWANCE_PANEL, 'state', [{ name: 'main' }])).toEqual({ ready: true, reason: null });
  });

  it('is not ready on a balance endpoint or a foreign address', async () => {
    const control = { hasKey: () => true, read: async () => ({}) };
    const balance = opencodeWebUi(webUiHost([entry({ options: { billing: 'balance' } })], control));
    expect(await balance.invoke?.(ALLOWANCE_PANEL, 'state', [{ name: 'main' }])).toMatchObject({ ready: false });
    const foreign = opencodeWebUi(webUiHost([entry({ baseUrl: 'https://proxy.example.com/v1' })], control));
    expect(await foreign.invoke?.(ALLOWANCE_PANEL, 'state', [{ name: 'main' }])).toMatchObject({ ready: false });
  });
});
describe('Gemini thought signatures', () => {
  const withTool = (callId: string) => ({
    model: 'gemini-4-argon',
    input: [
      { type: 'message', role: 'user', content: [{ type: 'input_text', text: 'go' }] },
      { type: 'function_call', call_id: callId, name: 'external_event_frame', arguments: '{"text":"x"}' },
      { type: 'function_call_output', call_id: callId, output: 'ok' },
    ],
  }) as never;

  it('replays the signature the model attached, under the call id the framework kept', () => {
    const store = new SignatureStore();
    store.set('call_9', 'sig-real');
    const body = buildGeminiBody(withTool('call_9'), { nativeSpec: { model: 'gemini-4-argon', thinking: false } } as never, undefined, store) as Record<string, any>;
    const model = body.contents.find((turn: any) => turn.role === 'model');
    expect(model.parts[0].functionCall.name).toBe('external_event_frame');
    expect(model.parts[0].thoughtSignature).toBe('sig-real');
  });

  it('replays the validator-skip value for a call it never saw, so the turn still goes out', () => {
    const store = new SignatureStore();
    const body = buildGeminiBody(withTool('call_unknown'), { nativeSpec: { model: 'gemini-4-argon', thinking: false } } as never, undefined, store) as Record<string, any>;
    const model = body.contents.find((turn: any) => turn.role === 'model');
    expect(model.parts[0].thoughtSignature).toBe(SignatureStore.SKIP);
  });

  it('records the signature a stream returned, keyed by the id it minted for that call', () => {
    const store = new SignatureStore();
    const assembly = new GeminiAssembly({ model: 'm', input: [] } as never, store);
    const emit = (): void => {};
    assembly.feed({ candidates: [{ content: { parts: [{ functionCall: { name: 'echo', args: {} }, thoughtSignature: 'sig-stream' }] } }] }, emit as never);
    assembly.feed({ candidates: [{ content: { parts: [] }, finishReason: 'STOP' }] }, emit as never);
    const response = assembly.finish(emit as never);
    const call = response.output.find((item) => item.type === 'function_call') as any;
    expect(store.get(call.call_id)).toBe('sig-stream');
  });

  it('keeps the store bounded so a long conversation cannot grow it without limit', () => {
    const store = new SignatureStore(2);
    store.set('a', '1');
    store.set('b', '2');
    store.set('c', '3');
    expect(store.size).toBe(2);
    expect(store.get('a')).toBeUndefined();
    expect(store.get('c')).toBe('3');
  });
});
describe('Gemini turn order', () => {
  const endingOnModel = {
    model: 'gemini-4-argon',
    input: [
      { type: 'message', role: 'user', content: [{ type: 'input_text', text: 'go' }] },
      { type: 'message', role: 'assistant', content: [{ type: 'output_text', text: 'done' }] },
    ],
  } as never;

  it('appends a user turn when history ends on a model turn, which the API refuses otherwise', () => {
    const body = buildGeminiBody(endingOnModel, { nativeSpec: { model: 'gemini-4-argon', thinking: false } } as never) as Record<string, any>;
    const last = body.contents[body.contents.length - 1];
    expect(last.role).toBe('user');
    expect(body.contents[0].role).toBe('user');
    expect(body.contents.some((turn: any) => turn.role === 'model')).toBe(true);
  });

  it('leaves a history that already ends on a user turn alone', () => {
    const body = buildGeminiBody({ model: 'm', input: [{ type: 'message', role: 'user', content: [{ type: 'input_text', text: 'hi' }] }] } as never,
      { nativeSpec: { model: 'm', thinking: false } } as never) as Record<string, any>;
    expect(body.contents).toHaveLength(1);
    expect(body.contents[0].role).toBe('user');
  });

  it('appends a user turn after a dangling tool call too', () => {
    const dangling = {
      model: 'm',
      input: [
        { type: 'message', role: 'user', content: [{ type: 'input_text', text: 'go' }] },
        { type: 'function_call', call_id: 'call_7', name: 'echo', arguments: '{}' },
      ],
    } as never;
    const body = buildGeminiBody(dangling, { nativeSpec: { model: 'm', thinking: false } } as never) as Record<string, any>;
    expect(body.contents[body.contents.length - 1].role).toBe('user');
    expect(body.contents.find((turn: any) => turn.role === 'model').parts[0].functionCall.name).toBe('echo');
  });
});
describe('Gemini tool responses followed by user text', () => {
  const history = (tail: unknown[]) => ({
    model: 'gemini-4-argon',
    input: [
      { type: 'message', role: 'user', content: [{ type: 'input_text', text: 'send it' }] },
      { type: 'function_call', call_id: 'call_0', name: 'qq_send', arguments: '{"text":"hi"}' },
      ...tail,
    ],
  }) as never;

  it('appends following user text to the turn containing the tool response', () => {
    const body = buildGeminiBody(history([
      { type: 'function_call_output', call_id: 'call_0', output: 'sent' },
      { type: 'message', role: 'user', content: [{ type: 'input_text', text: 'and again' }] },
    ]), { nativeSpec: { model: 'gemini-4-argon', thinking: false } } as never) as Record<string, any>;
    expect(body.contents.map((turn: any) => turn.role)).toEqual(['user', 'model', 'user']);
    expect(body.contents.at(-1).parts).toEqual([
      { functionResponse: { name: 'qq_send', response: { result: 'sent' } } },
      { text: 'and again' },
    ]);
  });

  it('leaves a history that ends on a lone functionResponse untouched', () => {
    const body = buildGeminiBody(history([
      { type: 'function_call_output', call_id: 'call_0', output: 'sent' },
    ]), { nativeSpec: { model: 'gemini-4-argon', thinking: false } } as never) as Record<string, any>;
    const last = body.contents[body.contents.length - 1];
    expect(last.role).toBe('user');
    expect(last.parts).toHaveLength(1);
    expect('functionResponse' in last.parts[0]).toBe(true);
  });
});
describe('Gemini parallel tool results', () => {
  it('puts every result of one call turn into a single response turn', () => {
    const parallel = {
      model: 'gemini-4-argon',
      input: [
        { type: 'message', role: 'user', content: [{ type: 'input_text', text: 'read three files' }] },
        { type: 'function_call', call_id: 'call_0', name: 'read_file', arguments: '{"p":"a"}' },
        { type: 'function_call', call_id: 'call_1', name: 'read_file', arguments: '{"p":"b"}' },
        { type: 'function_call', call_id: 'call_2', name: 'read_file', arguments: '{"p":"c"}' },
        { type: 'function_call_output', call_id: 'call_0', output: 'A' },
        { type: 'function_call_output', call_id: 'call_1', output: 'B' },
        { type: 'function_call_output', call_id: 'call_2', output: 'C' },
      ],
    } as never;
    const body = buildGeminiBody(parallel, { nativeSpec: { model: 'gemini-4-argon', thinking: false } } as never) as Record<string, any>;
    const callTurn = body.contents.find((turn: any) => turn.parts.some((part: any) => 'functionCall' in part));
    const responseTurn = body.contents.find((turn: any) => turn.parts.some((part: any) => 'functionResponse' in part));
    expect(callTurn.parts.filter((part: any) => 'functionCall' in part)).toHaveLength(3);
    // The API counts parts, so three calls need exactly three responses in the very next turn.
    expect(responseTurn.parts.filter((part: any) => 'functionResponse' in part)).toHaveLength(3);
    expect(responseTurn.parts).toHaveLength(3);
    const turnAfterResponse = body.contents[body.contents.indexOf(responseTurn) + 1];
    expect(turnAfterResponse).toBeUndefined();
  });

  it('preserves all parallel responses in order before merging user text', () => {
    const mixed = {
      model: 'gemini-4-argon',
      input: [
        { type: 'message', role: 'user', content: [{ type: 'input_text', text: 'go' }] },
        { type: 'function_call', call_id: 'call_0', name: 'echo', arguments: '{}' },
        { type: 'function_call', call_id: 'call_1', name: 'report', arguments: '{}' },
        { type: 'function_call_output', call_id: 'call_0', output: 'ok' },
        { type: 'function_call_output', call_id: 'call_1', output: 'ready' },
        { type: 'message', role: 'user', content: [{ type: 'input_text', text: 'thanks' }] },
        { type: 'message', role: 'user', content: [{ type: 'input_text', text: 'continue' }] },
      ],
    } as never;
    const body = buildGeminiBody(mixed, { nativeSpec: { model: 'gemini-4-argon', thinking: false } } as never) as Record<string, any>;
    expect(body.contents.map((turn: any) => turn.role)).toEqual(['user', 'model', 'user']);
    expect(body.contents.at(-1).parts).toEqual([
      { functionResponse: { name: 'echo', response: { result: 'ok' } } },
      { functionResponse: { name: 'report', response: { result: 'ready' } } },
      { text: 'thanks' },
      { text: 'continue' },
    ]);
  });
});
describe('key rotation', () => {
  const secrets = (map: Record<string, string>) => (name: string): string => map[name] ?? '';
  const entryWith = (names: string): never => ({ kind: 'opencode', baseUrl: 'https://opencode.ai/inference/go/openai/v1', secret: 'A', options: { keys: names } }) as never;

  it('lists entry.secret first, then the configured names without duplicates', () => {
    expect(keyNamesOf(entryWith('B;C'))).toEqual(['A', 'B', 'C']);
    expect(keyNamesOf(entryWith('A;B'))).toEqual(['A', 'B']);
    expect(keyNamesOf(entryWith(''))).toEqual(['A']);
    expect(keyNamesOf({ kind: 'opencode', baseUrl: 'https://opencode.ai/inference', secret: undefined }) as never).toEqual([]);
  });

  it('uses one key alone when only one name is configured and never rotates', () => {
    const cursor = createKeyCursor({ names: ['A'], read: secrets({ A: 'k1' }) });
    expect(cursor.current()).toEqual({ name: 'A', value: 'k1' });
    expect(cursor.refuse(cursor.current()!)).toBe(false);
    expect(cursor.current()).toEqual({ name: 'A', value: 'k1' });
    expect(cursor.index()).toBe(0);
  });

  it('keeps spending the first key until it is refused, then moves on in order', () => {
    const cursor = createKeyCursor({ names: ['A', 'B'], read: secrets({ A: 'k1', B: 'k2' }) });
    // Priority order: the first key stays in use across every call, which is what keeps the cache warm.
    for (let i = 0; i < 5; i++) expect(cursor.current()?.value).toBe('k1');
    expect(cursor.refuse(cursor.current()!)).toBe(true);
    expect(cursor.current()?.value).toBe('k2');
    expect(cursor.index()).toBe(1);
    for (let i = 0; i < 5; i++) expect(cursor.current()?.value).toBe('k2');
  });

  it('never goes back to a key it already refused', () => {
    const cursor = createKeyCursor({ names: ['A', 'B', 'C'], read: secrets({ A: 'k1', B: 'k2', C: 'k3' }) });
    expect(cursor.refuse(cursor.current()!)).toBe(true);
    expect(cursor.current()?.value).toBe('k2');
    expect(cursor.refuse(cursor.current()!)).toBe(true);
    expect(cursor.current()?.value).toBe('k3');
    // A refusal means the window is spent; returning early would cost the cache for a blocked key.
    expect(cursor.refuse(cursor.current()!)).toBe(false);
    expect(cursor.current()?.value).toBe('k3');
    expect(cursor.index()).toBe(2);
  });

  it('skips a name with no value instead of sending an empty key', () => {
    const cursor = createKeyCursor({ names: ['A', 'B'], read: secrets({ B: 'k2' }) });
    expect(cursor.current()).toEqual({ name: 'B', value: 'k2' });
  });

  it('retries a replaced key without advancing to the backup when the previous value is refused', () => {
    const values = { A: 'old-key', B: 'backup' };
    const cursor = createKeyCursor({ names: ['A', 'B'], read: secrets(values) });
    const sent = cursor.current()!;
    values.A = 'new-key';
    expect(cursor.refuse(sent)).toBe(true);
    expect(cursor.current()).toEqual({ name: 'A', value: 'new-key' });
  });
});
describe('Messages stream that ends without its terminal event', () => {
  const request = { model: 'claude-haiku-5-5', input: [] } as never;

  it('reports an incomplete stream instead of manufacturing a normal stop', () => {
    const assembly = new MessagesAssembly(request);
    const emit = (): void => {};
    assembly.feed({ type: 'message_start', message: { id: 'msg_1', model: 'claude-haiku-5-5' } }, emit as never);
    assembly.feed({ type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } }, emit as never);
    assembly.feed({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: '好的' } }, emit as never);
    // The connection drops here: no content_block_stop, no message_delta, no message_stop.
    expect(() => assembly.finish(emit as never)).toThrow('without message_delta');
    const response = assembly.snapshot()!;
    const message = response.output.find((item) => item.type === 'message') as any;
    expect(message.content[0].text).toBe('好的');
  });

  it('still closes normally when message_delta did arrive, without a second terminal chunk', () => {
    const assembly = new MessagesAssembly(request);
    const emit = (): void => {};
    assembly.feed({ type: 'message_start', message: { id: 'msg_1', model: 'm' } }, emit as never);
    assembly.feed({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: 'hi' } }, emit as never);
    assembly.feed({ type: 'message_delta', delta: { stop_reason: 'end_turn' }, usage: { input_tokens: 5, output_tokens: 2 } }, emit as never);
    const response = assembly.finish(emit as never);
    expect(response.status).toBe('completed');
    expect(assembly.meters().output).toBe(2);
  });

  it('maps a max_tokens stop to an incomplete turn', () => {
    const assembly = new MessagesAssembly(request);
    const emit = (): void => {};
    assembly.feed({ type: 'message_start', message: { id: 'msg_1', model: 'm' } }, emit as never);
    assembly.feed({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: 'cut' } }, emit as never);
    assembly.feed({ type: 'message_delta', delta: { stop_reason: 'max_tokens' } }, emit as never);
    expect(assembly.finish(emit as never).status).toBe('incomplete');
  });
});
