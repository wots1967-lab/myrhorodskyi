// Перевірка якості відповідей: чи можна спиратися на результат.
//
// Межі взято не зі стелі, а зі 145 388 повних анкет тієї самої методики (дані Дж. Джонсона, osf.io/tbmh5):
// «варто уточнити» — так відповідають менш як 5 % уважних людей, «ненадійно» — менш як 1 %.
// Перевірка на випадкових відповідях: суперечливість ловить 98–100 % таких анкет.
// Темп: у середньому менш як 2 секунди на твердження — ознака неуважності (Huang et al., 2012).
import { bigFiveItems, FORM_LENGTH } from '@/data/bigFive/items';
import { itemScore, type Form } from './scoring';

export type Status = 'ok' | 'warn' | 'bad';

export interface Check {
  id: 'consistency' | 'run' | 'pace' | 'agreement' | 'middle' | 'extreme';
  label: string;
  value: string;
  /** Звичний діапазон словами. */
  usual: string;
  status: Status;
  /** Що це означає, якщо щось не так. */
  note: string;
}

export interface Quality {
  status: Status;
  checks: Check[];
  /** Пари схожих тверджень, відповіді на які розходяться (індекси від 0). */
  contradictions: [number, number][];
}

// Пари тверджень, на які люди зазвичай відповідають однаково (кореляція 0,52–0,85). Номери від 0.
const PAIRS_FIRST: [number, number][] = [
  [53, 83], [10, 70], [5, 65], [29, 119], [14, 104], [3, 93], [11, 71], [40, 100], [16, 46], [86, 116],
  [52, 112], [69, 99], [35, 95], [59, 89], [6, 96], [62, 92], [1, 31], [25, 90], [8, 68], [33, 63],
];
const PAIRS_SECOND: [number, number][] = [
  [134, 158], [130, 280], [129, 189], [174, 204], [123, 153], [175, 252], [171, 246], [212, 272], [185, 215], [143, 293],
  [234, 264], [191, 251], [151, 241], [140, 230], [216, 276], [125, 160], [182, 242], [249, 279], [245, 295], [133, 181],
];

const LIMITS = {
  short: { consistency: [1.0, 1.2], run: [9, 13], agreement: [-0.27, 0.48], middle: 46, extreme: 71 },
  full: { consistency: [0.98, 1.15], run: [11, 15], agreement: [-0.23, 0.44], middle: 45, extreme: 71 },
} as const;
const PART_LIMITS = { first: [1.0, 1.2], second: [1.1, 1.35] } as const;

const num = (v: number, digits = 1) => v.toFixed(digits).replace('.', ',').replace('-', '−');

const gap = (answers: number[], [a, b]: [number, number]) =>
  Math.abs(itemScore(a, answers[a]) - itemScore(b, answers[b]));

const meanGap = (answers: number[], pairs: [number, number][]) =>
  pairs.reduce((s, p) => s + gap(answers, p), 0) / pairs.length;

/** Найдовша серія однакових відповідей поспіль. */
export function longestRun(answers: number[]): number {
  let best = 1;
  let cur = 1;
  for (let i = 1; i < answers.length; i++) {
    cur = answers[i] === answers[i - 1] ? cur + 1 : 1;
    if (cur > best) best = cur;
  }
  return best;
}

/** Схильність погоджуватися з будь-чим: зсув відповідей на шкалах, де є і прямі, і обернені твердження. */
export function agreementBias(answers: number[], count: number): number {
  const by: Record<string, { p: number[]; m: number[] }> = {};
  for (let i = 0; i < count; i++) {
    const it = bigFiveItems[i];
    const row = (by[it.f] ??= { p: [], m: [] });
    (it.r ? row.m : row.p).push(answers[i]);
  }
  const avg = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
  const both = Object.values(by).filter((r) => r.p.length && r.m.length);
  return both.reduce((s, r) => s + (avg(r.p) + avg(r.m)) / 2 - 3, 0) / both.length;
}

/** secondsPerItem — медіана часу на твердження; undefined, якщо час невідомий. */
export function checkQuality(all: number[], form: Form, secondsPerItem?: number): Quality {
  const count = FORM_LENGTH[form];
  const answers = all.slice(0, count);
  const lim = LIMITS[form];
  const pairs = form === 'full' ? [...PAIRS_FIRST, ...PAIRS_SECOND] : PAIRS_FIRST;

  const cons = meanGap(answers, pairs);
  let consStatus: Status = cons > lim.consistency[1] ? 'bad' : cons > lim.consistency[0] ? 'warn' : 'ok';
  let consNote = 'На схожі твердження відповіді розходяться частіше, ніж зазвичай. Причиною буває неуважність, втома або суперечливе ставлення до себе.';
  if (form === 'full') {
    // одна половина анкети може бути заповнена уважно, а інша — ні
    const first = meanGap(answers, PAIRS_FIRST);
    const second = meanGap(answers, PAIRS_SECOND);
    if (second > PART_LIMITS.second[1] && first <= PART_LIMITS.first[0]) {
      consStatus = consStatus === 'bad' ? 'bad' : 'warn';
      consNote = 'Після 120-го твердження відповіді стали суперечливішими: схоже на втому.';
    }
  }

  const run = longestRun(answers);
  const agree = agreementBias(answers, count);
  const middle = (answers.filter((a) => a === 3).length / count) * 100;
  const extreme = (answers.filter((a) => a === 1 || a === 5).length / count) * 100;

  const checks: Check[] = [
    {
      id: 'consistency',
      label: 'Узгодженість схожих відповідей',
      value: `розбіжність ${num(cons, 2)} бала`,
      usual: `до ${num(lim.consistency[0], 1)}`,
      status: consStatus,
      note: consNote,
    },
    {
      id: 'run',
      label: 'Найдовша серія однакових відповідей',
      value: `${run} поспіль`,
      usual: `до ${lim.run[0]}`,
      status: run > lim.run[1] ? 'bad' : run > lim.run[0] ? 'warn' : 'ok',
      note: 'Довга серія однакових відповідей часто означає, що твердження не читали.',
    },
  ];
  if (secondsPerItem !== undefined) {
    checks.push({
      id: 'pace',
      label: 'Темп',
      value: `${num(secondsPerItem)} с на твердження`,
      usual: 'від 2 с',
      status: secondsPerItem < 1.2 ? 'bad' : secondsPerItem < 2 ? 'warn' : 'ok',
      note: 'За такий час твердження важко прочитати й приміряти до себе.',
    });
  }
  checks.push(
    {
      id: 'agreement',
      label: 'Схильність погоджуватися',
      value: `${agree > 0 ? '+' : ''}${num(agree, 2)}`,
      usual: `від ${num(lim.agreement[0], 2)} до +${num(lim.agreement[1], 2)}`,
      status: agree < lim.agreement[0] || agree > lim.agreement[1] ? 'warn' : 'ok',
      note:
        agree > 0
          ? 'Людина погоджується частіше, ніж зазвичай, навіть із протилежними твердженнями.'
          : 'Людина заперечує частіше, ніж зазвичай, навіть протилежні твердження.',
    },
    {
      id: 'middle',
      label: 'Відповіді «І так, і ні»',
      value: `${Math.round(middle)} %`,
      usual: `до ${lim.middle} %`,
      status: middle > lim.middle ? 'warn' : 'ok',
      note: 'Багато відповідей посередині згладжують профіль: справжні відмінності можуть бути більшими.',
    },
    {
      id: 'extreme',
      label: 'Крайні відповіді (1 і 5)',
      value: `${Math.round(extreme)} %`,
      usual: `до ${lim.extreme} %`,
      status: extreme > lim.extreme ? 'warn' : 'ok',
      note: 'Багато крайніх відповідей загострюють профіль: бали можуть бути далі від середнього, ніж насправді.',
    },
  );

  const status: Status = checks.some((c) => c.status === 'bad') ? 'bad' : checks.some((c) => c.status === 'warn') ? 'warn' : 'ok';
  return { status, checks, contradictions: pairs.filter((p) => gap(answers, p) >= 3) };
}

export const QUALITY_TITLE: Record<Status, string> = {
  ok: 'Відповіді узгоджені, на результат можна спиратися',
  warn: 'Є що уточнити: тлумачте результат обережно',
  bad: 'Результат ненадійний: краще пройти тест ще раз',
};
