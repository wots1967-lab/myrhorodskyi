// Статичні HTML-версії сторінок для пошуковиків і AI-помічників.
//
// Сайт — односторінковий застосунок на React: без JavaScript кожна адреса
// віддає той самий index.html з назвою, описом і canonical головної.
// Google частину сторінок через це вважав копіями головної, а ChatGPT,
// Claude, Perplexity та інші AI-боти JavaScript не запускають взагалі
// і бачили порожню сторінку.
//
// Після збірки (vite build) цей модуль для кожної адреси з
// src/config/seoPages.ts кладе в dist окремий HTML-файл, у якому вже є:
//  - свої <title>, description, canonical, hreflang, Open Graph;
//  - свої структуровані дані (Quiz, BreadcrumbList, FAQPage на головній);
//  - короткий текст сторінки всередині <div id="root">.
// Коли завантажується JavaScript, React замінює цей текст звичайним сайтом,
// тож відвідувачі бачать те саме, що й раніше.
//
// Також тут збирається llms.txt — короткий опис сайту для AI-помічників.

import { seoPages, SITE_URL, SITE_NAME, isTestPath, type PageSEO } from '../src/config/seoPages';
import { FAQ_ITEMS } from '../src/config/faq';
import { PRICE_EUR, SESSION_MINUTES } from '../src/config/pricing';
import { BOT_URL } from '../src/lib/links';
import { sitemapRoutes } from './sitemap-routes';

// Теми з розділу «З чим я працюю» на головній (src/components/sections/HelpSection.tsx).
// Змінюєш там назви — онови й тут.
const HELP_TOPICS = [
  'Тривога та панічні атаки',
  'Вигорання та втрата сенсу',
  'Стосунки та конфлікти',
  'Криза ідентичності',
  'Міграція та адаптація',
  'Самооцінка та внутрішня критика',
];

const APPROACH =
  'Інтегративний підхід: когнітивно-поведінкова терапія (КПТ), схема-терапія, IFS (внутрішні сімейні системи), юнгіанський аналіз і транзактний аналіз.';

// ---------- допоміжне ----------

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** JSON усередині <script>: не даємо тексту закрити тег. */
const jsonForScript = (data: unknown) => JSON.stringify(data).replace(/</g, '\\u003c');

const urlOf = (path: string) => (path === '/' ? `${SITE_URL}/` : `${SITE_URL}${path}`);

/** Тести, які показуються у списку тестів і є в sitemap (без прихованих). */
export function publicTestPaths(): string[] {
  return sitemapRoutes.map((r) => r.path).filter((p) => isTestPath(p) && seoPages[p]);
}

function minutesOf(page: PageSEO): number | null {
  const d = page.jsonLd?.timeRequired;
  const m = typeof d === 'string' ? d.match(/^PT(\d+)M$/) : null;
  return m ? Number(m[1]) : null;
}

function questionsOf(page: PageSEO): number | null {
  const n = page.jsonLd?.numberOfQuestions;
  return typeof n === 'number' ? n : null;
}

// ---------- <head> ----------

function setMeta(html: string, attr: 'name' | 'property', key: string, value: string): string {
  const re = new RegExp(`<meta\\s+${attr}="${key.replace(/[:.]/g, '\\$&')}"\\s+content="[^"]*"\\s*/?>`);
  const tag = `<meta ${attr}="${key}" content="${esc(value)}" />`;
  return re.test(html) ? html.replace(re, tag) : html.replace('</head>', `    ${tag}\n  </head>`);
}

function breadcrumbs(path: string, page: PageSEO) {
  const items = [{ name: 'Головна', url: `${SITE_URL}/` }];
  if (isTestPath(path)) items.push({ name: 'Психологічні тести', url: `${SITE_URL}/tests` });
  items.push({ name: page.h1, url: urlOf(path) });
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, item: it.url })),
  };
}

function faqJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: FAQ_ITEMS.map((f) => ({
      '@type': 'Question',
      name: f.question,
      acceptedAnswer: { '@type': 'Answer', text: f.answer },
    })),
  };
}

function headFor(baseHtml: string, path: string, page: PageSEO): string {
  const url = urlOf(path);
  const image = page.ogImage || `${SITE_URL}/og-image.jpg`;
  let html = baseHtml;

  html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(page.title)}</title>`);
  html = setMeta(html, 'name', 'description', page.description);
  if (page.keywords) html = setMeta(html, 'name', 'keywords', page.keywords);
  html = setMeta(html, 'property', 'og:title', page.title);
  html = setMeta(html, 'property', 'og:description', page.description);
  html = setMeta(html, 'property', 'og:url', url);
  html = setMeta(html, 'property', 'og:type', page.ogType || 'website');
  html = setMeta(html, 'property', 'og:image', image);
  html = setMeta(html, 'name', 'twitter:title', page.title);
  html = setMeta(html, 'name', 'twitter:description', page.description);
  html = setMeta(html, 'name', 'twitter:image', image);

  html = html.replace(/<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/, `<link rel="canonical" href="${url}" />`);
  html = html.replace(
    /<link\s+rel="alternate"\s+hreflang="([^"]+)"\s+href="[^"]*"\s*\/?>/g,
    (_m, lang) => `<link rel="alternate" hreflang="${lang}" href="${url}" />`,
  );

  const scripts: string[] = [];
  // Дані тесту: той самий атрибут, що ставить usePageSEO, — React замінить, а не продублює.
  if (page.jsonLd) {
    scripts.push(`<script type="application/ld+json" data-page-jsonld="true">${jsonForScript(page.jsonLd)}</script>`);
  }
  if (path === '/') {
    scripts.push(`<script type="application/ld+json" data-prerendered-jsonld="/">${jsonForScript(faqJsonLd())}</script>`);
  } else {
    scripts.push(
      `<script type="application/ld+json" data-prerendered-jsonld="${esc(path)}">${jsonForScript(breadcrumbs(path, page))}</script>`,
    );
  }
  html = html.replace('</head>', `    ${scripts.join('\n    ')}\n  </head>`);
  return html;
}

// ---------- текст сторінки ----------

const link = (href: string, text: string) => `<a href="${esc(href)}">${esc(text)}</a>`;

function testsList(exclude?: string): string {
  const items = publicTestPaths()
    .filter((p) => p !== exclude)
    .map((p) => `<li>${link(p, seoPages[p].h1)}</li>`)
    .join('');
  return `<ul>${items}</ul>`;
}

function bookingParagraph(): string {
  return `<p>Записатися на онлайн-консультацію: ${link(BOT_URL, 'Telegram-бот запису')} або особисто в Telegram ${link('https://t.me/sigurdpsy', '@sigurdpsy')}.</p>`;
}

function homeBody(page: PageSEO): string {
  const p = PRICE_EUR;
  return [
    `<h1>${esc(page.h1)}</h1>`,
    `<p>${esc(page.description)}</p>`,
    `<h2>Про мене</h2>`,
    `<p>Мене звуть Сергій Миргородський, я психолог. ${esc(APPROACH)} Понад 5 років практики і 4200+ проведених сесій. Мій головний принцип — працювати на те, щоб людина навчилася справлятися з більшістю ситуацій самостійно.</p>`,
    `<h2>З чим я працюю</h2>`,
    `<ul>${HELP_TOPICS.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`,
    `<h2>Послуги та ціни</h2>`,
    `<ul>`,
    `<li>Індивідуальна сесія — ${p.consultation} € (${SESSION_MINUTES} хвилин, онлайн, один на один)</li>`,
    `<li>Пакет «5 сесій» — ${p.pack5} €</li>`,
    `<li>Пакет «10 сесій» — ${p.pack10} €</li>`,
    `<li>Особисте наставництво — ${p.mentorship} €</li>`,
    `</ul>`,
    bookingParagraph(),
    `<h2>Часті питання</h2>`,
    FAQ_ITEMS.map((f) => `<h3>${esc(f.question)}</h3><p>${esc(f.answer)}</p>`).join(''),
    `<h2>Безкоштовні психологічні тести</h2>`,
    testsList(),
  ].join('\n');
}

function testBody(path: string, page: PageSEO): string {
  const q = questionsOf(page);
  const min = minutesOf(page);
  const facts = [
    q ? `<li>Кількість питань: ${q}</li>` : '',
    min ? `<li>Орієнтовний час: ${min} хв</li>` : '',
    `<li>Безкоштовно, українською, онлайн</li>`,
  ].join('');
  return [
    `<nav>${link('/', 'Головна')} / ${link('/tests', 'Психологічні тести')}</nav>`,
    `<h1>${esc(page.h1)}</h1>`,
    `<p>${esc(page.description)}</p>`,
    `<ul>${facts}</ul>`,
    `<p>Тест розміщено на сайті психолога Сергія Миргородського. ${esc(APPROACH)}</p>`,
    bookingParagraph(),
    `<h2>Інші тести</h2>`,
    testsList(path),
  ].join('\n');
}

function testsIndexBody(page: PageSEO): string {
  const items = publicTestPaths()
    .map((p) => `<li>${link(p, seoPages[p].h1)} — ${esc(seoPages[p].description)}</li>`)
    .join('');
  return [`<h1>${esc(page.h1)}</h1>`, `<p>${esc(page.description)}</p>`, `<ul>${items}</ul>`, bookingParagraph()].join('\n');
}

function simpleBody(page: PageSEO): string {
  return [`<nav>${link('/', 'Головна')}</nav>`, `<h1>${esc(page.h1)}</h1>`, `<p>${esc(page.description)}</p>`, bookingParagraph()].join('\n');
}

export function bodyFor(path: string, page: PageSEO): string {
  const inner =
    path === '/' ? homeBody(page) : path === '/tests' ? testsIndexBody(page) : isTestPath(path) ? testBody(path, page) : simpleBody(page);
  // Скромне оформлення: текст видно лише мить, поки не завантажиться сам сайт.
  return `<main data-prerendered style="max-width:46rem;margin:0 auto;padding:6rem 1.25rem 4rem;line-height:1.6">\n${inner}\n</main>`;
}

/** Повний HTML для однієї адреси на основі зібраного dist/index.html. */
export function renderPage(baseHtml: string, path: string): string {
  const page = seoPages[path];
  if (!page) throw new Error(`Немає SEO-даних для ${path}`);
  const withHead = headFor(baseHtml, path, page);
  const root = /<div id="root"><\/div>/;
  if (!root.test(withHead)) throw new Error('У dist/index.html не знайдено порожній <div id="root"></div>');
  return withHead.replace(root, `<div id="root">${bodyFor(path, page)}</div>`);
}

/**
 * Куди записати HTML адреси. Різні хостинги шукають файл по-різному,
 * тому кладемо обидва варіанти: /tests/x.html і /tests/x/index.html.
 * Головна — сам dist/index.html.
 */
export function outputFilesFor(path: string): string[] {
  if (path === '/') return ['index.html'];
  const rel = path.replace(/^\//, '');
  return [`${rel}.html`, `${rel}/index.html`];
}

// ---------- llms.txt ----------

export function buildLlmsTxt(): string {
  const p = PRICE_EUR;
  const lines: string[] = [];
  lines.push(`# ${SITE_NAME}`);
  lines.push('');
  lines.push(
    `> Сергій Миргородський — психолог, онлайн-консультації українською для людей в Україні та за кордоном. ${APPROACH} На сайті також є безкоштовні психологічні тести українською.`,
  );
  lines.push('');
  lines.push(`- З чим працює: ${HELP_TOPICS.join('; ')}.`);
  lines.push(
    `- Формат: онлайн, відео- або аудіозв'язок, один на один. Індивідуальна сесія — ${SESSION_MINUTES} хвилин, ${p.consultation} €; пакет 5 сесій — ${p.pack5} €; пакет 10 сесій — ${p.pack10} €; особисте наставництво — ${p.mentorship} €.`,
  );
  lines.push(`- Запис: Telegram-бот ${BOT_URL} або особисто в Telegram https://t.me/sigurdpsy`);
  lines.push(
    '- Не працює з психотичними розладами, залежностями від речовин і важкими психіатричними діагнозами, що потребують ліків; у таких випадках перенаправляє до профільного спеціаліста. Не виписує рецепти.',
  );
  lines.push('');
  lines.push('## Головне');
  lines.push('');
  for (const path of ['/', '/tests', '/resources']) {
    const pg = seoPages[path];
    if (pg) lines.push(`- [${pg.h1}](${urlOf(path)}): ${pg.description}`);
  }
  lines.push('');
  lines.push('## Безкоштовні психологічні тести');
  lines.push('');
  for (const path of publicTestPaths()) {
    const pg = seoPages[path];
    lines.push(`- [${pg.h1}](${urlOf(path)}): ${pg.description}`);
  }
  lines.push('');
  lines.push('## Інше');
  lines.push('');
  for (const path of ['/privacy', '/terms']) {
    const pg = seoPages[path];
    if (pg) lines.push(`- [${pg.h1}](${urlOf(path)})`);
  }
  lines.push('');
  return lines.join('\n');
}
