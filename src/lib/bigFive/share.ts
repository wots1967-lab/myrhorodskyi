// Посилання на результат. Усі відповіді вміщаються в саму адресу після знака #, тому нічого не
// зберігається на сервері: хто має посилання, той і бачить результат.
//
// Частину після # браузер не надсилає на сервер, а короткий скрипт в index.html прибирає її
// з адресного рядка ще до завантаження решти сторінки (див. SHARED_KEY).
import { FORM_LENGTH } from '@/data/bigFive/items';
import { MAX_AGE, MIN_AGE, type Form, type Sex } from './scoring';

export interface BigFiveResultData {
  form: Form;
  sex: Sex;
  age: number;
  name: string;
  /** Відповіді 1–5 у порядку показу; довжина дорівнює довжині форми. */
  answers: number[];
  /** Коли завершено, мілісекунди. */
  finishedAt: number;
  /** Медіана секунд на твердження. */
  pace?: number;
  /** Скільки секунд людина справді відповідала (без пауз). */
  seconds?: number;
}

/** Ключ у sessionStorage, куди index.html перекладає код результату з адреси. */
export const SHARED_KEY = 'bf-shared';
export const HASH_PREFIX = '#r=';
export const MAX_NAME = 60;

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const CHUNK = 22; // 5^22 < 2^53, тож обходимося звичайними числами
const CHARS = 9; // 64^9 > 5^22
const DAY = 86_400_000;
const EPOCH = Date.UTC(2026, 0, 1);

function packAnswers(answers: number[]): string {
  let out = '';
  for (let i = 0; i < answers.length; i += CHUNK) {
    let v = 0;
    for (let j = CHUNK - 1; j >= 0; j--) v = v * 5 + ((answers[i + j] ?? 1) - 1);
    let part = '';
    for (let k = 0; k < CHARS; k++) {
      part += B64[v % 64];
      v = Math.floor(v / 64);
    }
    out += part;
  }
  return out;
}

function unpackAnswers(code: string, count: number): number[] | null {
  if (code.length !== Math.ceil(count / CHUNK) * CHARS) return null;
  const out: number[] = [];
  for (let i = 0; i < code.length; i += CHARS) {
    let v = 0;
    for (let k = CHARS - 1; k >= 0; k--) {
      const d = B64.indexOf(code[i + k]);
      if (d < 0) return null;
      v = v * 64 + d;
    }
    if (v >= 5 ** CHUNK) return null;
    for (let j = 0; j < CHUNK; j++) {
      out.push((v % 5) + 1);
      v = Math.floor(v / 5);
    }
  }
  return out.slice(0, count);
}

/** Контрольна сума: показує, що посилання скопіювали не повністю. */
function checksum(s: string): string {
  let h = 7;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 262_144;
  return B64[h % 64] + B64[Math.floor(h / 64) % 64] + B64[Math.floor(h / 4096) % 64];
}

const toB64 = (s: string) =>
  btoa(String.fromCharCode(...new TextEncoder().encode(s)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
const fromB64 = (s: string) =>
  new TextDecoder('utf-8', { fatal: true }).decode(
    Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)),
  );

export function encodeResult(r: BigFiveResultData): string {
  const body = [
    '1',
    r.form === 'full' ? 'f' : 's',
    r.sex,
    r.age.toString(36),
    Math.max(0, Math.floor((r.finishedAt - EPOCH) / DAY)).toString(36),
    r.pace === undefined ? '' : Math.round(Math.min(r.pace, 60) * 10).toString(36),
    r.seconds === undefined ? '' : Math.round(r.seconds).toString(36),
    packAnswers(r.answers),
    r.name ? toB64(r.name.slice(0, MAX_NAME)) : '',
  ].join('.');
  return `${body}.${checksum(body)}`;
}

/** Повертає null, якщо код пошкоджено. */
export function decodeResult(code: string): BigFiveResultData | null {
  try {
    const at = code.lastIndexOf('.');
    const body = code.slice(0, at);
    if (at < 0 || checksum(body) !== code.slice(at + 1)) return null;
    const [v, form, sex, age, day, pace, seconds, answers, name] = body.split('.');
    if (v !== '1' || !['f', 's'].includes(form) || !['f', 'm', 'x'].includes(sex)) return null;
    const f: Form = form === 'f' ? 'full' : 'short';
    const list = unpackAnswers(answers, FORM_LENGTH[f]);
    const years = parseInt(age, 36);
    if (!list || !(years >= MIN_AGE && years <= MAX_AGE)) return null;
    return {
      form: f,
      sex: sex as Sex,
      age: years,
      name: name ? fromB64(name).slice(0, MAX_NAME) : '',
      answers: list,
      finishedAt: EPOCH + parseInt(day, 36) * DAY + DAY / 2,
      pace: pace ? parseInt(pace, 36) / 10 : undefined,
      seconds: seconds ? parseInt(seconds, 36) : undefined,
    };
  } catch {
    return null;
  }
}

export const shareUrl = (r: BigFiveResultData, page: string) => `${page}${HASH_PREFIX}${encodeResult(r)}`;
