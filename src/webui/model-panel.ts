/**
 * Model input capability switches and automatic/custom pricing editor for an OpenCode endpoint.
 */
import type { WebUiPanel, WebUiPanelContext } from 'cortico/web/shared/client-panel.ts';
import type { InputKind } from './model-settings.ts';
import type { ModelSettingsResponse } from './server.ts';
import { formatClientMessage, pickClientLocale, type ClientLocale } from './client-i18n.ts';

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

export const modelPanel: WebUiPanel = {
  mount: async (ctx: WebUiPanelContext) => {
    const { ui } = ctx;
    let L: ClientLocale = pickClientLocale(ctx.language);

    const root = ui.h('div', 'un-opencode-root');
    const ticket = ui.h('div', 'un-opencode-ticket');

    const head = ui.h('div', 'un-opencode-head');
    const modelName = ui.h('div', 'un-opencode-model-name', '—');
    const modePill = ui.h('span', 'un-opencode-pill', L['model.automaticBadge']);
    modePill.dataset.tone = 'lavender';
    head.append(modelName, modePill);

    const switches = ui.h('div', 'un-opencode-switches');
    switches.setAttribute('role', 'group');
    switches.setAttribute('aria-label', L['model.inputGroupLabel']);

    const inputTypes = ui.h('p', 'un-opencode-code-list');
    const formatSummary = ui.h('summary', null, L['model.declaredFormats']);
    const formatDetails = ui.h('details', 'un-opencode-details');
    formatDetails.append(formatSummary, inputTypes);

    const divider = ui.h('hr', 'un-opencode-divider');
    const info = ui.h('p', 'un-opencode-desc', L['model.ratesHint']);
    const status = ui.msgline();
    const fields = ui.h('div', 'un-opencode-tabular');
    const mirror = ui.h('div', 'un-opencode-mirror');

    const advancedSummary = ui.h('summary', null, L['model.advancedSummary']);
    const advanced = ui.h('details', 'un-opencode-details');
    const raw = ui.textarea({ rows: 10, cls: 'mono' });
    raw.setAttribute('aria-label', L['model.advancedAria']);
    const apply = ui.button(L['model.applyCustom'], { onClick: () => void saveRaw() });
    const reset = ui.button(L['model.resetAuto'], { onClick: () => void resetPrices() });
    const actions = ui.rowbar();
    actions.append(reset, status);
    advanced.append(advancedSummary, raw, apply);

    ticket.append(head, switches, formatDetails, divider, info, mirror, fields, actions, advanced);
    root.append(ticket);
    ctx.root.append(root);

    let state: ModelSettingsResponse | undefined;
    let fingerprint = '';
    let busy = false;
    let saving = false;
    let jsonDirty = false;
    let rateDirty = false;

    const inputLabels = (): Record<InputKind, string> => ({
      image: L['model.inputImage'],
      audio: L['model.inputAudio'],
      video: L['model.inputVideo'],
      file: L['model.inputFile'],
    });

    function syncStaticLabels(): void {
      switches.setAttribute('aria-label', L['model.inputGroupLabel']);
      formatSummary.textContent = L['model.declaredFormats'];
      info.textContent = L['model.ratesHint'];
      advancedSummary.textContent = L['model.advancedSummary'];
      raw.setAttribute('aria-label', L['model.advancedAria']);
      apply.textContent = L['model.applyCustom'];
      reset.textContent = L['model.resetAuto'];
    }

    const report = (error: unknown) => {
      if (!ctx.signal.aborted) {
        status.textContent = String(error);
        status.classList.add('bad');
      }
    };

    async function refresh(): Promise<void> {
      if (busy || saving || jsonDirty || rateDirty || ctx.signal.aborted) return;
      busy = true;
      try {
        const next = await ctx.invoke<ModelSettingsResponse>('pricing-state', [{ name: ctx.scope.instance }]);
        if (jsonDirty || rateDirty || saving || ctx.signal.aborted) return;
        if (next.localeOverlay) {
          L = pickClientLocale(ctx.language, next.localeOverlay);
          syncStaticLabels();
        }
        const key = JSON.stringify(next);
        state = next;
        if (key === fingerprint) return;
        fingerprint = key;

        modelName.textContent = next.model || '—';
        modePill.textContent = next.automatic ? L['model.automaticBadge'] : L['model.customBadge'];
        modePill.dataset.tone = next.automatic ? 'lavender' : 'amber';

        inputTypes.textContent = next.input.join(', ') || L['model.declaredEmpty'];

        const labels = inputLabels();
        switches.replaceChildren();
        for (const setting of next.inputs) {
          const item = ui.h('label', 'un-opencode-switch-item');
          item.dataset.disabled = String(!setting.available);
          const toggle = ui.h('input', 'un-opencode-switch-input');
          toggle.type = 'checkbox';
          toggle.setAttribute('role', 'switch');
          toggle.checked = setting.enabled;
          toggle.disabled = !setting.available;
          toggle.setAttribute('aria-label', labels[setting.kind]);

          const title = !setting.declared
            ? L['model.tipNotDeclared']
            : !setting.available
              ? ((setting.kind === 'audio' || setting.kind === 'video') && next.protocol !== 'gemini'
                ? L['model.tipAudioVideoGeminiOnly']
                : formatClientMessage(L['model.tipProtocolUnsupported'], { protocol: next.protocol }))
              : next.attachmentsEnabled
                ? L['model.tipAutoEnabled']
                : L['model.tipRestoreAttachments'];
          item.title = title;
          toggle.addEventListener('change', () => void saveSwitch('input-save', toggle, { kind: setting.kind }), { signal: ctx.signal });
          item.append(ui.h('span', null, labels[setting.kind]), toggle);
          switches.append(item);
        }

        mirror.replaceChildren();
        if (typeof next.mirrorGoSpend === 'boolean') {
          const item = ui.h('label', 'un-opencode-switch-item');
          const toggle = ui.h('input', 'un-opencode-switch-input');
          toggle.type = 'checkbox';
          toggle.checked = next.mirrorGoSpend;
          toggle.setAttribute('role', 'switch');
          toggle.setAttribute('aria-label', L['model.mirrorTitle']);
          toggle.addEventListener('change', () => void saveSwitch('pricing-mirror', toggle), { signal: ctx.signal });
          item.append(ui.h('span', null, L['model.mirrorTitle']), toggle);
          mirror.append(item, ui.h('p', 'un-opencode-desc', L['model.mirrorHint']));
        }

        fields.replaceChildren();
        for (const [index, definition] of next.definitions.entries()) {
          const group = ui.h('div', 'un-opencode-rate-group');
          const basisLabel = definition.basis === 'equivalent' ? L['model.basisEquivalent'] : L['model.basisMarginal'];
          group.append(ui.section(`${definition.currency} · ${basisLabel}`));
          const grid = ui.h('div', 'un-opencode-rate-grid');
          for (const rule of definition.rules) {
            const title = meterLabel(L, rule.meter);
            const input = ui.input({ type: 'number', value: String(rule.perMillion) });
            input.min = '0';
            input.step = 'any';
            input.classList.add('un-opencode-tabular');
            input.setAttribute('aria-label', title);
            input.addEventListener('input', () => { rateDirty = true; }, { signal: ctx.signal });
            input.addEventListener('change', () => {
              if (!state || !input.checkValidity() || !input.value.trim()) return;
              const definitions = structuredClone(state.definitions).map((value) => {
                const { timeWindows: _, ...editable } = value;
                return { ...editable, models: [state!.model], source: 'webui' };
              });
              definitions[index].rules.find((value) => value.meter === rule.meter)!.perMillion = Number(input.value);
              void save(definitions);
            }, { signal: ctx.signal });
            grid.append(ui.field(title, input));
          }
          group.append(grid);
          if (definition.inputBands?.length || definition.timeWindows?.length) {
            group.append(ui.msgline(L['model.tiersNote']));
          }
          fields.append(group);
        }
        if (!next.definitions.length) fields.append(ui.msgline(L['model.noPublishedPrice']));
        if (!jsonDirty) raw.value = JSON.stringify(next.definitions, null, 2);
      } catch (error) {
        report(error);
      } finally {
        busy = false;
      }
    }

    async function saveSwitch(method: 'input-save' | 'pricing-mirror', toggle: HTMLInputElement, args = {}): Promise<void> {
      if (!state || saving || ctx.signal.aborted) {
        toggle.checked = !toggle.checked;
        return;
      }
      saving = true;
      toggle.disabled = true;
      try {
        await ctx.invoke(method, [{ ...args, name: ctx.scope.instance, model: state.model, enabled: toggle.checked }]);
        if (ctx.signal.aborted) return;
        fingerprint = '';
        status.textContent = L['model.draftUpdated'];
        status.classList.remove('bad');
      } catch (error) {
        if (!ctx.signal.aborted) toggle.checked = !toggle.checked;
        report(error);
      } finally {
        saving = false;
        if (!ctx.signal.aborted) toggle.disabled = false;
      }
      if (!ctx.signal.aborted) await refresh();
    }

    async function save(definitions: unknown[], fromJson = false): Promise<void> {
      if (!state || saving || ctx.signal.aborted) return;
      saving = true;
      try {
        await ctx.invoke('pricing-save', [{ name: ctx.scope.instance, model: state.model, definitions }]);
        if (ctx.signal.aborted) return;
        rateDirty = false;
        if (fromJson) jsonDirty = false;
        fingerprint = '';
        status.textContent = L['model.draftUpdated'];
        status.classList.remove('bad');
      } catch (error) {
        report(error);
      } finally {
        saving = false;
      }
      if (!ctx.signal.aborted) await refresh();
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
      if (!state || saving || ctx.signal.aborted) return;
      saving = true;
      try {
        await ctx.invoke('pricing-reset', [{ name: ctx.scope.instance, model: state.model }]);
        if (ctx.signal.aborted) return;
        jsonDirty = false;
        rateDirty = false;
        fingerprint = '';
        status.classList.remove('bad');
      } catch (error) {
        report(error);
      } finally {
        saving = false;
      }
      if (!ctx.signal.aborted) await refresh();
    }

    raw.addEventListener('input', () => { jsonDirty = true; }, { signal: ctx.signal });
    ctx.guardLeave(() => (jsonDirty || rateDirty ? L['model.leaveGuard'] : null));
    await refresh();
    if (ctx.signal.aborted) return;
    ctx.interval(() => void refresh(), 1000);
  },
};
