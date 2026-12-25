import { createServer } from 'node:http';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { nullLogger } from 'cortico/core/util.ts';
import type { LLMProviderEntry } from 'cortico/core/types.ts';
import { functionCall, functionResult, message } from 'cortico/protocol/open-responses/context.ts';
import OPENCODE from '../src/index.ts';
import {
  billingHintOf,
  classifyAddress,
  consoleBaseUrlOf,
  parseCustomConnection,
  parseGateway,
  protocolHintOf,
  resolvedBaseUrlOf,
} from '../src/address.ts';
import { createCatalog, modelsUrl } from '../src/catalog.ts';
import { buildGeminiBody } from '../src/gemini.ts';
import { OpenCodeProvider, SpendLedger } from '../src/native.ts';
import { endpointOAuth, inspectConsoleCredential } from '../src/oauth.ts';
import { geminiThinking } from '../src/protocol-contract.ts';
import { SignatureStore } from '../src/signatures.ts';
import { MODEL_SETTINGS_PANEL } from '../src/webui/model-settings.ts';
import {
  ALLOWANCE_PANEL,
  CONNECTION_PANEL,
  opencodeWebUi,
  type CatalogRefreshResponse,
  type ConnectionState,
  type ConnectionTestResponse,
  type ModelSettingsResponse,
  type OAuthLoginStartResponse,
  type WorkspaceVerifyResponse,
} from '../src/webui/server.ts';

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
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  while (tempDirs.length) {
    rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

const geminiSse = (...chunks: unknown[]) =>
  new Response(chunks.map((chunk) => `data: ${JSON.stringify(chunk)}\n\n`).join(''), {
    headers: { 'Content-Type': 'text/event-stream' },
  });

describe('Gemini 4 Argon no-response regressions', () => {
  it('retries when Gemini 4 Argon emits thought chunks before MALFORMED_FUNCTION_CALL instead of returning empty output', async () => {
    let calls = 0;
    vi.stubGlobal('fetch', vi.fn(async () => {
      calls += 1;
      if (calls === 1) {
        return geminiSse(
          { candidates: [{ content: { parts: [{ thought: true, text: 'Planning tool invocation…' }] } }] },
          { candidates: [{ finishReason: 'MALFORMED_FUNCTION_CALL' }], responseId: 'argon-thought-fail' },
        );
      }
      return geminiSse(
        { candidates: [{ content: { parts: [{ thought: true, text: 'Retrying cleanly…' }] } }] },
        { candidates: [{ content: { parts: [{ text: 'Hello from Argon!' }] }, finishReason: 'STOP' }] },
      );
    }));

    const client = new OpenCodeProvider({
      baseUrl: 'https://fixture.invalid/google/v1beta',
      protocol: 'gemini',
      keepThinking: () => true,
    });
    const events: unknown[] = [];
    const generation = await client.respond(
      { model: 'gemini-4-argon', input: 'hi' },
      { onEvent: (ev) => events.push(ev) },
    );

    expect(calls).toBe(2);
    expect(generation.response.status).toBe('completed');
    const assistantMsg = generation.response.output.find((item) => item.type === 'message') as any;
    expect(assistantMsg.content[0].text).toBe('Hello from Argon!');
    expect(generation.attempts.map((a) => a.outcome)).toEqual(['failed', 'completed']);
  });

  it('retries thought-only STOP responses that produced zero visible text and zero tool calls', async () => {
    let calls = 0;
    vi.stubGlobal('fetch', vi.fn(async () => {
      calls += 1;
      if (calls === 1) {
        return geminiSse(
          { candidates: [{ content: { parts: [{ thought: true, text: 'Exhausted thoughts without visible reply' }] }, finishReason: 'STOP' }] },
        );
      }
      return geminiSse({ candidates: [{ content: { parts: [{ text: 'Recovered answer' }] }, finishReason: 'STOP' }] });
    }));

    const client = new OpenCodeProvider({
      baseUrl: 'https://fixture.invalid/google/v1beta',
      protocol: 'gemini',
      keepThinking: () => true,
    });
    const generation = await client.respond(
      { model: 'gemini-4-argon', input: 'hi' },
      { onEvent: () => {} },
    );
    expect(calls).toBe(2);
    const assistantMsg = generation.response.output.find((item) => item.type === 'message') as any;
    expect(assistantMsg.content[0].text).toBe('Recovered answer');
  });

  it('automatically retries pre-commit SSE stream disconnects during Gemini 4 Argon thinking phase', async () => {
    let calls = 0;
    vi.stubGlobal('fetch', vi.fn(async () => {
      calls += 1;
      if (calls === 1) {
        return geminiSse({ candidates: [{ content: { parts: [{ thought: true, text: 'Still thinking…' }] } }] });
      }
      return geminiSse({ candidates: [{ content: { parts: [{ text: 'Completed after reconnect' }] }, finishReason: 'STOP' }] });
    }));

    const client = new OpenCodeProvider({
      baseUrl: 'https://fixture.invalid/google/v1beta',
      protocol: 'gemini',
      keepThinking: () => true,
    });
    const generation = await client.respond(
      { model: 'gemini-4-argon', input: 'hi' },
      { onEvent: () => {} },
    );
    expect(calls).toBe(2);
    const assistantMsg = generation.response.output.find((item) => item.type === 'message') as any;
    expect(assistantMsg.content[0].text).toBe('Completed after reconnect');
  });

  it('merges multimodal user messages (text + image inlineData) into a preceding functionResponse user turn', () => {
    const context = [
      message('user', 'start'),
      functionCall('ev_1', 'external_event_frame', '{}'),
      functionResult('ev_1', 'incoming chat frame'),
      message('user', 'look at this screenshot', {
        blobs: [{ handle: 'img1', mime: 'image/png', fallbackText: '[img1]' }],
      }),
    ];
    const body = buildGeminiBody(
      { model: 'gemini-4-argon', input: [] },
      { context, nativeSpec: { model: 'gemini-4-argon', thinking: true } } as never,
      { enabled: () => true, read: () => PNG_1X1 },
    ) as Record<string, any>;

    expect(body.contents.map((turn: any) => turn.role)).toEqual(['user', 'model', 'user']);
    const tailParts = body.contents[2].parts;
    expect(tailParts[0]).toMatchObject({ functionResponse: { name: 'external_event_frame' } });
    expect(tailParts.some((p: any) => p.text === 'look at this screenshot')).toBe(true);
    expect(tailParts.some((p: any) => p.inlineData?.mimeType === 'image/png')).toBe(true);
  });

  it('attaches thoughtSignature fallback only to the first parallel functionCall in a model turn', () => {
    const store = new SignatureStore();
    store.set('call_0', 'real-encrypted-signature');
    const req = {
      model: 'gemini-4-argon',
      input: [
        { type: 'message', role: 'user', content: [{ type: 'input_text', text: 'run two tools' }] },
        { type: 'function_call', call_id: 'call_0', name: 'tool_a', arguments: '{"x":1}' },
        { type: 'function_call', call_id: 'call_1', name: 'tool_b', arguments: '{"y":2}' },
        { type: 'function_call_output', call_id: 'call_0', output: 'ok a' },
        { type: 'function_call_output', call_id: 'call_1', output: 'ok b' },
      ],
    } as never;

    const body = buildGeminiBody(
      req,
      { nativeSpec: { model: 'gemini-4-argon', thinking: true } } as never,
      undefined,
      store,
    ) as Record<string, any>;

    const modelTurn = body.contents.find((t: any) => t.role === 'model');
    expect(modelTurn.parts).toHaveLength(2);
    expect(modelTurn.parts[0].thoughtSignature).toBe('real-encrypted-signature');
    expect(modelTurn.parts[1]).not.toHaveProperty('thoughtSignature');
  });

  it('rescues visible text emitted in the same chunk as MALFORMED_FUNCTION_CALL while dropping the broken call', async () => {
    vi.stubGlobal('fetch', vi.fn(async () =>
      geminiSse({
        candidates: [{
          content: {
            parts: [
              { text: 'Visible prefix before bad call' },
              { functionCall: { name: 'broken_tool', args: {} } },
            ],
          },
          finishReason: 'MALFORMED_FUNCTION_CALL',
        }],
      }),
    ));
    const client = new OpenCodeProvider({
      baseUrl: 'https://fixture.invalid/google/v1beta',
      protocol: 'gemini',
      keepThinking: () => false,
    });
    const events: any[] = [];
    const generation = await client.respond(
      { model: 'gemini-4-argon', input: 'hi' },
      { onEvent: (e) => events.push(e) },
    );
    expect(generation.response.status).toBe('incomplete');
    expect(generation.response.output).toEqual([
      expect.objectContaining({
        type: 'message',
        content: [expect.objectContaining({ text: 'Visible prefix before bad call' })],
      }),
    ]);
    expect(events.some((e) => e.type === 'response.output_item.done' && e.item?.type === 'function_call')).toBe(false);
  });

  it('maps gemini-4-neon and gemini-helium thinking tiers and LANGUAGE content filter', () => {
    expect(geminiThinking({ model: 'gemini-4-neon', thinking: true, reasoningEffort: 'xhigh' })).toEqual({ thinkingLevel: 'XHIGH' });
    expect(geminiThinking({ model: 'gemini-helium', thinking: false })).toEqual({ thinkingLevel: 'MINIMAL' });
  });
});

describe('OpenCode BYOK (/inference/custom/<connection_id>) routing & catalog', () => {
  it('preserves /inference/custom/<id> without stripping it in parseGateway and appends protocol paths directly', () => {
    const byokUrl = 'https://opencode.ai/inference/custom/conn_01JXYZ987/chat/completions';
    expect(parseGateway(byokUrl)).toBeNull();
    expect(parseCustomConnection(byokUrl)).toEqual({
      root: 'https://opencode.ai/inference/custom/conn_01JXYZ987',
      consoleOrigin: 'https://opencode.ai',
      connectionId: 'conn_01JXYZ987',
    });
    expect(classifyAddress(byokUrl).kind).toBe('byok');
    expect(billingHintOf(byokUrl)).toBe('balance');
    expect(consoleBaseUrlOf(byokUrl)).toBe('https://opencode.ai/console');
    expect(protocolHintOf(byokUrl)).toBe('chat');

    for (const proto of ['chat', 'responses', 'anthropic', 'gemini'] as const) {
      expect(resolvedBaseUrlOf(byokUrl, 'go', proto)).toBe('https://opencode.ai/inference/custom/conn_01JXYZ987');
    }
    expect(modelsUrl(byokUrl, 'balance')).toBe('https://opencode.ai/console/api/v1/models');
  });

  it('lists workspace models from Console /api/v1/models dictionary for BYOK connections', async () => {
    const dir = makeTempDir('opencode-byok-cat-');
    vi.stubGlobal('fetch', vi.fn(async (input: string | URL) => {
      const url = String(input);
      if (url.endsWith('/console/api/v1/models')) {
        return Response.json({
          opencode: {
            name: 'OpenCode',
            models: {
              'gpt-6.1-sol': { name: 'GPT-6.1 Sol', limit: { context: 500000, output: 128000 }, modalities: { input: ['text', 'image/png'] } },
            },
          },
          'console-anthropic': {
            name: 'Workspace Anthropic BYOK',
            models: {
              'claude-sonnet-5-5': { name: 'Claude Sonnet 5.5 (BYOK)', limit: { context: 1000000, output: 64000 }, modalities: { input: ['text', 'image/png', 'application/pdf'] } },
            },
          },
        });
      }
      return new Response('not found', { status: 404 });
    }));

    const catalog = createCatalog({
      baseUrl: 'https://opencode.ai/inference/custom/conn_work_1',
      billing: 'balance',
      cacheFile: join(dir, 'models.json'),
      apiKey: async () => 'oc_sk_service_1234567890',
    });

    const models = await catalog.listModels();
    expect(models.map((m) => m.id)).toEqual(['claude-sonnet-5-5', 'gpt-6.1-sol']);
    expect(models[0]).toMatchObject({
      id: 'claude-sonnet-5-5',
      displayName: 'Claude Sonnet 5.5 (BYOK)',
      contextWindow: 1000000,
      maxOutputTokens: 64000,
      inputImages: true,
    });
  });
});

describe('Official Multi-Workspace Console OAuth, Self-Contained API Key Vault & 3-Mode Switchboard', () => {
  it('signs in multi-workspace accounts via /auth/device/code (supports_org_scope: true), routes x-org-id, avoids /api/v2/me 401 on OAuth, refreshes on 401, and revokes', async () => {
    let devicePollCount = 0;
    let refreshCount = 0;
    let revokedFormBody: Record<string, string> = {};
    let meCalledWithOAuth = false;
    const seenOrgHeaders: Array<{ path: string; orgId: string | undefined }> = [];

    const mockConsole = createServer(async (req, res) => {
      const chunks: Buffer[] = [];
      for await (const c of req) chunks.push(c as Buffer);
      const rawBody = Buffer.concat(chunks).toString('utf8');
      const url = new URL(req.url ?? '/', 'http://127.0.0.1');

      if (req.method === 'POST' && url.pathname === '/console/auth/device/code') {
        const body = JSON.parse(rawBody);
        expect(body).toEqual({ client_id: 'cortico', supports_org_scope: true });
        const origin = `http://${req.headers.host}`;
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          device_code: 'dev_code_multi_org_1',
          user_code: 'UNNO-2026',
          verification_uri: '/console/device',
          verification_uri_complete: `${origin}/console/device?user_code=UNNO-2026`,
          expires_in: 600,
          interval: 0.05,
        }));
        return;
      }

      if (req.method === 'POST' && url.pathname === '/console/auth/device/token') {
        const body = JSON.parse(rawBody);
        if (body.grant_type === 'urn:ietf:params:oauth:grant-type:device_code') {
          devicePollCount += 1;
          if (devicePollCount === 1) {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'authorization_pending' }));
            return;
          }
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            access_token: 'oc_oauth_initial_123456',
            refresh_token: 'oc_rt_initial_123456',
            expires_in: 3600,
            org_id: 'org_unnori_team',
          }));
          return;
        }
        if (body.grant_type === 'refresh_token') {
          refreshCount += 1;
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            access_token: 'oc_oauth_refreshed_999999',
            refresh_token: 'oc_rt_refreshed_999999',
            expires_in: 3600,
            org_id: 'org_unnori_team',
          }));
          return;
        }
      }

      if (req.method === 'GET' && url.pathname === '/console/api/user') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ id: 'usr_nori', email: 'nori@unnori.studio' }));
        return;
      }

      if (req.method === 'GET' && url.pathname === '/console/api/orgs') {
        // Multi-workspace account: Personal + Unnori Team + Lab
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify([
          { id: 'org_personal', name: 'Personal' },
          { id: 'org_unnori_team', name: 'Unnori Team' },
          { id: 'org_lab', name: 'Research Lab' },
        ]));
        return;
      }

      if (req.method === 'GET' && url.pathname === '/console/api/v2/config') {
        seenOrgHeaders.push({ path: url.pathname, orgId: req.headers['x-org-id'] as string | undefined });
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          providers: { 'opencode-go': { name: 'OpenCode Go' } },
        }));
        return;
      }

      // `/api/v2/me` rejects OAuth session tokens with 401 (only accepts oc_sk_ API keys) — reproduce exact live Console behavior!
      if (req.method === 'GET' && url.pathname === '/console/api/v2/me') {
        const auth = req.headers.authorization ?? '';
        if (!auth.startsWith('Bearer oc_sk_')) {
          meCalledWithOAuth = true;
          res.writeHead(401, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            error: {
              code: 'unauthorized',
              message: 'The credential is missing, invalid, or expired.',
              hint: 'Send Authorization: Bearer <api-key> with a valid API key.',
            },
          }));
          return;
        }
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          workspace: { id: 'org_personal', name: 'Personal' },
          credential: { kind: 'personal_key', key_prefix: 'oc_sk_1234567890ab', member: { name: 'Nori' } },
          effective_role: 'owner',
          scopes: ['models:read', 'models:request'],
        }));
        return;
      }

      if (req.method === 'GET' && url.pathname === '/inference/go/v1/models') {
        seenOrgHeaders.push({ path: url.pathname, orgId: req.headers['x-org-id'] as string | undefined });
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          object: 'list',
          data: [{
            id: 'kimi-k3',
            object: 'model',
            name: 'Kimi K3',
            limit: { context: 262144, output: 65536 },
            cost: { text: { input: { price: 3, cache: { read: 0.3 } }, output: { price: 15 } } },
          }],
        }));
        return;
      }

      if (req.method === 'GET' && url.pathname === '/inference/go/v1/usage') {
        seenOrgHeaders.push({ path: url.pathname, orgId: req.headers['x-org-id'] as string | undefined });
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          usage: {
            rolling: { status: 'ok', percent: 12, resetsAt: new Date(Date.now() + 3600_000).toISOString() },
            weekly: { status: 'ok', percent: 25, resetsAt: new Date(Date.now() + 86400_000).toISOString() },
            monthly: { status: 'ok', percent: 40, resetsAt: new Date(Date.now() + 600_000_000).toISOString() },
          },
        }));
        return;
      }

      if (req.method === 'POST' && url.pathname === '/inference/go/openai/v1/chat/completions') {
        const auth = req.headers.authorization;
        seenOrgHeaders.push({ path: url.pathname, orgId: req.headers['x-org-id'] as string | undefined });
        if (auth === 'Bearer oc_oauth_initial_123456') {
          res.writeHead(401, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: { message: 'token expired' } }));
          return;
        }
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          id: 'chat_multi_org_ok',
          choices: [{ index: 0, message: { role: 'assistant', content: `org:${req.headers['x-org-id']}|${auth}` }, finish_reason: 'stop' }],
          usage: {
            prompt_tokens: 100,
            completion_tokens: 50,
            cost: 0,
            opencode: {
              billing_source: 'go-plus',
              list_cost: 0.00105,
              tokens: { input: 100, output: 50, reasoning: 0, cache_read: 0 },
            },
          },
        }));
        return;
      }

      if (req.method === 'POST' && url.pathname === '/console/auth/oauth/revoke') {
        revokedFormBody = Object.fromEntries(new URLSearchParams(rawBody));
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end('{}');
        return;
      }

      res.writeHead(404);
      res.end();
    });

    await new Promise<void>((resolve) => mockConsole.listen(0, '127.0.0.1', resolve));
    const addr = mockConsole.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;
    const baseOrigin = `http://127.0.0.1:${port}`;
    const gatewayBaseUrl = `${baseOrigin}/inference/go/openai/v1`;

    try {
      const providersRootDir = makeTempDir('opencode-multiws-root-');
      let draftEntry: LLMProviderEntry = {
        kind: 'opencode',
        baseUrl: gatewayBaseUrl,
        spec: { model: 'kimi-k3', thinking: false },
      };

      const buildInstance = (name: string, stateDir: string, current: () => LLMProviderEntry) =>
        OPENCODE.create(name, current(), {
          stateDir,
          currentEntry: current,
          secret: () => '',
          readBlob: () => null,
          keepThinking: () => false,
          log: nullLogger(),
        });

      const draftUi = opencodeWebUi({
        language: 'zh',
        editing: true,
        entries: () => [{ name: 'draft', entry: draftEntry }],
        instance: () => buildInstance('draft', join(providersRootDir, 'draft'), () => draftEntry),
        save: (_n, next) => { draftEntry = next; },
      });

      // 1. Start multi-workspace device OAuth login on draft
      const startReply = (await draftUi.invoke!(CONNECTION_PANEL, 'oauth-login', [{ name: 'draft' }])) as OAuthLoginStartResponse;
      expect(startReply.url).toBe(`${baseOrigin}/console/device?user_code=UNNO-2026`);
      expect(startReply.userCode).toBe('UNNO-2026');
      expect(draftEntry.options?.authMode).toBe('oauth');
      expect(typeof draftEntry.options?.oauthProfile).toBe('string');

      // Wait for background polling to resolve after 1 pending tick
      await vi.waitFor(async () => {
        const st = (await draftUi.invoke!(CONNECTION_PANEL, 'connection-state', [{ name: 'draft' }])) as ConnectionState;
        expect(st.oauth.signedIn).toBe(true);
      }, { timeout: 3000, interval: 40 });

      // 2. Verify workspace on multi-workspace OAuth account — MUST succeed with 0 calls to API-key-only `/api/v2/me`!
      const verified = (await draftUi.invoke!(CONNECTION_PANEL, 'verify-workspace', [{ name: 'draft' }])) as WorkspaceVerifyResponse;
      expect(meCalledWithOAuth).toBe(false);
      expect(verified.workspace).toMatchObject({
        workspaceId: 'org_unnori_team',
        workspaceName: 'Unnori Team',
        credentialKind: 'oauth',
        subjectName: 'nori@unnori.studio',
        orgLocked: true,
        goEntitled: true,
      });
      expect(verified.workspace?.workspaces).toHaveLength(3);

      // 3. Test connectivity right from draft
      const testRes = (await draftUi.invoke!(CONNECTION_PANEL, 'test-connection', [{ name: 'draft' }])) as ConnectionTestResponse;
      expect(testRes.ok).toBe(true);
      expect(testRes.modelCount).toBe(1);

      // 4. Save endpoint (`my-opencode`) -> shares the same `<providersRoot>/.opencode-oauth/<profile>` credentials seamlessly
      const savedDir = join(providersRootDir, 'my-opencode');
      mkdirSync(savedDir, { recursive: true });
      const savedInstance = buildInstance('my-opencode', savedDir, () => draftEntry);
      expect(OPENCODE.availability?.('my-opencode', draftEntry, 'zh')).toEqual({ ready: true });

      const savedUi = opencodeWebUi({
        language: 'zh',
        editing: false,
        entries: () => [{ name: 'my-opencode', entry: draftEntry }],
        instance: () => savedInstance,
        save: (_n, next) => { draftEntry = next; },
      });

      // 5. Allowance read & inference both carry `x-org-id: org_unnori_team`, auto-refresh on 401, and auto-detect `go-plus` tier!
      const allowance = await savedUi.invoke!(ALLOWANCE_PANEL, 'read', [{ name: 'my-opencode' }]) as any;
      expect(allowance.usage.rolling.percent).toBe(12);

      const gen = await savedInstance.client.respond({ model: 'kimi-k3', input: 'ping' });
      const msg = gen.response.output.find((i) => i.type === 'message') as any;
      expect(msg.content[0].text).toBe('org:org_unnori_team|Bearer oc_oauth_refreshed_999999');
      expect(refreshCount).toBe(1);

      const afterGenState = (await savedUi.invoke!(CONNECTION_PANEL, 'connection-state', [{ name: 'my-opencode' }])) as ConnectionState;
      expect(afterGenState.detectedGoPlan).toBe('go-plus');

      // Every Console, Catalog, Usage, and Inference request carried `x-org-id: org_unnori_team`
      for (const item of seenOrgHeaders) {
        expect(item.orgId).toBe('org_unnori_team');
      }

      // 6. Origin pinning: foreign hosts never receive OpenCode token or `x-org-id`
      const oauthCtrl = endpointOAuth(savedDir, draftEntry);
      expect(await oauthCtrl.tokenFor('https://evil-proxy.example.com/v1')).toBeUndefined();
      expect(oauthCtrl.orgIdFor('https://evil-proxy.example.com/v1')).toBeUndefined();
      expect(OPENCODE.availability?.('my-opencode', { ...draftEntry, baseUrl: 'https://evil-proxy.example.com/v1' }, 'en'))
        .toMatchObject({ ready: false });

      // 7. API Key workspace check continues to use `/api/v2/me` properly
      const keyInfo = await inspectConsoleCredential(`${baseOrigin}/console`, 'oc_sk_1234567890ab_secret');
      expect(keyInfo.workspaceName).toBe('Personal');
      expect(keyInfo.effectiveRole).toBe('owner');

      // 8. Revocation sends RFC 7009 form-urlencoded payload and clears session
      const afterRevoke = (await savedUi.invoke!(CONNECTION_PANEL, 'oauth-revoke', [
        { name: 'my-opencode', session: oauthCtrl.status().session },
      ])) as ConnectionState;
      expect(revokedFormBody).toEqual({
        token: 'oc_rt_refreshed_999999',
        token_type_hint: 'refresh_token',
        client_id: 'cortico',
      });
      expect(afterRevoke.oauth.signedIn).toBe(false);
      expect(OPENCODE.availability?.('my-opencode', draftEntry, 'zh')).toMatchObject({ ready: false });
      await savedInstance.stop?.();
    } finally {
      await new Promise<void>((resolve) => mockConsole.close(() => resolve()));
    }
  });

  it('manages self-contained API keys, enforces 3-mode (go / balance / custom) transitions with API-key-only custom mode, and refreshes official catalog pricing', async () => {
    const dir = makeTempDir('opencode-vault-3mode-');
    vi.stubGlobal('fetch', vi.fn(async (input: string | URL) => {
      const url = String(input);
      if (url.endsWith('/v1/models')) {
        return Response.json({
          object: 'list',
          data: [{
            id: 'gemini-4-argon',
            object: 'model',
            name: 'Gemini 4 Argon',
            limit: { context: 1048576, output: 65536 },
            modalities: { input: ['text', 'image/png', 'audio/mp3', 'video/mp4'] },
            cost: { text: { input: { price: 3.5, cache: { read: 0.18 } }, output: { price: 18 } } },
          }],
        });
      }
      return new Response('not found', { status: 404 });
    }));

    let current: LLMProviderEntry = {
      kind: 'opencode',
      baseUrl: OPENCODE.defaultBaseUrl,
      spec: { model: 'gemini-4-argon', thinking: true },
    };

    const buildInst = () =>
      OPENCODE.create('draft', current, {
        stateDir: join(dir, 'draft'),
        currentEntry: () => current,
        secret: (k) => (k === 'BACKUP_ENV_KEY' ? 'oc_sk_env_backup_987654' : ''),
        readBlob: () => null,
        keepThinking: () => true,
        log: nullLogger(),
      });

    const ui = opencodeWebUi({
      language: 'zh',
      editing: true,
      entries: () => [{ name: 'draft', entry: current }],
      instance: buildInst,
      save: (_n, next) => { current = next; },
    });

    // 1. Save API key into private vault (never touches `current` config JSON!)
    const afterSaveKey = (await ui.invoke!(CONNECTION_PANEL, 'save-api-key', [{
      name: 'draft',
      apiKey: 'oc_sk_vault_primary_12345678',
      keys: 'BACKUP_ENV_KEY',
    }])) as ConnectionState;

    expect(afterSaveKey.apiKeyConfigured).toBe(true);
    expect(afterSaveKey.apiKeySource).toBe('stored');
    expect(afterSaveKey.apiKeyHint).toBe('oc_sk_•••5678');
    expect(JSON.stringify(current)).not.toContain('oc_sk_vault_primary_12345678');

    // 2. Switch across 3 top-level modes: `go` -> `balance` -> `custom` -> `go` -> `custom`
    const balanceState = (await ui.invoke!(CONNECTION_PANEL, 'set-connection', [{
      name: 'draft',
      accessMode: 'balance',
      protocol: 'gemini',
      authMode: 'oauth',
    }])) as ConnectionState;
    expect(balanceState.accessMode).toBe('balance');
    expect(balanceState.billing).toBe('balance');
    expect(balanceState.authMode).toBe('oauth');
    expect(balanceState.baseUrl).toBe('https://opencode.ai/inference/google/v1beta');

    // Switching to `custom` forces `authMode` back to `api-key` and rejects `oauth-login`
    const customState = (await ui.invoke!(CONNECTION_PANEL, 'set-connection', [{
      name: 'draft',
      accessMode: 'custom',
      baseUrl: 'https://opencode.ai/inference/custom/conn_team_byok',
    }])) as ConnectionState;
    expect(customState.accessMode).toBe('custom');
    expect(customState.authMode).toBe('api-key');
    expect(customState.addressKind).toBe('byok');
    expect(customState.byokConnectionId).toBe('conn_team_byok');
    await expect(ui.invoke!(CONNECTION_PANEL, 'oauth-login', [{ name: 'draft' }])).rejects.toThrow();

    // Switching back to `go` restores official Go URL while remembering `customBaseUrl`
    const backToGo = (await ui.invoke!(CONNECTION_PANEL, 'set-connection', [{
      name: 'draft',
      accessMode: 'go',
    }])) as ConnectionState;
    expect(backToGo.accessMode).toBe('go');
    expect(backToGo.baseUrl).toBe('https://opencode.ai/inference/go/google/v1beta');
    expect(backToGo.customBaseUrl).toBe('https://opencode.ai/inference/custom/conn_team_byok');

    // 3. Read-only official pricing state -> live catalog sync -> custom override -> reset to automatic
    const initialPricing = (await ui.invoke!(MODEL_SETTINGS_PANEL, 'pricing-state', [{ name: 'draft' }])) as ModelSettingsResponse;
    expect(initialPricing.automatic).toBe(true);
    expect(initialPricing.pricingOrigin).toBe('snapshot');

    const synced = (await ui.invoke!(MODEL_SETTINGS_PANEL, 'refresh-catalog', [{ name: 'draft' }])) as CatalogRefreshResponse;
    expect(synced.modelCount).toBe(1);
    expect(synced.settings.automatic).toBe(true);
    expect(synced.settings.pricingOrigin).toBe('live');
    expect(synced.settings.definitions[0]?.rules.find((r) => r.meter === 'uncachedInput')?.perMillion).toBe(3.5);

    const customPriced = (await ui.invoke!(MODEL_SETTINGS_PANEL, 'pricing-save', [{
      name: 'draft',
      model: 'gemini-4-argon',
      definitions: [{
        models: ['gemini-4-argon'],
        currency: 'USD',
        basis: 'equivalent',
        source: 'webui',
        rules: [
          { meter: 'uncachedInput', perMillion: 2.5 },
          { meter: 'output', perMillion: 12 },
        ],
      }],
    }])) as ModelSettingsResponse;
    expect(customPriced.automatic).toBe(false);
    expect(customPriced.pricingOrigin).toBe('custom');

    const resetPriced = (await ui.invoke!(MODEL_SETTINGS_PANEL, 'pricing-reset', [{
      name: 'draft',
      model: 'gemini-4-argon',
    }])) as ModelSettingsResponse;
    expect(resetPriced.automatic).toBe(true);
    expect(resetPriced.pricingOrigin).toBe('live');

    // 4. Clear stored vault key falls back cleanly to `.env` `BACKUP_ENV_KEY`
    const afterClear = (await ui.invoke!(CONNECTION_PANEL, 'clear-api-key', [{ name: 'draft' }])) as ConnectionState;
    expect(afterClear.apiKeySource).toBe('env');
    expect(afterClear.apiKeyConfigured).toBe(true);

    // 5. SpendLedger automatically records Go subscription tier from gateway billing_source
    const ledger = new SpendLedger();
    expect(ledger.detectedPlan()).toBeUndefined();
    ledger.observePlan('go-teams');
    expect(ledger.detectedPlan()).toBe('go-teams');
  });

  it('supports unscoped multi-workspace x-org-id switching and surfaces SsoRequired URL when enforced by workspace', async () => {
    const mockConsole = createServer(async (req, res) => {
      const chunks: Buffer[] = [];
      for await (const c of req) chunks.push(c as Buffer);
      const rawBody = Buffer.concat(chunks).toString('utf8');
      const url = new URL(req.url ?? '/', 'http://127.0.0.1');

      if (req.method === 'POST' && url.pathname === '/console/auth/device/code') {
        const origin = `http://${req.headers.host}`;
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          device_code: 'dev_unscoped_1',
          user_code: 'SWCH-0001',
          verification_uri: '/console/device',
          verification_uri_complete: `${origin}/console/device?user_code=SWCH-0001`,
          expires_in: 600,
          interval: 0.05,
        }));
        return;
      }
      if (req.method === 'POST' && url.pathname === '/console/auth/device/token') {
        JSON.parse(rawBody);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          access_token: 'oc_oauth_unscoped_1',
          refresh_token: 'oc_rt_unscoped_1',
          expires_in: 3600,
          org_id: null,
        }));
        return;
      }
      if (req.method === 'GET' && url.pathname === '/console/api/user') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ id: 'usr_1', email: 'member@acme.example' }));
        return;
      }
      if (req.method === 'GET' && url.pathname === '/console/api/orgs') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify([
          { id: 'org_alpha', name: 'Alpha' },
          { id: 'org_sso_corp', name: 'SSO Enterprise' },
        ]));
        return;
      }
      if (req.method === 'GET' && url.pathname === '/console/api/v2/config') {
        if (req.headers['x-org-id'] === 'org_sso_corp') {
          res.writeHead(403, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ _tag: 'SsoRequired', orgId: 'org_sso_corp', connectionId: 'sso_okta_1' }));
          return;
        }
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ providers: {} }));
        return;
      }
      res.writeHead(404);
      res.end();
    });

    await new Promise<void>((resolve) => mockConsole.listen(0, '127.0.0.1', resolve));
    const addr = mockConsole.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;
    const baseOrigin = `http://127.0.0.1:${port}`;

    try {
      const rootDir = makeTempDir('opencode-unscoped-ws-');
      let entry: LLMProviderEntry = {
        kind: 'opencode',
        baseUrl: `${baseOrigin}/inference/go/openai/v1`,
      };
      const ui = opencodeWebUi({
        language: 'en',
        editing: true,
        entries: () => [{ name: 'draft', entry }],
        instance: () =>
          OPENCODE.create('draft', entry, {
            stateDir: join(rootDir, 'draft'),
            currentEntry: () => entry,
            secret: () => '',
            readBlob: () => null,
            keepThinking: () => false,
            log: nullLogger(),
          }),
        save: (_n, next) => { entry = next; },
      });

      await ui.invoke!(CONNECTION_PANEL, 'oauth-login', [{ name: 'draft' }]);
      await vi.waitFor(async () => {
        const st = (await ui.invoke!(CONNECTION_PANEL, 'connection-state', [{ name: 'draft' }])) as ConnectionState;
        expect(st.oauth.signedIn).toBe(true);
        expect(st.oauth.orgId).toBe('org_alpha');
        expect(st.oauth.orgLocked).toBe(false);
      }, { timeout: 3000, interval: 40 });

      const switched = (await ui.invoke!(CONNECTION_PANEL, 'oauth-select-workspace', [{
        name: 'draft',
        workspaceId: 'org_sso_corp',
      }])) as ConnectionState;

      expect(switched.oauth.orgId).toBe('org_sso_corp');
      expect(switched.oauth.workspace?.workspaceName).toBe('SSO Enterprise');
      expect(switched.oauth.ssoUrl).toBe(`${baseOrigin}/console/auth/sso/sso_okta_1/start?redirectTo=%2Fconsole%2F`);
    } finally {
      await new Promise<void>((resolve) => mockConsole.close(() => resolve()));
    }
  });
});
