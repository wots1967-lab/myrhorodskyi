import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { ANSWERS, bigFiveItems, FORM_LENGTH } from '@/data/bigFive/items';
import type { Form } from '@/lib/bigFive/scoring';
import { glue, ofTotal } from '@/lib/bigFive/text';

interface QuestionsProps {
  form: Form;
  index: number;
  answers: number[];
  /** Скільки приблизно хвилин лишилося; null, поки темп невідомий. */
  minutesLeft: number | null;
  onAnswer: (value: number, tenths: number) => void;
  onIndex: (i: number) => void;
}

/** Пауза, щоб побачити свій вибір; водночас захист від подвійного дотику. */
const CONFIRM_MS = 170;

const Questions = ({ form, index, answers, minutesLeft, onAnswer, onIndex }: QuestionsProps) => {
  const total = FORM_LENGTH[form];
  const item = bigFiveItems[index];
  const current = answers[index];
  const [picked, setPicked] = useState(0);
  const locked = useRef(false);
  const timer = useRef<number>();
  const shownAt = useRef(performance.now());

  // перше твердження без відповіді: далі нього перейти не можна
  let frontier = answers.findIndex((a, i) => i < total && !a);
  if (frontier === -1) frontier = total - 1;

  useEffect(() => {
    shownAt.current = performance.now();
    locked.current = false;
    setPicked(0);
  }, [index]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const answer = useCallback(
    (value: number) => {
      if (locked.current) return;
      locked.current = true;
      setPicked(value);
      const tenths = Math.round((performance.now() - shownAt.current) / 100);
      timer.current = window.setTimeout(() => onAnswer(value, tenths), CONFIRM_MS);
    },
    [onAnswer],
  );
  const back = useCallback(() => !locked.current && index > 0 && onIndex(index - 1), [index, onIndex]);
  const forward = useCallback(
    () => !locked.current && current > 0 && index < total - 1 && onIndex(index + 1),
    [current, index, onIndex, total],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const el = e.target as HTMLElement;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return;
      if (/^[1-5]$/.test(e.key)) {
        e.preventDefault();
        answer(Number(e.key));
      } else if (e.key === 'ArrowLeft' || e.key === 'Backspace') {
        e.preventDefault();
        back();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        forward();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [answer, back, forward]);

  const chosen = picked || current;
  const done = answers.slice(0, total).filter(Boolean).length;
  // у повній версії позначаємо кінець базової частини
  const parts = form === 'full' ? [120, 180] : [120];

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col">
      <div className="mb-2 flex items-baseline justify-between gap-4 text-sm text-muted-foreground">
        <span>
          <span className="font-semibold tabular-nums text-foreground">{index + 1}</span> {ofTotal(form)}
        </span>
        {minutesLeft !== null && <span>ще близько {minutesLeft} хв</span>}
      </div>
      <div
        role="progressbar"
        aria-label="Пройдено тверджень"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
        className="mb-5 flex gap-1 sm:mb-7"
      >
        {parts.map((size, p) => {
          const before = p === 0 ? 0 : 120;
          const share = Math.min(1, Math.max(0, (done - before) / size));
          return (
            <div key={p} className="h-1.5 overflow-hidden rounded-full bg-primary/15" style={{ flex: size }}>
              <div className="h-full rounded-full bg-primary transition-[width] duration-200" style={{ width: `${share * 100}%` }} />
            </div>
          );
        })}
      </div>

      <div className="rounded-lg border border-border bg-card p-4 shadow-md sm:p-8">
        <div className="mb-4 flex min-h-[4.6rem] items-center sm:mb-6 sm:min-h-[5rem] [@media(max-height:660px)]:mb-3">
          <p
            key={index}
            id="bf-statement"
            aria-live="polite"
            className="text-xl font-medium leading-snug text-foreground duration-150 animate-in fade-in slide-in-from-right-2 motion-reduce:animate-none sm:text-2xl"
          >
            {glue(item.t)}
          </p>
        </div>
        <div role="group" aria-labelledby="bf-statement" className="grid gap-2 sm:gap-2.5">
          {ANSWERS.map((label, i) => {
            const v = i + 1;
            const on = chosen === v;
            return (
              <button
                key={v}
                type="button"
                aria-pressed={on}
                onClick={() => answer(v)}
                className={cn(
                  'flex min-h-[3.1rem] w-full touch-manipulation [@media(max-height:660px)]:min-h-11 [@media(max-height:660px)]:py-1 select-none items-center gap-3.5 rounded-xl border-2 px-3.5 py-2 text-left text-base transition-colors duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 sm:min-h-14 sm:px-5',
                  on ? 'border-primary bg-primary/10' : 'border-border/70 bg-card [@media(hover:hover)]:hover:border-primary/40',
                )}
              >
                <span
                  className={cn(
                    'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm font-semibold transition-colors duration-100',
                    on ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground',
                  )}
                >
                  {v}
                </span>
                <span className="text-foreground">{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between gap-3">
        <Button variant="outline" onClick={back} disabled={index === 0} className="h-11">
          <ArrowLeft className="h-4 w-4" />
          Назад
        </Button>
        {index < frontier && (
          <div className="flex items-center gap-1">
            {frontier - index > 1 && (
              <Button variant="ghost" onClick={() => onIndex(frontier)} className="h-11">
                До {frontier + 1}-го
              </Button>
            )}
            <Button variant="outline" onClick={forward} className="h-11">
              Далі
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        )}
      </div>
      <p className="mt-4 text-center text-sm leading-relaxed text-muted-foreground">
        Можна зробити перерву: відповіді збережено в цьому браузері.
        <span className="hidden lg:inline"> Клавіші: 1–5 відповідь, ← назад.</span>
      </p>
    </div>
  );
};

export default Questions;
