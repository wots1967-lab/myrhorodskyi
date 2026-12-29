// PDF-звіт тесту «Велика п’ятірка»: профіль, усі 35 шкал, якість відповідей і кожне твердження з відповіддю.
//
// Звіт малюється як справжній текст, а не як знімок екрана: його можна шукати, копіювати й друкувати,
// він важить близько 100–200 КБ і однаково створюється на телефоні та комп’ютері.
import type { jsPDF } from 'jspdf';
import regularUrl from '@/assets/fonts/report-text-regular.ttf?url';
import semiboldUrl from '@/assets/fonts/report-text-semibold.ttf?url';
import titleUrl from '@/assets/fonts/report-title-bold.ttf?url';
import { ANSWERS, bigFiveItems, FORM_LENGTH } from '@/data/bigFive/items';
import { DOMAIN_ORDER, domainTexts, facetTexts, FACETS_OF, type FacetKey, type ScaleKey } from '@/data/bigFive/scales';
import {
  itemScore,
  LEVEL_NAME,
  metaFactors,
  poleOf,
  scatter,
  showT,
  standout,
  type BigFiveScores,
  type ScaleScore,
} from './scoring';
import { QUALITY_TITLE, type Quality, type Status } from './quality';
import type { BigFiveResultData } from './share';
import { dateName, durationName, formTitle, glue, normGroupName, SEX_NAME, thousands } from './text';

type RGB = [number, number, number];
const TEAL: RGB = [26, 91, 78];
const BROWN: RGB = [142, 84, 36];
const RED: RGB = [178, 42, 42];
const INK: RGB = [27, 50, 45];
const MUTED: RGB = [82, 107, 101];
const LINE: RGB = [209, 224, 221];
const BAND: RGB = [231, 238, 235];
const PALE: RGB = [247, 245, 240];
const WHITE: RGB = [255, 255, 255];

const PAGE = { w: 210, h: 297, x: 16, top: 18, bottom: 280 };
const W = PAGE.w - PAGE.x * 2;
const PT = 0.3528; // мм у пункті

let fonts: Promise<string[]> | null = null;

async function loadFonts(): Promise<string[]> {
  fonts ??= Promise.all(
    [regularUrl, semiboldUrl, titleUrl].map(async (url) => {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`Шрифт не завантажився: ${res.status}`);
      const bytes = new Uint8Array(await res.arrayBuffer());
      let s = '';
      for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
      return btoa(s);
    }),
  ).catch((e) => {
    fonts = null; // наступна спроба завантажить ще раз
    throw e;
  });
  return fonts;
}

/** Завчасно завантажує все потрібне, щоб кнопка PDF спрацювала навіть без зв’язку. */
export const preloadReport = () => Promise.all([import('jspdf'), loadFonts()]).then(() => undefined);

type Font = 'text' | 'bold' | 'title';
interface TextOptions {
  size?: number;
  font?: Font;
  color?: RGB;
  align?: 'left' | 'right' | 'center';
  width?: number;
  leading?: number;
}

/** Невелика обгортка над jsPDF: курсор, перенесення рядків і сторінок. */
class Sheet {
  y = PAGE.top;
  onPage: (() => void) | null = null;
  constructor(readonly doc: jsPDF) {}

  private set({ size = 9, font = 'text', color = INK }: TextOptions) {
    this.doc.setFont(font === 'title' ? 'BFTitle' : font === 'bold' ? 'BFBold' : 'BFText', 'normal');
    this.doc.setFontSize(size);
    this.doc.setTextColor(...color);
  }

  lines(text: string, o: TextOptions): string[] {
    this.set(o);
    return this.doc.splitTextToSize(glue(text, 2), o.width ?? W) as string[];
  }

  height(text: string, o: TextOptions): number {
    return this.lines(text, o).length * (o.size ?? 9) * PT * (o.leading ?? 1.42);
  }

  /** Один рядок у точці; y — базова лінія. */
  at(text: string, x: number, y: number, o: TextOptions = {}) {
    this.set(o);
    this.doc.text(text, x, y, { align: o.align ?? 'left' });
  }

  width(text: string, o: TextOptions = {}): number {
    this.set(o);
    return this.doc.getTextWidth(text);
  }

  /** Абзац у точці без зміни курсора; повертає висоту. */
  block(text: string, x: number, top: number, o: TextOptions = {}): number {
    const size = o.size ?? 9;
    const step = size * PT * (o.leading ?? 1.42);
    const rows = this.lines(text, o);
    rows.forEach((row, i) => this.at(row, x, top + size * PT * 0.95 + i * step, o));
    return rows.length * step;
  }

  /** Абзац від курсора з перенесенням сторінки. */
  para(text: string, o: TextOptions & { x?: number; after?: number } = {}) {
    this.need(this.height(text, o));
    this.y += this.block(text, o.x ?? PAGE.x, this.y, o) + (o.after ?? 2);
  }

  need(h: number) {
    if (this.y + h > PAGE.bottom) this.page();
  }

  page() {
    this.doc.addPage();
    this.y = PAGE.top + 4;
    this.onPage?.();
  }

  heading(text: string, after = 4, size = 15) {
    this.need(size * PT * 1.3 + after + 18);
    this.at(text, PAGE.x, this.y + size * PT * 0.9, { size, font: 'title', color: TEAL });
    this.y += size * PT * 1.25 + after;
  }

  rule(y = this.y, color: RGB = LINE) {
    this.doc.setDrawColor(...color);
    this.doc.setLineWidth(0.2);
    this.doc.line(PAGE.x, y, PAGE.x + W, y);
  }

  rect(x: number, y: number, w: number, h: number, color: RGB, r = 0) {
    this.doc.setFillColor(...color);
    if (r) this.doc.roundedRect(x, y, w, h, r, r, 'F');
    else this.doc.rect(x, y, w, h, 'F');
  }
}

// ---------- шкала T 20–80 із середнім діапазоном, межами й точкою

const T_MIN = 20;
const T_MAX = 80;
const place = (t: number, x: number, w: number) => x + ((Math.min(T_MAX, Math.max(T_MIN, t)) - T_MIN) / (T_MAX - T_MIN)) * w;

function track(s: Sheet, score: ScaleScore, x: number, y: number, w: number, h: number, dot = 1.35) {
  const d = s.doc;
  s.rect(place(45, x, w), y - h / 2, place(55, x, w) - place(45, x, w), h, BAND);
  d.setDrawColor(...LINE);
  d.setLineWidth(0.2);
  d.line(x, y, x + w, y);
  d.setDrawColor(...TEAL);
  d.setLineWidth(0.55);
  d.line(place(score.lo, x, w), y, place(score.hi, x, w), y);
  d.setFillColor(...TEAL);
  d.setDrawColor(...WHITE);
  d.setLineWidth(0.35);
  d.circle(place(score.t, x, w), y, dot, 'FD');
}

function axis(s: Sheet, x: number, y: number, w: number) {
  for (let t = T_MIN; t <= T_MAX; t += 10) s.at(String(t), place(t, x, w), y, { size: 6.5, color: MUTED, align: 'center' });
}

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const range = (sc: ScaleScore) => `${Math.round(Math.max(T_MIN, sc.lo))}–${Math.round(Math.min(T_MAX, sc.hi))}`;
const nameOf = (k: ScaleKey) => (k.length === 1 ? domainTexts[k as 'O'].name : facetTexts[k as FacetKey].name);
const STATUS_COLOR: Record<Status, RGB> = { ok: TEAL, warn: BROWN, bad: RED };

// ---------- сторінки

function cover(s: Sheet, data: BigFiveResultData, scores: BigFiveScores, quality: Quality) {
  s.at('Велика п’ятірка', PAGE.x, s.y + 7, { size: 25, font: 'title', color: TEAL });
  s.at('myrhorodskyi.com', PAGE.x + W, s.y + 3, { size: 8.5, color: MUTED, align: 'right' });
  s.at(`IPIP-NEO. ${formTitle(data.form)}`, PAGE.x, s.y + 14, { size: 10, color: MUTED });
  s.y += 21;

  const facts: [string, string][] = [
    ['Ім’я', data.name || 'не вказано'],
    ['Вік', String(data.age)],
    ['Стать', SEX_NAME[data.sex]],
    ['Дата', dateName(data.finishedAt)],
    ['Час відповідей', data.seconds ? durationName(data.seconds) : '—'],
  ];
  const widths = [66, 16, 29, 30, 37];
  s.rect(PAGE.x, s.y, W, 14.5, PALE, 1.5);
  let x = PAGE.x + 4;
  facts.forEach(([k, v], i) => {
    s.at(k, x, s.y + 5.4, { size: 7.5, color: MUTED });
    const w = widths[i] - 4;
    if (s.width(v, { size: 10.5, font: 'bold' }) <= w) s.at(v, x, s.y + 11, { size: 10.5, font: 'bold' });
    else s.lines(v, { size: 8, font: 'bold', width: w }).slice(0, 2).forEach((row, n) => s.at(row, x, s.y + 9 + n * 3.4, { size: 8, font: 'bold' }));
    x += widths[i];
  });
  s.y += 18.5;
  const { from, to, n } = scores.group;
  s.para(`Порівняння: ${normGroupName(data.sex, from, to)}, ${thousands(n)} анкет з відкритих міжнародних даних.`, {
    size: 8.5,
    color: MUTED,
    after: 3,
  });

  // якість відповідей одним рядком
  s.doc.setFillColor(...STATUS_COLOR[quality.status]);
  s.doc.circle(PAGE.x + 1.6, s.y + 2.3, 1.6, 'F');
  s.at(`${QUALITY_TITLE[quality.status]}.`, PAGE.x + 5.5, s.y + 3.6, { size: 9.5, font: 'bold', color: STATUS_COLOR[quality.status] });
  s.y += 6;
  const issues = quality.checks.filter((c) => c.status !== 'ok');
  for (const c of issues) s.para(`${c.label}: ${c.value} (звичайно ${c.usual}). ${c.note}`, { x: PAGE.x + 5.5, width: W - 5.5, size: 8.5, after: 1 });
  s.y += 5;

  // усі 35 шкал на одному графіку
  s.heading('Профіль', 1, 14);
  const cx = PAGE.x + 71;
  const cw = 60;
  const right = PAGE.x + W;
  s.at('T', PAGE.x + 66, s.y + 2.6, { size: 7, color: MUTED, align: 'right' });
  axis(s, cx, s.y + 2.6, cw);
  s.at('Процентиль', right - 27, s.y + 2.6, { size: 7, color: MUTED, align: 'right' });
  s.at('Рівень', right, s.y + 2.6, { size: 7, color: MUTED, align: 'right' });
  s.y += 4.2;
  const big = 6.4;
  const small = Math.min(4.8, (PAGE.bottom - s.y - big * 5) / 30);
  for (const d of DOMAIN_ORDER) {
    for (const k of [d, ...FACETS_OF(d)] as ScaleKey[]) {
      const main = k.length === 1;
      const h = main ? big : small;
      const sc = scores.scales[k];
      const mid = s.y + h / 2;
      if (main) s.rule(s.y);
      track(s, sc, cx, mid, cw, h, main ? 1.4 : 1);
      if (!main) s.at(k, PAGE.x + 1, mid + 1.1, { size: 6.5, color: MUTED });
      s.at(nameOf(k), PAGE.x + (main ? 0 : 7), mid + 1.1, { size: main ? 9.5 : 8.5, font: main ? 'bold' : 'text' });
      s.at(showT(sc.t), PAGE.x + 66, mid + 1.1, { size: main ? 9.5 : 8.5, font: 'bold', color: TEAL, align: 'right' });
      s.at(String(sc.pct), right - 27, mid + 1.1, { size: main ? 9 : 8, align: 'right' });
      s.at(LEVEL_NAME[sc.level], right, mid + 1.1, { size: main ? 8.5 : 7.5, color: sc.level === 'mid' ? MUTED : INK, align: 'right' });
      s.y += h;
    }
  }
  s.rule(s.y);
}

function summary(s: Sheet, scores: BigFiveScores) {
  s.page();
  // що вирізняє
  const top = standout(scores);
  s.heading('Що вирізняє профіль', 2);
  if (!top.length) {
    s.para('Усі 30 граней лежать у середньому діапазоні: профіль рівний, без виразних відхилень.', { size: 9 });
  }
  for (const sc of top) {
    const f = facetTexts[sc.key as FacetKey];
    const text = f[poleOf(sc.level)];
    const h = Math.max(10, s.height(text, { size: 8.5, width: W - 66 }) + 3);
    s.need(h);
    s.at(f.name, PAGE.x, s.y + 3.6, { size: 9.5, font: 'bold' });
    s.at(`T ${showT(sc.t)} · ${LEVEL_NAME[sc.level]}`, PAGE.x, s.y + 7.4, { size: 8, color: MUTED });
    s.block(text, PAGE.x + 66, s.y + 0.6, { size: 8.5, width: W - 66 });
    s.y += h;
  }
  s.y += 4;

  s.heading('Як читати', 1.5, 12);
  s.para(
    'T-бал: 50 — середнє в людей тієї самої статі й віку, 45–55 — середній діапазон (на графіку світла смуга). Процентиль 79 означає, що бал вищий, ніж у 79 % цих людей. Лінія навколо точки показує межі, у яких з імовірністю 95 % лежить справжній бал: якщо вона заходить у світлу смугу, відхилення невпевнене. Високий бал не кращий за низький, кожен полюс має свою силу й свою ціну.',
    { size: 8.5, color: MUTED },
  );
}

function domains(s: Sheet, scores: BigFiveScores) {
  const cx = PAGE.x + 118;
  const cw = W - 118;
  const note = { size: 8.5, width: W - 9 };
  for (const d of DOMAIN_ORDER) {
    const text = domainTexts[d];
    const sc = scores.scales[d];
    const main = text[poleOf(sc.level)];
    const rows = FACETS_OF(d).map((k) => {
      const v = scores.scales[k];
      const body = `${cap(LEVEL_NAME[v.level])} рівень. ${facetTexts[k][poleOf(v.level)]}`;
      return { k, v, body, h: 7.2 + s.height(body, note) + 1.5 };
    });
    // риса з усіма шістьма гранями лишається на одній сторінці
    s.need(5 + 8.5 + s.height(text.about, { size: 8.5 }) + 1.5 + s.height(main, { size: 9.5 }) + 3 + 4.2 + rows.reduce((a, r) => a + r.h, 0));
    if (s.y > PAGE.top + 5) s.y += 5;
    s.at(text.name, PAGE.x, s.y + 5, { size: 16, font: 'title', color: TEAL });
    s.at(`T ${showT(sc.t)} · процентиль ${sc.pct} · ${LEVEL_NAME[sc.level]}`, PAGE.x + W, s.y + 5, { size: 10, font: 'bold', align: 'right' });
    s.y += 8.5;
    s.para(text.about, { size: 8.5, color: MUTED, after: 1.5 });
    s.para(main, { size: 9.5, after: 3 });

    s.at('Грань', PAGE.x, s.y + 2.6, { size: 7, color: MUTED });
    s.at('Сирий бал', PAGE.x + 74, s.y + 2.6, { size: 7, color: MUTED, align: 'right' });
    s.at('T', PAGE.x + 82, s.y + 2.6, { size: 7, color: MUTED, align: 'right' });
    s.at('Межі', PAGE.x + 98, s.y + 2.6, { size: 7, color: MUTED, align: 'right' });
    s.at('Процентиль', PAGE.x + 114, s.y + 2.6, { size: 7, color: MUTED, align: 'right' });
    axis(s, cx, s.y + 2.6, cw);
    s.y += 4.2;
    for (const { k, v, body, h } of rows) {
      s.rule(s.y);
      const base = s.y + 4.9;
      s.at(k, PAGE.x, base, { size: 7.5, color: MUTED });
      s.at(facetTexts[k].name, PAGE.x + 9, base, { size: 9.5, font: 'bold' });
      s.at(`${v.raw} з ${v.max}`, PAGE.x + 74, base, { size: 8.5, color: MUTED, align: 'right' });
      s.at(showT(v.t), PAGE.x + 82, base, { size: 10, font: 'bold', color: TEAL, align: 'right' });
      s.at(range(v), PAGE.x + 98, base, { size: 8.5, color: MUTED, align: 'right' });
      s.at(String(v.pct), PAGE.x + 114, base, { size: 8.5, align: 'right' });
      track(s, v, cx, s.y + 3.8, cw, 6.2);
      s.block(body, PAGE.x + 9, s.y + 7, note);
      s.y += h;
    }
    s.rule(s.y);
    s.y += 3;
  }
}

function professional(s: Sheet, data: BigFiveResultData, scores: BigFiveScores, quality: Quality) {
  // продовжуємо на тій самій сторінці, якщо вільна щонайменше половина
  if (s.y > 150) s.page();
  else s.y += 8;
  s.heading('Для роботи з фахівцем', 3, 16);

  s.heading('Якість відповідей', 1.5, 12);
  for (const c of quality.checks) {
    s.need(6);
    s.doc.setFillColor(...STATUS_COLOR[c.status]);
    s.doc.circle(PAGE.x + 1.1, s.y + 2.6, 1, 'F');
    s.at(c.label, PAGE.x + 5, s.y + 3.6, { size: 9 });
    s.at(c.value, PAGE.x + 118, s.y + 3.6, { size: 9, font: 'bold', align: 'right' });
    s.at(`звичайно ${c.usual}`, PAGE.x + W, s.y + 3.6, { size: 8.5, color: MUTED, align: 'right' });
    s.y += 5.6;
  }
  s.y += 1;
  const answered = FORM_LENGTH[data.form];
  s.para(`Відповіді є на всі ${answered} тверджень. Звичні межі пораховано за 145 тисячами повних анкет: у них вкладаються щонайменше 95 % людей.`, {
    size: 8.5,
    color: MUTED,
    after: 5,
  });

  if (quality.contradictions.length) {
    s.heading('Відповіді, які варто уточнити', 1.5, 12);
    s.para('Схожі за змістом твердження отримали далекі відповіді. Це буває з різних причин, від неуважності до справжньої суперечності.', { size: 8.5, color: MUTED });
    for (const [a, b] of quality.contradictions) {
      for (const i of [a, b]) {
        const line = `№ ${i + 1}. ${bigFiveItems[i].t}`;
        const h = s.height(line, { size: 9, width: W - 52 });
        s.need(h + 1);
        s.block(line, PAGE.x + (i === b ? 5 : 0), s.y, { size: 9, width: W - 52 });
        s.at(`${data.answers[i]} · ${ANSWERS[data.answers[i] - 1]}`, PAGE.x + W, s.y + 3, { size: 9, font: 'bold', align: 'right' });
        s.y += h + 0.4;
      }
      s.y += 1.8;
    }
    s.y += 3;
  }

  const spread = scatter(scores);
  if (spread.length) {
    s.heading('Грані, що розходяться зі своєю рисою', 1.5, 12);
    s.para('Загальний бал риси тут приховує важливе: дивіться на грані окремо.', { size: 8.5, color: MUTED });
    for (const x of spread.slice(0, 8)) {
      s.need(5.4);
      s.at(`${facetTexts[x.facet.key as FacetKey].name} — ${LEVEL_NAME[x.facet.level]}, T ${showT(x.facet.t)}`, PAGE.x, s.y + 3.4, { size: 9 });
      s.at(`${domainTexts[x.domain].name}: T ${showT(scores.scales[x.domain].t)}`, PAGE.x + W, s.y + 3.4, { size: 9, color: MUTED, align: 'right' });
      s.y += 5.2;
    }
    s.y += 4;
  }

  const meta = metaFactors(scores);
  s.heading('Два узагальнені фактори', 1.5, 12);
  s.para(
    `Стабільність (доброзичливість, сумлінність, низький нейротизм): T ${showT(meta.stability)}. Пластичність (екстраверсія, відкритість): T ${showT(meta.plasticity)}. Перша описує, наскільки людина тримає рівновагу й домовленості, друга — наскільки шукає нового й іде назовні (Digman, 1997; DeYoung, 2006).`,
    { size: 9, after: 5 },
  );

  const top = standout(scores);
  if (top.length) {
    s.heading('Питання, з яких можна почати розмову', 1.5, 12);
    for (const sc of top) {
      const f = facetTexts[sc.key as FacetKey];
      const q = poleOf(sc.level) === 'high' ? f.askHigh : f.askLow;
      const h = s.height(q, { size: 9.5, width: W - 60 }) + 2;
      s.need(h);
      s.at(f.name, PAGE.x, s.y + 3.2, { size: 8.5, color: MUTED });
      s.block(q, PAGE.x + 60, s.y, { size: 9.5, width: W - 60 });
      s.y += h;
    }
  }
}

const DOT_X = PAGE.x + 112;

function answers(s: Sheet, data: BigFiveResultData, scores: BigFiveScores) {
  s.page();
  s.heading('Усі відповіді', 2, 16);
  s.para(
    'Твердження згруповано за шкалами. № — місце в тесті. Бал — внесок у шкалу: для обернених тверджень (позначка «об.») це 6 мінус відповідь.',
    { size: 8.5, color: MUTED, after: 3 },
  );
  const head = () => {
    s.at('№', PAGE.x + 6, s.y + 2.6, { size: 7, color: MUTED, align: 'right' });
    s.at('Твердження', PAGE.x + 9, s.y + 2.6, { size: 7, color: MUTED });
    for (let v = 1; v <= 5; v++) s.at(String(v), DOT_X + (v - 1) * 4.6, s.y + 2.6, { size: 7, color: MUTED, align: 'center' });
    s.at('Відповідь', DOT_X + 23, s.y + 2.6, { size: 7, color: MUTED });
    s.at('Бал', PAGE.x + W, s.y + 2.6, { size: 7, color: MUTED, align: 'right' });
    s.y += 4;
  };
  s.onPage = head;
  head();
  const count = FORM_LENGTH[data.form];
  for (const d of DOMAIN_ORDER) {
    for (const k of FACETS_OF(d)) {
      const v = scores.scales[k];
      const bar = (more: boolean) => {
        s.rect(PAGE.x, s.y, W, 5.6, PALE);
        s.at(`${k}  ${facetTexts[k].name}${more ? ' (далі)' : ''}`, PAGE.x + 1.5, s.y + 3.9, { size: 8.5, font: 'bold', color: TEAL });
        s.at(`${domainTexts[d].name} · ${v.raw} з ${v.max} · T ${showT(v.t)} · ${LEVEL_NAME[v.level]}`, PAGE.x + W - 1.5, s.y + 3.9, {
          size: 7.5,
          color: MUTED,
          align: 'right',
        });
        s.y += 6.4;
      };
      s.need(22);
      bar(false);
      for (let i = 0; i < count; i++) {
        const it = bigFiveItems[i];
        if (it.f !== k) continue;
        const a = data.answers[i];
        const o = { size: 8.5, width: DOT_X - PAGE.x - 14, leading: 1.25 };
        const h = Math.max(4.7, s.height(it.t, o) + 1);
        if (s.y + h > PAGE.bottom) {
          s.page();
          bar(true);
        }
        const base = s.y + 3.1;
        s.at(String(i + 1), PAGE.x + 6, base, { size: 7.5, color: MUTED, align: 'right' });
        s.block(it.t, PAGE.x + 9, s.y + 0.25, o);
        for (let c = 1; c <= 5; c++) {
          const x = DOT_X + (c - 1) * 4.6;
          s.doc.setDrawColor(...(c === a ? TEAL : LINE));
          s.doc.setLineWidth(0.25);
          if (c === a) s.doc.setFillColor(...TEAL);
          s.doc.circle(x, s.y + 2.1, c === a ? 1.35 : 1.05, c === a ? 'FD' : 'S');
        }
        s.at(ANSWERS[a - 1], DOT_X + 23, base, { size: 8 });
        s.at(it.r ? `об. ${itemScore(i, a)}` : String(itemScore(i, a)), PAGE.x + W, base, { size: 8, color: MUTED, align: 'right' });
        s.y += h;
      }
      s.y += 1.8;
    }
  }
  s.onPage = null;

  // бланк: ті самі відповіді в порядку показу
  const rows = count / 30;
  s.need(rows * 5 + 24);
  s.y += 3;
  s.heading('Відповіді в порядку тесту', 2, 12);
  const step = (W - 22) / 30;
  for (let c = 0; c < 30; c++) s.at(String(c + 1), PAGE.x + 22 + step * (c + 0.5), s.y + 2, { size: 6, color: MUTED, align: 'center' });
  s.y += 3.6;
  for (let r = 0; r < rows; r++) {
    if (r % 2 === 0) s.rect(PAGE.x, s.y, W, 5, PALE);
    s.at(`${r * 30 + 1}–${r * 30 + 30}`, PAGE.x + 1.5, s.y + 3.5, { size: 7.5, color: MUTED });
    for (let c = 0; c < 30; c++) s.at(String(data.answers[r * 30 + c]), PAGE.x + 22 + step * (c + 0.5), s.y + 3.5, { size: 8.5, align: 'center' });
    s.y += 5;
  }
  s.y += 6;
}

function method(s: Sheet, data: BigFiveResultData, scores: BigFiveScores) {
  const { from, to, n } = scores.group;
  const alpha = data.form === 'full' ? ['0,91–0,95', '0,72–0,92'] : ['0,84–0,90', '0,66–0,87'];
  const paragraphs = [
    `Методика: IPIP-NEO, ${FORM_LENGTH[data.form]} тверджень, відкритий аналог опитувальника NEO PI-R: п’ять рис і по шість граней у кожній (Goldberg, 1999; Johnson, 2005, 2014). Надійність шкал у цій формі (альфа Кронбаха): риси ${alpha[0]}, грані ${alpha[1]}.`,
    `Норми: ${normGroupName(data.sex, from, to)}, ${thousands(n)} анкет. Пораховано з відкритих даних Дж. Джонсона (osf.io/tbmh5), усього 286${'\u00a0'}466 анкет. Ці люди самі знайшли тест в інтернеті й відповідали англійською, 69 % із них у США.`,
    'Український текст: точний переклад оригіналу, зроблений для цього сайту. Окремої перевірки на українській вибірці він ще не проходив, тож порівняння з нормою приблизне. Відхилення в межах 45–55 T не тлумачте взагалі, а шкалу O6 «Ліберальність поглядів» тлумачте обережно: її твердження писали для США.',
    'Це самозвіт, а не діагноз. Рішення спирайте також на розмову, спостереження та інші методики.',
  ];
  const total = paragraphs.reduce((h, p) => h + s.height(p, { size: 8.5 }) + 2, 14);
  s.need(total);
  s.heading('Методика й межі', 1.5, 12);
  for (const p of paragraphs) s.para(p, { size: 8.5, color: MUTED });
}

export interface Report {
  blob: Blob;
  filename: string;
}

/** Назва файлу: без знаків, які пристрої замінюють під час збереження. */
export function reportFilename(data: BigFiveResultData): string {
  const who = data.name
    .replace(/[^\p{L}\p{N} _-]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 40);
  const day = new Date(data.finishedAt);
  const iso = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
  return ['Велика пятірка', who, iso].filter(Boolean).join(' - ') + '.pdf';
}

export async function buildReport(data: BigFiveResultData, scores: BigFiveScores, quality: Quality): Promise<Report> {
  const [{ jsPDF: Pdf }, files] = await Promise.all([import('jspdf'), loadFonts()]);
  const doc = new Pdf({ unit: 'mm', format: 'a4', compress: true, putOnlyUsedFonts: true });
  (['BFText', 'BFBold', 'BFTitle'] as const).forEach((name, i) => {
    doc.addFileToVFS(`${name}.ttf`, files[i]);
    doc.addFont(`${name}.ttf`, name, 'normal');
  });
  doc.setProperties({
    title: `Велика п’ятірка${data.name ? ` — ${data.name}` : ''}`,
    subject: `IPIP-NEO, ${FORM_LENGTH[data.form]} тверджень`,
    author: 'myrhorodskyi.com',
    creator: 'myrhorodskyi.com',
  });
  doc.setLanguage('uk');

  const s = new Sheet(doc);
  cover(s, data, scores, quality);
  summary(s, scores);
  domains(s, scores);
  professional(s, data, scores, quality);
  answers(s, data, scores);
  method(s, data, scores);

  // колонтитули
  const pages = doc.getNumberOfPages();
  const who = [data.name, dateName(data.finishedAt)].filter(Boolean).join(' · ');
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p);
    s.rule(286);
    s.at(`Велика п’ятірка · ${who} · особисті дані`, PAGE.x, 290.5, { size: 7.5, color: MUTED });
    s.at(`${p} з ${pages}`, PAGE.x + W, 290.5, { size: 7.5, color: MUTED, align: 'right' });
  }
  return { blob: doc.output('blob'), filename: reportFilename(data) };
}
