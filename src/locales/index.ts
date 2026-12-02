/**
 * Single source of truth for operator-facing copy in `cortico-provider-opencode`.
 *
 * External user AI translations live outside the npm package under:
 *   `<stateRoot>/_locales/opencode/<lang>.json`
 * so upgrading the package never overwrites user translations.
 */
import { join } from 'node:path';
import zh from './zh.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import zhHant from './zh-Hant.json' with { type: 'json' };
import { createI18n, formatMessage, validateLocaleParity, type LocaleDict } from './i18n-kit.ts';

export type OpenCodeLocale = typeof zh;
export type OpenCodeLocaleKey = keyof OpenCodeLocale & string;

let stateRoot: string | null = null;

/** Record the deployment's shared providers stateRoot (typically `dirname(host.stateDir)`). */
export function setLocaleStateRoot(root: string | null): void {
  stateRoot = root && root.trim() ? root : null;
}

export function getLocaleOverrideDir(): string | null {
  return stateRoot ? join(stateRoot, '_locales', 'opencode') : null;
}

export const opencodeI18n = createI18n<OpenCodeLocale>({
  extensionId: 'cortico-provider-opencode',
  zh,
  en,
  extra: { 'zh-Hant': zhHant },
  overrideDir: getLocaleOverrideDir,
});

export { zh, en, zhHant, formatMessage, validateLocaleParity, type LocaleDict };
