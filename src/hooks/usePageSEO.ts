import { useEffect } from 'react';
import { SITE_URL, SITE_NAME } from '@/config/seoPages';

interface SEOProps {
  title: string;
  description: string;
  canonical?: string;
  keywords?: string;
  ogType?: string;
  ogImage?: string;
  jsonLd?: Record<string, unknown>;
}

const DEFAULT_OG_IMAGE = `${SITE_URL}/og-image.jpg`;

const usePageSEO = ({ title, description, canonical, keywords, ogType = 'website', ogImage, jsonLd }: SEOProps) => {
  useEffect(() => {
    document.title = title;

    const setMeta = (name: string, content: string, property = false) => {
      const attr = property ? 'property' : 'name';
      let el = document.querySelector(`meta[${attr}="${name}"]`) as HTMLMetaElement | null;
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, name);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };

    // Basic meta
    setMeta('description', description);
    if (keywords) setMeta('keywords', keywords);

    // Open Graph
    setMeta('og:title', title, true);
    setMeta('og:description', description, true);
    setMeta('og:type', ogType, true);
    setMeta('og:locale', 'uk_UA', true);
    setMeta('og:site_name', SITE_NAME, true);
    setMeta('og:image', ogImage || DEFAULT_OG_IMAGE, true);

    // Twitter Card
    setMeta('twitter:card', 'summary_large_image');
    setMeta('twitter:title', title);
    setMeta('twitter:description', description);
    setMeta('twitter:image', ogImage || DEFAULT_OG_IMAGE);

    // Canonical & og:url
    if (canonical) {
      setMeta('og:url', canonical, true);
      let link = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
      if (!link) {
        link = document.createElement('link');
        link.setAttribute('rel', 'canonical');
        document.head.appendChild(link);
      }
      link.setAttribute('href', canonical);
      // Мовні альтернативи (hreflang) мають вказувати на цю ж сторінку
      document
        .querySelectorAll('link[rel="alternate"][hreflang]')
        .forEach((el) => el.setAttribute('href', canonical));
    }

    // Збірка вкладає в HTML кожної адреси її власні структуровані дані
    // (data-prerendered-jsonld="/шлях"). Після переходу всередині сайту
    // прибираємо ті, що належать іншій сторінці.
    const norm = (p: string) => (p.length > 1 ? p.replace(/\/+$/, '') : p);
    const here = norm(window.location.pathname);
    document.querySelectorAll('script[data-prerendered-jsonld]').forEach((el) => {
      if (norm(el.getAttribute('data-prerendered-jsonld') || '') !== here) el.remove();
    });

    // JSON-LD structured data
    if (jsonLd) {
      const existingScript = document.querySelector('script[data-page-jsonld]');
      if (existingScript) existingScript.remove();
      
      const script = document.createElement('script');
      script.type = 'application/ld+json';
      script.setAttribute('data-page-jsonld', 'true');
      script.textContent = JSON.stringify(jsonLd);
      document.head.appendChild(script);

      return () => {
        script.remove();
      };
    }
  }, [title, description, canonical, keywords, ogType, ogImage, jsonLd]);
};

export default usePageSEO;

// Генератор структурованих даних для тестів тепер живе в src/config/seoPages.ts
export { createTestJsonLd } from '@/config/seoPages';
