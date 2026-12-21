/**
 * The showcase section: one book at a time, chosen by tab. Pages are images with a sharper
 * version for zoom, which is how most people will use the library.
 */
import { type Flipbook, mountImages } from './books';
import { showcase } from './content/showcase';
import { bookWords, runtime } from './content/ui';
import { pageLocale } from './i18n';
import { $, tablist } from './ui';

export function setUpShowcase() {
  const locale = pageLocale();
  const container = $('#showcase-book');
  const tabs = $('#showcase [role="tablist"]');
  const title = $('#showcase-title-book');
  const body = $('#showcase-body');
  const credit = $('#showcase-credit');
  if (!container || !tabs) return;

  let book: Flipbook | undefined;
  const show = (id: string) => {
    const item = showcase.find((entry) => entry.id === id);
    if (!item) return;
    book?.destroy();
    container.replaceChildren();
    const pages = Array.from({ length: item.pages }, (_, index) => ({
      src: `/showcase/${item.id}/${index + 1}.jpg`,
      srcLarge: `/showcase/${item.id}/${index + 1}@2x.jpg`,
      alt: runtime.pageOf[locale](item.title[locale], index + 1),
    }));
    book = mountImages(container, pages, item.size[0] / item.size[1], {
      navButtons: true,
      ...item.options,
      label: bookWords[locale].label(item.title[locale]),
    });
    if (title) title.textContent = item.title[locale];
    if (body) body.textContent = item.body[locale];
    if (credit) {
      credit.textContent = item.credit?.[locale] ?? '';
      credit.hidden = !item.credit;
    }
  };

  tablist(tabs, (tab) => show(tab.dataset.book ?? ''));

  // Built when the section comes near, so its images don't compete with the hero's
  new IntersectionObserver(
    ([entry], observer) => {
      if (!entry?.isIntersecting) return;
      observer.disconnect();
      show(showcase[0]!.id);
    },
    { rootMargin: '400px 0px' },
  ).observe(container);
}
