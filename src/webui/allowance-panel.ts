/**
 * Allowance section of one endpoint: the 5-hour, weekly and monthly windows a Go subscription reports,
 * with a refresh button and polling.
 *
 * Between gateway reads the bars move on this machine's own spend: `local` returns the ledger's share of
 * each window without touching the network, so a finished generation shows up within a few seconds. The
 * gateway's own reading stays authoritative and replaces the estimate whenever it arrives.
 */
import type { WebUiPanel, WebUiPanelContext } from 'cortico/web/shared/client-panel.ts';
import type { AllowanceState, LocalState, ModelState, ReadyState } from './server.ts';
import { formatClientMessage, pickClientLocale, type ClientLocale } from './client-i18n.ts';

const READ_MS = 5 * 60_000;
const LOCAL_MS = 5_000;
const TICK_MS = 1_000;

const WINDOWS = ['rolling', 'weekly', 'monthly'] as const;
type Window = (typeof WINDOWS)[number];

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

export const allowancePanel: WebUiPanel = {
  mount: async (ctx: WebUiPanelContext) => {
    const { ui } = ctx;
    let L: ClientLocale = pickClientLocale(ctx.language);
    const name = ctx.scope.instance ?? '';

    const root = ui.h('div', 'un-opencode-root');
    const ticket = ui.h('div', 'un-opencode-ticket');

    const head = ui.h('div', 'un-opencode-head');
    const statusPill = ui.h('span', 'un-opencode-pill', L['allowance.statusIdle']);
    statusPill.dataset.tone = 'slate';
    const modelLine = ui.h('div', 'un-opencode-desc un-opencode-tabular');
    head.append(statusPill);

    const barsWrap = ui.h('div', 'un-opencode-bars un-opencode-tabular');
    const bars = new Map<Window, ReturnType<typeof ui.progress>>();
    for (const window of WINDOWS) {
      const bar = ui.progress({ max: 100, value: 0, label: L[WINDOW_KEY[window]] });
      bars.set(window, bar);
      barsWrap.append(bar.el);
    }

    const divider = ui.h('hr', 'un-opencode-divider');
    const message = ui.msgline();
    const footnote = ui.h('div', 'un-opencode-desc un-opencode-tabular');
    const refreshButton = ui.button(L['allowance.refresh'], { size: 'sm', variant: 'plain', onClick: () => void refresh() });
    const actionBar = ui.rowbar();
    actionBar.append(refreshButton, message);

    ticket.append(head, modelLine, barsWrap, divider, actionBar, footnote);
    root.append(ticket);
    ctx.root.append(root);

    let last: AllowanceState | null = null;
    let advance: Record<Window, number | null> = { rolling: null, weekly: null, monthly: null };
    let spend: Record<string, number> = {};
    let busy = false;

    function applyOverlay(overlay?: Record<string, string>): void {
      if (!overlay) return;
      L = pickClientLocale(ctx.language, overlay);
      refreshButton.textContent = L['allowance.refresh'];
    }

    function paint(): void {
      const now = Date.now();
      let anyLimited = false;
      for (const window of WINDOWS) {
        const bar = bars.get(window)!;
        const reported = last?.usage[window];
        const extra = advance[window] ?? 0;
        const percent = reported ? Math.min(100, reported.percent + extra) : 0;
        bar.setValue(percent);
        const label = L[WINDOW_KEY[window]];
        if (!reported) {
          bar.setLabel(label);
          continue;
        }
        if (reported.status === 'rate-limited') anyLimited = true;
        const left = Date.parse(reported.resetsAt) - now;
        const stateText = reported.status === 'rate-limited'
          ? L['allowance.resetsAtLimit']
          : formatClientMessage(L['allowance.resetsIn'], { duration: duration(left) });
        bar.setLabel(`${label} · ${stateText}`);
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
      const total = Object.values(spend).reduce((sum, value) => sum + value, 0);
      const parts: string[] = [];
      if (total > 0) parts.push(formatClientMessage(L['allowance.localSpend'], { usd: usd(total) }));
      if (last && Object.values(advance).some((value) => value !== null && value > 0)) parts.push(L['allowance.estimated']);
      if (last) parts.push(formatClientMessage(L['allowance.readAt'], { time: new Date(last.readAt).toLocaleTimeString() }));
      footnote.textContent = parts.join(' · ');
    }

    /**
     * Whether a read is possible right now. Answered locally, so a fresh endpoint that has no key yet
     * says so instead of sending a request the gateway can only refuse.
     */
    async function showState(): Promise<boolean> {
      try {
        const state = await ctx.invoke<ReadyState>('state', [{ name }]);
        if (ctx.signal.aborted) return false;
        applyOverlay(state.localeOverlay);
        message.classList.remove('bad');
        message.textContent = state.ready ? '' : (state.reason ?? '');
        paint();
        return state.ready;
      } catch (error) {
        if (ctx.signal.aborted) return false;
        message.textContent = String(error);
        message.classList.add('bad');
        return false;
      }
    }

    /**
     * Reads the gateway once. Polling starts only after a read the operator asked for succeeded, so an
     * endpoint nobody has configured never calls out on its own.
     */
    async function refresh(): Promise<void> {
      if (busy || ctx.signal.aborted) return;
      if (!(await showState()) || ctx.signal.aborted) return;
      busy = true;
      message.textContent = L['allowance.reading'];
      message.classList.remove('bad');
      try {
        const state = await ctx.invoke<AllowanceState>('read', [{ name }]);
        if (ctx.signal.aborted) return;
        last = state;
        advance = state.advance;
        spend = state.spend;
        message.textContent = '';
        startPolling();
      } catch (error) {
        if (ctx.signal.aborted) return;
        const reason = String(error);
        // A 401 here is about the account, not the connection: say so instead of repeating the status.
        const hint = reason.includes('401') ? ` ${L['allowance.unauthorized']}` : '';
        message.textContent = `${last ? formatClientMessage(L['allowance.stale'], { reason }) : reason}${hint}`;
        message.classList.add('bad');
      } finally {
        busy = false;
        if (!ctx.signal.aborted) paint();
      }
    }

    let polling = false;
    function startPolling(): void {
      if (polling || ctx.signal.aborted) return;
      polling = true;
      ctx.interval(() => void pollLocal(), LOCAL_MS);
      ctx.interval(() => void refresh(), READ_MS);
      ctx.interval(paint, TICK_MS);
    }

    async function pollLocal(): Promise<void> {
      void paintModel();
      if (busy || ctx.signal.aborted) return;
      try {
        const state = await ctx.invoke<LocalState>('local', [{ name }]);
        if (ctx.signal.aborted) return;
        advance = state.advance;
        spend = state.spend;
        paint();
      } catch {
        // the gateway read already reports its own failures; a local miss changes nothing on screen
      }
    }

    /**
     * What the chosen model costs. The endpoint's own pricing table is an override and stays empty when
     * the module's built-in prices apply, so the rates are stated here instead.
     */
    async function paintModel(): Promise<void> {
      try {
        const state = await ctx.invoke<ModelState>('model', [{ name }]);
        if (ctx.signal.aborted) return;
        modelLine.textContent = state.line;
      } catch {
        if (ctx.signal.aborted) return;
        modelLine.textContent = '';
      }
    }

    await paintModel();
    if (ctx.signal.aborted) return;
    await showState();
  },
};
