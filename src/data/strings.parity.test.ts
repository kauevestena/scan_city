import { describe, expect, it } from 'vitest';
import { STRINGS_EN } from './strings.en';
import { STRINGS_PT } from './strings.pt';
import { LOCALE, resolveLocale } from '@/i18n/locale';

type Node = unknown;

function walk(a: Node, b: Node, path: string, errors: string[]): void {
  if (typeof a === 'function') {
    if (typeof b !== 'function') errors.push(`${path}: not a function`);
    else if (a.length !== b.length) errors.push(`${path}: arity ${a.length} vs ${b.length}`);
    return;
  }
  if (typeof a === 'string') {
    if (typeof b !== 'string') errors.push(`${path}: not a string`);
    else if ((a === '') !== (b === '')) errors.push(`${path}: empty mismatch`);
    return;
  }
  if (a && typeof a === 'object') {
    if (!b || typeof b !== 'object') return void errors.push(`${path}: missing object`);
    const ak = Object.keys(a as object).sort();
    const bk = Object.keys(b as object).sort();
    if (ak.join() !== bk.join()) errors.push(`${path}: keys differ`);
    for (const k of ak) walk((a as never)[k], (b as never)[k], `${path}.${k}`, errors);
  }
}

describe('i18n', () => {
  it('English strings mirror pt-BR keys, arity and emptiness', () => {
    const errors: string[] = [];
    walk(STRINGS_PT, STRINGS_EN, 'STRINGS', errors);
    expect(errors).toEqual([]);
  });

  it('resolves the locale from setting or browser', () => {
    expect(LOCALE).toBe('pt-BR');
    expect(resolveLocale('en', ['pt-BR'])).toBe('en');
    expect(resolveLocale('auto', ['en-GB'])).toBe('en');
    expect(resolveLocale(undefined, ['fr'])).toBe('pt-BR');
  });
});
