import { useReveal } from '@/hooks/useReveal';
import { HelpCircle, LucideIcon, Clock, UserCheck, Lock, ShieldOff, Pill, MessageCircle, Banknote, Video, Languages } from 'lucide-react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { FAQ_ITEMS } from '@/config/faq';

type Faq = { question: string; icon: LucideIcon; answer: string };

const FAQSection = () => {
  const { ref, revealed } = useReveal();

  // Тексти питань — у src/config/faq.ts; тут лише іконки в тому ж порядку.
  const icons: LucideIcon[] = [HelpCircle, Clock, UserCheck, Video, Banknote, Languages, Lock, ShieldOff, Pill, MessageCircle];
  const faqs: Faq[] = FAQ_ITEMS.map((item, i) => ({ ...item, icon: icons[i] ?? HelpCircle }));

  return (
    <section className="section-padding relative z-10">
      <div className="container-custom glass-card rounded-3xl p-8 md:p-12 lg:p-16">
        <div ref={ref} className={`reveal${revealed ? ' revealed' : ''} text-center mb-16`}>
          <span className="text-secondary font-medium tracking-widest uppercase text-sm">FAQ</span>
          <h2 className="font-display text-3xl md:text-4xl lg:text-5xl font-bold text-foreground mt-3">
            Часті питання
          </h2>
        </div>
        <div className={`reveal${revealed ? ' revealed' : ''} max-w-3xl mx-auto`} style={{ transitionDelay: '150ms' }}>
          <Accordion type="single" collapsible className="space-y-4">
            {faqs.map((faq, index) => (
              <AccordionItem key={index} value={`item-${index}`}
                className="bg-card rounded-xl border border-border px-6 shadow-sm">
                <AccordionTrigger className="text-left hover:no-underline py-5">
                  <span className="flex items-center gap-3 font-display text-lg font-semibold text-foreground">
                    <faq.icon className="w-5 h-5 text-secondary shrink-0" strokeWidth={2} />
                    {faq.question}
                  </span>
                </AccordionTrigger>
                <AccordionContent className="pb-5">
                  <p className="text-muted-foreground whitespace-pre-line leading-relaxed pl-9">{faq.answer}</p>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </div>
    </section>
  );
};

export default FAQSection;
