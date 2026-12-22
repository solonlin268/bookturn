/**
 * Build-time HTML for the content files. vite.config.ts swaps each <!--@slot--> in index.html for
 * the matching function's output, once per language, so the sections are static HTML (crawlable,
 * no flash on load) and main.ts only brings them to life.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { extras, features } from './content/features';
import { type Control, controlGroups } from './content/playground';
import { guide, type Row } from './content/pageFlip';
import { offers, site } from './content/site';
import { showcase } from './content/showcase';
import { frameworks } from './content/snippets';
import { page } from './content/ui';
import { highlight } from './highlight';
import { LOCALE_INFO, LOCALES, type Locale } from './i18n';
import { pagePath, type PageId } from './pages';

export function escape(text: string) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

const live = <T extends { draft?: boolean }>(items: T[]) => items.filter((item) => !item.draft);

function renderFeatures(locale: Locale) {
  return live(features)
    .map((feature) => {
      const title = feature.title[locale];
      const demo = feature.demo
        ? `<div class="feature-demo" data-demo="${feature.id}" role="group" aria-label="${escape(title)}"></div>`
        : '';
      const chosen = feature.demo?.chosen;
      const pressed = (index: number) => (chosen === undefined ? '' : ` aria-pressed="${index === chosen}"`);
      const actions = feature.demo?.actions?.length
        ? `<div class="feature-actions">${feature.demo.actions
            .map(
              (action, index) =>
                `<button type="button" class="chip" data-action="${index}"${pressed(index)}>${escape(action.label[locale])}</button>`,
            )
            .join('')}</div>`
        : '';
      const hint = feature.hint ? `<p class="feature-hint">${escape(feature.hint[locale])}</p>` : '';
      return `<article class="feature${feature.wide ? ' feature-wide' : ''}${feature.double ? ' feature-double' : ''}" id="feature-${feature.id}">
  ${demo}
  <div class="feature-text">
    <h3>${escape(title)}</h3>
    <p>${escape(feature.body[locale])}</p>
    ${hint}${actions}
  </div>
</article>`;
    })
    .join('\n');
}

function renderExtras(locale: Locale) {
  return live(extras)
    .map((extra) => `<li><h3>${escape(extra.title[locale])}</h3><p>${escape(extra.body[locale])}</p></li>`)
    .join('\n');
}

/** Tabs over the option groups, for a phone; on wider screens every group shows (site.css) */
function renderControlTabs(locale: Locale) {
  return controlGroups
    .map(
      (group, index) =>
        `<button type="button" role="tab" aria-controls="options-${group.id}" aria-selected="${index === 0}" tabindex="${index === 0 ? 0 : -1}">${escape(group.label[locale])}</button>`,
    )
    .join('');
}

function renderControls(locale: Locale) {
  return controlGroups
    .map(
      (group, index) =>
        `<div class="control-group" id="options-${group.id}" role="group" aria-labelledby="options-${group.id}-title"${index === 0 ? '' : ' hidden'}><h3 id="options-${group.id}-title">${escape(group.label[locale])}</h3>
${renderGroup(group.controls, locale)}
</div>`,
    )
    .join('\n');
}

function renderGroup(controls: Control[], locale: Locale) {
  return controls
    .map((control) => {
      const label = escape(control.label[locale]);
      if (control.type === 'choice') {
        const options = control.choices
          .map(
            ([value, text]) =>
              `<label><input type="radio" name="${control.key}" value="${value}"${value === control.initial ? ' checked' : ''} /><span>${escape(text[locale])}</span></label>`,
          )
          .join('');
        return `<fieldset class="control control-choice"${control.ownImages ? ' data-own-images hidden' : ''}><legend>${label}</legend><div class="segmented">${options}</div></fieldset>`;
      }
      if (control.type === 'toggle') {
        return `<label class="control control-toggle"><span>${label}</span><input type="checkbox" role="switch" name="${control.key}"${control.initial ? ' checked' : ''} /></label>`;
      }
      return `<label class="control control-range"><span>${label} <output>${control.initial} ${control.unit}</output></span><input type="range" name="${control.key}" min="${control.min}" max="${control.max}" step="${control.step}" value="${control.initial}" /></label>`;
    })
    .join('\n');
}

/** Tabs for the showcase books; the first is shown on load */
function renderShowcase(locale: Locale) {
  return showcase
    .map(
      (book, index) =>
        `<button type="button" role="tab" data-book="${book.id}" aria-controls="showcase-book" aria-selected="${index === 0}" tabindex="${index === 0 ? 0 : -1}">${escape(book.label[locale])}</button>`,
    )
    .join('');
}

/** Tabs over the playground code; main.ts writes the code for the selected one */
function renderFrameworks() {
  return frameworks
    .map(
      (framework, index) =>
        `<button type="button" role="tab" data-framework="${framework.id}" aria-controls="playground-code" aria-selected="${index === 0}" tabindex="${index === 0 ? 0 : -1}">${escape(framework.label)}</button>`,
    )
    .join('');
}

/**
 * The offers section (not on the page for now, see site.ts). With a single offer it is a slim
 * band; with more it becomes a row of cards with a heading.
 */
function renderOffers(locale: Locale) {
  const current = live(offers);
  const cta = (offer: (typeof offers)[number], quiet = true) =>
    offer.cta
      ? `<a class="button${quiet ? ' button-quiet' : ''}" href="${escape(offer.cta.href)}">${escape(offer.cta.label[locale])}</a>`
      : '';
  if (current.length === 1) {
    const [offer] = current as [(typeof offers)[number]];
    return `<div class="offer-band">
  <div>
    <h2 id="license-title">${escape(offer.title[locale])} <span class="offer-price">${escape(offer.price[locale])}</span></h2>
    <p>${escape(offer.body[locale])}</p>
  </div>
  ${cta(offer)}
</div>`;
  }
  const cards = current
    .map((offer) => {
      const points = offer.points.length
        ? `<ul>${offer.points.map((point) => `<li>${escape(point[locale])}</li>`).join('')}</ul>`
        : '';
      return `<article class="offer">
  <header><h3>${escape(offer.title[locale])}</h3><p class="offer-price">${escape(offer.price[locale])}</p></header>
  <p>${escape(offer.body[locale])}</p>
  ${points}${cta(offer)}
</article>`;
    })
    .join('\n');
  return `<div class="offers-block">
  <header class="section-head"><h2 id="license-title">${escape(page.offersTitle[locale])}</h2></header>
  <div class="offers">${cards}</div>
</div>`;
}

/** The headline, its promise in vermilion */
function renderHeadline(locale: Locale) {
  const text = escape(site.tagline[locale]);
  const emphasis = escape(site.emphasis[locale]);
  return text.includes(emphasis) ? text.replace(emphasis, `<em>${emphasis}</em>`) : text;
}

/** The language menu: every language by its own name, the current one marked */
function renderLanguages(locale: Locale, id: PageId) {
  const links = LOCALES.map((other) => {
    const { lang, name } = LOCALE_INFO[other];
    const current = other === locale ? ' aria-current="true"' : '';
    return `<li><a href="${pagePath(id, other)}" hreflang="${lang}" lang="${lang}" data-language${current}>${escape(name)}</a></li>`;
  }).join('');
  const name = escape(LOCALE_INFO[locale].name);
  return `<details class="language">
  <summary aria-label="${escape(page.language[locale])}: ${name}">${name}</summary>
  <ul>${links}</ul>
</details>`;
}

/** <link rel="alternate"> to every language, for search engines */
function renderAlternates(id: PageId) {
  const links = LOCALES.map(
    (locale) => `<link rel="alternate" hreflang="${LOCALE_INFO[locale].lang}" href="${site.url}${pagePath(id, locale)}" />`,
  );
  links.push(`<link rel="alternate" hreflang="x-default" href="${site.url}${pagePath(id, 'en')}" />`);
  return links.join('\n    ');
}

/** The 404 page's message, in every language: the address doesn't say which one the reader wants */
function renderNotFound() {
  return LOCALES.map((locale) => {
    const { lang, path } = LOCALE_INFO[locale];
    return `<section lang="${lang}">
  <h2>${escape(page.notFoundTitle[locale])}</h2>
  <p>${escape(page.notFoundBody[locale])}</p>
  <a class="button button-accent" href="${path}">${escape(page.notFoundHome[locale])}</a>
</section>`;
  }).join('\n');
}

/** The other languages' share cards, for Open Graph */
function renderOgLocales(locale: Locale) {
  return LOCALES.filter((other) => other !== locale)
    .map((other) => `<meta property="og:locale:alternate" content="${LOCALE_INFO[other].og}" />`)
    .join('\n    ');
}

/** What the page is about, for search engines: the library and where its code lives, or the guide */
function renderStructuredData(locale: Locale, version: string, id: PageId) {
  const shared = {
    '@context': 'https://schema.org',
    url: `${site.url}${pagePath(id, locale)}`,
    inLanguage: LOCALE_INFO[locale].lang,
    author: { '@type': 'Person', name: site.author },
  };
  const data =
    id === 'home'
      ? {
          ...shared,
          '@type': 'SoftwareSourceCode',
          name: site.name,
          description: site.summary[locale],
          codeRepository: site.links.github,
          programmingLanguage: 'TypeScript',
          runtimePlatform: 'Web browser',
          license: 'https://opensource.org/licenses/MIT',
          version,
        }
      : {
          ...shared,
          '@type': 'TechArticle',
          headline: guide.title[locale],
          description: guide.summary[locale],
          about: { '@type': 'SoftwareSourceCode', name: site.name, codeRepository: site.links.github },
        };
  // A '<' in the JSON could close the script element early
  return `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;
}

/** Guide text: `code` between backticks */
const rich = (text: string) => escape(text).replace(/`([^`]+)`/g, '<code>$1</code>');

const code = (label: string, text: string) =>
  `<figure class="guide-code"><figcaption>${escape(label)}</figcaption><pre tabindex="0"><code>${highlight(text)}</code></pre></figure>`;

function renderTable(rows: Row[], locale: Locale) {
  const body = rows
    .map(
      ([before, after, note]) =>
        `<tr><th scope="row">${rich(before)}</th><td>${rich(typeof after === 'string' ? after : after[locale])}</td><td>${note ? rich(note[locale]) : ''}</td></tr>`,
    )
    .join('\n');
  return `<div class="guide-table" tabindex="0" role="region" aria-label="${escape(guide.tableLabel[locale])}"><table>
<thead><tr><th scope="col">page-flip</th><th scope="col">bookturn</th><th scope="col">${escape(guide.notes[locale])}</th></tr></thead>
<tbody>${body}</tbody></table></div>`;
}

/** The migration guide's sections (content/pageFlip.ts) */
function renderGuide(locale: Locale) {
  return guide.sections
    .map((section) => {
      const list = section.list
        ? `<ul>${section.list
            .map((item) => `<li>${item.name ? `<strong>${rich(item.name[locale])}</strong> ` : ''}${rich(item.body[locale])}</li>`)
            .join('')}</ul>`
        : '';
      const samples = section.samples
        ? `<div class="guide-samples">${section.samples.map((sample) => code(typeof sample.label === 'string' ? sample.label : sample.label[locale], sample.code)).join('')}</div>`
        : '';
      return `<section id="${section.id}" aria-labelledby="${section.id}-title">
<h2 id="${section.id}-title">${rich(section.title[locale])}</h2>
${(section.body ?? []).map((text) => `<p>${rich(text[locale])}</p>`).join('\n')}
${list}${section.rows ? renderTable(section.rows, locale) : ''}${samples}
${(section.after ?? []).map((text) => `<p>${rich(text[locale])}</p>`).join('\n')}
</section>`;
    })
    .join('\n');
}

const renderGuideContents = (locale: Locale) =>
  guide.sections.map((section) => `<li><a href="#${section.id}">${escape(section.title[locale].replaceAll('`', ''))}</a></li>`).join('');

/** The header and footer every page shares; their {{key}}s and slots are filled with the page's */
const partial = (name: string) => readFileSync(resolve(import.meta.dirname, 'partials', `${name}.html`), 'utf8').trim();

export function slots(locale: Locale, version: string, id: PageId): Record<string, string> {
  return {
    header: partial('header'),
    footer: partial('footer'),
    guide: renderGuide(locale),
    guideContents: renderGuideContents(locale),
    features: renderFeatures(locale),
    extras: renderExtras(locale),
    controls: renderControls(locale),
    controlTabs: renderControlTabs(locale),
    frameworks: renderFrameworks(),
    showcase: renderShowcase(locale),
    showcaseTitle: escape(showcase[0]!.title[locale]),
    showcaseBody: escape(showcase[0]!.body[locale]),
    offers: renderOffers(locale),
    headline: renderHeadline(locale),
    languages: renderLanguages(locale, id),
    alternates: renderAlternates(id),
    ogLocales: renderOgLocales(locale),
    structuredData: renderStructuredData(locale, version, id),
    notFound: renderNotFound(),
  };
}

/** Values for {{key}} in index.html: the brand, the page's own words, and the language */
export function values(version: string, locale: Locale, id: PageId): Record<string, string> {
  const info = LOCALE_INFO[locale];
  return {
    ...Object.fromEntries(Object.entries(page).map(([key, text]) => [key, text[locale]])),
    name: site.name,
    tagline: site.tagline[locale].replaceAll('\u200b', ''),
    description: site.description[locale],
    summary: site.summary[locale],
    ogImage: locale === 'en' ? '/og.png' : `/og-${locale}.png`,
    install: site.install,
    licence: site.licence[locale],
    url: site.url,
    author: site.author,
    github: site.links.github,
    npm: site.links.npm,
    docs: site.links.docs,
    version,
    year: String(new Date().getFullYear()),
    locale,
    lang: info.lang,
    home: info.path,
    path: pagePath(id, locale),
    // Before a section's #fragment: nothing on the home page itself, its address elsewhere
    top: id === 'home' ? '' : info.path,
    guide: pagePath('pageFlip', locale),
    guideTitle: guide.title[locale],
    guideHeading: guide.heading[locale],
    guideSummary: guide.summary[locale],
    guideLede: guide.lede[locale],
    guideNote: guide.note[locale],
    ogLocale: info.og,
  };
}
