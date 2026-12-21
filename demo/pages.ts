/**
 * Generated sample pages (SVG), so the demos need no image files: a small magazine about paper,
 * with a typeset cover, article spreads with real text, and a back cover. Dark ink on purpose, so
 * the show-through on the back of a turning sheet is visible.
 */

const W = 600;
const H = 848;

const PAPER = '#f8f4ec';
const INK = '#221f1b';
const BODY = '#3a352f';
const QUIET = '#8a8278';
const RULE = '#dcd4c6';
/** The cover board: blue-black cloth */
const BOARD = '#172334';
const BOARD_INK = '#d9d2c4';

/** Spot inks, each with a tint of itself on paper. Accents are dark enough to read as text */
const INKS = [
  { accent: '#b3401f', deep: '#3d1810', soft: '#f0d2c4' }, // vermilion
  { accent: '#27466b', deep: '#121f30', soft: '#d0dbe6' }, // ink blue
  { accent: '#3f6b45', deep: '#16271a', soft: '#d6e2d0' }, // moss
  { accent: '#8a5d12', deep: '#3a280c', soft: '#eedfbb' }, // ochre
];
const VERMILION = INKS[0]!.accent;

const HEADLINES = [
  ['The quiet return', 'of printed paper'],
  ['Notes from', 'a night press'],
  ['How ink learned', 'to travel'],
  ['A field guide', 'to margins'],
  ['Folding, a short', 'history'],
  ['What the spine', 'remembers'],
  ['Letters to', 'the typesetter'],
  ['The weight', 'of a Sunday edition'],
];

const PROSE = [
  'Newsprint is made to last a day. It yellows in the window by the afternoon, and by evening it is wrapping fish or lining a drawer, which is its own kind of second edition.',
  'The press room smells of oil and warm paper. Sheets come off the drum faster than anyone can read them, and the folder catches each one along the spine before it can fall.',
  'A margin is not empty space. It is where the thumb rests, where the reader writes back, and where the page remembers that it was cut from a larger sheet.',
  'Ink sits on top of coated paper and sinks into uncoated stock. That is why a magazine looks sharp and a newspaper looks soft, and why both show through when held to the light.',
  'Every book is folded before it is bound. Sixteen pages share one sheet, printed in an order that only makes sense once the paper has been turned and creased four times.',
  'Readers lick a finger, lift a corner and let the page fall. Nobody taught them. The paper did, by being light enough to follow and stiff enough to stand for a moment.',
  'The typesetter reads every line backwards and upside down. Mistakes are found by touch as often as by sight, a raised letter under the thumb where a flat one should be.',
  'A Sunday edition arrives folded in thirds and leaves in pieces: the crossword in one room, the travel pages in another, the sport under the sofa until Wednesday.',
  'A torn page leaves a ragged edge in the spine. It is the one part of the sheet that stays behind, and the surest sign that a book has been loved or argued with.',
  'Paper made from rags lasts for centuries. Paper made from wood pulp turns brittle within decades, unless someone took the acid out before it was pressed.',
];

function escape(text: string) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;');
}

/** Break a paragraph into lines roughly `width` px wide at 12.5 px Georgia */
function wrap(text: string, width: number) {
  const perLine = Math.floor(width / 6.3);
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    if (line && line.length + 1 + word.length > perLine) {
      lines.push(line);
      line = word;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line) lines.push(line);
  return lines;
}

/**
 * A column of running text from `y` down to `bottom`, paragraph after paragraph, starting at
 * paragraph `from` of the prose. Returns where the text went on to, for the next column. With
 * `indent`, the first lines leave room for a drop cap, which takes the paragraph's first letter.
 */
function column(from: number, x: number, y: number, width: number, bottom: number, indent = 0) {
  const out: string[] = [];
  let cursor = y;
  let index = from;
  while (cursor < bottom - 18) {
    const paragraph = PROSE[index % PROSE.length]!;
    const lines = wrap(indent ? paragraph.slice(1) : paragraph, width - indent);
    for (const [number, line] of lines.entries()) {
      if (cursor > bottom) break;
      // The first lines of the first paragraph make room for a drop cap
      const left = number < 3 ? x + indent : x;
      out.push(`<text x="${left}" y="${cursor}" font-size="12.5" fill="${BODY}">${escape(line)}</text>`);
      cursor += 18;
    }
    indent = 0;
    index += 1;
    cursor += 10;
  }
  return { next: index, svg: out.join('') };
}

/** Deterministic pseudo-random numbers, so every page looks the same on every load */
function random(seed: number) {
  let value = seed * 9301 + 49297;
  return () => {
    value = (value * 9301 + 49297) % 233280;
    return value / 233280;
  };
}

/** A two-ink print of a landscape: sky in the tint, sun and hills in the ink */
function picture(next: () => number, x: number, y: number, width: number, height: number, ink: (typeof INKS)[number]) {
  const sun = { r: 26 + next() * 30, x: x + width * (0.2 + next() * 0.6), y: y + height * (0.25 + next() * 0.2) };
  const hill = (base: number, amplitude: number, color: string) => {
    const points = Array.from({ length: 7 }, (_, index) => {
      const px = x + (width / 6) * index;
      const py = y + height * base - next() * height * amplitude;
      return `${px.toFixed(1)},${py.toFixed(1)}`;
    });
    return `<polygon points="${x},${y + height} ${points.join(' ')} ${x + width},${y + height}" fill="${color}"/>`;
  };
  return `<g>
<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="${ink.soft}"/>
<circle cx="${sun.x}" cy="${sun.y}" r="${sun.r}" fill="${ink.accent}" opacity="0.8"/>
${hill(0.72, 0.18, ink.accent)}
${hill(0.88, 0.14, ink.deep)}
</g>`;
}

const title = (number: number) => HEADLINES[number % HEADLINES.length]!.join(' ');

/** Typeset on the board: masthead, title, and the contents with their page numbers */
function cover(total: number) {
  const contents = [2, 4, 6, 8, 10].filter((number) => number < total).slice(0, 4);
  const rows = contents
    .map((number, index) => {
      const y = 548 + index * 40;
      return `<text x="56" y="${y}" font-size="19" fill="${BOARD_INK}">${escape(title(number))}</text>
<text x="544" y="${y}" text-anchor="end" font-size="19" fill="${BOARD_INK}" font-variant-numeric="tabular-nums">${number}</text>
<line x1="56" y1="${y + 14}" x2="544" y2="${y + 14}" stroke="${BOARD_INK}" stroke-opacity="0.18"/>`;
    })
    .join('');
  return `<rect width="${W}" height="${H}" fill="${BOARD}"/>
<text x="56" y="88" font-size="20" fill="${BOARD_INK}">Quarterly</text>
<text x="544" y="88" text-anchor="end" font-size="20" fill="${BOARD_INK}">No. 7</text>
<rect x="56" y="108" width="488" height="6" fill="${VERMILION}"/>
<text x="48" y="320" font-size="148" fill="#f4efe5" letter-spacing="-3">Paper</text>
<text x="56" y="378" font-size="30" fill="${BOARD_INK}">An issue about pages</text>
<text x="56" y="500" font-size="14" fill="${BOARD_INK}" fill-opacity="0.6">In this issue</text>
<line x1="56" y1="514" x2="544" y2="514" stroke="${BOARD_INK}" stroke-opacity="0.4"/>
${rows}
<text x="56" y="792" font-size="15" fill="${BOARD_INK}" fill-opacity="0.6">${total} pages · drag a corner to begin</text>`;
}

/** The colophon, small, low on the board */
function backCover(total: number) {
  return `<rect width="${W}" height="${H}" fill="${BOARD}"/>
<rect x="56" y="108" width="40" height="6" fill="${VERMILION}"/>
<text x="56" y="88" font-size="20" fill="${BOARD_INK}">Quarterly</text>
<text x="56" y="700" font-size="15" fill="${BOARD_INK}">Set in Georgia, ${total} pages</text>
<text x="56" y="726" font-size="15" fill="${BOARD_INK}">Printed in two inks on nothing at all</text>
<line x1="56" y1="756" x2="544" y2="756" stroke="${BOARD_INK}" stroke-opacity="0.18"/>
<text x="56" y="792" font-size="15" fill="${BOARD_INK}" fill-opacity="0.6">No. 7 · Paper</text>`;
}

function article(number: number) {
  const next = random(number);
  const ink = INKS[number % INKS.length]!;
  const [first, second] = HEADLINES[number % HEADLINES.length]!;
  const left = number % 2 === 0;
  const edge = left ? 48 : W - 48;
  const anchor = left ? 'start' : 'end';
  const header = `<text x="${edge}" y="44" text-anchor="${anchor}" font-size="12" fill="${QUIET}">Quarterly · Paper</text>
<line x1="48" y1="58" x2="${W - 48}" y2="58" stroke="${RULE}"/>`;
  const footer = `<text x="${edge}" y="${H - 34}" text-anchor="${anchor}" font-size="13" fill="${QUIET}" font-variant-numeric="tabular-nums">${number}</text>`;
  const prose = number * 3;

  // Alternate layouts: a pull quote in the middle, or a picture on top
  if (number % 3 === 0) {
    const top = [column(prose, 48, 228, 238, 470)];
    top.push(column(top[0]!.next, 314, 228, 238, 470));
    const low = [column(top[1]!.next, 48, 652, 238, 790)];
    low.push(column(low[0]!.next, 314, 652, 238, 790));
    return `<rect width="${W}" height="${H}" fill="${PAPER}"/>${header}
<text x="46" y="128" font-size="44" fill="${INK}" letter-spacing="-0.5">${escape(first!)}</text>
<text x="46" y="178" font-size="44" fill="${ink.accent}" letter-spacing="-0.5">${escape(second!)}</text>
${top.map((part) => part.svg).join('')}
<rect x="48" y="500" width="${W - 96}" height="112" fill="${ink.soft}"/>
<text x="${W / 2}" y="552" text-anchor="middle" font-size="26" fill="${ink.deep}">“Every page is a small door.”</text>
<text x="${W / 2}" y="584" text-anchor="middle" font-size="13" fill="${ink.accent}">From the archive</text>
${low.map((part) => part.svg).join('')}${footer}`;
  }
  const lead = column(prose, 48, 488, 238, 790, 52);
  const rest = column(lead.next, 314, 488, 238, 790);
  const initial = PROSE[prose % PROSE.length]!.charAt(0);
  return `<rect width="${W}" height="${H}" fill="${PAPER}"/>${header}
${picture(next, 48, 82, W - 96, 256, ink)}
<text x="46" y="398" font-size="38" fill="${INK}" letter-spacing="-0.5">${escape(first!)}</text>
<text x="46" y="442" font-size="38" fill="${ink.accent}" letter-spacing="-0.5">${escape(second!)}</text>
<text x="46" y="532" font-size="66" fill="${ink.accent}">${initial}</text>
${lead.svg}${rest.svg}${footer}`;
}

export function samplePage(number: number, total: number) {
  const body = number === 1 ? cover(total) : number === total ? backCover(total) : article(number);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="Georgia, serif">${body}</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export const PAGE_RATIO = W / H;
