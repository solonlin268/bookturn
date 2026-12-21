/**
 * A small syntax highlighter for the four snippets the site shows (JS, TSX, HTML, Vue). It only
 * needs to tell strings, keywords, tags, attributes, numbers and comments apart, so a single
 * tokenising regex is enough, and the site doesn't ship a full highlighter for it.
 */
const TOKENS = new RegExp(
  [
    String.raw`(?<comment>\/\/[^\n]*|<!--[\s\S]*?-->)`,
    String.raw`(?<string>'[^'\n]*'|"[^"\n]*"|\x60[^\x60]*\x60)`,
    String.raw`(?<tag><\/?[A-Za-z][\w-]*)`,
    String.raw`(?<attr>[:@]?[A-Za-z][\w-]*(?==))`,
    String.raw`(?<keyword>\b(?:import|from|export|const|let|function|return|true|false|setup|lang)\b)`,
    String.raw`(?<number>\b\d+(?:\.\d+)?\b)`,
  ].join('|'),
  'g',
);

const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function highlight(code: string) {
  let out = '';
  let last = 0;
  for (const match of code.matchAll(TOKENS)) {
    const kind = Object.entries(match.groups ?? {}).find(([, value]) => value !== undefined)?.[0];
    out += escape(code.slice(last, match.index));
    out += `<span class="tok-${kind}">${escape(match[0])}</span>`;
    last = match.index + match[0].length;
  }
  return out + escape(code.slice(last));
}
