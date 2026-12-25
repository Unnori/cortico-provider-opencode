/**
 * Allowance section of one OpenCode endpoint:
 * - 5-hour (`rolling`), weekly and monthly Go subscription windows with reset countdowns
 * - Dual-layer progress meters showing authoritative gateway percent + local spend estimate overlay
 * - Used % / Remaining % view switcher (`ctx.memo`) and instant sync with the Connection tabs
 */
import type { WebUiPanel, WebUiPanelContext } from 'cortico/web/shared/client-panel.ts';
import type { AllowanceState, LocalState, ReadyState } from './server.ts';
import { formatClientMessage, pickClientLocale, type ClientLocale } from './client-i18n.ts';
import { PANEL_SYNC_EVENT } from './connection-panel.ts';
import { svgIcon } from './icons.ts';

const READ_MS = 5 * 60_000;
const LOCAL_MS = 5_000;
const TICK_MS = 1_000;

const WINDOWS = ['rolling', 'weekly', 'monthly'] as const;
type Window = (typeof WINDOWS)[number];
type ViewMode = 'used' | 'remaining';

const WINDOW_KEY: Record<Window, 'allowance.windowRolling' | 'allowance.windowWeekly' | 'allowance.windowMonthly'> = {
  rolling: 'allowance.windowRolling',
  weekly: 'allowance.windowWeekly',
  monthly: 'allowance.windowMonthly',
};

function usd(value: number): string {
  return `$${value.toFixed(value < 1 ? 4 : 2)}`;
}

function duration(ms: number): string {
  if (ms <= 0) return '0s';
  const minutes = Math.floor(ms / 60_000);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours}h ${minutes % 60}m`;
  return `${Math.floor(hours / 24)}d ${hours % 24}h`;
}

function fmtPct(value: number): string {
  const clamped = Math.max(0, Math.min(100, value));
  return Number.isInteger(Math.round(clamped * 10) / 10)
    ? String(Math.round(clamped))
    : clamped.toFixed(1);
}

interface WindowCard {
  card: HTMLDivElement;
  titleEl: HTMLSpanElement;
  resetEl: HTMLSpanElement;
  pctEl: HTMLSpanElement;
  deltaEl: HTMLSpanElement;
  trackEl: HTMLDivElement;
  baseFill: HTMLDivElement;
  estFill: HTMLDivElement;
}

export const allowancePanel: WebUiPanel = {
  mount: async (ctx: WebUiPanelContext) => {
    const { ui, signal } = ctx;
    const doc = ctx.root.ownerDocument;
    let L: ClientLocale = pickClientLocale(ctx.language);
    const name = ctx.scope.instance ?? '';
    let viewMode: ViewMode = ctx.memo.get<ViewMode>('allowanceViewMode', 'used') === 'remaining' ? 'remaining' : 'used';

    const root = ui.h('div', 'un-opencode-root');
    const ticket = ui.h('div', 'un-opencode-ticket');

    const head = ui.h('div', 'un-opencode-head');
    const headLeft = ui.h('div', 'un-opencode-inline-row');
    headLeft.append(svgIcon(doc, 'nori-trend', 18, 'un-opencode-inline-icon'));
    const statusPill = ui.h('span', 'un-opencode-pill', L['allowance.statusIdle']);
    statusPill.dataset.tone = 'slate';
    headLeft.append(statusPill);

    const viewSwitch = ui.h('div', 'un-opencode-seg');
    viewSwitch.setAttribute('role', 'radiogroup');
    const usedBtn = ui.h('button', 'un-opencode-seg-btn', L['allowance.viewUsed']);
    usedBtn.type = 'button';
    usedBtn.setAttribute('role', 'radio');
    const remBtn = ui.h('button', 'un-opencode-seg-btn', L['allowance.viewRemaining']);
    remBtn.type = 'button';
    remBtn.setAttribute('role', 'radio');

    const setView = (next: ViewMode) => {
      if (viewMode === next) return;
      viewMode = next;
      ctx.memo.set('allowanceViewMode', next);
      paint();
    };
    usedBtn.addEventListener('click', () => setView('used'), { signal });
    remBtn.addEventListener('click', () => setView('remaining'), { signal });
    viewSwitch.append(usedBtn, remBtn);
    head.append(headLeft, viewSwitch);

    const windowsGrid = ui.h('div', 'un-opencode-windows-grid un-opencode-tabular');
    const cards = new Map<Window, WindowCard>();
    for (const win of WINDOWS) {
      const card = ui.h('div', 'un-opencode-window-card');
      const top = ui.h('div', 'un-opencode-window-top');
      const titleEl = ui.h('span', 'un-opencode-window-title', L[WINDOW_KEY[win]]);
      const pctEl = ui.h('span', 'un-opencode-window-pct', '—');
      top.append(titleEl, pctEl);

      const trackEl = ui.h('div', 'un-opencode-meter-track');
      trackEl.setAttribute('role', 'progressbar');
      trackEl.setAttribute('aria-valuemin', '0');
      trackEl.setAttribute('aria-valuemax', '100');
      trackEl.setAttribute('aria-valuenow', '0');
      const baseFill = ui.h('div', 'un-opencode-meter-fill');
      const estFill = ui.h('div', 'un-opencode-meter-est');
      trackEl.append(baseFill, estFill);

      const meta = ui.h('div', 'un-opencode-window-meta');
      const resetEl = ui.h('span', 'un-opencode-window-reset', '—');
      const deltaEl = ui.h('span', 'un-opencode-window-delta');
      deltaEl.hidden = true;
      meta.append(resetEl, deltaEl);

      card.append(top, trackEl, meta);
      cards.set(win, { card, titleEl, resetEl, pctEl, deltaEl, trackEl, baseFill, estFill });
      windowsGrid.append(card);
    }

    const message = ui.msgline();
    const footnote = ui.h('div', 'un-opencode-allowance-meta un-opencode-tabular');
    footnote.hidden = true;
    const refreshButton = ui.button('', { size: 'sm', onClick: () => void refresh() });
    refreshButton.classList.add('un-opencode-refresh-btn');
    const refreshIcon = svgIcon(doc, 'nori-petal-refresh', 14, 'un-opencode-refresh-icon');
    const refreshLabel = ui.h('span', null, L['allowance.refresh']);
    refreshButton.append(refreshIcon, refreshLabel);
    const footBar = ui.h('div', 'un-opencode-allowance-foot');
    const footLeft = ui.h('div', 'un-opencode-allowance-foot-left');
    footLeft.append(refreshButton, message);
    footBar.append(footLeft, footnote);

    ticket.append(head, windowsGrid, footBar);
    root.append(ticket);
    ctx.root.append(root);

    let last: AllowanceState | null = null;
    let advance: Record<Window, number | null> = { rolling: null, weekly: null, monthly: null };
    let spend: Record<string, number> = {};
    let canRead = false;
    let busy = false;

    function applyOverlay(overlay?: Record<string, string>): void {
      if (!overlay) return;
      L = pickClientLocale(ctx.language, overlay);
      refreshLabel.textContent = L['allowance.refresh'];
      usedBtn.textContent = L['allowance.viewUsed'];
      remBtn.textContent = L['allowance.viewRemaining'];
    }

    function paint(): void {
      const now = Date.now();
      let anyLimited = false;

      usedBtn.dataset.active = String(viewMode === 'used');
      usedBtn.setAttribute('aria-checked', String(viewMode === 'used'));
      remBtn.dataset.active = String(viewMode === 'remaining');
      remBtn.setAttribute('aria-checked', String(viewMode === 'remaining'));

      windowsGrid.hidden = !canRead && !last;

      for (const win of WINDOWS) {
        const c = cards.get(win)!;
        const label = L[WINDOW_KEY[win]];
        c.titleEl.textContent = label;
        const reported = last?.usage[win];
        const extra = Math.max(0, advance[win] ?? 0);

        if (!reported) {
          c.pctEl.textContent = '—';
          c.resetEl.textContent = L['allowance.statusIdle'];
          c.deltaEl.hidden = true;
          c.baseFill.style.width = '0%';
          c.estFill.style.width = '0%';
          c.estFill.style.left = '0%';
          c.trackEl.setAttribute('aria-valuenow', '0');
          c.trackEl.setAttribute('aria-label', label);
          delete c.card.dataset.tone;
          continue;
        }

        const baseUsed = Math.max(0, Math.min(100, reported.percent));
        const totalUsed = Math.max(0, Math.min(100, baseUsed + extra));
        const shownPct = viewMode === 'remaining' ? Math.max(0, 100 - totalUsed) : totalUsed;

        if (reported.status === 'rate-limited' || totalUsed >= 100) {
          anyLimited = true;
          c.card.dataset.tone = 'sakura';
        } else if (totalUsed >= 80) {
          c.card.dataset.tone = 'amber';
        } else {
          c.card.dataset.tone = 'mint';
        }

        c.pctEl.textContent = formatClientMessage(
          viewMode === 'remaining' ? L['allowance.remainingPct'] : L['allowance.usedPct'],
          { percent: fmtPct(shownPct) },
        );

        if (viewMode === 'remaining') {
          c.baseFill.style.width = `${100 - totalUsed}%`;
          c.estFill.style.width = '0%';
        } else {
          c.baseFill.style.width = `${baseUsed}%`;
          c.estFill.style.left = `${baseUsed}%`;
          c.estFill.style.width = `${Math.max(0, totalUsed - baseUsed)}%`;
        }

        c.trackEl.setAttribute('aria-valuenow', String(Math.round(shownPct)));
        c.trackEl.setAttribute('aria-label', `${label}: ${c.pctEl.textContent}`);

        const left = Date.parse(reported.resetsAt) - now;
        c.resetEl.textContent = reported.status === 'rate-limited'
          ? L['allowance.resetsAtLimit']
          : formatClientMessage(L['allowance.resetsIn'], { duration: duration(left) });

        if (extra >= 0.05) {
          c.deltaEl.textContent = formatClientMessage(L['allowance.deltaEstimate'], { delta: extra.toFixed(1) });
          c.deltaEl.hidden = false;
        } else {
          c.deltaEl.hidden = true;
        }
      }

      if (!last) {
        statusPill.textContent = L['allowance.statusIdle'];
        statusPill.dataset.tone = 'slate';
      } else if (anyLimited) {
        statusPill.textContent = L['allowance.statusLimited'];
        statusPill.dataset.tone = 'sakura';
      } else {
        statusPill.textContent = L['allowance.statusReady'];
        statusPill.dataset.tone = 'mint';
      }

      refreshButton.disabled = busy || !canRead;
      refreshButton.dataset.loading = String(busy);
      refreshButton.setAttribute('aria-busy', String(busy));
      refreshLabel.textContent = busy ? L['allowance.reading'] : L['allowance.refresh'];

      const total = Object.values(spend).reduce((sum, value) => sum + value, 0);
      const parts: string[] = [];
      if (total > 0) parts.push(formatClientMessage(L['allowance.localSpend'], { usd: usd(total) }));
      if (last && Object.values(advance).some((value) => value !== null && value > 0)) parts.push(L['allowance.estimated']);
      if (last) parts.push(formatClientMessage(L['allowance.readAt'], { time: new Date(last.readAt).toLocaleTimeString() }));
      footnote.textContent = parts.join(' · ');
      footnote.hidden = parts.length === 0;
    }

    async function showState(): Promise<boolean> {
      try {
        const state = await ctx.invoke<ReadyState>('state', [{ name }]);
        if (signal.aborted) return false;
        applyOverlay(state.localeOverlay);
        canRead = state.ready;
        message.classList.remove('bad');
        message.textContent = state.ready ? '' : (state.reason ?? '');
        paint();
        return state.ready;
      } catch (error) {
        if (signal.aborted) return false;
        canRead = false;
        message.textContent = String(error);
        message.classList.add('bad');
        paint();
        return false;
      }
    }

    async function refresh(): Promise<void> {
      if (busy || signal.aborted) return;
      if (!(await showState()) || signal.aborted) return;
      busy = true;
      paint();
      message.textContent = L['allowance.reading'];
      message.classList.remove('bad');
      try {
        const state = await ctx.invoke<AllowanceState>('read', [{ name }]);
        if (signal.aborted) return;
        last = state;
        advance = state.advance;
        spend = state.spend;
        message.textContent = '';
        startPolling();
      } catch (error) {
        if (signal.aborted) return;
        const reason = String(error);
        const hint = reason.includes('401') ? ` ${L['allowance.unauthorized']}` : '';
        message.textContent = `${last ? formatClientMessage(L['allowance.stale'], { reason }) : reason}${hint}`;
        message.classList.add('bad');
      } finally {
        busy = false;
        if (!signal.aborted) paint();
      }
    }

    let polling = false;
    function startPolling(): void {
      if (polling || signal.aborted) return;
      polling = true;
      ctx.interval(() => void pollLocal(), LOCAL_MS);
      ctx.interval(() => void refresh(), READ_MS);
      ctx.interval(paint, TICK_MS);
    }

    async function pollLocal(): Promise<void> {
      if (busy || signal.aborted) return;
      try {
        const state = await ctx.invoke<LocalState>('local', [{ name }]);
        if (signal.aborted) return;
        advance = state.advance;
        spend = state.spend;
        paint();
      } catch {
        /* local ledger polling stays quiet */
      }
    }

    if (typeof window !== 'undefined') {
      window.addEventListener(PANEL_SYNC_EVENT, () => {
        void showState();
      }, { signal });
    }

    await showState();
  },
};
