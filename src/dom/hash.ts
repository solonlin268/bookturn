/**
 * The page kept in a URL fragment (see `syncUrl`). The fragment is read as `key=value&key=value`,
 * so a book shares it with other state, or with a second book under another key. Only the book's
 * own part is ever rewritten; every other part stays exactly as it was written.
 */

/** The fragment's parts, without the `#` and without empty parts (`#a=1&&b=2`) */
function partsOf(hash: string) {
  const text = hash.startsWith('#') ? hash.slice(1) : hash;
  return text.split('&').filter(Boolean);
}

/** Whether a part is `key=…` for this key (written encoded or not) */
function isKey(part: string, key: string) {
  const name = part.slice(0, part.indexOf('='));
  if (name === key) return true;
  try {
    return decodeURIComponent(name) === key;
  } catch {
    return false;
  }
}

/** The page under `key` in a fragment (`#page=12`, `#lang=en&page=12`), or null when there is none */
export function readHashPage(hash: string, key: string): null | number {
  const part = partsOf(hash).find((item) => item.includes('=') && isKey(item, key));
  const value = part?.slice(part.indexOf('=') + 1);
  return value && /^\d+$/.test(value) ? Number(value) : null;
}

/**
 * The fragment with `key` set to `page` (without the `#`), the other parts kept as they are. Null
 * when the fragment is not made of `key=value` parts: that is an anchor (`#chapter-2`) or someone
 * else's format, and writing to it would break it, so it is left alone.
 */
export function writeHashPage(hash: string, key: string, page: number): null | string {
  const parts = partsOf(hash);
  if (!parts.every((part) => part.includes('='))) return null;
  const own = `${encodeURIComponent(key)}=${page}`;
  const index = parts.findIndex((part) => isKey(part, key));
  if (index < 0) return [...parts, own].join('&');
  // A key given twice: the first one is the book's, the others would only contradict it
  return parts.flatMap((part, at) => (at === index ? [own] : isKey(part, key) ? [] : [part])).join('&');
}
