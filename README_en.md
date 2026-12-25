<p align="center">
  <img src="https://readme.sqnori.com/hero/opencode.webp" width="170" alt="cortico-provider-opencode" />
</p>

<h1 align="center">OpenCode Provider · cortico-provider-opencode</h1>

<p align="center">
  One clean Cortico / Coopanion endpoint for the OpenCode Console gateway — defaults to Go subscription allowance, speaks Chat, Responses, Messages and Gemini, and ships with built-in pricing, multimodal guards and a live allowance panel so your Coo stays steady and transparent on spend.
</p>

<p align="center">
  <a href="./README.md">简体中文</a> ｜ English
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://readme.sqnori.com/svg/badge?label=Cortico&amp;value=Provider%20API%20v6&amp;tone=lavender&amp;mode=dark" />
    <img src="https://readme.sqnori.com/svg/badge?label=Cortico&amp;value=Provider%20API%20v6&amp;tone=lavender&amp;mode=light" alt="Cortico Provider API v6" />
  </picture>
  <a href="https://www.npmjs.com/package/cortico-provider-opencode">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://readme.sqnori.com/svg/npm/cortico-provider-opencode?mode=dark" />
      <img src="https://readme.sqnori.com/svg/npm/cortico-provider-opencode?mode=light" alt="npm version" />
    </picture>
  </a>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://readme.sqnori.com/svg/badge?label=License&amp;value=MIT&amp;tone=sky&amp;mode=dark" />
    <img src="https://readme.sqnori.com/svg/badge?label=License&amp;value=MIT&amp;tone=sky&amp;mode=light" alt="License MIT" />
  </picture>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://readme.sqnori.com/svg/badge?label=Node&amp;value=%3E%3D22&amp;tone=mint&amp;mode=dark" />
    <img src="https://readme.sqnori.com/svg/badge?label=Node&amp;value=%3E%3D22&amp;tone=mint&amp;mode=light" alt="Node >= 22" />
  </picture>
</p>

> **Cortico Layer & Tags**: `kind = "provider"` · `api = 6` · Tags: none (per official `TAGS.md`, a provider's own API key does not count as `requires-key`, and talking only to the model endpoint does not count as `internet`)

---

<!-- UNNORI-GALLERY:START -->
<p align="center">
  <img src="https://img.sqnori.com/readme/screenshots/opencode/01-cover.webp" width="840" alt="OpenCode Cover" />
</p>
<!-- UNNORI-GALLERY:END -->

## ✨ Key Capabilities

- **Three-Tab Connection Switchboard (`Go subscription` / `Pay-as-you-go` / `Custom`)**: Switch cleanly across official Go, pay-as-you-go, and a dedicated **Custom** tab for manual API URLs (natively supporting **OpenCode BYOK `/inference/custom/<connection_id>`** and LiteLLM / Bifrost / Portkey proxy gateways while locking Custom credentials strictly to API Key); Go plan tiers are detected automatically without manual selection.
- **Self-Contained API Key Vault & Multi-Workspace Console OAuth**: Removes the duplicate host endpoint block in favor of an integrated `0o600` private key vault (compatible with `.env` and multi-key rotation) plus 1-click connection testing, alongside official **OpenCode Console Multi-Workspace Browser OAuth** (`supports_org_scope: true` + `x-org-id` workspace routing, automatic refresh, and cloud revocation).
- **Four Protocols Over One Endpoint**: Switch freely between `chat` (default), `responses`, `anthropic` (Messages) and `gemini` via `options.protocol`, supporting text, reasoning, tool calls and native multimodal attachments.
- **Read-Only Official Catalog Pricing & Dual-Layer Allowance Panel**: Auto-populates read-only official catalog rates by default with custom overrides folded under **Advanced pricing settings**, collapses advanced generation parameters in the Model block by default, and provides 5h / weekly / monthly Go usage bars without background network calls on open.
- **Latest-Batch Native Attachments & Guards**: Sends images, audio, video and PDF/document bytes only for the latest delivery batch, inspecting real file headers and pixel dimensions without mutating stored conversation history.
- **Sequential Key Rotation & Transport Hardening**: Rotate across semicolon-separated backup secret variable names on `401/403`; blocks plain HTTP on public hosts, rejects redirects, redacts secrets/tokens/PII before truncating error text, writes caches atomically (`0o700`/`0o600`), and degrades gracefully on 5xx / offline errors.

---

## 🚀 30-Second Setup

### 1. Install the Extension

- **Cortico / Coopanion WebUI**: Switch to **Advanced Mode → Model connections → Extension market**, search or enter `cortico-provider-opencode` (or pin a version such as `cortico-provider-opencode@0.7.3`), then restart the process.
- **Local Development**: Paste the absolute directory path of this package in the extension installer to mount locally, then restart after code edits.

### 2. Configure Gateway URL & Billing Account

The gateway root is `https://opencode.ai/inference`. The URL identifies the gateway while **`options.protocol` selects the API family path and `options.billing` selects the billing segment**:

| Endpoint URL | Behavior (when `options.billing` is unset) |
| :--- | :--- |
| `https://opencode.ai/inference/go/openai/v1` | Go subscription (default) |
| `https://opencode.ai/inference/openai/v1` | Console pay-as-you-go balance |
| `https://opencode.ai/inference` | Bare root — defaults to Go; family path added from protocol |
| `https://opencode.ai/inference/custom/conn_...` | Workspace BYOK connection (direct protocol paths, models from `/console/api/v1/models`) |
| Custom proxy / private gateway URL | Used verbatim (public hosts must use `https://`) |

- `options.billing` accepts `go` (Go / Go Plus / Go Teams allowance under `/go`) or `balance` (Console credit without `/go`).
- The two accounts expose different model catalogs (for example, Opus-class models live on `balance`). Model listing sends the active key and returns the models available to that account.

### 3. Fetch Models & Save

You do not need to type a model name before fetching the list: `normalize()` drops an empty `spec` so **Fetch models** works immediately. Picking a model fills in OpenCode's documented defaults (`temperature = 1`, `maxTokens = 8192`) without overwriting values you already set.

---

## 🔌 Protocols & Thinking Tiers

> <img src="https://img.sqnori.com/stickers/Nori_idea.webp" width="58" align="left" alt="Nori idea sticker" />
> <strong>Why <code>chat</code> is the default</strong>: On a 100k-token context benchmark, <code>chat</code> reached first byte in 2.3s (3.5s total) versus 5.5s (6.0s total) on <code>responses</code>, because most Go models are Chat-native and skip item-by-item gateway translation.<br clear="left" />

| `options.protocol` | Wire Path | Highlights |
| :--- | :--- | :--- |
| `chat` (default) | `POST <baseUrl>/chat/completions` | Native path for most Go models with lowest latency; moves tool-result media into a user turn right after the parallel tool-result group. |
| `responses` | `POST <baseUrl>/responses` | Follows Responses replay rules for origin-matched encrypted reasoning blocks without fabricating plaintext thoughts; preserves multimodal tool outputs. |
| `anthropic` | `POST <baseUrl>/messages` | Translates Messages SSE into framework-validated Chat chunks, preserves signed thinking and `redacted_thinking`, and keeps image/PDF blocks inside `tool_result.content`. |
| `gemini` | `POST <baseUrl>/models/<model>:streamGenerateContent?alt=sse` | Uses `Authorization: Bearer` and `parametersJsonSchema`; appends a minimal user turn `(继续。)` when history ends on `model`; caches `thoughtSignature` by call id with bounded memory and official `skip_thought_signature_validator` fallback; isolates per-request paths via `AsyncLocalStorage`. |

- **Thinking Tiers**: Offers four tiers (`No thinking`, `Thinking · fast`, `Thinking · standard`, `Thinking · deeper`) mapped per documented model family (see [docs/protocol-compatibility.md](./docs/protocol-compatibility.md)). Unknown models receive no guessed native thinking fields.

---

## 🖼️ Model Inputs & Native Attachments

Fetching the model list reads gateway `modalities.input`, limits and `cost` declarations (supplemented from `models.dev` when fields are missing, backed by a bundled 2026-11-17 snapshot). The **Model inputs and pricing** panel provides four unified toggle switches (**Images, Audio, Video, PDF / files**): the image toggle directly owns the host's `multimodal` flag (automatically hiding the duplicate "Accept images" switch under Model and generation inside the active OpenCode editor once rendered, leaving all other providers untouched), while audio/video/files map to `options.inputAudio`, `options.inputVideo`, and `options.inputFiles` (`options.attachments: "off"` disables all native attachments).

| Protocol | Images | Docs | Audio | Video | Wire Format & Notes |
| :--- | :---: | :---: | :---: | :---: | :--- |
| `chat` | ✅ | ✅ | ✅ | ✅ | Images via `image_url`, PDF via `file`, audio via `input_audio` (`data:` URL for Qwen Omni), video via `video_url` (gated by model declaration) |
| `responses` | ✅ | ✅ | ✅ | ✅ | Images via `input_image`, supported PDF / text / document files via `input_file`, audio via `input_audio`, video via `input_video` (incl. tool results) |
| `anthropic` | ✅ | ✅ | ❌ | ✅ | Images via `image`, PDF / `text/plain` via `document`, model-declared video via `video` blocks (preserved inside `tool_result.content`); Messages has no audio block |
| `gemini` | ✅ | ✅ | ✅ | ✅ | Model-declared images, native audio (raw bytes incl. MP3 aliases, Ogg Opus, ID3-tagged AAC), video and PDF via `inlineData` |

- **Latest-Batch Window (`0.7.1+`)**: Raw attachment bytes are sent only with the latest delivery batch and its tool loop. Subsequent user turns or external events keep fallback text and references for older attachments without re-sending bytes or mutating stored history.
- **Byte & Dimension Guards**: Sniffs actual file headers; caps individual attachments at **20 MiB** and total media per request at **40 MiB**; enforces image long-side limits of **8192 px** (`< 15` images) or **4096 px** (`>= 15` images) by inspecting PNG/JPEG/WebP headers without pixel decoding.
- **Honest Fallback**: Unsupported, oversized or unreadable attachments fall back to text before sending. If the upstream refuses media (`400`/`413`/`415`/`422`, excluding context overflow) before emitting output, the provider retries once without media and remembers rejected attachment hashes per model.
- **Runtime Capability Discovery**:
  - Worlds should query `host.modelFacts.accepts(mime)` instead of relying on static `describe.input`.
  - External apps can call the read-only `GET` panel method (up to 128 MIME types per call, using WebUI auth):
    ```js
    const args = [{ name: 'your-endpoint', mimes: ['image/png', 'audio/wav', 'video/mp4', 'application/pdf'] }];
    const url = `/api/webui/providers/llm%3Aopencode/panels/model-settings/input-capabilities?args=${encodeURIComponent(JSON.stringify(args))}`;
    const capabilities = await fetch(url).then((r) => r.json());
    ```

---

## 💰 Pricing & Subscription Allowance Panel

> <img src="https://img.sqnori.com/stickers/Nori_peek.webp" width="58" align="left" alt="Nori peek sticker" />
> <strong>Quiet by Default</strong>: Opening the subscription allowance panel never fires background network calls; it checks local read-only <code>state</code> first, starts 5-minute polling only after a successful manual <strong>Refresh now</strong>, and smoothly estimates progress from the local spend ledger in between.<br clear="left" />

Endpoint editor sections render in order: **Connection & authentication → Model and generation (advanced parameters folded by default) → Subscription allowance → Model inputs and pricing → Protocol**.

- **Read-Only Official Catalog Pricing & Advanced Overrides**: Syncs live gateway `cost` declarations (backed by a bundled snapshot) and displays rates as read-only quote cards on the main surface; custom per-million-token overrides and full JSON rules live inside the collapsed **Advanced pricing settings** drawer with 1-click restore to official automatic prices.
- **Go Equivalent vs Actual Spend**: `balance` records `marginal` cost and `go` records `equivalent` allowance usage. New Go drafts enable **Show Go estimates under Actual spend** (`options.mirrorGoSpend`) by default while letting manual `marginal` overrides win. When the gateway reports an actual Console balance debit (e.g., Go overage billed to balance), Actual spend records the gateway's exact USD charge and excludes it from local Go allowance estimates.
- **Subscription Allowance Panel (Go Only)**: Displays 5-hour, weekly and monthly usage bars with reset countdowns backed by [OpenCode Go Usage](https://opencode.ai/docs/console/go/#usage). Between live reads, bars advance smoothly using the local spend ledger (5h = 20%, weekly = 50%, monthly = 100% of the monthly allowance) and recalibrate on the next gateway response.

---

## 🛡️ Multi-Key Rotation & Security Boundaries

> <img src="https://img.sqnori.com/stickers/Nori_plead.webp" width="58" align="left" alt="Nori security reminder" />
> <strong>Security Guardrails</strong>: Public hosts reject plain <code>http://</code> (loopback and RFC1918 LAN only); model listing, metadata lookup and usage reads reject HTTP redirects with 20s timeouts and streaming byte caps; upstream errors redact exact secrets, common token prefixes (<code>Bearer</code>, <code>sk-</code>, <code>AIza</code>), proxy credentials and emails before truncation.<br clear="left" />

- **Sequential Key Rotation**: List backup secret variable names in `options.keys` separated by semicolons (e.g., `CORTICO_KEY_B;CORTICO_KEY_C`). Secret values stay in `.env` or process env, never in `config.json`. Rotation advances strictly on `401/403` for the key actually sent; concurrent refusals of the same key share the newly promoted backup without skipping keys.
- **Local Cache Isolation**: Writes only `<stateRoot>/<endpoint>/models.json` atomically (`0o700` dir, `0o600` exclusive temp file); never stores chat logs or keys and never touches World or Persona state.

---

## 🧩 Cortico Contract, Tags & Philosophy Alignment

1. **Layer Boundary & Self-Description**: Pure `kind = "provider"` (API v6) extension with verified [describe.json](./describe.json). Presets no default model name, never reads Persona/Memory/World data, and declares `handlesRefusedAttachments: true` + `stop()` for clean lifecycle ownership with `ProviderRegistry`.
2. **Why `cortico.tags` Is Empty**: Per official `TAGS.md`, a provider's own API key does not qualify for `requires-key`, talking only to the configured model endpoint does not qualify for `internet`, and all gateway endpoints used are documented OpenCode Console/Go APIs (not `unofficial-api`).
3. **Cortico Philosophy in Code**:
   - **Future-Oriented Design**: Never hardcodes model allowlists; unknown models receive no guessed thinking flags; mid-stream partial text salvage (`src/salvage.ts`) is explicitly isolated as a `fallback` and never rescues caller-aborted requests.
   - **Minimal Prior Intervention**: Attachment acceptance is the strict intersection of live model declarations and protocol encoding capabilities; only hard format/size limits fall back to text with clear diagnostics while keeping stored history intact.
   - **Honest Epistemology**: Unreported meters or rates remain unknown rather than `0`; catalog listing degrades to valid cache or snapshot only on `5xx`/network loss and never swallows `401/403`, redirect, timeout or oversize failures.

---

<details>
<summary>📋 Reference: Options, External AI Translation Slots, Troubleshooting, Source Layout & Verification</summary>

### Endpoint Options (`providers.<name>.options`)

| Option | Values / Format | Default | Purpose |
| :--- | :--- | :--- | :--- |
| `protocol` | `chat` / `responses` / `anthropic` / `gemini` | `chat` | Wire protocol family |
| `accessMode` | `go` / `balance` / `custom` | Inferred from URL & `billing` | Top-level connection tab (`custom` locks auth to `api-key`) |
| `billing` | `go` / `balance` | Inferred from URL (bare root → `go`) | Account billed |
| `authMode` | `api-key` / `oauth` | `api-key` | Credentials mode (private key vault / `.env` vs Console multi-workspace browser OAuth) |
| `attachments` | `auto` / `off` | `auto` | Global native attachment switch |
| `inputAudio` / `inputVideo` / `inputFiles` | `boolean` | Omitted (auto) | Per-category switches (images share host `multimodal`) |
| `mirrorGoSpend` | `boolean` | `true` on new Go drafts | Mirror Go equivalent quote into Actual spend |
| `keys` | Semicolon-separated env var names | Empty | Sequential fallback keys on `401/403` |

### Localization & External User AI Translation Slots

WebUI copy ships with Simplified Chinese (`zh`, source of truth), English (`en`) and Traditional Chinese (`zh-Hant`), falling back cleanly across all 11 Cortico languages via `pick()`. To add custom or AI-translated UI copy for other languages (e.g., `ja`, `ko`, `fr`) without losing edits on package upgrades, place a flat JSON file outside `node_modules` at:

```text
<deployment-root>/providers/_locales/opencode/<lang>.json
```

Overrides are hot-reloaded behind 5 runtime guardrails (language allowlist, 256 KiB cap & malformed JSON tolerance, key allowlist against prototype pollution, empty-slot fallback, and per-key `{var}` placeholder verification).

### Troubleshooting

| Symptom | Cause & Remedy |
| :--- | :--- |
| `OpenCode usage: HTTP 401` | Diagnostic shows `[key sent via bearer, N chars]` or `[no key]`. An inference key does not always carry Go usage access — confirm the workspace has a Go subscription or use the key OpenCode uses. The module also retries once with `x-api-key`. |
| `400 Model is unavailable` | The picked model is not listed on the active billing account (e.g., calling a balance-only model on `go`). Switch `options.billing` or pick an available model. |
| Audio/Video switches disabled | Switches enable only when both the selected model declares support and the active protocol supports that modality (for example, `anthropic` Messages has no audio block); the extension never switches protocols silently. |
| Allowance panel not visible | Provider panels render inside the endpoint editor in **Advanced Mode** in the Cortico / Coopanion WebUI. |

### Known Limitations

- Free-tier models on OpenCode allow only OpenCode's first-party client and may return `403` to third-party clients even with a key; paid and Go models are unaffected.
- When the Go usage endpoint fails temporarily, the panel retains the last successful reading alongside the failure reason.
- Only usage breakdowns reported by the upstream that match a price rule are billed; missing meters remain unknown.

### Source Layout

| Path | Role |
| :--- | :--- |
| `src/index.ts` | `ProviderModule` definition, config group, normalization, validation, pricing, `accepts`, `contextOverflow` and `create()` |
| `src/options.ts` / `src/address.ts` | Per-endpoint option helpers, gateway root parsing and family path routing |
| `src/native.ts` / `src/anthropic.ts` / `src/gemini.ts` | Responses, Chat, Messages and Gemini clients, SSE translators and local spend ledger |
| `src/protocol-contract.ts` / `src/signatures.ts` / `src/salvage.ts` | Documented thinking tables, bounded Gemini `thoughtSignature` store and stream-interruption `fallback` |
| `src/attachments.ts` / `src/attachment-window.ts` / `src/images.ts` | Latest-batch attachment window, header sniffing, image dimension limits and text fallback |
| `src/catalog.ts` / `src/model-metadata.ts` / `src/pricing.ts` / `src/meters.ts` | Three-tier model catalog (dedupe/backoff/degrade), conditional price evaluator and billed meters |
| `src/http.ts` / `src/identity.ts` / `src/api-key.ts` / `src/oauth.ts` / `src/rotation.ts` / `src/usage.ts` | Plain-HTTP guard, streaming byte limits, pre-truncation redaction, `x-opencode-session`, private API key vault, multi-workspace Console OAuth (`x-org-id`), key rotation and Go usage client |
| `src/locales/` & `src/strings.ts` | Flat JSON locale dictionaries and 5-guardrail external translation loader |
| `src/webui/` & `dist/webui.{js,css}` | 3-tab connection switchboard, dual-layer allowance panel, read-only official pricing ledger and Sakura Night Letters hand-drawn icon subset |
| `scripts/` & `docs/protocol-compatibility.md` | Deterministic WebUI builder, real `.tgz` release verifier and 4-protocol compatibility record |

### Local Verification

```bash
# 1. Typecheck (Node + Web) + full test suite + WebUI build
pnpm run verify

# 2. Real .tgz release package verification
npm pack --ignore-scripts
node scripts/check-release-package.mjs cortico-provider-opencode-*.tgz

# 3. Cortico framework self-description & dry-mount checks (from Cortico repo root)
pnpm describe:extension <extension-dir>
pnpm check:extension <extension-dir>
```

</details>

<!-- 1. Adaptive 4-point star divider -->
<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://readme.sqnori.com/svg/divider?mode=dark" />
    <img src="https://readme.sqnori.com/svg/divider?mode=light" alt="divider" width="100%" />
  </picture>
</p>

<!-- 2. Unnori Cortico Extension Suite -->
<details>
<summary>✨ Unnori's Cortico Extension Suite</summary>

<!-- UNNORI-SUITE-EN:START -->
<p align="center">
  <a href="https://readme.sqnori.com/suite?lang=en&amp;from=cortico-provider-opencode">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://readme.sqnori.com/svg/suite?current=cortico-provider-opencode&amp;mode=dark&amp;lang=en" />
      <img src="https://readme.sqnori.com/svg/suite?current=cortico-provider-opencode&amp;mode=light&amp;lang=en" alt="Unnori's Cortico Extension Suite (Live Directory)" width="100%" />
    </picture>
  </a>
</p>
<p align="center"><sub>Live cloud directory — click the card above to open clickable GitHub &amp; npm links at <a href="https://readme.sqnori.com/suite?lang=en&amp;from=cortico-provider-opencode">readme.sqnori.com/suite</a>.</sub></p>
<!-- UNNORI-SUITE-EN:END -->

</details>

<!-- 3. Scoped Dynamic Cat-Note Card -->
<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://readme.sqnori.com/note/@opencode?mode=dark" />
    <img src="https://readme.sqnori.com/note/@opencode?mode=light" alt="Cat Note" />
  </picture>
</p>

<!-- 4. Custom OC Visit Counter -->
<p align="center">
  <img src="https://counter.sqnori.com/@Unnori.cortico-provider-opencode?length=5&amp;height=112&amp;gap=2&amp;hd=1" alt="Visits" />
</p>

<!-- 5. Collapsible WeChat Tipping Section -->
<details>
<summary>☕ Buy the Cats a Milk Tea (WeChat Tipping &amp; Notes)</summary>

<p align="center">
  <em>"Chip in if you'd like, cheer on if you don't — wishing you great health either way!"</em><br/>
  WeChat tipping supports both <strong>anonymous tips</strong> and <strong>optional messages</strong> (feel free to say hi or suggest an extension idea).
</p>

<p align="center">
  <img src="https://img.sqnori.com/2026/11/d2f19471e015c047bdeaf020ac6a3ea8.jpg" width="210" alt="WeChat Tip QR Code for Minus/Nori" />
  &nbsp;&nbsp;&nbsp;&nbsp;
  <img src="https://img.sqnori.com/stickers/Nori_love.webp" width="196" alt="Nori Love Sticker (Artist: MihuaShi @十一飒)" />
</p>

<p align="center">
  <sub>
    Sticker artist: MihuaShi <a href="https://www.mihuashi.com/profiles/368212">@十一飒</a> ｜ Commissioner: @云纪<br/>
    Permitted for personal chat stickers only; <strong>no AI training/generation, OC impersonation, or commercial use</strong>. Full terms in <a href="https://img.sqnori.com/stickers/LICENSE">stickers/LICENSE</a> &amp; <a href="./ASSETS_LICENSE.md">ASSETS_LICENSE.md</a>.
  </sub>
</p>

</details>

<!-- 6. Thank-you Line + 3-OC Studio Crest + Layered Copyright Notice -->
<p align="center">
  <img src="https://img.sqnori.com/stickers/Nori_sparkle.webp" width="56" align="middle" alt="Nori sparkle sticker" />
  &nbsp;If this extension helped your setup, a Star or a quick note makes all three of us super happy!
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://readme.sqnori.com/svg/crest?mode=dark" />
    <img src="https://readme.sqnori.com/svg/crest?mode=light" alt="Made with love by 云纪 & 云洄 & Gemini" />
  </picture>
</p>

<p align="center">
  <sub>
    Commissioned Nori stickers (<code>Nori_*.webp</code>) by MihuaShi <a href="https://www.mihuashi.com/profiles/368212">@十一飒</a> (commissioner @云纪, see <a href="https://img.sqnori.com/stickers/LICENSE">stickers/LICENSE</a>); other decorative visuals are AI-generated (including community fan-art adaptations), see <a href="./ASSETS_LICENSE.md">ASSETS_LICENSE.md</a>.
  </sub>
</p>
