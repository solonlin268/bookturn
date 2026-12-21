/**
 * The site's languages. Each one is a static page built from the same index.html: English at /,
 * the others under their own folder (see vite.config.ts). Text in the content files is written as
 * `t(english, traditional, simplified)`, so a missing translation is a type error.
 */
export const LOCALES = ['en', 'zh-hant', 'zh-hans'] as const;
export type Locale = (typeof LOCALES)[number];

export const LOCALE_INFO: Record<Locale, { lang: string; path: string; name: string; og: string }> = {
  en: { lang: 'en', path: '/', name: 'English', og: 'en_US' },
  'zh-hant': { lang: 'zh-Hant', path: '/zh-hant/', name: '繁體中文', og: 'zh_TW' },
  'zh-hans': { lang: 'zh-Hans', path: '/zh-hans/', name: '简体中文', og: 'zh_CN' },
};

/** One piece of text in every language */
export type Text = Record<Locale, string>;
/** Text made from values, in every language */
export type TextFn<A extends unknown[]> = Record<Locale, (...args: A) => string>;

export const t = (en: string, hant: string, hans: string): Text => ({ en, 'zh-hant': hant, 'zh-hans': hans });

/** Which language a page path is in: /zh-hant/… and /zh-hans/…, English otherwise */
export function localeFromPath(path: string): Locale {
  const folder = path.split('/')[1];
  return LOCALES.find((locale) => locale !== 'en' && locale === folder) ?? 'en';
}

/** The language of the page in the browser, as the build wrote it on <html data-locale> */
export function pageLocale(): Locale {
  const locale = document.documentElement.dataset.locale;
  return LOCALES.includes(locale as Locale) ? (locale as Locale) : 'en';
}
