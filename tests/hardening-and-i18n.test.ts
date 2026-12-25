import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { LLMProviderEntry } from 'cortico/core/types.ts';
import { nullLogger } from 'cortico/core/util.ts';
import pkg from '../package.json' with { type: 'json' };
import OPENCODE, { isOpenCodeContextOverflow } from '../src/index.ts';
import { USER_AGENT } from '../src/identity.ts';
import { sanitizeUpstreamText } from '../src/http.ts';
import { createCatalog } from '../src/catalog.ts';
import { OpenCodeGemini } from '../src/gemini.ts';
import { OpenCodeProvider } from '../src/native.ts';
import { en, opencodeI18n, setLocaleStateRoot, validateLocaleParity, zh, zhHant } from '../src/locales/index.ts';
import { ALLOWANCE_PANEL, opencodeWebUi } from '../src/webui/server.ts';
import { MODEL_SETTINGS_PANEL } from '../src/webui/model-settings.ts';

const PNG_1X1 = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
  'hex',
);

const tempDirs: string[] = [];
function makeTempDir(prefix: string): string {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  setLocaleStateRoot(null);
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  while (tempDirs.length) {
    rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe('provider contract hardening', () => {
  it('keeps USER_AGENT synchronized with package.json version', () => {
    expect(USER_AGENT).toBe(`cortico-provider-opencode/${pkg.version}`);
  });

  it('declares handlesRefusedAttachments and stop() on created instances', async () => {
    const dir = makeTempDir('opencode-instance-');
    const entry: LLMProviderEntry = { kind: 'opencode', baseUrl: OPENCODE.defaultBaseUrl, spec: { model: 'gemini-4-argon', thinking: false } };
    const instance = OPENCODE.create('main', entry, {
      stateDir: join(dir, 'main'),
      secret: () => 'sk-test',
      readBlob: () => null,
      keepThinking: () => false,
      log: nullLogger(),
    }) as ReturnType<typeof OPENCODE.create> & { handlesRefusedAttachments?: boolean };
    expect(instance.handlesRefusedAttachments).toBe(true);
    expect(typeof instance.stop).toBe('function');
    await expect(instance.stop?.()).resolves.toBeUndefined();
  });

  it('recognizes Gemini context-overflow 400 responses in addition to OpenAI and Anthropic', () => {
    expect(isOpenCodeContextOverflow({
      status: 400,
      body: JSON.stringify({ error: { message: 'The input token count (2048000) exceeds the maximum number of tokens allowed (1048576).' } }),
    })).toBe(true);
    expect(isOpenCodeContextOverflow({ status: 400, body: 'prompt is too long: 210000 tokens > 200000' })).toBe(true);
    expect(isOpenCodeContextOverflow({ status: 413, body: 'Request Entity Too Large' })).toBe(true);
    expect(isOpenCodeContextOverflow({ status: 400, body: 'invalid image format' })).toBe(false);
  });

  it('retries 413 once without attachments and does not misclassify Gemini context overflow as media refusal', async () => {
    const requests: string[] = [];
    vi.stubGlobal('fetch', vi.fn(async (_url, init: RequestInit) => {
      const body = String(init.body ?? '');
      requests.push(body);
      if (requests.length === 1) return new Response('Payload Too Large', { status: 413 });
      return Response.json({ id: 'ok', choices: [{ message: { role: 'assistant', content: 'recovered' }, finish_reason: 'stop' }] });
    }));
    const client = new OpenCodeProvider({
      baseUrl: 'https://fixture.invalid',
      protocol: 'chat',
      keepThinking: () => false,
      attachments: () => ({
        facts: { input: ['text', 'image/png'] },
        protocol: 'chat',
        images: true,
        read: () => PNG_1X1,
      }),
    });
    const res = await client.respond(
      { model: 'fixture', input: [] },
      {
        context: [{
          version: 2,
          item: { type: 'message', id: 'm1', role: 'user', status: 'completed', content: [{ type: 'input_text', text: 'check image' }] },
          context: { blobs: [{ handle: 'log:img1', mime: 'image/png', name: 'a.png', fallbackText: '[image]' }] },
        }],
      },
    );
    expect(requests).toHaveLength(2);
    expect(requests[0]).toContain('data:image/png;base64,');
    expect(requests[1]).not.toContain('data:image/png;base64,');
    expect(res.response.status).toBe('completed');

    // Gemini context overflow 400 with "input token count ... exceeds" must NOT trigger media retry.
    let overflowCalls = 0;
    vi.stubGlobal('fetch', vi.fn(async () => {
      overflowCalls += 1;
      return new Response('The input token count (999999) exceeds the maximum number of tokens allowed for image/file input.', { status: 400 });
    }));
    await expect(client.respond(
      { model: 'fixture', input: [] },
      {
        context: [{
          version: 2,
          item: { type: 'message', id: 'm2', role: 'user', status: 'completed', content: [{ type: 'input_text', text: 'huge' }] },
          context: { blobs: [{ handle: 'log:img2', mime: 'image/png', name: 'b.png', fallbackText: '[image]' }] },
        }],
      },
    )).rejects.toThrow(/400/);
    expect(overflowCalls).toBe(1);
  });

  it('redacts tokens, proxy credentials and emails before truncating upstream errors', () => {
    const raw = 'Auth failed for alice.smith@example.com via http://user:topsecret@proxy.local with Bearer abc.def_123 and sk-1234567890abcdef and AIzaSyD12345678901234567890';
    const clean = sanitizeUpstreamText(raw, ['custom-secret-999'], 220);
    expect(clean).not.toContain('topsecret');
    expect(clean).not.toContain('abc.def_123');
    expect(clean).not.toContain('sk-1234567890abcdef');
    expect(clean).not.toContain('AIzaSyD12345678901234567890');
    expect(clean).not.toContain('alice.smith@example.com');
    expect(clean).toContain('al***@example.com');
    expect(clean).toContain('[redacted]');
  });

  it('isolates Gemini model/method paths across concurrent requests without mutating shared state', async () => {
    const urls: string[] = [];
    let releaseFirst!: () => void;
    const firstGate = new Promise<void>((resolve) => { releaseFirst = resolve; });
    vi.stubGlobal('fetch', vi.fn(async (url: string | URL) => {
      const target = String(url);
      urls.push(target);
      if (target.includes('gemini-model-a') && urls.length === 1) {
        await firstGate;
        return new Response('busy', { status: 503, headers: { 'Retry-After': '0' } });
      }
      return Response.json({ candidates: [{ content: { parts: [{ text: 'ok' }] }, finishReason: 'STOP' }] });
    }));
    const gemini = new OpenCodeGemini({ baseUrl: 'https://fixture.invalid/google/v1beta', apiKey: 'sk-test' });
    const reqA = gemini.respond({ model: 'gemini-model-a', input: 'A' });
    const reqB = gemini.respond({ model: 'gemini-model-b', input: 'B' });
    await reqB;
    releaseFirst();
    await reqA;
    expect(urls).toEqual([
      'https://fixture.invalid/google/v1beta/models/gemini-model-a:generateContent',
      'https://fixture.invalid/google/v1beta/models/gemini-model-b:generateContent',
      'https://fixture.invalid/google/v1beta/models/gemini-model-a:generateContent',
    ]);
  });
});

describe('catalog deduplication, backoff and graceful degradation', () => {
  it('deduplicates concurrent listModels calls, backs off failed models.dev reads, and degrades on 5xx', async () => {
    const dir = makeTempDir('opencode-catalog-');
    const cacheFile = join(dir, 'models.json');
    let modelCalls = 0;
    let factsCalls = 0;
    let mode: 'ok' | '503' = 'ok';
    vi.stubGlobal('fetch', vi.fn(async (input: string | URL) => {
      const url = String(input);
      if (url.includes('models.dev')) {
        factsCalls += 1;
        return new Response('unavailable', { status: 503 });
      }
      modelCalls += 1;
      if (mode === '503') return new Response('gateway down', { status: 503 });
      return Response.json({ data: [{ id: 'model-x', name: 'Model X', limit: { context: 64000 } }] });
    }));

    const catalog = createCatalog({
      baseUrl: 'https://opencode.ai/inference/go/openai/v1',
      billing: 'go',
      cacheFile,
      apiKey: () => 'sk-concurrent',
    });

    const [first, second] = await Promise.all([catalog.listModels(), catalog.listModels()]);
    expect(modelCalls).toBe(1);
    expect(factsCalls).toBe(1);
    expect(first).toEqual([{ id: 'model-x', displayName: 'Model X', contextWindow: 64000 }]);
    expect(second).toEqual(first);

    // Second sequential call must respect the 5-minute models.dev failure backoff.
    await catalog.listModels();
    expect(modelCalls).toBe(2);
    expect(factsCalls).toBe(1);

    // When the gateway returns 503, fall back to cached models instead of crashing.
    mode = '503';
    const degraded = await catalog.listModels();
    expect(degraded.map((m) => m.id)).toContain('model-x');
  });

  it('degrades to bundled snapshot when official gateway is unreachable and no cache exists', async () => {
    const dir = makeTempDir('opencode-catalog-offline-');
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('fetch failed'); }));
    const catalog = createCatalog({
      baseUrl: 'https://opencode.ai/inference/go/openai/v1',
      billing: 'go',
      cacheFile: join(dir, 'models.json'),
    });
    const models = await catalog.listModels();
    expect(models.length).toBeGreaterThan(5);
    expect(models.some((m) => m.id === 'gemini-4-argon')).toBe(true);
  });
});

describe('i18n parity, external user AI overrides and WebUI decoupling', () => {
  it('keeps zh, en and zh-Hant locale keys and {var} placeholders 100% aligned', () => {
    expect(validateLocaleParity(zh, en)).toEqual({ ok: true, missingInEn: [], extraInEn: [], placeholderMismatches: [] });
    expect(validateLocaleParity(zh, zhHant)).toEqual({ ok: true, missingInEn: [], extraInEn: [], placeholderMismatches: [] });
  });

  it('localizes validateEntry errors across zh, en and fallback languages', () => {
    expect(() => OPENCODE.validateEntry?.({ kind: 'opencode', baseUrl: OPENCODE.defaultBaseUrl, options: { goPlan: 'vip' } }, 'zh')).toThrow('Go 套餐只能是');
    expect(() => OPENCODE.validateEntry?.({ kind: 'opencode', baseUrl: OPENCODE.defaultBaseUrl, options: { goPlan: 'vip' } }, 'ja')).toThrow('Go plan must be');
    expect(() => OPENCODE.validateEntry?.({ kind: 'opencode', baseUrl: OPENCODE.defaultBaseUrl, options: { attachments: 'maybe' } }, 'en')).toThrow('Attachments must be');
    expect(() => OPENCODE.validateEntry?.({ kind: 'opencode', baseUrl: OPENCODE.defaultBaseUrl, options: { mirrorGoSpend: 'yes' } }, 'zh-Hant')).toThrow('必須為布林值');
  });

  it('applies external user AI translations safely with all 5 runtime guardrails', async () => {
    const stateRoot = makeTempDir('opencode-locales-');
    const overrideDir = join(stateRoot, '_locales', 'opencode');
    mkdirSync(overrideDir, { recursive: true });
    setLocaleStateRoot(stateRoot);

    writeFileSync(join(overrideDir, 'ja.json'), JSON.stringify({
      _meta: { note: 'ignored' },
      'allowance.panelTitle': 'サブスクリプション枠',
      'allowance.notGo': '',
      'error.badProtocol': 'プロトコル不正: {wrongVar}',
      'unknown.obsoleteKey': 'should be dropped',
      __proto__: { polluted: true },
    }), 'utf8');

    const ja = opencodeI18n.resolve('ja');
    expect(ja['allowance.panelTitle']).toBe('サブスクリプション枠');
    expect(ja['allowance.notGo']).toBe(en['allowance.notGo']);
    expect(ja['error.badProtocol']).toBe(en['error.badProtocol']);
    expect((ja as Record<string, unknown>)['unknown.obsoleteKey']).toBeUndefined();

    // Verify sanitized overlay propagates through WebUI panel state responses.
    const entry: LLMProviderEntry = { kind: 'opencode', baseUrl: OPENCODE.defaultBaseUrl, spec: { model: 'gemini-4-argon', thinking: false } };
    const webui = opencodeWebUi({
      language: 'ja',
      entries: () => [{ name: 'main', entry }],
      instance: () => ({ client: {} as never, control: { hasKey: () => false } }),
      save: () => {},
    });
    const allowanceSpec = webui.panels?.find((p) => p.id === ALLOWANCE_PANEL);
    const modelSpec = webui.panels?.find((p) => p.id === MODEL_SETTINGS_PANEL);
    expect(allowanceSpec?.getMethods).toEqual(['state', 'local', 'model']);
    expect(modelSpec?.description).toBeTruthy();

    const state = await webui.invoke!(ALLOWANCE_PANEL, 'state', [{ name: 'main' }]) as { localeOverlay?: Record<string, string> };
    expect(state.localeOverlay).toEqual({ 'allowance.panelTitle': 'サブスクリプション枠' });

    // Broken JSON falls back gracefully without throwing.
    writeFileSync(join(overrideDir, 'ko.json'), '{not valid json', 'utf8');
    expect(opencodeI18n.resolve('ko')['allowance.panelTitle']).toBe(en['allowance.panelTitle']);
  });

  it('scopes the I6 host multimodal switch takeover strictly to OpenCode panels with Unnori tokens', () => {
    const css = readFileSync(new URL('../src/webui/style.css', import.meta.url), 'utf8');
    expect(css).toContain('I6 Override');
    expect(css).toContain('.connection-flow:has(.un-opencode-switches > .un-opencode-switch-item)');
    expect(css).toContain('.connection-toggle');
    expect(css).toContain('option[value="true"]:first-child + option[value="false"]:last-child');
    expect(css).toContain('.un-opencode-root');
    expect(css).toContain('.un-opencode-switch-input:checked');
    expect(css).toContain(':root[data-color-mode="dark"]');
    expect(css).toContain('tabular-nums');
    expect(css).toContain('prefers-reduced-motion');
    expect(css).toContain('.un-opencode-root .btn.un-opencode-refresh-btn');
    expect(css).toContain('.un-opencode-allowance-foot');
  });
});
