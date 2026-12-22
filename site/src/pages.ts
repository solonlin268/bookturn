/**
 * The site's pages. Each is one template, built once per language: English at its own address, the
 * others under their language's folder. Used by the build (vite.config.ts) and for links.
 */
import { LOCALE_INFO, LOCALES, type Locale, localeFromPath } from './i18n';

export type PageId = 'home' | 'pageFlip';

interface Page {
  id: PageId;
  /** Address below the language's folder: '' or ending in a slash */
  slug: string;
  /** From site/ */
  template: string;
}

export const PAGES: Page[] = [
  { id: 'home', slug: '', template: 'index.html' },
  { id: 'pageFlip', slug: 'migrate-from-page-flip/', template: 'src/pages/page-flip.html' },
];

export const pagePath = (id: PageId, locale: Locale) =>
  `${LOCALE_INFO[locale].path}${PAGES.find((page) => page.id === id)!.slug}`;

/** Every address of the site, with the page and language it shows */
export const ROUTES = PAGES.flatMap((page) =>
  LOCALES.map((locale) => ({ ...page, locale, path: pagePath(page.id, locale) })),
);

/** What an address shows; anything unknown (the 404 page) counts as the home page */
export function routeFromPath(path: string): { id: PageId; locale: Locale } {
  const address = path.replace(/index\.html$/, '');
  return ROUTES.find((route) => route.path === address) ?? { id: 'home', locale: localeFromPath(path) };
}
