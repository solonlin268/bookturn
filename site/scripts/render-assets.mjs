/**
 * Renders the site's raster assets with Playwright:
 *
 *   public/showcase/<book>/<n>.jpg and <n>@2x.jpg   the showcase books, as real image pages
 *   public/og.png, og-zh-hant.png, og-zh-hans.png    the social preview, one per language (1200 × 630)
 *   public/apple-touch-icon.png                      the home-screen icon (180 × 180)
 *
 * Each page is laid out here in HTML and photographed, so the showcase demonstrates what most
 * people will do with the library: image pages, with a sharper image swapped in on zoom.
 * The pictures are real: public-domain scans and Unsplash photos, credited in
 * src/content/showcase.ts. They are downloaded on the first run into scripts/sources/
 * (git-ignored), from the addresses in SOURCES. Run with `pnpm site:assets`; add `-- og` to
 * draw only the previews and the icon.
 */
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';

const root = resolve(import.meta.dirname, '..');
const out = resolve(root, 'public');
const tmp = resolve(root, 'scripts/.tmp');
const font = pathToFileURL(
  resolve(root, '../node_modules/@fontsource-variable/newsreader/files/newsreader-latin-opsz-normal.woff2'),
).href;

// ── Sources ─────────────────────────────────────────────

const SOURCE_DIR = resolve(root, 'scripts/sources');
const pad = (n) => String(n).padStart(4, '0');
const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

const UNSPLASH = {
  coast: 'photo-1762011506300-8aab5e9860cf',
  harbour: 'photo-1727030550823-5e55ffd395ed',
  lighthouse: 'photo-1523955248191-0841a01f29aa',
  'low-tide': 'photo-1580472339136-c1be00270427',
  road: 'photo-1769007114075-bb2014cf0922',
  lunch: 'photo-1550293750-dde2bed30d54',
  storm: 'photo-1765206609511-e227ffcbc915',
  swim: 'photo-1786043283112-bb87a7fd82d9',
};

/** Library of Congress, Children's Book Selections: The Story of the Three Little Pigs */
const PIGS_PAGES = range(1, 28);

/** Internet Archive, Liberty 1924-1929 (Public Domain Mark): the issue of 31 August 1929.
 * Pages in the issue's own order, so left and right pages pair up as printed. */
const LIBERTY_ISSUE = 'Liberty v06n35 (1929-08-31) (gale)';
const LIBERTY_PAGES = [0, 1, 2, 11, 12, 15, 16, 37, 38, 59, 60, 73, 74, 75];
const liberty = (n) =>
  `https://archive.org/download/liberty-1924-1929/1929/${encodeURIComponent(`${LIBERTY_ISSUE}_jp2.zip`)}/` +
  `${encodeURIComponent(`${LIBERTY_ISSUE}_jp2/${LIBERTY_ISSUE}_${pad(n)}.jp2`)}?ext=jpg&scale=2`;

/** Internet Archive, from the USDA National Agricultural Library's nursery and seed catalogues
 * ("not in copyright"): Stark Bro's Centennial Fruit Book, 1916. Leaf numbers from the scan,
 * left pages odd, as printed; 67 stands in beside the inside back cover. */
const STARK_PAGES = [2, 3, 4, 11, 12, 16, 17, 25, 26, 43, 44, 57, 58, 67, 72, 73];

const SOURCES = {
  ...Object.fromEntries(
    Object.entries(UNSPLASH).map(([name, id]) => [`photos/${name}.jpg`, `https://images.unsplash.com/${id}?w=1800&q=85&fm=jpg`]),
  ),
  ...Object.fromEntries(
    PIGS_PAGES.map((n) => [
      `three-little-pigs/${pad(n)}.jpg`,
      `https://tile.loc.gov/image-services/iiif/public:rbc:2003juv81093:${pad(n)}/full/1400,/0/default.jpg`,
    ]),
  ),
  ...Object.fromEntries(LIBERTY_PAGES.map((n) => [`liberty-1929/${pad(n)}.jpg`, liberty(n)])),
  ...Object.fromEntries(
    STARK_PAGES.map((n) => [`stark-1916/${pad(n)}.jpg`, `https://archive.org/download/CAT31300288/page/n${n}_w1400.jpg`]),
  ),
};

const source = (path) => pathToFileURL(resolve(SOURCE_DIR, path)).href;

async function download() {
  for (const [path, url] of Object.entries(SOURCES)) {
    const file = resolve(SOURCE_DIR, path);
    if (existsSync(file)) continue;
    const response = await fetch(url);
    const type = response.headers.get('content-type') ?? '';
    if (!response.ok || !type.startsWith('image/')) throw new Error(`${url}: ${response.status} ${type}`);
    mkdirSync(resolve(file, '..'), { recursive: true });
    writeFileSync(file, Buffer.from(await response.arrayBuffer()));
    console.log(`downloaded ${path}`);
  }
}

// ── Shared look ─────────────────────────────────────────

const PAPER = '#f8f4ec';
const INK = '#221f1b';
const BODY = '#3a352f';
const QUIET = '#8a8278';
const INKS = [
  { ink: '#b3401f', deep: '#3d1810', tint: '#f0d2c4' },
  { ink: '#27466b', deep: '#121f30', tint: '#d0dbe6' },
  { ink: '#3f6b45', deep: '#16271a', tint: '#d6e2d0' },
  { ink: '#8a5d12', deep: '#3a280c', tint: '#eedfbb' },
];

const css = `
@font-face { font-family: Newsreader; src: url('${font}') format('woff2-variations'); font-weight: 200 800; }
* { box-sizing: border-box; margin: 0; }
html, body { width: 100%; height: 100%; }
body { position: relative; overflow: hidden; background: ${PAPER}; color: ${INK}; font-family: Newsreader, Georgia, serif; }
.sans { font-family: -apple-system, 'Helvetica Neue', Arial, sans-serif; }
p { color: ${BODY}; }
svg { display: block; }
`;

/** A two-ink landscape, different for every seed */
function scene(seed, { inks = INKS[seed % INKS.length], slice = true, sun: place } = {}) {
  let value = seed * 9301 + 49297;
  const next = () => (value = (value * 9301 + 49297) % 233280) / 233280;
  const ridge = (base, rise) =>
    Array.from({ length: 9 }, (_, index) => `${index * 20},${(base - next() * rise).toFixed(1)}`).join(' ');
  const sun = place ?? { x: 30 + next() * 100, y: 30 + next() * 25, r: 11 + next() * 10 };
  return `<svg viewBox="0 0 160 160" preserveAspectRatio="${slice ? 'xMidYMid slice' : 'none'}" style="width:100%;height:100%">
<rect width="160" height="160" fill="${inks.tint}"/>
<circle cx="${sun.x}" cy="${sun.y}" r="${sun.r}" fill="${inks.ink}" opacity="0.85"/>
<polygon points="0,160 ${ridge(100, 30)} 160,160" fill="${inks.ink}"/>
<polygon points="0,160 ${ridge(132, 22)} 160,160" fill="${inks.deep}"/>
</svg>`;
}


// ── Photo album: Summer on the coast (landscape 1.3) ────
// Real photographs from Unsplash (free to use; credited on the site)

const photoFile = (name) => source(`photos/${name}.jpg`);

/** A print stuck on the album page: white border, a caption written under it */
const photo = (name, rotate, caption, style) => `
  <figure style="position:absolute;${style};transform:rotate(${rotate}deg);background:#fbfaf6;padding:12px 12px 42px;box-shadow:0 1px 2px rgba(0,0,0,.3),0 6px 14px rgba(0,0,0,.2)">
    <img src="${photoFile(name)}" style="display:block;width:100%;height:100%;object-fit:cover">
    <figcaption style="position:absolute;left:14px;bottom:11px;font-size:17px;color:${BODY}">${caption}</figcaption>
  </figure>`;

/** Sage album leaves, from the same family as the cloth cover: clear of the site's cream */
const ALBUM_PAPER = '#8c9c8f';
const ALBUM_WRITING = '#1f2620';
const CLOTH = '#23404a';
const FOIL = '#d8b878';

/** Linen book cloth: a fine weave, a little darker at the edges, and the hinge groove by the spine */
const cloth = (spine, inner = '') => `
  <div style="position:absolute;inset:0;background:${CLOTH}"></div>
  <svg style="position:absolute;inset:0;width:100%;height:100%;mix-blend-mode:soft-light;opacity:.55">
    <filter id="weave"><feTurbulence type="fractalNoise" baseFrequency="0.9 0.06" numOctaves="2" seed="4"/><feColorMatrix type="saturate" values="0"/></filter>
    <rect width="100%" height="100%" filter="url(#weave)"/>
  </svg>
  <svg style="position:absolute;inset:0;width:100%;height:100%;mix-blend-mode:soft-light;opacity:.35">
    <filter id="weft"><feTurbulence type="fractalNoise" baseFrequency="0.06 0.9" numOctaves="2" seed="9"/><feColorMatrix type="saturate" values="0"/></filter>
    <rect width="100%" height="100%" filter="url(#weft)"/>
  </svg>
  <div style="position:absolute;inset:0;box-shadow:inset 0 0 60px rgba(0,0,0,.35)"></div>
  <div style="position:absolute;top:0;bottom:0;${spine}:30px;width:3px;background:rgba(0,0,0,.28);box-shadow:${spine === 'left' ? '' : '-'}2px 0 0 rgba(255,255,255,.07)"></div>
  ${inner}`;

const album = {
  id: 'album',
  size: [780, 600],
  pages: [
    cloth(
      'left',
      `<div style="position:absolute;left:240px;top:84px;width:330px;height:236px;padding:10px;background:rgba(0,0,0,.22);box-shadow:inset 0 2px 4px rgba(0,0,0,.45),0 1px 0 rgba(255,255,255,.08)">
         <img src="${photoFile('low-tide')}" style="display:block;width:100%;height:100%;object-fit:cover;object-position:60% 50%;box-shadow:0 1px 2px rgba(0,0,0,.4)">
       </div>
       <div style="position:absolute;left:70px;right:40px;top:368px;text-align:center;color:${FOIL};text-shadow:0 1px 0 rgba(0,0,0,.45),0 -1px 0 rgba(255,240,200,.18)">
         <div style="font-size:50px;line-height:1.05;font-weight:500;letter-spacing:-.5px">Summer on the coast</div>
         <div style="width:56px;height:1px;background:${FOIL};opacity:.7;margin:22px auto 16px"></div>
         <div style="font-size:18px;letter-spacing:4px">2026</div>
       </div>`,
    ),
    `<div style="position:absolute;inset:0;background:${ALBUM_PAPER}">
       ${photo('coast', -2, 'The first morning', 'left:64px;top:60px;width:400px;height:300px')}
       ${photo('harbour', 2.5, 'The harbour, before the boats went out', 'left:390px;top:250px;width:330px;height:260px')}
     </div>`,
    `<div style="position:absolute;inset:0;background:${ALBUM_PAPER}">
       ${photo('road', 1.5, 'The road out', 'left:80px;top:54px;width:260px;height:430px')}
       ${photo('lunch', -2, 'Lunch by the water', 'left:370px;top:140px;width:340px;height:270px')}
     </div>`,
    `<div style="position:absolute;inset:0;background:${ALBUM_PAPER}">
       ${photo('lighthouse', -1, 'The lighthouse, as the weather turned', 'left:70px;top:90px;width:640px;height:390px')}
     </div>`,
    `<div style="position:absolute;inset:0;background:${ALBUM_PAPER}">
       ${photo('low-tide', 2, 'Low tide under the cliffs', 'left:60px;top:64px;width:370px;height:270px')}
       ${photo('storm', -2.5, 'Storm coming in', 'left:370px;top:270px;width:350px;height:240px')}
     </div>`,
    `<div style="position:absolute;inset:0;background:${ALBUM_PAPER}">
       ${photo('swim', -1.5, 'The last swim', 'left:110px;top:50px;width:290px;height:460px')}
       <div style="position:absolute;left:460px;top:250px;width:240px;font-size:22px;line-height:1.4;color:${ALBUM_WRITING}">Warm water, cold air, and nobody wanted to get out first.</div>
     </div>`,
    `<div style="position:absolute;inset:0;background:${ALBUM_PAPER};display:flex;align-items:center;justify-content:center;font-size:30px;color:${ALBUM_WRITING}">Until next summer</div>`,
    cloth('right'),
  ],
};

// ── Scanned books ───────────────────────────────────────
// Some scans show the dark table around the page; `paperBounds` finds the paper and the page
// is cropped to it.

/** Where the paper is in each scan: rows and columns brighter than the table behind it */
async function paperBounds(browser, files) {
  const page = await browser.newPage();
  const bounds = [];
  for (const file of files) {
    await page.goto(file);
    bounds.push(
      await page.evaluate(() => {
        const image = document.querySelector('img');
        const canvas = document.createElement('canvas');
        const [width, height] = [image.naturalWidth, image.naturalHeight];
        Object.assign(canvas, { width, height });
        const context = canvas.getContext('2d');
        context.drawImage(image, 0, 0);
        const { data } = context.getImageData(0, 0, width, height);
        const light = (x, y) => {
          const i = (y * width + x) * 4;
          return data[i] + data[i + 1] + data[i + 2] > 3 * 70;
        };
        const share = (count, test) => {
          let hits = 0;
          for (let i = 0; i < count; i++) if (test(i)) hits++;
          return hits / count;
        };
        const row = (y) => share(width, (x) => light(x, y)) > 0.6;
        const column = (x) => share(height, (y) => light(x, y)) > 0.6;
        let [top, bottom, left, right] = [0, height - 1, 0, width - 1];
        while (top < height / 4 && !row(top)) top++;
        while (bottom > height * 0.75 && !row(bottom)) bottom--;
        while (left < width / 4 && !column(left)) left++;
        while (right > width * 0.75 && !column(right)) right--;
        // a hair inside the edge, so no dark line survives
        const inset = Math.round(width * 0.004);
        return { x: left + inset, y: top + inset, width: right - left - inset * 2, height: bottom - top - inset * 2, full: [width, height] };
      }),
    );
  }
  await page.close();
  return bounds;
}

/** The scan's paper, stretched to exactly fill a page of `size` */
const scanPage = (file, crop, [width, height]) => {
  const sx = width / crop.width;
  const sy = height / crop.height;
  return `<img src="${file}" style="position:absolute;left:${-crop.x * sx}px;top:${-crop.y * sy}px;width:${crop.full[0] * sx}px;height:${crop.full[1] * sy}px;max-width:none">`;
};

async function scannedBook(browser, id, files, size) {
  const bounds = await paperBounds(browser, files);
  return { id, size, pages: files.map((file, index) => scanPage(file, bounds[index], size)) };
}

// ── Social preview ──────────────────────────────────────

/**
 * The words on each language's preview: the headline and line from src/content/site.ts, and a
 * page from the hero book (src/content/hero.ts). Keep them in step with those files.
 */
const OG_WORDS = {
  en: {
    file: 'og.png',
    headline: 'Pages that turn like paper',
    emphasis: 'like paper',
    line: 'A flipbook for the web · JS, React, Vue, Angular',
    title: 'Hold it anywhere',
    body: 'Press anywhere on this page and pull. The fold follows your hand.',
  },
  'zh-hant': {
    file: 'og-zh-hant.png',
    font: 'noto-serif-tc',
    family: 'Noto Serif TC Variable',
    headline: '翻起來，<br>就像真的紙',
    emphasis: '就像真的紙',
    line: '網頁翻書元件 · JS、React、Vue、Angular',
    title: '隨手一抓',
    body: '在這一頁任何地方按住往外拉，折痕會跟著你的手走。',
  },
  'zh-hans': {
    file: 'og-zh-hans.png',
    font: 'noto-serif-sc',
    family: 'Noto Serif SC Variable',
    headline: '翻起来，<br>就像真的纸',
    emphasis: '就像真的纸',
    line: '网页翻书组件 · JS、React、Vue、Angular',
    title: '随手一抓',
    body: '在这一页任意位置按住往外拖，折痕会跟着你的手走。',
  },
};

function og({ font, family, headline, emphasis, line, title, body }) {
  // Chinese previews draw Han characters in the site's own Noto Serif, after Newsreader for Latin
  const stylesheet = font
    ? `<link rel="stylesheet" href="${pathToFileURL(resolve(root, `../node_modules/@fontsource-variable/${font}/index.css`)).href}">`
    : '';
  const serif = `font-family:Newsreader,${family ? `'${family}',` : ''}Georgia,serif`;
  const cjk = family ? 'letter-spacing:0;font-weight:600;line-height:1.15' : 'letter-spacing:-2px;font-weight:500;line-height:1.02';
  return `${stylesheet}
<div style="position:absolute;inset:0;background:#e9e1d1;display:flex;align-items:center;padding:0 72px;gap:56px;${serif}">
  <div style="flex:1">
    <div style="display:flex;align-items:center;gap:14px">
      <img src="${pathToFileURL(resolve(out, 'mark.svg')).href}" width="52" height="52">
      <span style="font-size:46px;font-weight:600;letter-spacing:-1px">bookturn</span>
    </div>
    <div style="font-size:66px;${cjk};margin-top:36px">${headline.replace(emphasis, `<span style="color:#b3401f">${emphasis}</span>`)}</div>
    <div class="sans" style="font-size:22px;color:${BODY};margin-top:24px">${line}</div>
  </div>
  <div style="width:520px;height:400px;display:flex;box-shadow:0 18px 40px rgba(29,26,22,.25)">
    <div style="flex:1;background:${PAPER};padding:36px 28px;position:relative">
      <div style="font-size:12px;color:${QUIET}" class="sans">bookturn</div>
      <div style="font-size:18px;color:#b3401f;margin-top:70px">01</div>
      <div style="font-size:34px;line-height:1.1;font-weight:${family ? 600 : 500};margin-top:6px">${title}</div>
      <div style="font-size:14px;line-height:${family ? 1.7 : 1.5};color:${BODY};margin-top:16px">${body}</div>
      <div style="position:absolute;inset:0 0 0 auto;width:28px;background:linear-gradient(90deg,transparent,rgba(0,0,0,.12))"></div>
    </div>
    <div style="flex:1;position:relative">${scene(11)}<div style="position:absolute;inset:0 auto 0 0;width:22px;background:linear-gradient(90deg,rgba(0,0,0,.18),transparent)"></div></div>
  </div>
</div>`;
}

/** The home-screen icon: the mark on the hero's desk colour (iOS rounds the corners itself) */
const touchIcon = `
<div style="position:absolute;inset:0;background:#e9e1d1;display:grid;place-items:center">
  <img src="${pathToFileURL(resolve(out, 'mark.svg')).href}" width="112" height="112">
</div>`;

// ── Render ──────────────────────────────────────────────

const onlyPreviews = process.argv.includes('og');
if (!onlyPreviews) await download();
const browser = await chromium.launch();
mkdirSync(tmp, { recursive: true });

async function shoot(html, [width, height], file, scale, type = 'jpeg') {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale });
  const source = resolve(tmp, 'page.html');
  writeFileSync(source, `<!doctype html><meta charset="utf-8"><style>${css}</style><body>${html}</body>`);
  await page.goto(pathToFileURL(source).href);
  await page.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map((image) => image.decode())]));
  await page.screenshot({ path: file, type, ...(type === 'jpeg' ? { quality: 82 } : {}) });
  await page.close();
}

if (!onlyPreviews) {
  const pictureBook = await scannedBook(
    browser,
    'picture-book',
    PIGS_PAGES.map((n) => source(`three-little-pigs/${pad(n)}.jpg`)),
    [560, 690],
  );
  const magazine = await scannedBook(
    browser,
    'magazine',
    LIBERTY_PAGES.map((n) => source(`liberty-1929/${pad(n)}.jpg`)),
    [560, 783],
  );
  const catalogue = await scannedBook(
    browser,
    'catalogue',
    STARK_PAGES.map((n) => source(`stark-1916/${pad(n)}.jpg`)),
    [560, 758],
  );


  for (const book of [magazine, catalogue, album, pictureBook]) {
    const dir = resolve(out, 'showcase', book.id);
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
    for (const [index, html] of book.pages.entries()) {
      await shoot(html, book.size, resolve(dir, `${index + 1}.jpg`), 1);
      await shoot(html, book.size, resolve(dir, `${index + 1}@2x.jpg`), 2);
    }
    console.log(`showcase/${book.id}: ${book.pages.length} pages`);
  }
}
for (const words of Object.values(OG_WORDS)) {
  await shoot(og(words), [1200, 630], resolve(out, words.file), 1, 'png');
  console.log(words.file);
}
await shoot(touchIcon, [180, 180], resolve(out, 'apple-touch-icon.png'), 1, 'png');
console.log('apple-touch-icon.png');

await browser.close();
rmSync(tmp, { recursive: true, force: true });
