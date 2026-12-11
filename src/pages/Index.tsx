import Header from '@/components/layout/Header';
import Footer from '@/components/layout/Footer';
import HeroSection from '@/components/sections/HeroSection';
import AboutSection from '@/components/sections/AboutSection';
import HelpSection from '@/components/sections/HelpSection';
import TherapyProcessSection from '@/components/sections/TherapyProcessSection';
import TopicsSection from '@/components/sections/TopicsSection';
import ServicesSection from '@/components/sections/ServicesSection';
import RulesSection from '@/components/sections/RulesSection';
import FAQSection from '@/components/sections/FAQSection';
import ContactSection from '@/components/sections/ContactSection';
import usePageSEO from '@/hooks/usePageSEO';
import { seoFor } from '@/config/seoPages';

const Index = () => {
  usePageSEO(seoFor('/'));

  return (
    <div className="min-h-[100dvh] pattern-bg">
      <div>
        <div id="scroll-sentinel" className="absolute top-0 left-0 w-full h-[1px]" />
        <Header />
        <main>
          <HeroSection />
          <AboutSection />
          <HelpSection />
          <TherapyProcessSection />
          <TopicsSection />
          <ServicesSection />
          <RulesSection />
          <FAQSection />
          <ContactSection />
        </main>
        <Footer />
      </div>
    </div>
  );
};

export default Index;
