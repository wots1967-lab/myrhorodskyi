import { useId, type RefObject } from 'react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { MAX_AGE, MIN_AGE, validAge, type Sex } from '@/lib/bigFive/scoring';
import { MAX_NAME } from '@/lib/bigFive/share';

export interface Person {
  sex: Sex | '';
  age: string;
  name: string;
}

const SEXES: { id: Sex; label: string }[] = [
  { id: 'f', label: 'Жінка' },
  { id: 'm', label: 'Чоловік' },
  { id: 'x', label: 'Не вказувати' },
];

interface PersonFieldsProps {
  person: Person;
  onChange: (p: Person) => void;
  /** Показувати, що саме не заповнено. */
  showErrors: boolean;
  ageRef?: RefObject<HTMLInputElement>;
  sexRef?: RefObject<HTMLButtonElement>;
}

/** Вік, стать та ім’я: на вступі й на екрані результату. */
const PersonFields = ({ person, onChange, showErrors, ageRef, sexRef }: PersonFieldsProps) => {
  const id = useId();
  const ageError = showErrors && !validAge(person.age);
  const sexError = showErrors && !person.sex;
  return (
    <>
      <div className="grid gap-5 sm:grid-cols-[7rem_1fr]">
        <div>
          <label htmlFor={`${id}-age`} className="mb-2 block text-sm font-medium text-foreground">
            Вік
          </label>
          <Input
            ref={ageRef}
            id={`${id}-age`}
            inputMode="numeric"
            autoComplete="off"
            maxLength={2}
            value={person.age}
            onChange={(e) => onChange({ ...person, age: e.target.value.replace(/\D/g, '') })}
            aria-invalid={ageError}
            aria-describedby={ageError ? `${id}-age-error` : undefined}
            className={cn('h-12 text-base md:text-base', ageError && 'border-destructive')}
          />
        </div>
        <div>
          <span id={`${id}-sex`} className="mb-2 block text-sm font-medium text-foreground">
            Стать
          </span>
          <div role="group" aria-labelledby={`${id}-sex`} className="grid grid-cols-3 gap-2">
            {SEXES.map((s, i) => (
              <button
                key={s.id}
                ref={i === 0 ? sexRef : undefined}
                type="button"
                aria-pressed={person.sex === s.id}
                onClick={() => onChange({ ...person, sex: s.id })}
                className={cn(
                  'min-h-12 rounded-md border px-1 text-[13px] leading-tight transition-colors min-[360px]:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 sm:text-base',
                  person.sex === s.id
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-input bg-background text-foreground hover:border-primary/50',
                  sexError && 'border-destructive',
                )}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>
        <div className="sm:col-span-2">
          <label htmlFor={`${id}-name`} className="mb-2 block text-sm font-medium text-foreground">
            Ім’я для звіту <span className="font-normal text-muted-foreground">(необов’язково)</span>
          </label>
          <Input
            id={`${id}-name`}
            autoComplete="off"
            maxLength={MAX_NAME}
            value={person.name}
            onChange={(e) => onChange({ ...person, name: e.target.value })}
            className="h-12 text-base md:text-base"
          />
        </div>
      </div>
      <div aria-live="polite" className="text-sm font-medium text-red-700">
        {ageError && (
          <p id={`${id}-age-error`} className="mt-3">
            Вкажіть вік від {MIN_AGE} до {MAX_AGE} років.
          </p>
        )}
        {sexError && <p className="mt-3">Оберіть стать або «Не вказувати».</p>}
      </div>
    </>
  );
};

export default PersonFields;
