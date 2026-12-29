import { Component, lazy, Suspense, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Fingerprint, History } from 'lucide-react';
import Header from '@/components/layout/Header';
import Footer from '@/components/layout/Footer';
import usePageSEO from '@/hooks/usePageSEO';
import { seoFor } from '@/config/seoPages';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import Intro from '@/components/big-five/Intro';
import type { Person } from '@/components/big-five/PersonFields';
import Questions from '@/components/big-five/Questions';
import Milestone from '@/components/big-five/Milestone';
import { FORM_LENGTH } from '@/data/bigFive/items';
import type { Form, Sex } from '@/lib/bigFive/scoring';
import { decodeResult, HASH_PREFIX, SHARED_KEY, type BigFiveResultData } from '@/lib/bigFive/share';
import { clearProgress, loadProgress, saveProgress } from '@/lib/bigFive/storage';
import { dateName, ofTotal } from '@/lib/bigFive/text';

const loadResults = () => import('@/components/big-five/Results');
const Results = lazy(loadResults);
const loadReport = () => import('@/lib/bigFive/report').then((m) => m.preloadReport());

type Stage = 'intro' | 'test' | 'milestone' | 'results';

const MAX_ITEMS = FORM_LENGTH.full;
const BASE = FORM_LENGTH.short;
/** Довша пауза — це перерва, а не роздуми: у темп вона не йде. */
const MAX_TENTHS = 600;
const EMPTY = () => new Array<number>(MAX_ITEMS).fill(0);

/** Код чужого результату: index.html перекладає його з адреси в sessionStorage. */
function sharedCode(): string | null {
  const { hash } = window.location;
  if (hash.startsWith(HASH_PREFIX)) {
    window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
    return hash.slice(HASH_PREFIX.length);
  }
  try {
    return sessionStorage.getItem(SHARED_KEY);
  } catch {
    return null;
  }
}

const forgetShared = () => {
  try {
    sessionStorage.removeItem(SHARED_KEY);
  } catch {
    /* сховище недоступне */
  }
};

const median = (v: number[]) => {
  if (!v.length) return undefined;
  const s = [...v].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/** Якщо частина сторінки не завантажилася (зник зв’язок, вийшла нова версія сайту), відповіді не губляться. */
class ResultsBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="mx-auto max-w-lg rounded-xl border border-border bg-card p-8 text-center">
        <p className="mb-5 leading-relaxed text-muted-foreground">
          Не вдалося показати результат. Ваші відповіді збережено: перевірте зв’язок та оновіть сторінку.
        </p>
        <Button variant="cta" size="lg" onClick={() => window.location.reload()}>
          Оновити сторінку
        </Button>
      </div>
    );
  }
}

const BigFiveTest = () => {
  usePageSEO(seoFor('/tests/velyka-piatirka'));

  const [code] = useState(sharedCode);
  const [shared, setShared] = useState<BigFiveResultData | null>(() => (code ? decodeResult(code) : null));
  const [brokenLink, setBrokenLink] = useState(() => Boolean(code) && !shared);
  const [saved, setSaved] = useState(loadProgress);

  const [stage, setStage] = useState<Stage>(shared ? 'results' : 'intro');
  const [form, setForm] = useState<Form>(() => (new URLSearchParams(window.location.search).get('v') === '120' ? 'short' : 'full'));
  const [person, setPerson] = useState<Person>({ sex: '', age: '', name: '' });
  const [answers, setAnswers] = useState<number[]>(EMPTY);
  const [times, setTimes] = useState<number[]>(EMPTY);
  const [index, setIndex] = useState(0);
  const [finishedAt, setFinishedAt] = useState<number | null>(null);

  const own = stage !== 'intro' && !shared;
  useEffect(() => {
    if (own) saveProgress({ form, sex: person.sex, age: person.age, name: person.name, answers, times, index, finishedAt });
  }, [own, form, person, answers, times, index, finishedAt]);

  // новий екран починається згори
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0 });
  }, [stage]);

  // результат і PDF завантажуємо ще під час тесту: якщо зв’язок зникне, усе одно спрацюють
  const early = stage === 'test' && index >= 5;
  useEffect(() => {
    if (early) loadResults().then(loadReport).catch(() => undefined);
  }, [early]);

  // результат за посиланням тримаємо лише до переходу на іншу сторінку сайту
  useEffect(() => forgetShared, []);

  const begin = () => {
    setAnswers(EMPTY());
    setTimes(EMPTY());
    setIndex(0);
    setFinishedAt(null);
    setSaved(null);
    setStage('test');
  };

  const resume = () => {
    if (!saved) return;
    setForm(saved.form);
    setPerson({ sex: saved.sex, age: saved.age, name: saved.name });
    setAnswers(saved.answers);
    setTimes(saved.times);
    setFinishedAt(saved.finishedAt);
    const next = saved.answers.findIndex((a, i) => i < FORM_LENGTH[saved.form] && !a);
    setIndex(next === -1 ? 0 : next);
    setStage(saved.finishedAt || next === -1 ? 'results' : 'test');
    if (!saved.finishedAt && next === -1) setFinishedAt(Date.now());
  };

  const erase = () => {
    clearProgress();
    setSaved(null);
    setAnswers(EMPTY());
    setTimes(EMPTY());
    setIndex(0);
    setFinishedAt(null);
    setStage('intro');
  };

  /** Закрити чужий результат: власний збережений тест при цьому лишається. */
  const leaveShared = () => {
    forgetShared();
    setShared(null);
    setSaved(loadProgress());
    setStage('intro');
  };

  const finish = useCallback((f: Form) => {
    setForm(f);
    setFinishedAt(Date.now());
    setStage('results');
  }, []);

  const onAnswer = useCallback(
    (value: number, tenths: number) => {
      const first = answers[index] === 0;
      const next = answers.slice();
      next[index] = value;
      setAnswers(next);
      if (first) {
        setTimes((t) => {
          const c = t.slice();
          c[index] = Math.min(MAX_TENTHS, Math.max(1, tenths));
          return c;
        });
      }
      const total = FORM_LENGTH[form];
      if (index + 1 < total) {
        if (form === 'full' && index === BASE - 1 && first) setStage('milestone');
        setIndex(index + 1);
        return;
      }
      const missed = next.findIndex((a, i) => i < total && !a);
      if (missed === -1) finish(form);
      else setIndex(missed);
    },
    [answers, finish, form, index],
  );

  const result = useMemo<BigFiveResultData | null>(() => {
    if (shared) return shared;
    if (stage !== 'results' || !finishedAt) return null;
    const count = FORM_LENGTH[form];
    const spent = times.slice(0, count).filter(Boolean);
    return {
      form,
      sex: (person.sex || 'x') as Sex,
      age: Number(person.age),
      name: person.name.trim(),
      answers: answers.slice(0, count),
      finishedAt,
      pace: spent.length ? median(spent)! / 10 : undefined,
      seconds: spent.reduce((a, b) => a + b, 0) / 10,
    };
  }, [answers, finishedAt, form, person, shared, stage, times]);

  // прогноз часу з’являється, коли темп уже видно
  const spent = times.filter(Boolean);
  const left = FORM_LENGTH[form] - answers.slice(0, FORM_LENGTH[form]).filter(Boolean).length;
  const minutesLeft = spent.length >= 8 ? Math.max(1, Math.round((left * (median(spent)! / 10 + 0.3) * 1.15) / 60)) : null;

  const compact = stage === 'test' || stage === 'milestone';
  const savedDone = saved ? saved.answers.slice(0, FORM_LENGTH[saved.form]).filter(Boolean).length : 0;

  return (
    <div className="relative min-h-screen bg-background">
      <div id="scroll-sentinel" className="absolute left-0 top-0 h-px w-full" />
      <Header />

      {compact ? (
        <div className="h-[72px] bg-primary">
          <h1 className="sr-only">Тест «Велика п’ятірка»</h1>
        </div>
      ) : (
        <section className={cn('bg-primary', stage === 'results' ? 'pb-10 pt-28' : 'pb-14 pt-32 md:pb-16')}>
          <div className="container-custom px-4 text-center sm:px-6 lg:px-8">
            <Fingerprint className="mx-auto mb-4 h-10 w-10 text-primary-foreground" strokeWidth={1.75} />
            <h1 className="mx-auto max-w-3xl font-display text-3xl font-bold text-primary-foreground md:text-4xl lg:text-5xl">
              Тест «Велика п’ятірка»
            </h1>
            {stage === 'intro' && (
              <p className="mx-auto mt-4 max-w-2xl text-lg text-primary-foreground/80">
                П’ять рис і 30 граней характеру за моделлю, яку найчастіше використовують у дослідженнях особистості
              </p>
            )}
          </div>
        </section>
      )}

      <main className={cn('px-4 sm:px-6 lg:px-8', compact ? 'pb-10 pt-5 sm:pt-8' : 'py-10 md:py-16')}>
        <div className={cn('mx-auto', stage === 'results' ? 'max-w-4xl' : 'max-w-3xl')}>
          {stage === 'intro' && (
            <div className="space-y-6">
              {brokenLink && (
                <div role="alert" className="rounded-xl border border-secondary/40 bg-secondary/5 p-5 text-sm leading-relaxed text-foreground">
                  Посилання на результат неповне або пошкоджене. Попросіть надіслати його ще раз цілком.
                  <button type="button" className="ml-2 underline underline-offset-4" onClick={() => setBrokenLink(false)}>
                    Зрозуміло
                  </button>
                </div>
              )}
              {saved && savedDone > 0 && (
                <div className="flex flex-col gap-4 rounded-xl border-2 border-primary/25 bg-primary/5 p-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex gap-3">
                    <History className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                    <p className="text-sm leading-relaxed text-foreground/80">
                      <span className="block font-semibold text-foreground">
                        {saved.finishedAt ? 'Є збережений результат' : 'Є незавершений тест'}
                      </span>
                      {saved.finishedAt
                        ? `Пройдено ${dateName(saved.finishedAt)}, ${FORM_LENGTH[saved.form]} тверджень`
                        : `Ви відповіли на ${savedDone} ${ofTotal(saved.form)}`}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button onClick={resume} className="h-11 flex-1 sm:flex-none">
                      {saved.finishedAt ? 'Переглянути' : 'Продовжити'}
                    </Button>
                    <Button variant="ghost" onClick={erase} className="h-11">
                      Стерти
                    </Button>
                  </div>
                </div>
              )}
              <Intro form={form} onForm={setForm} person={person} onPerson={setPerson} onStart={begin} />
            </div>
          )}

          {stage === 'test' && (
            <Questions form={form} index={index} answers={answers} minutesLeft={minutesLeft} onAnswer={onAnswer} onIndex={setIndex} />
          )}

          {stage === 'milestone' && <Milestone onContinue={() => setStage('test')} onFinish={() => finish('short')} />}

          {stage === 'results' && result && (
            <ResultsBoundary>
              <Suspense fallback={<p className="py-24 text-center text-muted-foreground">Рахуємо результат…</p>}>
                <Results
                  data={result}
                  shared={Boolean(shared)}
                  onPerson={shared ? undefined : setPerson}
                  onRestart={shared ? leaveShared : erase}
                  onContinue={
                    shared || form !== 'short'
                      ? undefined
                      : () => {
                          setForm('full');
                          setFinishedAt(null);
                          setIndex(BASE);
                          setStage('test');
                        }
                  }
                />
              </Suspense>
            </ResultsBoundary>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default BigFiveTest;
