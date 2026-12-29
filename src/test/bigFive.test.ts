import { describe, expect, it } from 'vitest';
import { ANSWERS, bigFiveItems, FORM_LENGTH } from '@/data/bigFive/items';
import { DOMAIN_ORDER, domainTexts, facetTexts, FACETS_OF, type FacetKey, type ScaleKey } from '@/data/bigFive/scales';
import normsJson from '@/data/bigFive/norms.json';
import {
  allFacets,
  levelOf,
  metaFactors,
  normGroupIndex,
  scatter,
  scoreBigFive,
  standout,
  type Form,
  type Norms,
  type Sex,
} from '@/lib/bigFive/scoring';
import { agreementBias, checkQuality, longestRun } from '@/lib/bigFive/quality';
import { decodeResult, encodeResult, type BigFiveResultData } from '@/lib/bigFive/share';
import reference from './fixtures/bigFiveReference.json';

const norms = normsJson as unknown as Norms;
const forms: Form[] = ['short', 'full'];

// Еталон (fixtures/bigFiveReference.json): англійський оригінал із ключами та 48 справжніх анкет
// з відкритих даних автора методики, пораховані окремою програмою на Python.
describe('твердження', () => {
  it('збігаються з оригіналом за порядком, шкалою та ключем', () => {
    expect(bigFiveItems).toHaveLength(300);
    bigFiveItems.forEach((it, i) => {
      expect([i, it.f, Boolean(it.r)]).toEqual([i, reference.original[i].f, reference.original[i].r]);
    });
  });

  it('по 4 на грань у короткій формі та по 10 у повній', () => {
    for (const form of forms) {
      const n: Record<string, number> = {};
      bigFiveItems.slice(0, FORM_LENGTH[form]).forEach((it) => (n[it.f] = (n[it.f] ?? 0) + 1));
      expect(Object.keys(n)).toHaveLength(30);
      expect(new Set(Object.values(n))).toEqual(new Set([form === 'short' ? 4 : 10]));
    }
  });

  it('не повторюються, без прямих апострофів і без вказівки на стать', () => {
    const texts = bigFiveItems.map((i) => i.t);
    expect(new Set(texts).size).toBe(300);
    for (const t of texts) {
      expect(t).not.toMatch(/['"]|\/|\((?:а|ла|на)\)|[.!]$/);
      expect(t).not.toMatch(/(?:^|\s)(?:готовий|готова|здатний|здатна|задоволений|задоволена|впевнений|впевнена)(?:\s|$)/i);
    }
  });
});

describe('тексти шкал', () => {
  it('є для всіх 5 рис і 30 граней', () => {
    expect(DOMAIN_ORDER).toHaveLength(5);
    expect(allFacets).toHaveLength(30);
    for (const d of DOMAIN_ORDER) for (const k of ['name', 'about', 'low', 'mid', 'high'] as const) expect(domainTexts[d][k].length).toBeGreaterThan(5);
    for (const f of allFacets)
      for (const k of ['name', 'about', 'low', 'mid', 'high', 'askLow', 'askHigh'] as const) expect(facetTexts[f][k].length).toBeGreaterThan(2);
    for (const f of allFacets) expect(facetTexts[f].askLow + facetTexts[f].askHigh).toMatch(/\?.*\?$/);
  });
});

describe('підрахунок', () => {
  it.each(reference.cases.map((c, i) => [i, c] as const))('анкета %i збігається з еталоном в обох формах', (_i, c) => {
    const answers = [...c.answers].map(Number);
    for (const form of forms) {
      const r = scoreBigFive(answers, form, c.sex as Sex, c.age, norms);
      reference.scales.forEach((k, i) => {
        const s = r.scales[k as ScaleKey];
        expect(s.raw).toBe(c[form].raw[i]);
        // середні й відхилення в таблиці округлено до сотих
        expect(Math.abs(s.t - c[form].t[i])).toBeLessThan(0.1);
        expect(Math.abs(s.pct - Math.min(99, Math.max(1, c[form].pct[i])))).toBeLessThanOrEqual(1.1);
        expect(s.lo).toBeLessThan(s.t);
        expect(s.hi).toBeGreaterThan(s.t);
      });
    }
  });

  it('сума граней дорівнює балу риси', () => {
    const answers = [...reference.cases[0].answers].map(Number);
    for (const form of forms) {
      const r = scoreBigFive(answers, form, 'f', 30, norms);
      for (const d of DOMAIN_ORDER) expect(FACETS_OF(d).reduce((s, f) => s + r.scales[f].raw, 0)).toBe(r.scales[d].raw);
    }
  });

  it('крайні відповіді в напрямку риси дають найвищий бал, у протилежному — найнижчий', () => {
    const top = bigFiveItems.map((i) => (i.r ? 1 : 5));
    const bottom = top.map((a) => 6 - a);
    for (const form of forms) {
      const hi = scoreBigFive(top, form, 'm', 45, norms);
      const lo = scoreBigFive(bottom, form, 'm', 45, norms);
      for (const k of reference.scales as ScaleKey[]) {
        expect([hi.scales[k].raw, lo.scales[k].raw]).toEqual([hi.scales[k].max, lo.scales[k].min]);
        expect(hi.scales[k].t).toBeGreaterThan(50);
        expect(lo.scales[k].t).toBeLessThan(50);
        expect(hi.scales[k].pct).toBeGreaterThan(lo.scales[k].pct);
      }
    }
  });

  it('процентиль ніколи не зменшується, коли сирий бал зростає', () => {
    const base: number[] = bigFiveItems.map((i) => (i.r ? 5 : 1));
    for (const form of forms)
      for (const sex of ['f', 'm', 'x'] as Sex[])
        for (const age of [16, 19, 24, 28, 35, 45, 55, 70]) {
          const a = [...base];
          let prev = scoreBigFive(a, form, sex, age, norms);
          for (let step = 0; step < FORM_LENGTH[form]; step += 7) {
            for (let i = step; i < Math.min(step + 7, FORM_LENGTH[form]); i++) a[i] = 6 - a[i];
            const next = scoreBigFive(a, form, sex, age, norms);
            for (const k of reference.scales as ScaleKey[]) {
              expect(next.scales[k].pct).toBeGreaterThanOrEqual(prev.scales[k].pct);
              expect(next.scales[k].t).toBeGreaterThanOrEqual(prev.scales[k].t);
            }
            prev = next;
          }
        }
  });

  it('без зазначеної статі бал лежить між чоловічою та жіночою нормою', () => {
    const answers = [...reference.cases[20].answers].map(Number);
    const [f, m, x] = (['f', 'm', 'x'] as Sex[]).map((s) => scoreBigFive(answers, 'full', s, 30, norms));
    for (const k of reference.scales as ScaleKey[]) {
      const [a, b] = [f.scales[k].pct, m.scales[k].pct].sort((p, q) => p - q);
      expect(x.scales[k].pct).toBeGreaterThanOrEqual(a - 1);
      expect(x.scales[k].pct).toBeLessThanOrEqual(b + 1);
    }
    expect(x.group.n).toBe(f.group.n + m.group.n);
  });

  it('межі рівнів і вікових груп', () => {
    expect([34.4, 34.5, 44.4, 44.5, 55.4, 55.5, 65.4, 65.5].map(levelOf)).toEqual([
      'very-low', 'low', 'low', 'mid', 'mid', 'high', 'high', 'very-high',
    ]);
    expect([16, 17, 18, 20, 21, 25, 26, 30, 31, 40, 41, 50, 51, 60, 61, 99].map((a) => normGroupIndex(norms, a))).toEqual([
      0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7,
    ]);
  });

  it('відмовляється рахувати неповну анкету', () => {
    const answers = [...reference.cases[0].answers].map(Number);
    answers[50] = 0;
    expect(() => scoreBigFive(answers, 'short', 'f', 30, norms)).toThrow(/51/);
  });

  it('виразні грані та розкид усередині рис', () => {
    const r = scoreBigFive([...reference.cases[5].answers].map(Number), 'full', 'm', 25, norms);
    const top = standout(r);
    expect(top.length).toBeLessThanOrEqual(6);
    for (const s of top) expect([s.level, s.key]).not.toEqual(expect.arrayContaining(['mid']));
    const all = [...standout(r, 30), ...scatter(r).map((x) => x.facet)].map((s) => s.key);
    expect(all).not.toContain('O6');
    for (let i = 1; i < top.length; i++) expect(Math.abs(top[i - 1].t - 50)).toBeGreaterThanOrEqual(Math.abs(top[i].t - 50));
    for (const x of scatter(r)) expect(Math.abs(x.diff)).toBeGreaterThanOrEqual(10);
    const meta = metaFactors(r);
    expect(Number.isFinite(meta.stability + meta.plasticity)).toBe(true);
  });
});

describe('якість відповідей', () => {
  const real = reference.cases.map((c) => [...c.answers].map(Number));

  it('справжні анкети здебільшого проходять без зауважень', () => {
    for (const form of forms) {
      const bad = real.filter((a) => checkQuality(a, form, 4).status === 'bad').length;
      expect(bad).toBeLessThanOrEqual(3);
    }
  });

  it('випадкові відповіді позначаються', () => {
    let seed = 1;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (const form of forms) {
      let caught = 0;
      for (let n = 0; n < 200; n++) {
        const a = Array.from({ length: 300 }, () => 1 + Math.floor(rnd() * 5));
        if (checkQuality(a, form, 4).checks[0].status !== 'ok') caught++;
      }
      expect(caught).toBeGreaterThan(190);
    }
  });

  it('однакові відповіді та надто швидкий темп позначаються', () => {
    for (let v = 1; v <= 5; v++) expect(checkQuality(new Array(300).fill(v), 'short', 4).status).toBe('bad');
    expect(checkQuality(real[0], 'short', 0.8).status).toBe('bad');
    expect(checkQuality(real[0], 'short').checks.some((c) => c.id === 'pace')).toBe(false);
  });

  it('серії та схильність погоджуватися', () => {
    expect(longestRun([1, 1, 2, 2, 2, 3])).toBe(3);
    expect(agreementBias(new Array(300).fill(5), 300)).toBe(2);
    expect(agreementBias(new Array(300).fill(1), 300)).toBe(-2);
    expect(agreementBias(new Array(300).fill(3), 120)).toBe(0);
  });

  it('пари для перевірки справді про схоже: одна шкала або сусідні', () => {
    const q = checkQuality(
      bigFiveItems.map((_, i) => (i % 2 ? 1 : 5)),
      'full',
    );
    for (const [a, b] of q.contradictions) expect(a).toBeLessThan(b);
  });
});

describe('посилання на результат', () => {
  const make = (over: Partial<BigFiveResultData> = {}): BigFiveResultData => ({
    form: 'full',
    sex: 'f',
    age: 34,
    name: 'Олена',
    answers: [...reference.cases[7].answers].map(Number),
    finishedAt: Date.UTC(2026, 11, 29, 12),
    pace: 4.3,
    seconds: 1380,
    ...over,
  });

  it('відновлює все без втрат', () => {
    for (const r of [make(), make({ form: 'short', sex: 'x', age: 99, name: '', answers: make().answers.slice(0, 120) }), make({ name: 'Їжак Ґеорґій-Ян О’Ніл 😊', pace: undefined, seconds: undefined })]) {
      const back = decodeResult(encodeResult(r));
      expect(back).toEqual(r);
    }
    expect(encodeResult(make()).length).toBeLessThan(200);
    expect(encodeResult(make())).toMatch(/^[\w.-]+$/);
  });

  it('пошкоджений код не відкривається', () => {
    const code = encodeResult(make());
    expect(decodeResult(code.slice(0, -5))).toBeNull();
    expect(decodeResult(code.replace(/^1/, '2'))).toBeNull();
    expect(decodeResult(code.slice(0, 40) + (code[40] === 'A' ? 'B' : 'A') + code.slice(41))).toBeNull();
    for (const x of ['', '.', 'abc', '1.f.f.y', '1.f.f.y.a.b.c.d.e.f', '<script>']) expect(decodeResult(x)).toBeNull();
  });
});

describe('узгодженість із сайтом', () => {
  it('п’ять варіантів відповіді', () => expect(ANSWERS).toHaveLength(5));
  it('кожна грань належить своїй рисі', () => {
    for (const d of DOMAIN_ORDER) for (const f of FACETS_OF(d)) expect((f as FacetKey)[0]).toBe(d);
  });
});
