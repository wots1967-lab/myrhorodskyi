import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import fs from "fs";
import { componentTagger } from "lovable-tagger";
import { buildSitemapXml } from "./scripts/sitemap-routes";
import { renderPage, outputFilesFor, buildLlmsTxt } from "./scripts/prerender-seo";
import { seoPages } from "./src/config/seoPages";
import { htmlPriceTokens } from "./src/config/pricing";
import { mcpPlugin } from "@lovable.dev/mcp-js/stacks/supabase/vite";

function sitemapPlugin() {
  const writeSitemap = () => {
    const xml = buildSitemapXml();
    const target = path.resolve(__dirname, "public", "sitemap.xml");
    fs.writeFileSync(target, xml, "utf-8");
    // llms.txt — короткий опис сайту для AI-помічників (див. scripts/prerender-seo.ts)
    fs.writeFileSync(path.resolve(__dirname, "public", "llms.txt"), buildLlmsTxt(), "utf-8");
  };
  return {
    name: "generate-sitemap",
    buildStart() {
      writeSitemap();
    },
    configureServer() {
      writeSitemap();
    },
  };
}

// Підставляє ціни з src/config/pricing.ts у токени {{PRICE_...}} в index.html
// (структуровані дані для Google), щоб ціна жила в одному місці.
function pricingPlugin() {
  return {
    name: "inject-pricing",
    transformIndexHtml(html: string) {
      const tokens = htmlPriceTokens();
      return html.replace(/\{\{([A-Z0-9_]+)\}\}/g, (match, key: string) =>
        key in tokens ? tokens[key] : match
      );
    },
  };
}

// Після збірки створює окремий HTML для кожної адреси з src/config/seoPages.ts:
// зі своїми назвою, описом, canonical і текстом сторінки, щоб Google та
// AI-пошук (ChatGPT, Claude, Perplexity) бачили зміст без JavaScript.
function prerenderSeoPlugin() {
  let outDir = "dist";
  return {
    name: "prerender-seo",
    apply: "build" as const,
    configResolved(config: { root: string; build: { outDir: string } }) {
      outDir = path.resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      const indexFile = path.join(outDir, "index.html");
      if (!fs.existsSync(indexFile)) return;
      const baseHtml = fs.readFileSync(indexFile, "utf-8");
      for (const route of Object.keys(seoPages)) {
        const html = renderPage(baseHtml, route);
        for (const rel of outputFilesFor(route)) {
          const file = path.join(outDir, rel);
          fs.mkdirSync(path.dirname(file), { recursive: true });
          fs.writeFileSync(file, html, "utf-8");
        }
      }
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
    hmr: {
      overlay: false,
    },
  },
  plugins: [
    react(),
    sitemapPlugin(),
    pricingPlugin(),
    prerenderSeoPlugin(),
    mcpPlugin(),
    mode === "development" && componentTagger(),
  ].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
