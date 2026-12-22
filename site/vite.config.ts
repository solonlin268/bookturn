import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import { LOCALE_INFO, LOCALES } from './src/i18n';
import { PAGES, pagePath, ROUTES, routeFromPath } from './src/pages';
import { site } from './src/content/site';
import { escape, slots, values } from './src/render';

const root = import.meta.dirname;
const pkg = JSON.parse(readFileSync(resolve(root, '../package.json'), 'utf8')) as { version: string };

/** Every address but the home page in English is built from a template that lives elsewhere */
const pageFile = (path: string) => resolve(root, `.${path}index.html`);
const generated = new Map(
  ROUTES.filter((route) => route.path !== '/').map((route) => [pageFile(route.path), resolve(root, route.template)]),
);

/**
 * Fills the templates (src/pages.ts) from src/content, once per language: <!--@slot--> with
 * rendered sections, {{key}} with brand values and the page's own words. All but the English home
 * page don't exist on disk: the build reads their template, and the dev server serves them at
 * their addresses, /zh-hant/ etc.
 * The content files are imported by this config, so Vite restarts the dev server when they change.
 */
function content(): Plugin {
  return {
    name: 'site-content',
    config: () => ({
      build: {
        rollupOptions: {
          input: {
            ...Object.fromEntries(ROUTES.map((route) => [`${route.id}-${route.locale}`, pageFile(route.path)])),
            // Cloudflare Pages serves it, with status 404, for any address that isn't a page
            notFound: resolve(root, '404.html'),
          },
        },
      },
    }),
    resolveId: (id) => (generated.has(id) ? id : undefined),
    load: (id) => (generated.has(id) ? readFileSync(generated.get(id)!, 'utf8') : undefined),
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        const url = request.url ?? '/';
        const path = url.split('?')[0]!;
        const template = generated.get(pageFile(path.replace(/index\.html$/, '')));
        if (!template) return next();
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
      const links = (id: (typeof PAGES)[number]['id']) =>
        LOCALES.map(
          (locale) =>
            `    <xhtml:link rel="alternate" hreflang="${LOCALE_INFO[locale].lang}" href="${site.url}${pagePath(id, locale)}"/>`,
        ).join('\n');
      const urls = ROUTES.map(
        (route) => `  <url>\n    <loc>${site.url}${route.path}</loc>\n    <lastmod>${today}</lastmod>\n${links(route.id)}\n  </url>`,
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
        const { id, locale } = routeFromPath(context.path);
        const sections = slots(locale, pkg.version, id);
        const words = values(pkg.version, locale, id);
        const fill = (text: string) => text.replace(/<!--@(\w+)-->/g, (match, key: string) => sections[key] ?? match);
        // Twice: the shared header and footer have slots of their own
        return fill(fill(html))
          .replace(/\{\{(\w+)\}\}/g, (match, key: string) => (key in words ? escape(words[key]!) : match));
      },
    },
  };
}

export default defineConfig({
  plugins: [content()],
  build: { outDir: 'dist', emptyOutDir: true },
});
