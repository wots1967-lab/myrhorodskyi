// Підрахунок результату тесту «Велика п’ятірка» (IPIP-NEO, 120 або 300 тверджень).
//
// 1. Сирий бал шкали — сума відповідей 1–5; для обернених тверджень береться 6 − відповідь.
// 2. T-бал = 50 + 10 · (сирий − середнє) / стандартне відхилення у групі тієї самої статі й віку.
// 3. Процентиль — частка людей цієї групи з нижчим балом (плюс половина тих, у кого він такий самий).
//    Береться зі справжнього розподілу, а не з формули кривої Гауса: кілька шкал помітно скошені.
// 4. Межі: 95 % довірчий інтервал T-бала, ±1,96 · 10 · √(1 − α), де α — надійність шкали.
//
// Норми пораховано з відкритих даних автора методики Дж. Джонсона (osf.io/tbmh5):
// 286 466 анкет людей від 16 років. Див. scripts/big-five/README.md.
import { bigFiveItems, FORM_LENGTH } from '@/data/bigFive/items';
import {
  DOMAIN_ORDER,
  FACETS_OF,
  type DomainKey,
  type FacetKey,
  type ScaleKey,
} from '@/data/bigFive/scales';

export type Form = keyof typeof FORM_LENGTH;
/** f — жінка, m — чоловік, x — не вказано (порівняння з усіма разом). */
export type Sex = 'f' | 'm' | 'x';

interface NormGroup {
  m: number[];
  s: number[];
  p: string;
}
interface FormNorms {
  alpha: number[];
  m: NormGroup[];
  f: NormGroup[];
}
export interface Norms {
  groups: number[][];
  n: { m: number[]; f: number[] };
  scales: string[];
  short: FormNorms;
  full: FormNorms;
}

export type Level = 'very-low' | 'low' | 'mid' | 'high' | 'very-high';
export const LEVEL_NAME: Record<Level, string> = {
  'very-low': 'дуже низький',
  low: 'низький',
  mid: 'середній',
  high: 'високий',
  'very-high': 'дуже високий',
};

export interface ScaleScore {
  key: ScaleKey;
  raw: number;
  min: number;
  max: number;
  /** T-бал: 50 — середнє, 10 — стандартне відхилення. */
  t: number;
  /** Процентиль, 1–99. */
  pct: number;
  /** Межі T-бала з імовірністю 95 %. */
  lo: number;
  hi: number;
  level: Level;
}

export interface BigFiveScores {
  form: Form;
  sex: Sex;
  age: number;
  /** Вікова група норм і скільки в ній людей. */
  group: { from: number; to: number; n: number };
  scales: Record<ScaleKey, ScaleScore>;
}

export const MIN_AGE = 16;
export const MAX_AGE = 99;
export const validAge = (age: string) => /^\d{2}$/.test(age) && Number(age) >= MIN_AGE && Number(age) <= MAX_AGE;

/** Бал за твердження з урахуванням обернених. */
export const itemScore = (index: number, answer: number) => (bigFiveItems[index].r ? 6 - answer : answer);

/** Рівень за T-балом: межі 35, 45, 55, 65, як у професійних опитувальниках цієї моделі. */
export function levelOf(t: number): Level {
  const r = Math.round(t);
  if (r < 35) return 'very-low';
  if (r < 45) return 'low';
  if (r <= 55) return 'mid';
  if (r <= 65) return 'high';
  return 'very-high';
}

const ABC = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';

const isDomain = (key: string) => key.length === 1;

/** Опис таблиці процентилів: мінімальний сирий бал, крок і довжина. */
function layout(form: Form, key: string) {
  const items = (form === 'short' ? 4 : 10) * (isDomain(key) ? 6 : 1);
  const step = isDomain(key) ? (form === 'short' ? 2 : 5) : 1;
  return { min: items, max: items * 5, step, length: (items * 4) / step + 1 };
}

const decoded = new WeakMap<NormGroup, number[][]>();

function tables(norms: Norms, form: Form, group: NormGroup): number[][] {
  let t = decoded.get(group);
  if (!t) {
    let at = 0;
    t = norms.scales.map((key) => {
      const { length } = layout(form, key);
      let sum = 0;
      const row = Array.from(group.p.slice(at, at + length), (c) => (sum += ABC.indexOf(c)));
      at += length;
      return row;
    });
    decoded.set(group, t);
  }
  return t;
}

function percentile(norms: Norms, form: Form, group: NormGroup, scale: number, raw: number): number {
  const { min, step } = layout(form, norms.scales[scale]);
  const row = tables(norms, form, group)[scale];
  const x = (raw - min) / step;
  const i = Math.min(Math.floor(x), row.length - 1);
  const next = row[Math.min(i + 1, row.length - 1)];
  return row[i] + (next - row[i]) * (x - i);
}

export function normGroupIndex(norms: Pick<Norms, 'groups'>, age: number): number {
  const i = norms.groups.findIndex(([from, to]) => age >= from && age <= to);
  return i === -1 ? (age < norms.groups[0][0] ? 0 : norms.groups.length - 1) : i;
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** answers — відповіді 1–5 у порядку показу (перші 120 для короткої форми, усі 300 для повної). */
export function scoreBigFive(answers: number[], form: Form, sex: Sex, age: number, norms: Norms): BigFiveScores {
  const count = FORM_LENGTH[form];
  const raw = {} as Record<string, number>;
  norms.scales.forEach((k) => (raw[k] = 0));
  for (let i = 0; i < count; i++) {
    const a = answers[i];
    if (!(a >= 1 && a <= 5)) throw new Error(`Немає відповіді на твердження ${i + 1}`);
    const f = bigFiveItems[i].f;
    const v = itemScore(i, a);
    raw[f] += v;
    raw[f[0]] += v;
  }

  const g = normGroupIndex(norms, age);
  const F = norms[form];
  const scales = {} as Record<ScaleKey, ScaleScore>;
  norms.scales.forEach((k, i) => {
    const { min, max } = layout(form, k);
    let mean: number;
    let sd: number;
    let pct: number;
    if (sex === 'x') {
      // стать не вказано: суміш обох груп порівну
      const [a, b] = [F.m[g], F.f[g]];
      mean = (a.m[i] + b.m[i]) / 2;
      sd = Math.sqrt((a.s[i] ** 2 + b.s[i] ** 2) / 2 + ((a.m[i] - b.m[i]) / 2) ** 2);
      pct = (percentile(norms, form, a, i, raw[k]) + percentile(norms, form, b, i, raw[k])) / 2;
    } else {
      const n = F[sex][g];
      mean = n.m[i];
      sd = n.s[i];
      pct = percentile(norms, form, n, i, raw[k]);
    }
    const t = 50 + (10 * (raw[k] - mean)) / sd;
    const half = 19.6 * Math.sqrt(1 - F.alpha[i]);
    scales[k as ScaleKey] = {
      key: k as ScaleKey,
      raw: raw[k],
      min,
      max,
      t,
      pct: clamp(Math.round(pct), 1, 99),
      lo: t - half,
      hi: t + half,
      level: levelOf(t),
    };
  });

  const [from, to] = norms.groups[g];
  const n = sex === 'x' ? norms.n.m[g] + norms.n.f[g] : norms.n[sex][g];
  return { form, sex, age, group: { from, to, n }, scales };
}

/** T-бал для показу. Далі за 20 і 80 точне число вже нічого не каже, тому показуємо лише межу. */
export const showT = (t: number) => {
  const r = Math.round(t);
  return r < 20 ? '<20' : r > 80 ? '>80' : String(r);
};

/** Текстовий варіант рівня для вибору опису. */
export const poleOf = (level: Level): 'low' | 'mid' | 'high' =>
  level === 'mid' ? 'mid' : level.endsWith('low') ? 'low' : 'high';

export const allFacets: FacetKey[] = DOMAIN_ORDER.flatMap(FACETS_OF);

/**
 * «Ліберальність поглядів» не виносимо в головні висновки: її твердження про вибори, злочинців і гімн
 * писали для США, і в Україні вони значать інше. Сам бал шкали показується, як і всі інші.
 */
const headlineFacets = allFacets.filter((k) => k !== 'O6');

/** Грані, що найдужче відрізняються від середнього (T ≤ 44 або T ≥ 56), від найвиразнішої. */
export function standout(scores: BigFiveScores, limit = 6): ScaleScore[] {
  return headlineFacets
    .map((k) => scores.scales[k])
    .filter((s) => s.level !== 'mid')
    .sort((a, b) => Math.abs(b.t - 50) - Math.abs(a.t - 50))
    .slice(0, limit);
}

/** Грані, що помітно розходяться зі своєю рисою: різниця щонайменше 10 T і більша за похибку. */
export function scatter(scores: BigFiveScores): { domain: DomainKey; facet: ScaleScore; diff: number }[] {
  return headlineFacets
    .map((k) => {
      const domain = k[0] as DomainKey;
      const dom = scores.scales[domain];
      const facet = scores.scales[k];
      const error = Math.hypot(facet.hi - facet.t, dom.hi - dom.t);
      return { domain, facet, diff: facet.t - dom.t, error };
    })
    .filter((x) => Math.abs(x.diff) >= 10 && Math.abs(x.diff) > x.error)
    .sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff))
    .map(({ domain, facet, diff }) => ({ domain, facet, diff }));
}

/**
 * Два узагальнені фактори, на які складаються п’ять рис (Digman, 1997; DeYoung, 2006):
 * стабільність — доброзичливість, сумлінність і низький нейротизм; пластичність — екстраверсія й відкритість.
 * Стандартне відхилення суми пораховано на тих самих даних, що й норми.
 */
const META_SD = { short: { stability: 7.33, plasticity: 7.64 }, full: { stability: 7.37, plasticity: 7.88 } };

export function metaFactors(scores: BigFiveScores) {
  const t = (k: DomainKey) => scores.scales[k].t;
  const sd = META_SD[scores.form];
  return {
    stability: 50 + (10 * ((100 - t('N') + t('A') + t('C')) / 3 - 50)) / sd.stability,
    plasticity: 50 + (10 * ((t('E') + t('O')) / 2 - 50)) / sd.plasticity,
  };
}
