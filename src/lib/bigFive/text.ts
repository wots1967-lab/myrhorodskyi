// Дрібні мовні помічники для тесту «Велика п’ятірка».
import type { Form, Sex } from './scoring';
import { FORM_LENGTH } from '@/data/bigFive/items';

const NBSP = '\u00a0';

/**
 * Не лишає короткі слова та числа висіти в кінці рядка.
 * На екрані приклеюємо лише однолітерні слова, щоб вузькі колонки не ставали рваними; у PDF — і дволітерні.
 */
export function glue(s: string, letters: 1 | 2 = 1): string {
  const short = letters === 1 ? /(^|[\s(«])([^\s\d]) (?=\S)/g : /(^|[\s(«])([^\s\d]{1,2}) (?=\S)/g;
  return s
    .replace(short, `$1$2${NBSP}`)
    .replace(short, `$1$2${NBSP}`)
    .replace(/(\d) (?=\S)/g, `$1${NBSP}`)
    .replace(/ —/g, `${NBSP}—`);
}

/** plural(5, ['хвилина', 'хвилини', 'хвилин']) → «хвилин». */
export function plural(n: number, [one, few, many]: [string, string, string]): string {
  const a = Math.abs(n) % 100;
  const b = a % 10;
  if (a > 10 && a < 20) return many;
  if (b === 1) return one;
  if (b >= 2 && b <= 4) return few;
  return many;
}

/** «зі 120», але «з 300». */
export const ofTotal = (form: Form) => (form === 'short' ? 'зі 120' : 'з 300');

export const formTitle = (form: Form) =>
  form === 'short' ? `Базова версія, ${FORM_LENGTH.short} тверджень` : `Повна версія, ${FORM_LENGTH.full} тверджень`;

export const SEX_NAME: Record<Sex, string> = { f: 'жінка', m: 'чоловік', x: 'не вказано' };

export const thousands = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, NBSP);

/** З ким порівняно: «жінки 31–40 років». */
export const normGroupName = (sex: Sex, from: number, to: number) =>
  `${sex === 'f' ? 'жінки' : sex === 'm' ? 'чоловіки' : 'люди'} ${to >= 99 ? `від ${from} років` : `${from}–${to} років`}`;

/** Те саме в орудному відмінку: «порівняно з жінками 31–40 років». */
export const normGroupWith = (sex: Sex, from: number, to: number) =>
  `${sex === 'f' ? 'з жінками' : sex === 'm' ? 'з чоловіками' : 'з людьми'} ${to >= 99 ? `від ${from} років` : `${from}–${to} років`}`;

export const dateName = (ms: number) =>
  new Date(ms).toLocaleDateString('uk-UA', { day: '2-digit', month: '2-digit', year: 'numeric' });

export function durationName(seconds: number): string {
  const m = Math.max(1, Math.round(seconds / 60));
  return `${m} хв`;
}
