/**
 * Browser-side locale helper (zero Node/framework runtime imports).
 *
 * Uses the same flat JSON tables as the server (`src/locales/{zh,en,zh-Hant}.json`) and merges
 * any server-validated user translation overlay (`localeOverlay`) delivered over panel responses.
 */
import zh from '../locales/zh.json';
import en from '../locales/en.json';
import zhHant from '../locales/zh-Hant.json';

export type ClientLocale = typeof zh;
export type ClientLocaleKey = keyof ClientLocale & string;

const PLACEHOLDER_RE = /\{([A-Za-z0-9_.-]+)\}/g;

export function pickClientLocale(language: string, overlay?: Record<string, string>): ClientLocale {
  const base: ClientLocale = language === 'zh' ? zh : language === 'zh-Hant' ? zhHant : en;
  if (!overlay) return base;
  return { ...base, ...overlay } as ClientLocale;
}

export function formatClientMessage(
  template: string,
  vars?: Readonly<Record<string, string | number>>,
): string {
  if (!vars) return template;
  return template.replace(PLACEHOLDER_RE, (raw, name: string) => {
    if (!Object.prototype.hasOwnProperty.call(vars, name)) return raw;
    const val = vars[name];
    return val === undefined || val === null ? raw : String(val);
  });
}
