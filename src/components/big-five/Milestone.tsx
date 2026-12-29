import { useEffect, useRef } from 'react';
import { ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { glue } from '@/lib/bigFive/text';

/** Зупинка після 120 тверджень повної версії: базовий профіль уже можна порахувати. */
const Milestone = ({ onContinue, onFinish }: { onContinue: () => void; onFinish: () => void }) => {
  const title = useRef<HTMLHeadingElement>(null);
  const shownAt = useRef(performance.now());
  useEffect(() => title.current?.focus(), []);
  // кнопки з’являються під пальцем, що саме відповідав на 120-те твердження: випадковий другий дотик не рахуємо
  const guard = (act: () => void) => () => performance.now() - shownAt.current > 450 && act();
  return (
    <Card className="mx-auto max-w-2xl border-border shadow-md">
      <CardContent className="space-y-6 p-6 pt-8 text-center sm:p-10">
        <h2 ref={title} tabIndex={-1} className="font-display text-2xl font-semibold text-foreground outline-none md:text-3xl">
          Базову частину пройдено
        </h2>
        <p className="mx-auto max-w-md leading-relaxed text-muted-foreground">
          {glue(
            'Профіль уже можна порахувати. Ще 180 тверджень зроблять його точнішим, надто для 30 окремих граней: замість чотирьох відповідей на кожну буде десять.',
          )}
        </p>
        <div className="mx-auto flex max-w-sm flex-col gap-3">
          <Button variant="cta" size="lg" onClick={guard(onContinue)} className="h-auto min-h-12 whitespace-normal py-2.5">
            Продовжити до повного профілю
            <ArrowRight className="h-5 w-5" />
          </Button>
          <Button variant="outline" size="lg" onClick={guard(onFinish)}
            className="h-auto min-h-12 whitespace-normal py-2.5 [@media(hover:none)]:hover:bg-background [@media(hover:none)]:hover:text-foreground"
          >
            Показати результат зараз
          </Button>
        </div>
        <p className="text-sm text-muted-foreground">
          {glue('Можна зробити й перерву: закрийте сторінку, а потім відкрийте її в цьому самому браузері.')}
        </p>
      </CardContent>
    </Card>
  );
};

export default Milestone;
