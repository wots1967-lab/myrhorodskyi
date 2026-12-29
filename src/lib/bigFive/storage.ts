// Прогрес тесту зберігається лише в браузері відвідувача, щоб можна було зробити перерву.
// Сховище може бути вимкнене або переповнене, тому кожне звернення захищене: без нього тест теж працює.
import type { Form, Sex } from './scoring';

export interface SavedProgress {
  v: 1;
  form: Form;
  sex: Sex | '';
  age: string;
  name: string;
  /** 300 місць, 0 — ще немає відповіді. */
  answers: number[];
  /** Час на кожне твердження, десяті частки секунди. */
  times: number[];
  index: number;
  finishedAt: number | null;
  savedAt: number;
}

const KEY = 'big-five-v1';
const KEEP_DAYS = 30;

export function loadProgress(): SavedProgress | null {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) || 'null') as SavedProgress | null;
    const ok =
      p?.v === 1 &&
      Array.isArray(p.answers) &&
      p.answers.length === 300 &&
      p.answers.every((a) => Number.isInteger(a) && a >= 0 && a <= 5) &&
      Array.isArray(p.times) &&
      p.times.length === 300 &&
      (p.form === 'short' || p.form === 'full') &&
      Date.now() - p.savedAt < KEEP_DAYS * 86_400_000;
    if (!ok) {
      if (p) clearProgress();
      return null;
    }
    return p;
  } catch {
    return null;
  }
}

export function saveProgress(p: Omit<SavedProgress, 'v' | 'savedAt'>): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...p, v: 1, savedAt: Date.now() }));
    return true;
  } catch {
    return false;
  }
}

export function clearProgress() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* сховище недоступне: стирати нічого */
  }
}
