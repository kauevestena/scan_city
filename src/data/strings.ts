import { LOCALE } from '@/i18n/locale';
import { STRINGS_EN } from './strings.en';
import { STRINGS_PT } from './strings.pt';

/**
 * Textos de interface no idioma ativo (`LOCALE`, resolvido na carga). pt-BR é a fonte da forma;
 * `strings.en.ts` é tipado contra ela, então uma chave faltando quebra o typecheck.
 */
export const STRINGS: Strings = LOCALE === 'en' ? STRINGS_EN : STRINGS_PT;

/** Forma de `STRINGS_PT` com os literais alargados para `string`. */
export type Widen<T> = T extends string
  ? string
  : T extends (...args: infer A) => infer R
    ? (...args: A) => Widen<R>
    : T extends readonly unknown[]
      ? { readonly [K in keyof T]: Widen<T[K]> }
      : T extends object
        ? { [K in keyof T]: Widen<T[K]> }
        : T;

export type Strings = Widen<typeof STRINGS_PT>;
