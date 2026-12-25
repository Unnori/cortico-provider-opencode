/**
 * Model input capability switches, Coopanion/Cortico host Model block folding,
 * read-only official catalog pricing display, and collapsed Advanced custom pricing overrides.
 */
import type { WebUiPanel, WebUiPanelContext } from 'cortico/web/shared/client-panel.ts';
import type { InputKind } from './model-settings.ts';
import type { CatalogRefreshResponse, ModelSettingsResponse } from './server.ts';
import { formatClientMessage, pickClientLocale, type ClientLocale } from './client-i18n.ts';
import { PANEL_SYNC_EVENT } from './connection-panel.ts';
import { svgIcon } from './icons.ts';

function meterLabel(L: ClientLocale, meter: string): string {
  switch (meter) {
    case 'uncachedInput': return L['model.meterUncachedInput'];
    case 'output': return L['model.meterOutput'];
    case 'cachedInput': return L['model.meterCachedInput'];
    case 'detail:cache_write': return L['model.meterCacheWrite'];
    case 'detail:audio_input': return L['model.meterAudioInput'];
    case 'detail:audio_output': return L['model.meterAudioOutput'];
    case 'detail:image_input': return L['model.meterImageInput'];
    case 'detail:image_output': return L['model.meterImageOutput'];
    case 'detail:video_input': return L['model.meterVideoInput'];
    case 'detail:video_output': return L['model.meterVideoOutput'];
    default:
      if (meter.startsWith('detail:cache_write_')) {
        return formatClientMessage(L['model.meterCacheWriteDuration'], {
          duration: meter.slice('detail:cache_write_'.length),
        });
      }
      return meter;
  }
}

function formatRateUsd(L: ClientLocale, perMillion: number): string {
  if (perMillion === 0) return L['model.rateFree'];
  return `$${perMillion}`;
}

type HostImageControl = HTMLInputElement | HTMLSelectElement;

function isHostImageSelect(el: Element): el is HTMLSelectElement {
  if (el.tagName.toLowerCase() !== 'select') return false;
  const select = el as HTMLSelectElement;
  const rawOptions = select.options
    ? Array.from(select.options)
    : (Array.from(select.children ?? []).filter(
        (child) => child.tagName?.toLowerCase() === 'option',
      ) as HTMLOptionElement[]);
  return rawOptions.length === 2 && rawOptions[0]?.value === 'true' && rawOptions[1]?.value === 'false';
}

function readHostImageControl(ctrl: HostImageControl): boolean {
  return ctrl.tagName.toLowerCase() === 'select'
    ? ctrl.value === 'true'
    : (ctrl as HTMLInputElement).checked;
}

function writeHostImageControl(ctrl: HostImageControl, enabled: boolean): boolean {
  if (ctrl.tagName.toLowerCase() === 'select') {
    const next = String(enabled);
    if (ctrl.value === next) return false;
    ctrl.value = next;
    return true;
  }
  const checkbox = ctrl as HTMLInputElement;
  if (checkbox.checked === enabled) return false;
  checkbox.checked = enabled;
  return true;
}

export const modelPanel: WebUiPanel = {
  mount: async (ctx: WebUiPanelContext) => {
    const { ui, signal } = ctx;
    const doc = ctx.root.ownerDocument;
    let L: ClientLocale = pickClientLocale(ctx.language);
    const instanceName = ctx.scope.instance;
    if (!instanceName) return;

    const root = ui.h('div', 'un-opencode-root');
    const ticket = ui.h('div', 'un-opencode-ticket');

    // Section A: Model header & multimodal switches
    const head = ui.h('div', 'un-opencode-head');
    const titleWrap = ui.h('div', 'un-opencode-inline-row');
    titleWrap.append(svgIcon(doc, 'nori-sparkle', 18, 'un-opencode-inline-icon'));
    const modelName = ui.h('div', 'un-opencode-model-name', '—');
    titleWrap.append(modelName);

    const badgesWrap = ui.h('div', 'un-opencode-inline-row');
    const protoPill = ui.h('span', 'un-opencode-pill', 'chat');
    protoPill.dataset.tone = 'sky';
    badgesWrap.append(protoPill);
    head.append(titleWrap, badgesWrap);

    const switches = ui.h('div', 'un-opencode-switches');
    switches.setAttribute('role', 'group');
    switches.setAttribute('aria-label', L['model.inputGroupLabel']);

    const inputTypes = ui.h('p', 'un-opencode-code-list');
    const formatSummary = ui.h('summary', 'un-opencode-fold-summary');
    const formatCaret = ui.h('span', 'un-opencode-caret');
    formatCaret.setAttribute('aria-hidden', 'true');
    const formatLabel = ui.h('span', null, L['model.declaredFormats']);
    formatSummary.append(formatCaret, formatLabel);
    const formatBody = ui.h('div', 'un-opencode-fold-body');
    formatBody.append(inputTypes);
    const formatDetails = ui.h('details', 'un-opencode-fold');
    formatDetails.append(formatSummary, formatBody);

    // Section B: Read-Only Official Catalog Pricing (auto-populated, non-editable on main surface)
    const divider = ui.h('hr', 'un-opencode-divider');
    const pricingHead = ui.h('div', 'un-opencode-head');
    const pricingTitleWrap = ui.h('div', 'un-opencode-inline-row');
    const pricingHeadingEl = ui.h('span', 'un-opencode-section-label', L['model.pricingHeading']);
    const pricingUnitEl = ui.h('span', 'un-opencode-unit-note', L['model.ratesUnit']);
    const pricingOriginPill = ui.h('span', 'un-opencode-pill', L['model.originSnapshotBadge']);
    pricingOriginPill.dataset.tone = 'mint';
    pricingTitleWrap.append(pricingHeadingEl, pricingUnitEl, pricingOriginPill);

    const syncCatalogBtn = ui.button('', {
      size: 'sm',
      onClick: () => void syncOfficialCatalog(true),
    });
    syncCatalogBtn.classList.add('un-opencode-refresh-btn');
    const syncCatalogIcon = svgIcon(doc, 'nori-petal-refresh', 13, 'un-opencode-refresh-icon');
    const syncCatalogLabel = ui.h('span', null, L['model.syncCatalogBtn']);
    syncCatalogBtn.append(syncCatalogIcon, syncCatalogLabel);
    pricingHead.append(pricingTitleWrap, syncCatalogBtn);

    const mirror = ui.h('div', 'un-opencode-mirror');
    const readonlyQuotes = ui.h('div', 'un-opencode-tabular un-opencode-quotes-wrap');
    const status = ui.msgline();
    status.setAttribute('role', 'status');

    // Section C: Collapsed Advanced Pricing Settings (`<details>`, closed by default)
    const advPricingFold = ui.h('details', 'un-opencode-fold un-opencode-adv-pricing');
    const advPricingSummary = ui.h('summary', 'un-opencode-fold-summary');
    const advPricingCaret = ui.h('span', 'un-opencode-caret');
    advPricingCaret.setAttribute('aria-hidden', 'true');
    const advPricingLead = ui.h('span', 'un-opencode-fold-title');
    advPricingLead.append(svgIcon(doc, 'nori-sliders', 15, 'un-opencode-inline-icon'));
    const advPricingLabel = ui.h('span', null, L['model.advPricingSummary']);
    advPricingLead.append(advPricingLabel);
    const advPricingBadge = ui.h('span', 'un-opencode-pill', L['model.customBadge']);
    advPricingBadge.dataset.tone = 'amber';
    advPricingBadge.hidden = true;
    advPricingSummary.append(advPricingCaret, advPricingLead, advPricingBadge);

    const advPricingBody = ui.h('div', 'un-opencode-fold-body');
    const advPricingHintEl = ui.h('p', 'un-opencode-desc', L['model.advPricingHint']);
    const editableFields = ui.h('div', 'un-opencode-tabular');
    const advRateActions = ui.h('div', 'un-opencode-action-row');
    const saveCustomRatesBtn = ui.button(L['model.saveCustomRates'], {
      size: 'sm',
      variant: 'primary',
      onClick: () => void saveEditableRates(),
    });
    const resetAutoBtn = ui.button(L['model.resetAuto'], {
      size: 'sm',
      onClick: () => void resetPrices(),
    });
    resetAutoBtn.hidden = true;
    advRateActions.append(saveCustomRatesBtn, resetAutoBtn);

    // Nested Full JSON Pricing Rules editor inside Advanced Pricing
    const jsonSummary = ui.h('summary', 'un-opencode-fold-summary');
    const jsonCaret = ui.h('span', 'un-opencode-caret');
    jsonCaret.setAttribute('aria-hidden', 'true');
    const jsonLabel = ui.h('span', null, L['model.advancedSummary']);
    jsonSummary.append(jsonCaret, jsonLabel);
    const jsonBody = ui.h('div', 'un-opencode-fold-body');
    const jsonFold = ui.h('details', 'un-opencode-fold');
    const raw = ui.textarea({ rows: 9, cls: 'mono' });
    raw.setAttribute('aria-label', L['model.advancedAria']);
    const applyJsonBtn = ui.button(L['model.applyCustom'], {
      size: 'sm',
      variant: 'primary',
      onClick: () => void saveRaw(),
    });
    jsonBody.append(raw, applyJsonBtn);
    jsonFold.append(jsonSummary, jsonBody);

    advPricingBody.append(advPricingHintEl, editableFields, advRateActions, jsonFold);
    advPricingFold.append(advPricingSummary, advPricingBody);

    ticket.append(
      head,
      switches,
      formatDetails,
      divider,
      pricingHead,
      mirror,
      readonlyQuotes,
      status,
      advPricingFold,
    );
    root.append(ticket);
    ctx.root.append(root);

    let state: ModelSettingsResponse | undefined;
    let fingerprint = '';
    let busy = false;
    let saving = false;
    let syncingCatalog = false;
    let autoCatalogSynced = false;
    let jsonDirty = false;
    let rateDirty = false;
    let syncingHostImage = false;
    let modelInputTimer: ReturnType<typeof setTimeout> | undefined;
    let hostAdvSummaryTextEl: HTMLSpanElement | null = null;
    let hostAdvCustomPillEl: HTMLSpanElement | null = null;
    let updateHostAdvBadge: (() => void) | undefined;
    const boundHostNodes = new WeakSet<EventTarget>();

    signal.addEventListener('abort', () => {
      if (modelInputTimer !== undefined) {
        clearTimeout(modelInputTimer);
        modelInputTimer = undefined;
      }
    }, { once: true });

    /**
     * Locate the host `blocks.model` container across both Coopanion v0.2.29+ (step cards without
     * `#connection-model` ID) and Cortico v0.2.8 (`#connection-model > .foldbody`).
     */
    function locateHostModelContainer(): {
      modelBody: HTMLElement | null;
      imageControl: HostImageControl | null;
      modelInput: HTMLInputElement | null;
    } {
      const flow = ctx.root.closest('.connection-flow');
      if (!flow) return { modelBody: null, imageControl: null, modelInput: null };

      const candidates = Array.from(
        flow.querySelectorAll<HTMLElement>(
          ':scope > .connection-step > .connection-section > .foldbody, :scope > .connection-step > .connection-section',
        ),
      ).filter((body) => {
        if (body === ctx.root || body.contains?.(ctx.root)) return false;
        if (body.querySelector?.('.un-opencode-root')) return false;
        // Prefer `.foldbody` when a `.connection-section` wraps one so we don't match outer section twice.
        if (body.classList?.contains('connection-section') && body.querySelector?.(':scope > .foldbody')) {
          return false;
        }
        return true;
      });

      const findImageCtrl = (container: ParentNode): HostImageControl | null => {
        const sw = container.querySelector<HTMLInputElement>('input.connection-switch[type="checkbox"]');
        if (sw) return sw;
        const selects = container.querySelectorAll<HTMLSelectElement>(
          ':scope > .fieldrow select, :scope > .connection-field select, :scope > label select',
        );
        for (const sel of selects) {
          if (isHostImageSelect(sel)) return sel;
        }
        return null;
      };

      for (const body of candidates) {
        const imageCtrl = findImageCtrl(body);
        const textInput = body.querySelector<HTMLInputElement>(':scope > .connection-field input[type="text"]');
        if (imageCtrl || (textInput && body.querySelector?.('input[type="number"]'))) {
          return { modelBody: body, imageControl: imageCtrl, modelInput: textInput };
        }
      }
      for (const body of candidates) {
        const textInput = body.querySelector<HTMLInputElement>(':scope > .connection-field input[type="text"]');
        if (textInput) {
          return { modelBody: body, imageControl: findImageCtrl(body), modelInput: textInput };
        }
      }
      return { modelBody: null, imageControl: null, modelInput: null };
    }

    function scheduleHostRefresh(delayMs: number): void {
      if (signal.aborted) return;
      if (modelInputTimer !== undefined) {
        clearTimeout(modelInputTimer);
        modelInputTimer = undefined;
      }
      const fire = () => {
        modelInputTimer = undefined;
        if (!signal.aborted) {
          fingerprint = '';
          void refresh();
        }
      };
      if (delayMs <= 0) queueMicrotask(fire);
      else modelInputTimer = setTimeout(fire, delayMs);
    }

    function syncHostImageToggle(enabled: boolean, notifyDraft: boolean): void {
      const { imageControl } = locateHostModelContainer();
      if (!imageControl || !writeHostImageControl(imageControl, enabled)) return;
      syncingHostImage = true;
      try {
        if (notifyDraft) imageControl.dispatchEvent(new Event('change', { bubbles: true }));
      } finally {
        syncingHostImage = false;
      }
    }

    /**
     * Progressively enhances the host Model selection block:
     * 1. Places "Fetch models" above the Model field.
     * 2. Hides duplicate host "Accept images" control (synced 2-way with unified switches).
     * 3. Folds optional numeric generation parameters (`temperature`, `maxTokens`, `contextWindow`)
     *    into a collapsed-by-default disclosure drawer (`open = false`).
     */
    function enhanceHostModelBlock(): void {
      const { modelBody, imageControl, modelInput } = locateHostModelContainer();
      if (!modelBody || !modelBody.children) return;

      const imageRow = imageControl?.closest<HTMLElement>('.connection-field')
        ?? imageControl?.closest<HTMLElement>('.fieldrow')
        ?? imageControl?.closest<HTMLElement>('.connection-toggle')
        ?? imageControl?.closest<HTMLElement>('label');
      if (imageRow) {
        imageRow.hidden = true;
        if (imageRow.dataset) imageRow.dataset.unOpencodeHostImage = '1';
      }

      const directChildren = Array.from(modelBody.children) as HTMLElement[];
      const modelFieldRow = directChildren.find(
        (el) => el.classList?.contains('connection-field') && Boolean(el.querySelector?.('input[type="text"]')),
      );
      const fetchRow = directChildren.find(
        (el) => el.classList?.contains('rowbar') && (el.classList?.contains('connection-test') || Boolean(el.querySelector?.('button'))),
      );
      if (
        modelFieldRow
        && fetchRow
        && typeof modelFieldRow.before === 'function'
        && modelBody.dataset?.unOpencodeReordered !== '1'
      ) {
        if (modelBody.dataset) modelBody.dataset.unOpencodeReordered = '1';
        modelFieldRow.before(fetchRow);
      }

      if (!modelBody.querySelector?.('.un-opencode-host-model-adv')) {
        const currentChildren = Array.from(modelBody.children) as HTMLElement[];
        const optionalNodes: HTMLElement[] = [];
        let firstOptional: HTMLElement | null = null;
        for (let i = 0; i < currentChildren.length; i++) {
          const el = currentChildren[i];
          const isNumericField = Boolean(
            el.classList?.contains('connection-field') && el.querySelector?.('input[type="number"]'),
          );
          if (isNumericField) {
            firstOptional ??= el;
            optionalNodes.push(el);
            const nextEl = currentChildren[i + 1];
            if (nextEl?.classList?.contains('msgline')) {
              optionalNodes.push(nextEl);
              i++;
            }
          }
        }
        if (firstOptional && optionalNodes.length > 0 && typeof firstOptional.before === 'function') {
          const wrap = ui.h('div', 'un-opencode-root un-opencode-host-model-adv');
          const advFold = ui.h('details', 'un-opencode-fold');
          const sum = ui.h('summary', 'un-opencode-fold-summary');
          const caret = ui.h('span', 'un-opencode-caret');
          caret.setAttribute('aria-hidden', 'true');
          const titleLead = ui.h('span', 'un-opencode-fold-title');
          titleLead.append(svgIcon(doc, 'nori-sliders', 15, 'un-opencode-inline-icon'));
          hostAdvSummaryTextEl = ui.h('span', null, L['conn.modelAdvancedSummary']);
          titleLead.append(hostAdvSummaryTextEl);
          hostAdvCustomPillEl = ui.h('span', 'un-opencode-pill', L['conn.modelAdvancedCustom']);
          hostAdvCustomPillEl.dataset.tone = 'lavender';
          hostAdvCustomPillEl.hidden = true;
          sum.append(caret, titleLead, hostAdvCustomPillEl);

          const advBody = ui.h('div', 'un-opencode-fold-body');
          const gridWrap = ui.h('div', 'un-opencode-model-adv-grid');
          firstOptional.before(wrap);
          for (const node of optionalNodes) gridWrap.append(node);
          advBody.append(gridWrap);
          advFold.append(sum, advBody);
          wrap.append(advFold);

          const numericInputs = optionalNodes
            .map((node) => node.querySelector?.<HTMLInputElement>('input[type="number"]') ?? null)
            .filter((el): el is HTMLInputElement => Boolean(el));
          const syncCustomBadge = () => {
            const hasAny = numericInputs.some((inp) => inp.value.trim() !== '');
            const anyInvalid = numericInputs.some((inp) => inp.getAttribute('aria-invalid') === 'true');
            if (hostAdvCustomPillEl) hostAdvCustomPillEl.hidden = !hasAny;
            if (anyInvalid) advFold.open = true;
          };
          updateHostAdvBadge = syncCustomBadge;
          for (const inp of numericInputs) {
            if (boundHostNodes.has(inp)) continue;
            boundHostNodes.add(inp);
            inp.addEventListener('input', syncCustomBadge, { signal });
            inp.addEventListener('change', syncCustomBadge, { signal });
          }
          syncCustomBadge();
        }
      } else {
        updateHostAdvBadge?.();
      }

      if (modelInput && !boundHostNodes.has(modelInput)) {
        boundHostNodes.add(modelInput);
        modelInput.addEventListener('input', () => scheduleHostRefresh(180), { signal });
        modelInput.addEventListener('change', () => {
          updateHostAdvBadge?.();
          scheduleHostRefresh(0);
        }, { signal });
      }
      if (imageControl && !boundHostNodes.has(imageControl)) {
        boundHostNodes.add(imageControl);
        imageControl.addEventListener('change', () => {
          if (syncingHostImage || signal.aborted) return;
          const desired = readHostImageControl(imageControl);
          const currentEnabled = Boolean(state?.inputs.find((item) => item.kind === 'image')?.enabled);
          if (state && desired !== currentEnabled) {
            void saveImageFromHost(desired);
          } else {
            scheduleHostRefresh(0);
          }
        }, { signal });
      }
    }

    async function saveImageFromHost(enabled: boolean): Promise<void> {
      if (!state || saving || signal.aborted) return;
      saving = true;
      try {
        await ctx.invoke('input-save', [{ name: instanceName, model: state.model, kind: 'image', enabled }]);
        fingerprint = '';
      } catch {
        /* refresh reconciles actual state */
      } finally {
        saving = false;
      }
      if (!signal.aborted) await refresh();
    }

    const inputLabels = (): Record<InputKind, string> => ({
      image: L['model.inputImage'],
      audio: L['model.inputAudio'],
      video: L['model.inputVideo'],
      file: L['model.inputFile'],
    });

    function syncStaticLabels(): void {
      switches.setAttribute('aria-label', L['model.inputGroupLabel']);
      formatLabel.textContent = L['model.declaredFormats'];
      pricingHeadingEl.textContent = L['model.pricingHeading'];
      pricingUnitEl.textContent = L['model.ratesUnit'];
      if (!syncingCatalog) syncCatalogLabel.textContent = L['model.syncCatalogBtn'];
      advPricingLabel.textContent = L['model.advPricingSummary'];
      advPricingBadge.textContent = L['model.customBadge'];
      advPricingHintEl.textContent = L['model.advPricingHint'];
      saveCustomRatesBtn.textContent = L['model.saveCustomRates'];
      resetAutoBtn.textContent = L['model.resetAuto'];
      jsonLabel.textContent = L['model.advancedSummary'];
      raw.setAttribute('aria-label', L['model.advancedAria']);
      applyJsonBtn.textContent = L['model.applyCustom'];
      if (hostAdvSummaryTextEl) hostAdvSummaryTextEl.textContent = L['conn.modelAdvancedSummary'];
      if (hostAdvCustomPillEl) hostAdvCustomPillEl.textContent = L['conn.modelAdvancedCustom'];
    }

    const report = (error: unknown) => {
      if (!signal.aborted) {
        status.textContent = error instanceof Error ? error.message : String(error);
        status.classList.add('bad');
      }
    };

    const editableInputs: Array<{ defIndex: number; meter: string; input: HTMLInputElement }> = [];

    function paintSettings(next: ModelSettingsResponse): void {
      if (next.localeOverlay) {
        L = pickClientLocale(ctx.language, next.localeOverlay);
        syncStaticLabels();
      }
      enhanceHostModelBlock();
      const imageSetting = next.inputs.find((item) => item.kind === 'image');
      if (imageSetting?.available || imageSetting?.enabled) {
        syncHostImageToggle(Boolean(imageSetting.enabled), false);
      }

      const key = JSON.stringify(next);
      state = next;
      if (key === fingerprint) return;
      fingerprint = key;

      modelName.textContent = next.model || '—';
      protoPill.textContent = next.protocol;

      if (!next.automatic) {
        pricingOriginPill.textContent = L['model.customBadge'];
        pricingOriginPill.dataset.tone = 'amber';
      } else if (next.pricingOrigin === 'live') {
        pricingOriginPill.textContent = L['model.originLiveBadge'];
        pricingOriginPill.dataset.tone = 'mint';
      } else {
        pricingOriginPill.textContent = L['model.originSnapshotBadge'];
        pricingOriginPill.dataset.tone = 'sky';
      }
      pricingOriginPill.hidden = !next.definitions.length;

      advPricingBadge.hidden = next.automatic;
      resetAutoBtn.hidden = next.automatic;
      saveCustomRatesBtn.disabled = !next.model;

      inputTypes.textContent = next.input.join(', ') || L['model.declaredEmpty'];

      const labels = inputLabels();
      switches.replaceChildren();
      for (const setting of next.inputs) {
        const item = ui.h('label', 'un-opencode-switch-item');
        item.dataset.disabled = String(!setting.available);
        item.dataset.checked = String(setting.enabled);
        const toggle = ui.h('input', 'un-opencode-switch-input');
        toggle.type = 'checkbox';
        toggle.setAttribute('role', 'switch');
        toggle.checked = setting.enabled;
        toggle.disabled = !setting.available;
        toggle.setAttribute('aria-label', labels[setting.kind]);

        const title = !setting.declared
          ? L['model.tipNotDeclared']
          : !setting.available
            ? formatClientMessage(L['model.tipProtocolUnsupported'], { protocol: next.protocol })
            : next.attachmentsEnabled
              ? L['model.tipAutoEnabled']
              : L['model.tipRestoreAttachments'];
        item.title = title;
        toggle.addEventListener('change', () => {
          if (setting.kind === 'image') syncHostImageToggle(toggle.checked, true);
          void saveSwitch('input-save', toggle, { kind: setting.kind });
        }, { signal });
        item.append(ui.h('span', null, labels[setting.kind]), toggle);
        switches.append(item);
      }

      mirror.replaceChildren();
      if (typeof next.mirrorGoSpend === 'boolean') {
        const item = ui.h('label', 'un-opencode-switch-item');
        item.dataset.checked = String(next.mirrorGoSpend);
        const toggle = ui.h('input', 'un-opencode-switch-input');
        toggle.type = 'checkbox';
        toggle.checked = next.mirrorGoSpend;
        toggle.setAttribute('role', 'switch');
        toggle.setAttribute('aria-label', L['model.mirrorTitle']);
        toggle.addEventListener('change', () => void saveSwitch('pricing-mirror', toggle), { signal });
        item.append(ui.h('span', null, L['model.mirrorTitle']), toggle);
        mirror.append(item, ui.h('p', 'un-opencode-desc', L['model.mirrorHint']));
      }

      // 1. Read-Only Official Catalog Quote Cards (main surface, non-editable)
      readonlyQuotes.replaceChildren();
      if (!next.model) {
        readonlyQuotes.append(ui.h('p', 'un-opencode-desc', L['model.selectModelFirst']));
      } else if (!next.definitions.length) {
        readonlyQuotes.append(ui.h('p', 'un-opencode-desc', L['model.noPublishedPrice']));
      } else {
        for (const definition of next.definitions) {
          const group = ui.h('div', 'un-opencode-rate-group');
          if (next.definitions.length > 1) {
            const basisLabel = definition.basis === 'equivalent'
              ? L['model.basisEquivalent']
              : L['model.basisMarginal'];
            group.append(ui.h('div', 'un-opencode-quote-basis', `${definition.currency} · ${basisLabel}`));
          }
          const quoteGrid = ui.h('div', 'un-opencode-quote-grid');
          for (const rule of definition.rules) {
            const card = ui.h('div', 'un-opencode-quote-card');
            const labelEl = ui.h('span', 'un-opencode-quote-label', meterLabel(L, rule.meter));
            const valueEl = ui.h('strong', 'un-opencode-quote-value un-opencode-tabular', formatRateUsd(L, rule.perMillion));
            card.append(labelEl, valueEl);
            quoteGrid.append(card);
          }
          group.append(quoteGrid);
          if (definition.inputBands?.length || definition.timeWindows?.length) {
            group.append(ui.h('p', 'un-opencode-desc', L['model.tiersNote']));
          }
          readonlyQuotes.append(group);
        }
      }

      // 2. Editable Custom Rate Inputs (tucked inside collapsed Advanced Pricing drawer)
      editableInputs.length = 0;
      editableFields.replaceChildren();
      if (next.model) {
        const seedDefinitions = next.definitions.length
          ? next.definitions
          : [{
              models: [next.model],
              currency: 'USD' as const,
              basis: (next.mirrorGoSpend !== null ? 'equivalent' : 'marginal') as 'equivalent' | 'marginal',
              source: 'webui',
              rules: [
                { meter: 'uncachedInput', perMillion: 0 },
                { meter: 'output', perMillion: 0 },
                { meter: 'cachedInput', perMillion: 0 },
              ],
            }];

        for (const [defIndex, definition] of seedDefinitions.entries()) {
          const group = ui.h('div', 'un-opencode-rate-group');
          const basisLabel = definition.basis === 'equivalent'
            ? L['model.basisEquivalent']
            : L['model.basisMarginal'];
          group.append(ui.section(`${definition.currency} · ${basisLabel}`));
          const grid = ui.h('div', 'un-opencode-rate-grid');
          for (const rule of definition.rules) {
            const title = meterLabel(L, rule.meter);
            const input = ui.input({ type: 'number', value: String(rule.perMillion) });
            input.min = '0';
            input.step = 'any';
            input.classList.add('un-opencode-tabular');
            input.setAttribute('aria-label', title);
            input.addEventListener('input', () => { rateDirty = true; }, { signal });
            editableInputs.push({ defIndex, meter: rule.meter, input });
            grid.append(ui.field(title, input));
          }
          group.append(grid);
          editableFields.append(group);
        }
      }
      if (!jsonDirty) {
        raw.value = JSON.stringify(next.definitions, null, 2);
      }
    }

    async function refresh(): Promise<void> {
      enhanceHostModelBlock();
      if (busy || saving || jsonDirty || rateDirty || signal.aborted) return;
      busy = true;
      try {
        const next = await ctx.invoke<ModelSettingsResponse>('pricing-state', [{ name: instanceName }]);
        if (jsonDirty || rateDirty || saving || signal.aborted) return;
        paintSettings(next);
        if (!autoCatalogSynced && !next.catalogFetchedAt) {
          autoCatalogSynced = true;
          void syncOfficialCatalog(false);
        }
      } catch (error) {
        report(error);
      } finally {
        busy = false;
      }
    }

    async function syncOfficialCatalog(explicit: boolean): Promise<void> {
      if (syncingCatalog || signal.aborted) return;
      syncingCatalog = true;
      syncCatalogBtn.disabled = true;
      syncCatalogBtn.dataset.loading = 'true';
      syncCatalogBtn.setAttribute('aria-busy', 'true');
      syncCatalogLabel.textContent = L['model.syncingCatalogBtn'];
      if (explicit) {
        status.textContent = '';
        status.classList.remove('bad');
      }
      try {
        const res = await ctx.invoke<CatalogRefreshResponse>('refresh-catalog', [{ name: instanceName }]);
        if (signal.aborted) return;
        if (!jsonDirty && !rateDirty) {
          fingerprint = '';
          paintSettings(res.settings);
        }
        if (explicit) {
          status.textContent = formatClientMessage(L['model.syncedCatalogMsg'], {
            count: String(res.modelCount),
          });
          status.classList.remove('bad');
        }
      } catch (error) {
        // Silent fallback on automatic background sync when credentials are not entered yet;
        // surface error clearly when the user explicitly clicked "Sync official catalog".
        if (explicit) report(error);
      } finally {
        syncingCatalog = false;
        if (!signal.aborted) {
          syncCatalogBtn.disabled = false;
          syncCatalogBtn.dataset.loading = 'false';
          syncCatalogBtn.setAttribute('aria-busy', 'false');
          syncCatalogLabel.textContent = L['model.syncCatalogBtn'];
        }
      }
    }

    async function saveEditableRates(): Promise<void> {
      if (!state || !state.model || saving || signal.aborted) return;
      const baseDefs: typeof state.definitions = state.definitions.length
        ? structuredClone(state.definitions)
        : [{
            models: [state.model],
            currency: 'USD',
            basis: state.mirrorGoSpend !== null ? 'equivalent' : 'marginal',
            source: 'webui',
            rules: editableInputs.map((item) => ({ meter: item.meter as any, perMillion: 0 })),
          }];
      const editable = baseDefs.map((def, idx) => {
        const { timeWindows: _tw, ...rest } = def;
        const nextRules = rest.rules.map((r) => {
          const found = editableInputs.find((item) => item.defIndex === idx && item.meter === r.meter);
          if (!found) return r;
          if (!found.input.checkValidity() || !found.input.value.trim()) {
            throw new Error(`Invalid rate for ${meterLabel(L, r.meter)}`);
          }
          return { ...r, perMillion: Number(found.input.value) };
        });
        return { ...rest, models: [state!.model], source: 'webui', rules: nextRules };
      });
      await save(editable, false);
    }

    async function saveSwitch(
      method: 'input-save' | 'pricing-mirror',
      toggle: HTMLInputElement,
      args = {},
    ): Promise<void> {
      if (!state || saving || signal.aborted) {
        toggle.checked = !toggle.checked;
        return;
      }
      saving = true;
      toggle.disabled = true;
      try {
        await ctx.invoke(method, [{ ...args, name: instanceName, model: state.model, enabled: toggle.checked }]);
        if (signal.aborted) return;
        fingerprint = '';
        status.textContent = L['model.draftUpdated'];
        status.classList.remove('bad');
      } catch (error) {
        if (!signal.aborted) {
          toggle.checked = !toggle.checked;
          if ((args as { kind?: string }).kind === 'image') {
            syncHostImageToggle(toggle.checked, true);
          }
        }
        report(error);
      } finally {
        saving = false;
        if (!signal.aborted) toggle.disabled = false;
      }
      if (!signal.aborted) await refresh();
    }

    async function save(definitions: unknown[], fromJson = false): Promise<void> {
      if (!state || saving || signal.aborted) return;
      saving = true;
      try {
        await ctx.invoke('pricing-save', [{ name: instanceName, model: state.model, definitions }]);
        if (signal.aborted) return;
        rateDirty = false;
        if (fromJson) jsonDirty = false;
        fingerprint = '';
        status.textContent = L['model.draftUpdated'];
        status.classList.remove('bad');
        await ctx.refresh();
      } catch (error) {
        report(error);
      } finally {
        saving = false;
      }
      if (!signal.aborted) await refresh();
    }

    async function saveRaw(): Promise<void> {
      try {
        const value: unknown = JSON.parse(raw.value);
        if (!Array.isArray(value)) throw new Error(L['error.jsonArrayRequired']);
        await save(value, true);
      } catch (error) {
        report(error);
      }
    }

    async function resetPrices(): Promise<void> {
      if (!state || saving || signal.aborted) return;
      saving = true;
      try {
        await ctx.invoke('pricing-reset', [{ name: instanceName, model: state.model }]);
        if (signal.aborted) return;
        jsonDirty = false;
        rateDirty = false;
        fingerprint = '';
        status.textContent = L['model.draftUpdated'];
        status.classList.remove('bad');
        await ctx.refresh();
      } catch (error) {
        report(error);
      } finally {
        saving = false;
      }
      if (!signal.aborted) await refresh();
    }

    if (typeof window !== 'undefined') {
      window.addEventListener(PANEL_SYNC_EVENT, () => {
        fingerprint = '';
        autoCatalogSynced = false;
        void refresh();
      }, { signal });
    }

    raw.addEventListener('input', () => { jsonDirty = true; }, { signal });
    ctx.guardLeave(() => (jsonDirty || rateDirty ? L['model.leaveGuard'] : null));
    enhanceHostModelBlock();
    await refresh();
    if (signal.aborted) return;
    ctx.interval(() => void refresh(), 1400);
  },
};
