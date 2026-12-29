import { useId, useRef, useState } from 'react';
import { ArrowRight, Check, Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { ANSWERS, FORM_LENGTH } from '@/data/bigFive/items';
import { validAge, type Form } from '@/lib/bigFive/scoring';
import { glue } from '@/lib/bigFive/text';
import PersonFields, { type Person } from './PersonFields';

interface IntroProps {
  form: Form;
  onForm: (f: Form) => void;
  person: Person;
  onPerson: (p: Person) => void;
  onStart: () => void;
}

const FORMS: { id: Form; title: string; time: string; text: string; badge?: string }[] = [
  {
    id: 'full',
    title: 'Повна версія',
    time: '30–40 хвилин',
    text: 'По 10 тверджень на кожну грань. Найточніша, для роботи з психологом. Після 120-го твердження можна зупинитися й отримати базовий результат.',
    badge: 'Рекомендовано',
  },
  {
    id: 'short',
    title: 'Базова версія',
    time: '10–20 хвилин',
    text: 'Ті самі 5 рис і 30 граней, по 4 твердження на грань. Пізніше її можна доповнити до повної.',
  },
];

const HOW = [
  'Описуйте себе так, як буває зазвичай, а не так, як хотілося б.',
  'Порівнюйте себе з людьми свого віку й статі, яких знаєте.',
  'Довго не думайте. Якщо вагаєтеся або твердження вас не стосується, обирайте «І так, і ні».',
];

const Intro = ({ form, onForm, person, onPerson, onStart }: IntroProps) => {
  const id = useId();
  const [tried, setTried] = useState(false);
  const ageRef = useRef<HTMLInputElement>(null);
  const sexRef = useRef<HTMLButtonElement>(null);

  const start = () => {
    setTried(true);
    if (!validAge(person.age)) return ageRef.current?.focus();
    if (!person.sex) return sexRef.current?.focus();
    onStart();
  };

  return (
    <Card className="border-border shadow-lg">
      <CardContent className="space-y-10 p-5 pt-7 sm:p-8 md:p-12">
        <div>
          <h2 className="mb-4 font-display text-2xl font-semibold text-foreground md:text-3xl">Риси, а не типи</h2>
          <p className="leading-relaxed text-muted-foreground">
            {glue(
              'Велика п’ятірка не ділить людей на типи. Кожна з п’яти рис є в кожного, просто різною мірою. Ви отримаєте бал за кожною рисою і за кожною з 30 граней порівняно з людьми вашої статі й віку.',
            )}
          </p>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            {glue(
              'Методика IPIP-NEO — відкритий аналог професійного опитувальника NEO PI-R. Норми пораховано за відповідями 286 466 людей.',
            )}
          </p>
        </div>

        <fieldset>
          <legend className="mb-3 font-display text-lg font-semibold text-foreground">Оберіть версію</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {FORMS.map((f) => {
              const on = form === f.id;
              return (
                <label
                  key={f.id}
                  className={cn(
                    'relative flex cursor-pointer flex-col rounded-xl border-2 p-5 transition-colors focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2',
                    on ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/40',
                  )}
                >
                  <input
                    type="radio"
                    name={`${id}-form`}
                    value={f.id}
                    checked={on}
                    onChange={() => onForm(f.id)}
                    className="sr-only"
                  />
                  <span className="flex items-start justify-between gap-3">
                    <span className="font-display text-lg font-semibold text-foreground">{f.title}</span>
                    <span
                      aria-hidden="true"
                      className={cn(
                        'mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2',
                        on ? 'border-primary bg-primary text-primary-foreground' : 'border-muted-foreground/40',
                      )}
                    >
                      {on && <Check className="h-3 w-3" strokeWidth={3} />}
                    </span>
                  </span>
                  <span className="mt-1 text-sm font-medium text-foreground">
                    {FORM_LENGTH[f.id]} тверджень, {f.time}
                  </span>
                  <span className="mt-3 text-sm leading-relaxed text-muted-foreground">{glue(f.text)}</span>
                  {f.badge && <span className="mt-3 text-sm font-medium text-secondary">{f.badge}</span>}
                </label>
              );
            })}
          </div>
        </fieldset>

        <div>
          <h3 className="mb-1 font-display text-lg font-semibold text-foreground">Кілька слів про вас</h3>
          <p className="mb-5 text-sm text-muted-foreground">{glue('Вік і стать потрібні лише для порівняння з нормою.')}</p>
          <PersonFields person={person} onChange={onPerson} showErrors={tried} ageRef={ageRef} sexRef={sexRef} />
        </div>

        <div className="rounded-xl border border-border/50 bg-muted/60 p-5 sm:p-6">
          <h3 className="mb-3 font-display text-lg font-semibold text-foreground">Як відповідати</h3>
          <ul className="space-y-2 text-sm leading-relaxed text-muted-foreground">
            {HOW.map((h) => (
              <li key={h} className="flex gap-3">
                <span aria-hidden="true" className="mt-[0.6em] h-1.5 w-1.5 shrink-0 rounded-full bg-secondary" />
                {glue(h)}
              </li>
            ))}
          </ul>
          <ol className="mt-5 grid gap-1.5 border-t border-border/60 pt-4 text-sm text-muted-foreground sm:grid-cols-2">
            {ANSWERS.map((a, i) => (
              <li key={a} className="flex items-center gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-primary/10 text-xs font-semibold text-primary">
                  {i + 1}
                </span>
                {a}
              </li>
            ))}
          </ol>
        </div>

        <div className="space-y-4">
          <Button onClick={start} variant="cta" size="xl" className="w-full">
            Почати: {FORM_LENGTH[form]} тверджень
            <ArrowRight className="h-5 w-5" />
          </Button>
          <p className="flex items-start gap-2.5 text-sm leading-relaxed text-muted-foreground">
            <Lock className="mt-0.5 h-4 w-4 shrink-0" />
            {glue(
              'Відповіді не надсилаються на сайт. Вони лишаються у вашому браузері до 30 днів, щоб ви могли зробити перерву, і їх можна стерти будь-коли. Результат побачить лише той, кому ви самі його надішлете.',
            )}
          </p>
        </div>
      </CardContent>
    </Card>
  );
};

export default Intro;
