import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, ArrowRight, Download, Link2, RotateCcw, Send } from 'lucide-react';
import { toast } from 'sonner';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { BOT_URL } from '@/lib/links';
import normsJson from '@/data/bigFive/norms.json';
import { ANSWERS, bigFiveItems, FORM_LENGTH } from '@/data/bigFive/items';
import { DOMAIN_ORDER, domainTexts, facetTexts, FACETS_OF, type FacetKey } from '@/data/bigFive/scales';
import { LEVEL_NAME, poleOf, scoreBigFive, showT, standout, validAge, type Norms, type ScaleScore } from '@/lib/bigFive/scoring';
import { checkQuality, QUALITY_TITLE } from '@/lib/bigFive/quality';
import { shareUrl, type BigFiveResultData } from '@/lib/bigFive/share';
import { buildReport, preloadReport, type Report } from '@/lib/bigFive/report';
import { dateName, glue, normGroupName, normGroupWith, thousands } from '@/lib/bigFive/text';
import PersonFields, { type Person } from './PersonFields';
import { ProfileTrack, TrackLegend } from './ProfileTrack';

const norms = normsJson as unknown as Norms;
const TELEGRAM = 'https://t.me/sigurdpsy';

interface ResultsProps {
  data: BigFiveResultData;
  /** Відкрито за посиланням: чужий результат, без «пройти знову», зате з відповідями. */
  shared: boolean;
  /** Виправити вік, стать чи ім’я: результат перераховується. */
  onPerson?: (p: Person) => void;
  onContinue?: () => void;
  onRestart: () => void;
}

const compared = (pct: number) => (pct >= 50 ? `вище, ніж у ${pct} % людей` : `нижче, ніж у ${100 - pct} % людей`);

function saveFile({ blob, filename }: Report) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // вбудовані браузери (Telegram, Instagram) часто не дають доступу до буфера звичайним шляхом
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.cssText = 'position:fixed;top:0;opacity:0;font-size:16px';
    document.body.appendChild(area);
    area.select();
    area.setSelectionRange(0, text.length);
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    area.remove();
    return ok;
  }
}

const canShareFiles = () => {
  try {
    const probe = new File(['%PDF'], 'test.pdf', { type: 'application/pdf' });
    return typeof navigator.share === 'function' && Boolean(navigator.canShare?.({ files: [probe] }));
  } catch {
    return false;
  }
};

const Numbers = ({ s, className }: { s: ScaleScore; className?: string }) => (
  <span className={cn('whitespace-nowrap tabular-nums text-muted-foreground', className)}>
    <span className="font-semibold text-foreground">T {showT(s.t)}</span>, процентиль {s.pct}
  </span>
);

const Results = ({ data, shared, onPerson, onContinue, onRestart }: ResultsProps) => {
  const title = useRef<HTMLHeadingElement>(null);
  const scores = useMemo(() => scoreBigFive(data.answers, data.form, data.sex, data.age, norms), [data]);
  const quality = useMemo(() => checkQuality(data.answers, data.form, data.pace), [data]);
  const top = useMemo(() => standout(scores), [scores]);
  const report = useRef<Promise<Report> | null>(null);
  const [busy, setBusy] = useState(false);
  const [link, setLink] = useState('');
  const [sharing] = useState(canShareFiles);
  const [draft, setDraft] = useState<Person | null>(null);
  const issues = quality.checks.filter((c) => c.status !== 'ok');

  const getReport = () => {
    report.current ??= buildReport(data, scores, quality).catch((e) => {
      report.current = null;
      throw e;
    });
    return report.current;
  };

  useEffect(() => title.current?.focus({ preventScroll: true }), []);
  useEffect(() => {
    // готуємо файл наперед: тоді кнопки спрацьовують миттєво, а «Надіслати» не втрачає дозвіл від дотику
    report.current = null;
    const id = window.setTimeout(() => {
      preloadReport()
        .then(() => getReport())
        .catch(() => undefined);
    }, 600);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  const withReport = async (act: (r: Report) => void | Promise<void>) => {
    if (busy) return;
    setBusy(true);
    try {
      await act(await getReport());
    } catch (e) {
      console.error('[big-five] pdf', e);
      toast.error('Не вдалося створити PDF. Перевірте зв’язок і спробуйте ще раз або скопіюйте посилання на результат.');
    } finally {
      setBusy(false);
    }
  };

  const download = () => withReport((r) => saveFile(r));
  const send = () =>
    withReport(async (r) => {
      try {
        await navigator.share({ files: [new File([r.blob], r.filename, { type: 'application/pdf' })] });
      } catch (e) {
        if ((e as Error).name === 'AbortError') return; // людина закрила вікно надсилання
        if ((e as Error).name === 'NotAllowedError') {
          toast('Файл готовий. Натисніть «Надіслати PDF» ще раз.');
          return;
        }
        saveFile(r);
      }
    });
  const copyLink = async () => {
    const url = shareUrl(data, `${window.location.origin}/tests/velyka-piatirka`);
    if (await copyText(url)) toast.success('Посилання скопійовано. Воно відкриває цей самий результат з усіма відповідями.');
    else setLink(url);
  };

  const { from, to, n } = scores.group;

  return (
    <div className="space-y-8 sm:space-y-10">
      <div className="text-center">
        <h2 ref={title} tabIndex={-1} className="font-display text-3xl font-bold text-foreground outline-none md:text-4xl">
          {shared ? 'Результат за посиланням' : 'Ваш профіль'}
        </h2>
        <p className="mt-3 text-muted-foreground">
          {[data.name, dateName(data.finishedAt), `${FORM_LENGTH[data.form]} тверджень`].filter(Boolean).join(' · ')}
        </p>
        <p className="mx-auto mt-1 max-w-xl text-sm text-muted-foreground">
          {glue(`Порівняно ${normGroupWith(data.sex, from, to)}: ${thousands(n)} анкет`)}
        </p>
        {onPerson && !draft && (
          <button
            type="button"
            onClick={() => setDraft({ sex: data.sex, age: String(data.age), name: data.name })}
            className="mt-1 min-h-11 px-3 text-sm text-primary underline underline-offset-4"
          >
            Виправити вік, стать чи ім’я
          </button>
        )}
      </div>

      {onPerson && draft && (
        <Card className="border-border shadow-md">
          <CardContent className="space-y-5 p-5 pt-5 sm:p-6">
            <PersonFields person={draft} onChange={setDraft} showErrors={!validAge(draft.age)} />
            <div className="flex gap-3">
              <Button
                disabled={!validAge(draft.age)}
                onClick={() => {
                  onPerson(draft);
                  setDraft(null);
                }}
                className="h-11"
              >
                Перерахувати
              </Button>
              <Button variant="ghost" onClick={() => setDraft(null)} className="h-11">
                Скасувати
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Дії */}
      <Card className="border-border shadow-md">
        <CardContent className="space-y-4 p-5 pt-5 sm:p-6">
          <div className="grid gap-3 sm:grid-flow-col sm:auto-cols-fr">
            <Button variant="cta" size="lg" onClick={download} disabled={busy} className="w-full px-4">
              <Download className="h-5 w-5" />
              Завантажити PDF
            </Button>
            {sharing && (
              <Button variant="ctaOutline" size="lg" onClick={send} disabled={busy} className="w-full px-4">
                <Send className="h-5 w-5" />
                Надіслати PDF
              </Button>
            )}
            <Button
              variant="outline"
              size="lg"
              onClick={copyLink}
              className="w-full px-4 [@media(hover:none)]:hover:bg-background [@media(hover:none)]:hover:text-foreground"
            >
              <Link2 className="h-5 w-5" />
              Скопіювати посилання
            </Button>
          </div>
          {link && (
            <label className="block text-sm text-muted-foreground">
              Скопіюйте посилання вручну:
              <input
                readOnly
                value={link}
                onFocus={(e) => e.target.select()}
                className="mt-1.5 h-11 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground"
              />
            </label>
          )}
          <p className="text-sm leading-relaxed text-muted-foreground">
            {glue('У PDF і за посиланням видно всі шкали та ваші відповіді на кожне твердження.')}{' '}
            {!shared && (
              <>
                {glue('Проходите тест для роботи зі мною? Надішліть файл або посилання в Telegram')}{' '}
                <a href={TELEGRAM} target="_blank" rel="noopener noreferrer" className="font-medium text-primary underline underline-offset-4">
                  @sigurdpsy
                </a>
                .
              </>
            )}
          </p>
        </CardContent>
      </Card>

      {issues.length > 0 && (
        <div
          role="note"
          className={cn(
            'flex gap-4 rounded-xl border p-5',
            quality.status === 'bad' ? 'border-destructive/50 bg-destructive/5' : 'border-secondary/40 bg-secondary/5',
          )}
        >
          <AlertTriangle className={cn('mt-0.5 h-5 w-5 shrink-0', quality.status === 'bad' ? 'text-destructive' : 'text-secondary')} />
          <div className="space-y-1.5 text-sm leading-relaxed text-foreground/80">
            <p className="font-semibold text-foreground">{QUALITY_TITLE[quality.status]}</p>
            {issues.map((c) => (
              <p key={c.id}>
                {c.label}: {c.value}, звичайно {c.usual}. {glue(c.note)}
              </p>
            ))}
          </div>
        </div>
      )}

      {/* П’ять рис */}
      <Card className="border-border shadow-md">
        <CardContent className="p-5 pt-6 sm:p-8">
          <h3 className="font-display text-xl font-semibold text-foreground md:text-2xl">П’ять рис</h3>
          <div className="mt-4 divide-y divide-border">
            {DOMAIN_ORDER.map((d) => {
              const s = scores.scales[d];
              return (
                <div key={d} className="grid items-center gap-x-6 gap-y-1 py-3.5 sm:grid-cols-[17.5rem_1fr]">
                  <div className="flex items-baseline justify-between gap-3 sm:block">
                    <a href={`#bf-${d}`} className="font-semibold text-foreground underline-offset-4 hover:underline">
                      {domainTexts[d].name}
                    </a>
                    <p className="text-sm text-muted-foreground">
                      {LEVEL_NAME[s.level]}
                      <span className="hidden sm:inline">: {compared(s.pct)}</span>
                    </p>
                  </div>
                  <ProfileTrack score={s} />
                  <p className="text-sm text-muted-foreground sm:hidden">{compared(s.pct)}</p>
                </div>
              );
            })}
          </div>
          <div className="mt-1 sm:pl-[19rem]">
            <TrackLegend />
          </div>
        </CardContent>
      </Card>

      {/* Що вирізняє */}
      <Card className="border-2 border-secondary/30 bg-secondary/5 shadow-md">
        <CardContent className="p-5 pt-6 sm:p-8">
          <h3 className="font-display text-xl font-semibold text-foreground md:text-2xl">
            {shared ? 'Що вирізняє профіль' : 'Що вас вирізняє'}
          </h3>
          {top.length ? (
            <ul className="mt-4 grid gap-x-8 gap-y-5 sm:grid-cols-2">
              {top.map((s) => {
                const f = facetTexts[s.key as FacetKey];
                return (
                  <li key={s.key}>
                    <p className="font-semibold text-foreground">
                      {f.name}: <span className="font-normal">{LEVEL_NAME[s.level]} рівень</span>
                    </p>
                    <p className="mt-1 text-sm leading-relaxed text-foreground/80">{glue(f[poleOf(s.level)])}</p>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-3 leading-relaxed text-foreground/80">
              {glue('Усі 30 граней лежать у середньому діапазоні. Це рівний профіль без виразних відхилень.')}
            </p>
          )}
        </CardContent>
      </Card>

      {data.form === 'short' && onContinue && (
        <Card className="border-border bg-muted/50">
          <CardContent className="flex flex-col items-start gap-4 p-5 pt-6 sm:flex-row sm:items-center sm:justify-between sm:p-6">
            <p className="max-w-lg text-sm leading-relaxed text-foreground/80">
              <span className="font-semibold text-foreground">Хочете точніше?</span>{' '}
              {glue('Додайте ще 180 тверджень: ваші 120 відповідей уже враховано, а кожна грань спиратиметься на десять відповідей замість чотирьох.')}
            </p>
            <Button variant="outline" size="lg" onClick={onContinue} className="w-full shrink-0 px-5 sm:w-auto">
              Доповнити до повного
            </Button>
          </CardContent>
        </Card>
      )}

      {/* 5 рис і 30 граней докладно */}
      {DOMAIN_ORDER.map((d) => {
        const s = scores.scales[d];
        const text = domainTexts[d];
        return (
          <section key={d} id={`bf-${d}`} aria-labelledby={`bf-${d}-title`} className="scroll-mt-24">
            <Card className="border-border shadow-md">
              <CardContent className="p-5 pt-6 sm:p-8">
                <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                  <h3 id={`bf-${d}-title`} className="font-display text-2xl font-semibold text-foreground">
                    {text.name}
                  </h3>
                  <p className="text-sm">
                    <span className="font-semibold text-foreground">{LEVEL_NAME[s.level]} рівень</span>
                    <span className="text-muted-foreground">, </span>
                    <Numbers s={s} />
                  </p>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{glue(text.about)}</p>
                <p className="mt-3 leading-relaxed text-foreground">{glue(text[poleOf(s.level)])}</p>

                <div className="mt-6 divide-y divide-border border-t border-border">
                  {FACETS_OF(d).map((k) => {
                    const f = facetTexts[k];
                    const v = scores.scales[k];
                    return (
                      <div key={k} className="grid gap-x-6 gap-y-1.5 py-4 sm:grid-cols-[15rem_1fr]">
                        <div>
                          <h4 className="font-sans font-semibold text-foreground">{f.name}</h4>
                          <p className="text-sm text-muted-foreground">
                            {LEVEL_NAME[v.level]}, <Numbers s={v} />
                          </p>
                        </div>
                        <ProfileTrack score={v} className="sm:self-center" />
                        <p className="text-sm leading-relaxed text-muted-foreground sm:col-span-2">
                          {glue(`${f.about} ${f[poleOf(v.level)]}`)}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          </section>
        );
      })}

      {/* Пояснення */}
      <Accordion type="multiple" className="space-y-3">
        {shared && (
          <AccordionItem value="answers" className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
            <AccordionTrigger className="px-5 py-4 text-left hover:bg-muted/30 hover:no-underline sm:px-6">Усі відповіді</AccordionTrigger>
            <AccordionContent className="px-5 pb-5 sm:px-6">
              {DOMAIN_ORDER.flatMap(FACETS_OF).map((k) => (
                <div key={k} className="mt-5 first:mt-0">
                  <h4 className="font-sans text-sm font-semibold text-foreground">
                    {domainTexts[k[0] as 'O'].name}: {facetTexts[k].name}
                  </h4>
                  <ul className="mt-1.5 divide-y divide-border/60 text-sm">
                    {bigFiveItems.slice(0, FORM_LENGTH[data.form]).map((it, i) =>
                      it.f === k ? (
                        <li key={i} className="flex justify-between gap-4 py-1.5 text-muted-foreground">
                          <span>
                            {i + 1}. {it.t}
                          </span>
                          <span className="shrink-0 text-right font-medium text-foreground">
                            {data.answers[i]} · {ANSWERS[data.answers[i] - 1]}
                          </span>
                        </li>
                      ) : null,
                    )}
                  </ul>
                </div>
              ))}
            </AccordionContent>
          </AccordionItem>
        )}
        <AccordionItem value="read" className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
          <AccordionTrigger className="px-5 py-4 text-left hover:bg-muted/30 hover:no-underline sm:px-6">Як читати результат</AccordionTrigger>
          <AccordionContent className="space-y-3 px-5 pb-5 leading-relaxed text-muted-foreground sm:px-6">
            <p>{glue('T-бал показує місце серед людей вашої статі й віку: 50 — середнє, 45–55 — середній рівень, він позначений світлою смугою. Процентиль 79 означає, що бал вищий, ніж у 79 % цих людей.')}</p>
            <p>{glue('Лінія навколо точки — похибка тесту: справжній бал із імовірністю 95 % лежить у її межах. Якщо лінія заходить у світлу смугу, відхилення від середнього невпевнене.')}</p>
            <p>{glue('Високий бал не кращий за низький. Кожен полюс має свою силу й свою ціну, а риси з віком змінюються.')}</p>
          </AccordionContent>
        </AccordionItem>
        <AccordionItem value="method" className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
          <AccordionTrigger className="px-5 py-4 text-left hover:bg-muted/30 hover:no-underline sm:px-6">Методика, норми й межі тесту</AccordionTrigger>
          <AccordionContent className="space-y-3 px-5 pb-5 leading-relaxed text-muted-foreground sm:px-6">
            <p>
              {glue(
                `IPIP-NEO, ${FORM_LENGTH[data.form]} тверджень: відкритий аналог опитувальника NEO PI-R (Goldberg, 1999; Johnson, 2005, 2014). Надійність шкал у цій формі: риси ${data.form === 'full' ? '0,91–0,95' : '0,84–0,90'}, грані ${data.form === 'full' ? '0,72–0,92' : '0,66–0,87'}.`,
              )}
            </p>
            <p>
              {glue(
                `Норми: ${normGroupName(data.sex, from, to)}, ${thousands(n)} анкет із відкритих даних Дж. Джонсона, усього 286 466. Ці люди самі знайшли тест в інтернеті й відповідали англійською, 69 % із них у США.`,
              )}
            </p>
            <p>
              {glue(
                'Український текст — точний переклад оригіналу. Окремої перевірки на українській вибірці він ще не проходив, тож порівняння з нормою приблизне. Шкалу «Ліберальність поглядів» тлумачте обережно: її твердження писали для США.',
              )}
            </p>
            <p>{glue('Це самозвіт, а не діагноз. Він не замінює розмови з психологом чи лікарем.')}</p>
          </AccordionContent>
        </AccordionItem>
      </Accordion>

      {!shared && (
        <Card className="border-2 border-primary/20 bg-primary/5 shadow-lg">
          <CardContent className="space-y-5 p-6 pt-8 text-center md:p-10">
            <h3 className="font-display text-xl font-semibold text-foreground md:text-2xl">Обговорити результат</h3>
            <p className="mx-auto max-w-xl leading-relaxed text-foreground/80">
              {glue('На сесії розберемо, як ці риси проявляються у вашому житті, де вони допомагають і де заважають.')}
            </p>
            <Button variant="cta" size="xl" asChild>
              <a href={BOT_URL} target="_blank" rel="noopener noreferrer">
                Записатися
                <ArrowRight className="h-5 w-5" />
              </a>
            </Button>
          </CardContent>
        </Card>
      )}

      <div className="flex justify-center">
        {shared ? (
          <Button variant="outline" size="lg" onClick={onRestart}>
            Пройти тест самостійно
          </Button>
        ) : (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="outline" size="lg">
                <RotateCcw className="h-4 w-4" />
                Стерти й пройти знову
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent className="max-w-md rounded-lg">
              <AlertDialogHeader>
                <AlertDialogTitle>Стерти відповіді?</AlertDialogTitle>
                <AlertDialogDescription>
                  Цей результат зникне з браузера. Якщо він потрібен, спершу завантажте PDF або скопіюйте посилання.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Залишити</AlertDialogCancel>
                <AlertDialogAction onClick={onRestart}>Стерти</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
      </div>
    </div>
  );
};

export default Results;
