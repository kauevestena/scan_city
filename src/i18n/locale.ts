/**
 * Idioma do jogo. Resolvido uma única vez, na carga dos módulos: trocar de idioma grava a
 * configuração e recarrega a página (veja `SettingsPanel`). Assim `STRINGS` e os dados de
 * conteúdo continuam sendo constantes simples.
 */
export type Locale = 'pt-BR' | 'en';
export type LanguageSetting = Locale | 'auto';

export const LOCALES: readonly Locale[] = ['pt-BR', 'en'];
export const LANGUAGE_SETTINGS: readonly LanguageSetting[] = ['auto', 'pt-BR', 'en'];

/** Mesma chave de `state/persistence.ts` (duplicada para este módulo não depender do store). */
const SETTINGS_KEY = 'scan-city-settings';

export function isLanguageSetting(v: unknown): v is LanguageSetting {
  return typeof v === 'string' && (LANGUAGE_SETTINGS as readonly string[]).includes(v);
}

/** Idioma do navegador → idioma suportado (qualquer `en*` vira inglês; o resto, pt-BR). */
export function localeFromBrowser(languages: readonly string[]): Locale {
  for (const l of languages) {
    const tag = l.toLowerCase();
    if (tag.startsWith('pt')) return 'pt-BR';
    if (tag.startsWith('en')) return 'en';
  }
  return 'pt-BR';
}

/** Escolhe o idioma: configuração salva (se não for "auto"), senão o do navegador, senão pt-BR. */
export function resolveLocale(stored: unknown, browserLanguages: readonly string[]): Locale {
  if (stored === 'pt-BR' || stored === 'en') return stored;
  return localeFromBrowser(browserLanguages);
}

function readStoredLanguage(): unknown {
  try {
    const raw = globalThis.localStorage?.getItem(SETTINGS_KEY);
    if (!raw) return undefined;
    const parsed: unknown = JSON.parse(raw);
    return typeof parsed === 'object' && parsed !== null
      ? (parsed as { language?: unknown }).language
      : undefined;
  } catch {
    return undefined;
  }
}

export function detectLocale(): Locale {
  const nav = typeof navigator === 'undefined' ? undefined : navigator;
  const langs = nav ? (nav.languages?.length ? nav.languages : [nav.language]) : [];
  return resolveLocale(readStoredLanguage(), langs.filter(Boolean));
}

export const LOCALE: Locale = detectLocale();

/** Tag BCP 47 usada em `Intl` (formatação numérica e de datas). */
export const INTL_TAG = LOCALE === 'en' ? 'en-US' : 'pt-BR';

/** Escolhe entre dois valores conforme o idioma ativo. */
export function pick<T>(pt: T, en: T): T {
  return LOCALE === 'en' ? en : pt;
}
