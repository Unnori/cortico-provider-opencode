/**
 * OpenCode Connection Switchboard:
 * - 3 prominent WAI-ARIA tabs (`Go 订阅` | `按量付费` | `自定义`), compliant with Modern Web Guidance
 * - Inline Custom API URL configuration under `自定义` (supporting OpenCode BYOK `/inference/custom/conn_...` & proxy gateways)
 * - Live wire-route preview strip & 4-protocol interactive selector cards (`chat`, `responses`, `anthropic`, `gemini`)
 * - Automatic Go subscription tier detection (zero manual tier picking)
 * - Self-contained private API Key vault (`0o600`, replacing duplicate host `blocks.endpoint`) + `.env` rotation drawer
 * - Official OpenCode Console multi-workspace browser OAuth (`supports_org_scope: true` + `x-org-id`), locking `自定义` mode to API Key only
 */
import type { WebUiPanel, WebUiPanelContext } from 'cortico/web/shared/client-panel.ts';
import {
  baseUrlOf,
  classifyAddress,
  parseCustomConnection,
  parseGateway,
  protocolHintOf,
  resolvedBaseUrlOf,
  type Protocol,
} from '../address.ts';
import type { AccessMode, AuthMode } from '../options.ts';
import type {
  ConnectionState,
  ConnectionTestResponse,
  GoPlan,
  OAuthLoginStartResponse,
  WorkspaceVerifyResponse,
} from './server.ts';
import { formatClientMessage, pickClientLocale, type ClientLocale } from './client-i18n.ts';
import { svgIcon, type IconId } from './icons.ts';

export const PANEL_SYNC_EVENT = 'un-opencode-sync';

export function broadcastOpenCodeSync(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(PANEL_SYNC_EVENT));
  }
}

const TAB_ORDER: readonly AccessMode[] = ['go', 'balance', 'custom'];

const PROTOCOL_WIRE_SUFFIX: Record<Protocol, string> = {
  chat: '/chat/completions',
  responses: '/responses',
  anthropic: '/messages',
  gemini: '/models/{model}:streamGenerateContent',
};

function safeExternalUrl(raw: string): string {
  const parsed = new URL(raw);
  const localHttp =
    parsed.protocol === 'http:'
    && (parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost' || parsed.hostname === '[::1]');
  if ((parsed.protocol !== 'https:' && !localHttp) || parsed.username || parsed.password) {
    throw new Error('Blocked unsafe external authorization URL');
  }
  return parsed.href;
}

function officialUrlFor(currentUrl: string, mode: 'go' | 'balance', protocol: Protocol): string {
  const gateway = parseGateway(currentUrl);
  if (gateway) return baseUrlOf(gateway, mode, protocol);
  const custom = parseCustomConnection(currentUrl);
  if (custom) return baseUrlOf({ root: `${custom.consoleOrigin}/inference` }, mode, protocol);
  return baseUrlOf({ root: 'https://opencode.ai/inference' }, mode, protocol);
}

function formatCredentialKind(kind: string): string {
  if (kind === 'personal_key') return 'Personal Key';
  if (kind === 'service_key') return 'Service Account';
  if (kind === 'oauth' || kind === 'session' || kind === 'browser_session') return 'Console OAuth';
  return kind;
}

function formatDetectedPlan(plan: GoPlan): string {
  if (plan === 'go-plus') return 'Go Plus';
  if (plan === 'go-teams') return 'Go Teams';
  return 'Go';
}

export const connectionPanel: WebUiPanel = {
  mount: async (ctx: WebUiPanelContext) => {
    const { ui, signal } = ctx;
    const doc = ctx.root.ownerDocument;
    let L: ClientLocale = pickClientLocale(ctx.language);
    const name = ctx.scope.instance ?? '';
    if (!name) return;

    const root = ui.h('div', 'un-opencode-root un-opencode-conn');
    const board = ui.h('div', 'un-opencode-board');

    // 1. Three-Mode Prominent Connection Tabs (`Go 订阅` | `按量付费` | `自定义`)
    const tablist = ui.h('div', 'un-opencode-tabs');
    tablist.setAttribute('role', 'tablist');
    tablist.setAttribute('aria-label', L['conn.tablistLabel']);

    const makeModeTab = (
      mode: AccessMode,
      iconId: IconId,
      tone: 'mint' | 'sky' | 'lavender',
    ) => {
      const btn = ui.h('button', 'un-opencode-tab');
      btn.type = 'button';
      btn.id = `un-oc-tab-${mode}`;
      btn.dataset.mode = mode;
      btn.dataset.tone = tone;
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', String(mode === 'go'));
      btn.tabIndex = mode === 'go' ? 0 : -1;

      const top = ui.h('div', 'un-opencode-tab-top');
      const iconWrap = ui.h('span', 'un-opencode-tab-icon');
      iconWrap.append(svgIcon(doc, iconId, 18));
      const titleEl = ui.h('span', 'un-opencode-tab-title');
      top.append(iconWrap, titleEl);

      const subEl = ui.h('span', 'un-opencode-tab-sub');
      btn.append(top, subEl);
      btn.addEventListener('click', () => void selectAccessMode(mode), { signal });
      return { btn, titleEl, subEl };
    };

    const goTab = makeModeTab('go', 'nori-crown', 'mint');
    const balanceTab = makeModeTab('balance', 'nori-bolt', 'sky');
    const customTab = makeModeTab('custom', 'nori-sliders', 'lavender');
    const modeTabs: Record<AccessMode, ReturnType<typeof makeModeTab>> = {
      go: goTab,
      balance: balanceTab,
      custom: customTab,
    };
    tablist.append(goTab.btn, balanceTab.btn, customTab.btn);

    tablist.addEventListener('keydown', (ev: KeyboardEvent) => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(ev.key)) return;
      ev.preventDefault();
      const idx = TAB_ORDER.indexOf(currentAccessMode);
      const nextIdx = ev.key === 'Home'
        ? 0
        : ev.key === 'End'
          ? TAB_ORDER.length - 1
          : ev.key === 'ArrowRight'
            ? (idx + 1) % TAB_ORDER.length
            : (idx - 1 + TAB_ORDER.length) % TAB_ORDER.length;
      const target = TAB_ORDER[nextIdx];
      const targetBtn = modeTabs[target].btn;
      targetBtn.focus();
      targetBtn.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
      void selectAccessMode(target);
    }, { signal });

    // 1b. Inline Custom API URL Box (visible exclusively when `自定义` tab is active)
    const customUrlBox = ui.h('div', 'un-opencode-custom-url-box');
    customUrlBox.hidden = true;
    const customUrlLabelEl = ui.h('label', 'un-opencode-field-label');
    const customUrlInputId = `un-oc-custom-url-${name}`;
    customUrlLabelEl.htmlFor = customUrlInputId;
    const customUrlRow = ui.h('div', 'un-opencode-inline-input');
    const customUrlInput = ui.input({ cls: 'mono' });
    customUrlInput.id = customUrlInputId;
    customUrlInput.type = 'url';
    customUrlInput.spellcheck = false;
    const customUrlApplyBtn = ui.button('', {
      size: 'sm',
      variant: 'primary',
      onClick: () => void applyCustomUrl(),
    });
    customUrlInput.addEventListener('keydown', (ev: KeyboardEvent) => {
      if (ev.key === 'Enter') {
        ev.preventDefault();
        void applyCustomUrl();
      }
    }, { signal });
    customUrlRow.append(customUrlInput, customUrlApplyBtn);
    const customUrlHintEl = ui.h('p', 'un-opencode-desc');
    customUrlBox.append(customUrlLabelEl, customUrlRow, customUrlHintEl);

    // 2. Live Wire-Route Telemetry Strip
    const routeStrip = ui.h('div', 'un-opencode-route');
    const routeLead = ui.h('div', 'un-opencode-route-lead');
    const routeIcon = svgIcon(doc, 'nori-terminal', 16, 'un-opencode-inline-icon');
    const routeLabelEl = ui.h('span', 'un-opencode-route-label');
    const routeModePill = ui.h('span', 'un-opencode-pill');
    routeLead.append(routeIcon, routeLabelEl, routeModePill);
    const routeCode = ui.h('code', 'un-opencode-route-url');
    routeStrip.append(routeLead, routeCode);

    // 3. 4-Protocol Interactive Selector Grid
    const protoSection = ui.h('div', 'un-opencode-block');
    const protoHead = ui.h('div', 'un-opencode-label-row');
    const protoLabelEl = ui.h('span', 'un-opencode-section-label');
    protoHead.append(protoLabelEl);
    const protoGrid = ui.h('div', 'un-opencode-proto-grid');
    protoGrid.setAttribute('role', 'radiogroup');

    const protoCards = new Map<Protocol, {
      btn: HTMLButtonElement;
      titleEl: HTMLSpanElement;
      pathEl: HTMLElement;
      hintEl: HTMLSpanElement;
    }>();

    for (const proto of ['chat', 'responses', 'anthropic', 'gemini'] as const) {
      const btn = ui.h('button', 'un-opencode-proto-card');
      btn.type = 'button';
      btn.dataset.protocol = proto;
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', 'false');
      const titleEl = ui.h('span', 'un-opencode-proto-title');
      const pathEl = ui.h('code', 'un-opencode-proto-path', PROTOCOL_WIRE_SUFFIX[proto]);
      const hintEl = ui.h('span', 'un-opencode-proto-hint');
      btn.append(titleEl, pathEl, hintEl);
      btn.addEventListener('click', () => void selectProtocol(proto), { signal });
      protoCards.set(proto, { btn, titleEl, pathEl, hintEl });
      protoGrid.append(btn);
    }
    protoSection.append(protoHead, protoGrid);

    // 4. Credentials & Authentication Block (API Key Vault vs Multi-Workspace Console OAuth)
    const authSection = ui.h('div', 'un-opencode-block un-opencode-auth-box');
    const authHead = ui.h('div', 'un-opencode-head');
    const authHeadLead = ui.h('div', 'un-opencode-inline-row');
    const authLabelEl = ui.h('span', 'un-opencode-section-label');
    const authStatusPill = ui.h('span', 'un-opencode-pill');
    authHeadLead.append(authLabelEl, authStatusPill);
    const authCustomOnlyPill = ui.h('span', 'un-opencode-pill');
    authCustomOnlyPill.dataset.tone = 'lavender';
    authCustomOnlyPill.hidden = true;

    const authSwitch = ui.h('div', 'un-opencode-seg');
    authSwitch.setAttribute('role', 'radiogroup');

    const makeAuthBtn = (mode: AuthMode, iconId: IconId) => {
      const btn = ui.h('button', 'un-opencode-seg-btn');
      btn.type = 'button';
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', 'false');
      const labelSpan = ui.h('span');
      btn.append(svgIcon(doc, iconId, 15), labelSpan);
      btn.addEventListener('click', () => void selectAuthMode(mode), { signal });
      return { btn, labelSpan };
    };
    const apiKeyModeBtn = makeAuthBtn('api-key', 'nori-heart-key');
    const oauthModeBtn = makeAuthBtn('oauth', 'nori-globe');
    authSwitch.append(apiKeyModeBtn.btn, oauthModeBtn.btn);
    authHead.append(authHeadLead, authCustomOnlyPill, authSwitch);

    // 4a. Self-Contained API Key Pane (replaces duplicate host `blocks.endpoint`)
    const apiKeyPane = ui.h('div', 'un-opencode-auth-pane');

    const apiKeyInputRow = ui.h('div', 'un-opencode-inline-input');
    const apiKeyInput = ui.input({ type: 'password', cls: 'mono' });
    apiKeyInput.autocomplete = 'off';
    const saveApiKeyBtn = ui.button('', {
      size: 'sm',
      variant: 'primary',
      onClick: () => void saveApiKey(),
    });
    const clearApiKeyBtn = ui.button('', {
      size: 'sm',
      variant: 'danger',
      onClick: () => void clearApiKey(),
    });
    clearApiKeyBtn.hidden = true;
    apiKeyInput.addEventListener('keydown', (ev: KeyboardEvent) => {
      if (ev.key === 'Enter') {
        ev.preventDefault();
        void saveApiKey();
      }
    }, { signal });
    apiKeyInputRow.append(apiKeyInput, saveApiKeyBtn, clearApiKeyBtn);
    const apiKeyHintEl = ui.h('p', 'un-opencode-desc');

    // Optional collapsible `.env` & fallback multi-key rotation drawer
    const keyAdvFold = ui.h('details', 'un-opencode-fold');
    const keyAdvSummary = ui.h('summary', 'un-opencode-fold-summary');
    const keyAdvCaret = ui.h('span', 'un-opencode-caret');
    keyAdvCaret.setAttribute('aria-hidden', 'true');
    const keyAdvLabel = ui.h('span', 'un-opencode-fold-title');
    keyAdvSummary.append(keyAdvCaret, keyAdvLabel);

    const keyAdvBody = ui.h('div', 'un-opencode-fold-body');
    const secretVarField = ui.h('label', 'un-opencode-stack-field');
    const secretVarLabelEl = ui.h('span', 'un-opencode-field-label');
    const secretVarInput = ui.input({ cls: 'mono' });
    secretVarField.append(secretVarLabelEl, secretVarInput);

    const keysField = ui.h('label', 'un-opencode-stack-field');
    const keysLabelEl = ui.h('span', 'un-opencode-field-label');
    const keysInput = ui.input({ cls: 'mono' });
    const keysHintEl = ui.h('p', 'un-opencode-desc');
    keysField.append(keysLabelEl, keysInput, keysHintEl);

    const saveEnvVarsBtn = ui.button('', {
      size: 'sm',
      onClick: () => void saveEnvVarOptions(),
    });
    const envActions = ui.h('div', 'un-opencode-action-row');
    envActions.append(saveEnvVarsBtn);
    keyAdvBody.append(secretVarField, keysField, envActions);
    keyAdvFold.append(keyAdvSummary, keyAdvBody);

    apiKeyPane.append(apiKeyInputRow, apiKeyHintEl, keyAdvFold);

    // 4b. Multi-Workspace OpenCode Console Browser OAuth Pane
    const oauthPane = ui.h('div', 'un-opencode-auth-pane');
    oauthPane.hidden = true;

    const oauthDescEl = ui.h('p', 'un-opencode-desc');

    // Pending Device Code Box
    const deviceCodeBox = ui.h('div', 'un-opencode-device-box');
    deviceCodeBox.hidden = true;
    const deviceCodeLead = ui.h('div', 'un-opencode-inline-row');
    const deviceCodeLabelEl = ui.h('span', 'un-opencode-field-label');
    const deviceCodeValueEl = ui.h('code', 'un-opencode-device-code');
    deviceCodeLead.append(deviceCodeLabelEl, deviceCodeValueEl);
    const copyCodeBtn = ui.button('', {
      size: 'sm',
      onClick: () => void copyDeviceCode(),
    });
    deviceCodeBox.append(deviceCodeLead, copyCodeBtn);

    // Connected Workspace Summary Card (shown when `oauthState.signedIn === true`)
    const oauthWsCard = ui.h('div', 'un-opencode-ws-card');
    oauthWsCard.hidden = true;
    const oauthWsTop = ui.h('div', 'un-opencode-head');
    const oauthWsTitleGroup = ui.h('div', 'un-opencode-inline-row');
    oauthWsTitleGroup.append(svgIcon(doc, 'nori-shield-check', 16, 'un-opencode-inline-icon'));
    const oauthWsNameEl = ui.h('strong', 'un-opencode-ws-name');
    oauthWsTitleGroup.append(oauthWsNameEl);
    const oauthMultiCountPill = ui.h('span', 'un-opencode-pill');
    oauthMultiCountPill.dataset.tone = 'sky';
    oauthMultiCountPill.hidden = true;
    oauthWsTop.append(oauthWsTitleGroup, oauthMultiCountPill);

    const oauthWsMetaEl = ui.h('div', 'un-opencode-desc');

    // Inline workspace selector for unscoped multi-org tokens
    const oauthWsPickerRow = ui.h('div', 'un-opencode-inline-input');
    oauthWsPickerRow.hidden = true;
    const oauthWsPickerLabel = ui.h('span', 'un-opencode-field-label');
    const oauthWsSelect = ui.h('select', 'un-opencode-ws-select');
    oauthWsSelect.addEventListener('change', () => {
      if (oauthWsSelect.value) void switchUnscopedWorkspace(oauthWsSelect.value);
    }, { signal });
    oauthWsPickerRow.append(oauthWsPickerLabel, oauthWsSelect);

    oauthWsCard.append(oauthWsTop, oauthWsMetaEl, oauthWsPickerRow);

    // Enterprise SSO Callout
    const oauthSsoBox = ui.h('div', 'un-opencode-callout');
    oauthSsoBox.dataset.tone = 'amber';
    oauthSsoBox.hidden = true;
    const oauthSsoLink = ui.h('a', 'un-opencode-ext-link');
    oauthSsoLink.target = '_blank';
    oauthSsoLink.rel = 'noopener noreferrer';
    oauthSsoBox.append(oauthSsoLink);

    const oauthDraftEl = ui.h('div', 'un-opencode-callout');
    oauthDraftEl.dataset.tone = 'lavender';
    oauthDraftEl.hidden = true;

    const oauthActions = ui.h('div', 'un-opencode-action-row');
    const oauthLoginBtn = ui.button('', {
      variant: 'primary',
      onClick: () => void startOAuthLogin(false),
    });
    const oauthSwitchWsBtn = ui.button('', {
      size: 'sm',
      onClick: () => void startOAuthLogin(true),
    });
    const oauthReopenBtn = ui.button('', {
      size: 'sm',
      variant: 'primary',
      onClick: () => reopenOAuthPage(),
    });
    const oauthCancelBtn = ui.button('', {
      size: 'sm',
      onClick: () => void cancelOAuthLogin(),
    });
    const oauthLogoutBtn = ui.button('', {
      size: 'sm',
      onClick: () => void logoutOAuth(),
    });
    const oauthRevokeBtn = ui.button('', {
      size: 'sm',
      variant: 'danger',
      onClick: () => void revokeOAuth(),
    });
    oauthActions.append(
      oauthLoginBtn,
      oauthSwitchWsBtn,
      oauthReopenBtn,
      oauthCancelBtn,
      oauthLogoutBtn,
      oauthRevokeBtn,
    );

    oauthPane.append(
      oauthDescEl,
      deviceCodeBox,
      oauthWsCard,
      oauthSsoBox,
      oauthDraftEl,
      oauthActions,
    );

    // Shared Connectivity Test & Workspace Introspection Footer Bar
    const verifyBar = ui.h('div', 'un-opencode-verify-bar');
    const wsActionWrap = ui.h('div', 'un-opencode-inline-row');
    const testConnBtn = ui.button('', {
      size: 'sm',
      onClick: () => void testConnection(),
    });
    const verifyWsBtn = ui.button('', {
      size: 'sm',
      onClick: () => void verifyWorkspace(),
    });
    const wsPill = ui.h('span', 'un-opencode-ws-chip');
    wsPill.hidden = true;
    const statusMsg = ui.msgline();
    statusMsg.setAttribute('role', 'status');
    wsActionWrap.append(testConnBtn, verifyWsBtn, wsPill, statusMsg);
    verifyBar.append(wsActionWrap);

    authSection.append(authHead, apiKeyPane, oauthPane, verifyBar);

    board.append(tablist, customUrlBox, routeStrip, protoSection, authSection);
    root.append(board);
    ctx.root.append(root);

    // State
    let currentAccessMode: AccessMode = 'go';
    let currentBilling: 'go' | 'balance' = 'go';
    let currentProtocol: Protocol = 'chat';
    let currentAuthMode: AuthMode = 'api-key';
    let currentBaseUrl = 'https://opencode.ai/inference/go/openai/v1';
    let rememberedCustomUrl = '';
    let detectedGoPlan: GoPlan | undefined;
    let apiKeyConfigured = false;
    let apiKeySource: 'stored' | 'env' | 'none' = 'none';
    let apiKeyHint = '';
    let consoleSupported = true;
    let oauthState: ConnectionState['oauth'] = { signedIn: false, pending: false, draft: true };
    let pendingAuthUrl = '';
    let pendingUserCode = '';
    let apiKeyWorkspaceText = '';
    let working = false;
    let pollHandle: { dispose(): void } | null = null;

    function clearStatus(clearApiKeyWs = false): void {
      statusMsg.textContent = '';
      statusMsg.classList.remove('bad');
      if (clearApiKeyWs) apiKeyWorkspaceText = '';
    }

    function showError(error: unknown): void {
      if (signal.aborted) return;
      statusMsg.textContent = error instanceof Error ? error.message : String(error);
      statusMsg.classList.add('bad');
    }

    function syncCopy(): void {
      tablist.setAttribute('aria-label', L['conn.tablistLabel']);
      goTab.titleEl.textContent = L['conn.tabGoTitle'];
      goTab.subEl.textContent = L['conn.tabGoSub'];

      balanceTab.titleEl.textContent = L['conn.tabBalanceTitle'];
      balanceTab.subEl.textContent = L['conn.tabBalanceSub'];

      customTab.titleEl.textContent = L['conn.tabCustomTitle'];
      customTab.subEl.textContent = L['conn.tabCustomSub'];

      customUrlLabelEl.textContent = L['conn.customUrlLabel'];
      customUrlInput.placeholder = L['conn.customUrlPlaceholder'];
      customUrlApplyBtn.textContent = L['conn.customUrlApply'];
      customUrlHintEl.textContent = L['conn.customUrlHint'];

      routeLabelEl.textContent = L['conn.routeLabel'];
      protoLabelEl.textContent = L['conn.protocolLabel'];
      protoGrid.setAttribute('aria-label', L['conn.protocolLabel']);

      const protoCopy: Record<Protocol, [string, string]> = {
        chat: [L['conn.protoChatTitle'], L['conn.protoChatHint']],
        responses: [L['conn.protoResponsesTitle'], L['conn.protoResponsesHint']],
        anthropic: [L['conn.protoAnthropicTitle'], L['conn.protoAnthropicHint']],
        gemini: [L['conn.protoGeminiTitle'], L['conn.protoGeminiHint']],
      };
      for (const [proto, card] of protoCards.entries()) {
        card.titleEl.textContent = protoCopy[proto][0];
        card.hintEl.textContent = protoCopy[proto][1];
      }

      authLabelEl.textContent = L['conn.authLabel'];
      authCustomOnlyPill.textContent = L['conn.authCustomBadge'];
      authSwitch.setAttribute('aria-label', L['conn.authLabel']);
      apiKeyModeBtn.labelSpan.textContent = L['conn.authApiKey'];
      oauthModeBtn.labelSpan.textContent = L['conn.authOauth'];

      apiKeyInput.setAttribute('aria-label', L['conn.apiKeyLabel']);
      saveApiKeyBtn.textContent = L['conn.apiKeySave'];
      clearApiKeyBtn.textContent = L['conn.apiKeyClear'];
      keyAdvLabel.textContent = L['conn.apiKeyAdvSummary'];
      secretVarLabelEl.textContent = L['conn.secretVarLabel'];
      secretVarInput.placeholder = L['conn.secretVarPlaceholder'];
      keysLabelEl.textContent = L['conn.keysLabel'];
      keysInput.placeholder = L['conn.keysPlaceholder'];
      keysHintEl.textContent = L['config.keysHint'];
      saveEnvVarsBtn.textContent = L['conn.keysSaveBtn'];

      oauthDescEl.textContent = L['conn.oauthDesc'];
      deviceCodeLabelEl.textContent = L['conn.oauthCodeLabel'];
      copyCodeBtn.textContent = L['conn.oauthCopyCode'];
      oauthWsPickerLabel.textContent = L['conn.oauthSelectWsLabel'];
      oauthSsoLink.textContent = L['conn.oauthSsoAction'];
      oauthDraftEl.textContent = L['conn.oauthDraftNote'];

      oauthLoginBtn.textContent = L['conn.oauthLogin'];
      oauthSwitchWsBtn.textContent = L['conn.oauthSwitchWorkspace'];
      oauthReopenBtn.textContent = L['conn.oauthReopen'];
      oauthCancelBtn.textContent = L['conn.oauthCancel'];
      oauthLogoutBtn.textContent = L['conn.oauthLogout'];
      oauthRevokeBtn.textContent = L['conn.oauthRevoke'];

      testConnBtn.textContent = L['conn.testBtn'];
      verifyWsBtn.textContent = L['conn.verifyWorkspace'];
    }

    function paint(): void {
      const isCustom = currentAccessMode === 'custom';
      const isGo = currentAccessMode === 'go';

      for (const mode of TAB_ORDER) {
        const selected = mode === currentAccessMode;
        modeTabs[mode].btn.setAttribute('aria-selected', String(selected));
        modeTabs[mode].btn.tabIndex = selected ? 0 : -1;
      }

      customUrlBox.hidden = !isCustom;

      const activeUrl = isCustom && customUrlInput.value.trim()
        ? customUrlInput.value.trim()
        : currentBaseUrl;
      const classified = classifyAddress(activeUrl);
      const effectiveBase = resolvedBaseUrlOf(activeUrl, currentBilling, currentProtocol).replace(/\/+$/, '');

      if (classified.kind === 'byok') {
        routeModePill.textContent = formatClientMessage(L['conn.routeModeByok'], {
          id: classified.custom.connectionId,
        });
        routeModePill.dataset.tone = 'lavender';
      } else if (isCustom || classified.kind === 'custom') {
        routeModePill.textContent = L['conn.routeModeCustom'];
        routeModePill.dataset.tone = 'amber';
      } else if (isGo) {
        routeModePill.textContent = detectedGoPlan
          ? formatClientMessage(L['conn.routeModeGoDetected'], { plan: formatDetectedPlan(detectedGoPlan) })
          : L['conn.routeModeGo'];
        routeModePill.dataset.tone = 'mint';
      } else {
        routeModePill.textContent = L['conn.routeModeBalance'];
        routeModePill.dataset.tone = 'sky';
      }
      routeCode.textContent = `${effectiveBase}${PROTOCOL_WIRE_SUFFIX[currentProtocol]}`;

      for (const [proto, card] of protoCards.entries()) {
        const active = proto === currentProtocol;
        card.btn.setAttribute('aria-checked', String(active));
        card.btn.dataset.active = String(active);
      }

      // In `自定义` mode, lock credentials strictly to API Key input (hide OAuth switcher & OAuth pane)
      const effectiveAuthMode: AuthMode = isCustom ? 'api-key' : currentAuthMode;
      const oauthActive = effectiveAuthMode === 'oauth';

      authSwitch.hidden = isCustom;
      authCustomOnlyPill.hidden = !isCustom;

      apiKeyModeBtn.btn.setAttribute('aria-checked', String(!oauthActive));
      apiKeyModeBtn.btn.dataset.active = String(!oauthActive);
      oauthModeBtn.btn.setAttribute('aria-checked', String(oauthActive));
      oauthModeBtn.btn.dataset.active = String(oauthActive);

      apiKeyPane.hidden = oauthActive;
      oauthPane.hidden = !oauthActive;

      // Unified status pill in `authHead`
      if (oauthActive) {
        if (oauthState.signedIn) {
          authStatusPill.textContent = L['conn.oauthSignedInBadge'];
          authStatusPill.dataset.tone = 'mint';
        } else if (oauthState.pending) {
          authStatusPill.textContent = L['allowance.reading'];
          authStatusPill.dataset.tone = 'amber';
        } else {
          authStatusPill.textContent = L['allowance.statusIdle'];
          authStatusPill.dataset.tone = 'slate';
        }
      } else if (apiKeyConfigured) {
        const hint = apiKeyHint || '•••';
        authStatusPill.textContent = formatClientMessage(
          apiKeySource === 'env' ? L['conn.apiKeyEnvBadge'] : L['conn.apiKeySavedBadge'],
          { hint },
        );
        authStatusPill.dataset.tone = 'mint';
      } else {
        authStatusPill.textContent = L['conn.apiKeyMissingBadge'];
        authStatusPill.dataset.tone = 'slate';
      }

      // API Key pane
      if (apiKeyConfigured) {
        apiKeyInput.placeholder = formatClientMessage(L['conn.apiKeyPlaceholderSaved'], { hint: apiKeyHint || '•••' });
      } else {
        apiKeyInput.placeholder = L['conn.apiKeyPlaceholder'];
      }
      clearApiKeyBtn.hidden = apiKeySource !== 'stored';
      saveApiKeyBtn.disabled = working;
      clearApiKeyBtn.disabled = working;
      saveEnvVarsBtn.disabled = working;
      customUrlApplyBtn.disabled = working;
      if (isCustom) {
        apiKeyHintEl.textContent = L['conn.apiKeyHintCustom'];
        apiKeyHintEl.hidden = false;
      } else if (isGo) {
        apiKeyHintEl.textContent = L['conn.apiKeyHintGo'];
        apiKeyHintEl.hidden = false;
      } else {
        apiKeyHintEl.textContent = '';
        apiKeyHintEl.hidden = true;
      }

      // OAuth pane
      oauthDescEl.hidden = oauthState.signedIn;

      const activeCode = oauthState.userCode || pendingUserCode;
      deviceCodeBox.hidden = !(oauthState.pending && activeCode);
      if (activeCode) deviceCodeValueEl.textContent = activeCode;

      const ws = oauthState.workspace;
      oauthWsCard.hidden = !oauthState.signedIn;
      if (oauthState.signedIn) {
        oauthWsNameEl.textContent = ws?.workspaceName || oauthState.orgId || oauthState.email || 'OpenCode Console';
        const workspaces = oauthState.workspaces ?? ws?.workspaces ?? [];
        if (workspaces.length > 1) {
          oauthMultiCountPill.textContent = formatClientMessage(L['conn.oauthMultiWsCount'], {
            count: String(workspaces.length),
          });
          oauthMultiCountPill.hidden = false;
        } else {
          oauthMultiCountPill.hidden = true;
        }
        const metaParts: string[] = [];
        const email = oauthState.email || ws?.subjectName;
        if (email) metaParts.push(formatClientMessage(L['conn.oauthAccountLabel'], { email }));
        if (ws?.workspaceId) metaParts.push(`ID: ${ws.workspaceId}`);
        oauthWsMetaEl.textContent = metaParts.join(' · ');

        const canInlineSwitch = !oauthState.orgLocked && workspaces.length > 1;
        oauthWsPickerRow.hidden = !canInlineSwitch;
        if (canInlineSwitch) {
          oauthWsSelect.replaceChildren(
            ...workspaces.map((item) => {
              const opt = doc.createElement('option');
              opt.value = item.id;
              opt.textContent = `${item.name} (${item.id})`;
              opt.selected = item.id === (oauthState.orgId ?? ws?.workspaceId);
              return opt;
            }),
          );
        }
      }

      if (oauthState.ssoUrl) {
        try {
          oauthSsoLink.href = safeExternalUrl(oauthState.ssoUrl);
          oauthSsoBox.hidden = false;
        } catch {
          oauthSsoBox.hidden = true;
        }
      } else {
        oauthSsoBox.hidden = true;
      }

      oauthDraftEl.hidden = !(oauthState.signedIn && oauthState.draft);

      // Calm button hierarchy: hide big primary login button once already connected
      oauthLoginBtn.hidden = oauthState.pending || oauthState.signedIn;
      oauthLoginBtn.disabled = working;
      oauthSwitchWsBtn.hidden = oauthState.pending || !oauthState.signedIn;
      oauthSwitchWsBtn.disabled = working;
      oauthReopenBtn.hidden = !oauthState.pending;
      oauthCancelBtn.hidden = !oauthState.pending;
      oauthCancelBtn.disabled = working;
      oauthLogoutBtn.hidden = !oauthState.signedIn;
      oauthLogoutBtn.disabled = working;
      oauthRevokeBtn.hidden = !oauthState.signedIn;
      oauthRevokeBtn.disabled = working;

      // Footer bar: never leak stale API Key workspace chip into OAuth mode or after errors
      if (!oauthActive && apiKeyWorkspaceText) {
        wsPill.textContent = apiKeyWorkspaceText;
        wsPill.hidden = false;
      } else {
        wsPill.hidden = true;
      }
      verifyWsBtn.hidden = !consoleSupported;
      testConnBtn.disabled = working;
      verifyWsBtn.disabled = working;
    }

    function applyServerState(next: ConnectionState): void {
      if (next.localeOverlay) {
        L = pickClientLocale(ctx.language, next.localeOverlay);
        syncCopy();
      }
      currentAccessMode = next.accessMode;
      currentBilling = next.billing;
      currentProtocol = next.protocol;
      currentAuthMode = next.authMode;
      currentBaseUrl = next.baseUrl;
      rememberedCustomUrl = next.customBaseUrl;
      detectedGoPlan = next.detectedGoPlan;
      apiKeyConfigured = next.apiKeyConfigured;
      apiKeySource = next.apiKeySource;
      apiKeyHint = next.apiKeyHint ?? '';
      consoleSupported = next.consoleSupported;

      if (doc.activeElement !== customUrlInput) {
        customUrlInput.value = next.accessMode === 'custom'
          ? next.baseUrl
          : (next.customBaseUrl || '');
      }
      if (doc.activeElement !== secretVarInput) {
        secretVarInput.value = next.secretVar;
      }
      if (doc.activeElement !== keysInput) {
        keysInput.value = next.keys;
      }

      oauthState = next.oauth;
      if (next.oauth.authorizeUrl) pendingAuthUrl = next.oauth.authorizeUrl;
      if (next.oauth.userCode) pendingUserCode = next.oauth.userCode;
      if (!next.oauth.pending) pendingUserCode = '';

      if (next.oauth.error && currentAuthMode === 'oauth' && currentAccessMode !== 'custom') {
        statusMsg.textContent = next.oauth.error;
        statusMsg.classList.add('bad');
      } else if (oauthState.pending && currentAuthMode === 'oauth' && currentAccessMode !== 'custom') {
        statusMsg.textContent = L['conn.oauthPending'];
        statusMsg.classList.remove('bad');
      }
      syncPolling();
      paint();
    }

    function syncPolling(): void {
      if (oauthState.pending && !pollHandle && !signal.aborted) {
        pollHandle = ctx.interval(() => void refreshState(), 1500);
      } else if (!oauthState.pending && pollHandle) {
        pollHandle.dispose();
        pollHandle = null;
      }
    }

    async function refreshState(): Promise<void> {
      if (signal.aborted) return;
      try {
        const prevSignedIn = oauthState.signedIn;
        const next = await ctx.invoke<ConnectionState>('connection-state', [{ name }]);
        if (signal.aborted) return;
        applyServerState(next);
        if (!prevSignedIn && next.oauth.signedIn) {
          clearStatus(true);
          await ctx.refresh();
          broadcastOpenCodeSync();
        }
      } catch (error) {
        showError(error);
      }
    }

    async function selectAccessMode(nextMode: AccessMode): Promise<void> {
      if (nextMode === currentAccessMode || working) return;
      working = true;
      clearStatus(true);
      currentAccessMode = nextMode;
      if (nextMode === 'custom') {
        currentAuthMode = 'api-key';
        currentBilling = 'balance';
        const fallbackCustom = customUrlInput.value.trim()
          || rememberedCustomUrl
          || 'https://opencode.ai/inference/custom/conn_example';
        customUrlInput.value = fallbackCustom;
      } else {
        currentBilling = nextMode;
        currentBaseUrl = officialUrlFor(currentBaseUrl, nextMode, currentProtocol);
      }
      paint();
      try {
        const payload: Record<string, unknown> = { name, accessMode: nextMode };
        if (nextMode === 'custom') {
          const candidate = customUrlInput.value.trim() || rememberedCustomUrl;
          if (candidate) payload.baseUrl = candidate;
        }
        const next = await ctx.invoke<ConnectionState>('set-connection', [payload]);
        if (signal.aborted) return;
        applyServerState(next);
        await ctx.refresh();
        broadcastOpenCodeSync();
      } catch (error) {
        showError(error);
      } finally {
        working = false;
        paint();
      }
    }

    async function applyCustomUrl(): Promise<void> {
      const candidate = customUrlInput.value.trim();
      if (!candidate || working) return;
      working = true;
      clearStatus(true);
      const hintedProto = protocolHintOf(candidate);
      if (hintedProto && hintedProto !== currentProtocol) {
        currentProtocol = hintedProto;
      }
      paint();
      try {
        const next = await ctx.invoke<ConnectionState>('set-connection', [{
          name,
          accessMode: 'custom',
          baseUrl: candidate,
          ...(hintedProto ? { protocol: hintedProto } : {}),
        }]);
        if (signal.aborted) return;
        applyServerState(next);
        statusMsg.textContent = L['conn.customUrlSaved'];
        statusMsg.classList.remove('bad');
        await ctx.refresh();
        broadcastOpenCodeSync();
      } catch (error) {
        showError(error);
      } finally {
        working = false;
        paint();
      }
    }

    async function selectProtocol(nextProtocol: Protocol): Promise<void> {
      if (nextProtocol === currentProtocol || working) return;
      working = true;
      clearStatus(false);
      currentProtocol = nextProtocol;
      paint();
      try {
        const next = await ctx.invoke<ConnectionState>('set-connection', [{
          name,
          protocol: nextProtocol,
        }]);
        if (signal.aborted) return;
        applyServerState(next);
        await ctx.refresh();
        broadcastOpenCodeSync();
      } catch (error) {
        showError(error);
      } finally {
        working = false;
        paint();
      }
    }

    async function selectAuthMode(nextMode: AuthMode): Promise<void> {
      if (currentAccessMode === 'custom' || nextMode === currentAuthMode || working) return;
      working = true;
      clearStatus(true);
      currentAuthMode = nextMode;
      paint();
      try {
        const next = await ctx.invoke<ConnectionState>('set-connection', [{
          name,
          authMode: nextMode,
        }]);
        if (signal.aborted) return;
        applyServerState(next);
        await ctx.refresh();
        broadcastOpenCodeSync();
      } catch (error) {
        showError(error);
      } finally {
        working = false;
        paint();
      }
    }

    async function saveApiKey(): Promise<void> {
      const typedKey = apiKeyInput.value.trim();
      if (!typedKey) {
        showError(new Error(L['allowance.noKeyYet']));
        return;
      }
      working = true;
      clearStatus(true);
      paint();
      try {
        const next = await ctx.invoke<ConnectionState>('save-api-key', [{
          name,
          apiKey: typedKey,
        }]);
        if (signal.aborted) return;
        apiKeyInput.value = '';
        applyServerState(next);
        statusMsg.textContent = L['conn.apiKeySavedMsg'];
        statusMsg.classList.remove('bad');
        await ctx.refresh();
        broadcastOpenCodeSync();
      } catch (error) {
        showError(error);
      } finally {
        working = false;
        paint();
      }
    }

    async function clearApiKey(): Promise<void> {
      if (working) return;
      working = true;
      clearStatus(true);
      paint();
      try {
        const next = await ctx.invoke<ConnectionState>('clear-api-key', [{ name }]);
        if (signal.aborted) return;
        apiKeyInput.value = '';
        applyServerState(next);
        statusMsg.textContent = L['conn.apiKeyClearedMsg'];
        statusMsg.classList.remove('bad');
        await ctx.refresh();
        broadcastOpenCodeSync();
      } catch (error) {
        showError(error);
      } finally {
        working = false;
        paint();
      }
    }

    async function saveEnvVarOptions(): Promise<void> {
      if (working) return;
      working = true;
      clearStatus(true);
      paint();
      try {
        const next = await ctx.invoke<ConnectionState>('save-api-key', [{
          name,
          secretVar: secretVarInput.value.trim(),
          keys: keysInput.value.trim(),
        }]);
        if (signal.aborted) return;
        applyServerState(next);
        await ctx.refresh();
        broadcastOpenCodeSync();
      } catch (error) {
        showError(error);
      } finally {
        working = false;
        paint();
      }
    }

    async function startOAuthLogin(forceNew: boolean): Promise<void> {
      if (working || currentAccessMode === 'custom') return;
      working = true;
      clearStatus(true);
      statusMsg.textContent = L['conn.oauthPending'];
      paint();
      try {
        const reply = await ctx.invoke<OAuthLoginStartResponse>('oauth-login', [{ name, forceNew }]);
        if (signal.aborted) return;
        pendingAuthUrl = safeExternalUrl(reply.url);
        pendingUserCode = reply.userCode;
        applyServerState(reply.state);
        await ctx.refresh();
        try {
          window.open(pendingAuthUrl, '_blank', 'noopener,noreferrer');
        } catch {
          /* Reopen button & code remain visible if popup is blocked. */
        }
      } catch (error) {
        showError(error);
      } finally {
        working = false;
        paint();
      }
    }

    function reopenOAuthPage(): void {
      if (!pendingAuthUrl) return;
      try {
        window.open(safeExternalUrl(pendingAuthUrl), '_blank', 'noopener,noreferrer');
      } catch (error) {
        showError(error);
      }
    }

    async function copyDeviceCode(): Promise<void> {
      const code = oauthState.userCode || pendingUserCode;
      if (!code || typeof navigator === 'undefined' || !navigator.clipboard) return;
      try {
        await navigator.clipboard.writeText(code);
        copyCodeBtn.textContent = L['conn.oauthCopied'];
        setTimeout(() => {
          if (!signal.aborted) copyCodeBtn.textContent = L['conn.oauthCopyCode'];
        }, 1600);
      } catch {
        /* ignore clipboard permission refusal */
      }
    }

    async function switchUnscopedWorkspace(workspaceId: string): Promise<void> {
      if (working) return;
      working = true;
      clearStatus(true);
      paint();
      try {
        const next = await ctx.invoke<ConnectionState>('oauth-select-workspace', [{ name, workspaceId }]);
        if (signal.aborted) return;
        applyServerState(next);
        await ctx.refresh();
        broadcastOpenCodeSync();
      } catch (error) {
        showError(error);
      } finally {
        working = false;
        paint();
      }
    }

    async function cancelOAuthLogin(): Promise<void> {
      try {
        const next = await ctx.invoke<ConnectionState>('oauth-cancel', [{ name }]);
        if (signal.aborted) return;
        clearStatus(false);
        applyServerState(next);
      } catch (error) {
        showError(error);
      }
    }

    async function logoutOAuth(): Promise<void> {
      if (working) return;
      working = true;
      clearStatus(true);
      paint();
      try {
        const next = await ctx.invoke<ConnectionState>('oauth-logout', [{ name }]);
        if (signal.aborted) return;
        applyServerState(next);
        await ctx.refresh();
        broadcastOpenCodeSync();
      } catch (error) {
        showError(error);
      } finally {
        working = false;
        paint();
      }
    }

    async function revokeOAuth(): Promise<void> {
      if (working) return;
      working = true;
      clearStatus(true);
      paint();
      try {
        const next = await ctx.invoke<ConnectionState>('oauth-revoke', [
          { name, ...(oauthState.session ? { session: oauthState.session } : {}) },
        ]);
        if (signal.aborted) return;
        applyServerState(next);
        await ctx.refresh();
        broadcastOpenCodeSync();
      } catch (error) {
        showError(error);
      } finally {
        working = false;
        paint();
      }
    }

    async function testConnection(): Promise<void> {
      if (working) return;
      working = true;
      clearStatus(false);
      testConnBtn.textContent = L['conn.testingBtn'];
      paint();
      try {
        if (currentAccessMode === 'custom' && customUrlInput.value.trim() && customUrlInput.value.trim() !== currentBaseUrl) {
          const synced = await ctx.invoke<ConnectionState>('set-connection', [{
            name,
            accessMode: 'custom',
            baseUrl: customUrlInput.value.trim(),
          }]);
          if (signal.aborted) return;
          applyServerState(synced);
        }
        const res = await ctx.invoke<ConnectionTestResponse>('test-connection', [{ name }]);
        if (signal.aborted) return;
        applyServerState(res.state);
        statusMsg.textContent = formatClientMessage(L['conn.testOk'], {
          count: String(res.modelCount),
          ms: String(res.elapsedMs),
        });
        statusMsg.classList.remove('bad');
        broadcastOpenCodeSync();
      } catch (error) {
        showError(error);
      } finally {
        working = false;
        if (!signal.aborted) {
          testConnBtn.textContent = L['conn.testBtn'];
          paint();
        }
      }
    }

    async function verifyWorkspace(): Promise<void> {
      if (working) return;
      working = true;
      clearStatus(true);
      verifyWsBtn.textContent = L['conn.verifyingWorkspace'];
      paint();
      try {
        const reply = await ctx.invoke<WorkspaceVerifyResponse>('verify-workspace', [{ name }]);
        if (signal.aborted) return;
        applyServerState(reply.state);
        if (reply.needsSave) {
          statusMsg.textContent = L['conn.workspaceNeedKey'];
          statusMsg.classList.remove('bad');
        } else if (reply.workspace && reply.state.authMode === 'api-key') {
          const rolePart = reply.workspace.effectiveRole ? ` (${reply.workspace.effectiveRole})` : '';
          apiKeyWorkspaceText = formatClientMessage(L['conn.workspaceVerified'], {
            workspace: reply.workspace.workspaceName,
            kind: formatCredentialKind(reply.workspace.credentialKind),
            role: rolePart,
          });
        }
        paint();
      } catch (error) {
        apiKeyWorkspaceText = '';
        showError(error);
      } finally {
        working = false;
        if (!signal.aborted) {
          verifyWsBtn.textContent = L['conn.verifyWorkspace'];
          paint();
        }
      }
    }

    syncCopy();
    paint();
    await refreshState();
  },
};
