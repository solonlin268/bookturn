import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import { LOCALE_INFO, LOCALES, localeFromPath } from './src/i18n';
import { site } from './src/content/site';
import { escape, slots, values } from './src/render';

const root = import.meta.dirname;
const template = resolve(root, 'index.html');
const pkg = JSON.parse(readFileSync(resolve(root, '../package.json'), 'utf8')) as { version: string };

/** Every language but English is a page in its own folder, built from the same index.html */
const translated = LOCALES.filter((locale) => locale !== 'en');
const pageFile = (locale: (typeof translated)[number]) => resolve(root, `.${LOCALE_INFO[locale].path}index.html`);
const isTranslatedPage = (id: string) => translated.some((locale) => pageFile(locale) === id);

/**
 * Fills index.html from src/content, once per language: <!--@slot--> with rendered sections,
 * {{key}} with brand values and the page's own words. The pages for other languages don't exist
 * on disk: the build reads index.html for them, and the dev server serves them at /zh-hant/ etc.
 * The content files are imported by this config, so Vite restarts the dev server when they change.
 */
function content(): Plugin {
  return {
    name: 'site-content',
    config: () => ({
      build: {
        rollupOptions: {
          input: {
            main: template,
            ...Object.fromEntries(translated.map((locale) => [locale, pageFile(locale)])),
            // Cloudflare Pages serves it, with status 404, for any address that isn't a page
            notFound: resolve(root, '404.html'),
          },
        },
      },
    }),
    resolveId: (id) => (isTranslatedPage(id) ? id : undefined),
    load: (id) => (isTranslatedPage(id) ? readFileSync(template, 'utf8') : undefined),
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        const url = request.url ?? '/';
        const path = url.split('?')[0]!;
        const locale = localeFromPath(path);
        if (locale === 'en' || !/^\/[\w-]+\/(index\.html)?$/.test(path)) return next();
        try {
          const html = await server.transformIndexHtml(path, readFileSync(template, 'utf8'), request.originalUrl);
          response.setHeader('Content-Type', 'text/html');
          response.end(html);
        } catch (error) {
          next(error);
        }
      });
    },
    // For search engines: every language's page, each listing the others, and where to find them
    generateBundle() {
      const today = new Date().toISOString().slice(0, 10);
      const links = LOCALES.map(
        (locale) =>
          `    <xhtml:link rel="alternate" hreflang="${LOCALE_INFO[locale].lang}" href="${site.url}${LOCALE_INFO[locale].path}"/>`,
      ).join('\n');
      const urls = LOCALES.map(
        (locale) =>
          `  <url>\n    <loc>${site.url}${LOCALE_INFO[locale].path}</loc>\n    <lastmod>${today}</lastmod>\n${links}\n  </url>`,
      ).join('\n');
      this.emitFile({
        type: 'asset',
        fileName: 'sitemap.xml',
        source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls}\n</urlset>\n`,
      });
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: `User-agent: *\nAllow: /\n\nSitemap: ${site.url}/sitemap.xml\n` });
    },
    transformIndexHtml: {
      order: 'pre',
      handler(html, context) {
        const locale = localeFromPath(context.path);
        const sections = slots(locale, pkg.version);
        const words = values(pkg.version, locale);
        return html
          .replace(/<!--@(\w+)-->/g, (match, key: string) => sections[key] ?? match)
          .replace(/\{\{(\w+)\}\}/g, (match, key: string) => (key in words ? escape(words[key]!) : match));
      },
    },
  };
}

export default defineConfig({
  plugins: [content()],
  build: { outDir: 'dist', emptyOutDir: true },
});
