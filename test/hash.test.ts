import { describe, expect, it } from 'vitest';

import { readHashPage, writeHashPage } from '../src/dom/hash';

describe('readHashPage', () => {
  it('reads its own key among others', () => {
    expect(readHashPage('#page=12', 'page')).toBe(12);
    expect(readHashPage('#lang=en&page=7&x=1', 'page')).toBe(7);
    expect(readHashPage('page=3', 'page')).toBe(3);
    expect(readHashPage('#a=2&b=5', 'b')).toBe(5);
  });

  it('matches an encoded key', () => {
    expect(readHashPage('#my%20book=4', 'my book')).toBe(4);
  });

  it('gives null without a page number', () => {
    expect(readHashPage('', 'page')).toBeNull();
    expect(readHashPage('#', 'page')).toBeNull();
    expect(readHashPage('#chapter-2', 'page')).toBeNull();
    expect(readHashPage('#page=', 'page')).toBeNull();
    expect(readHashPage('#page=abc', 'page')).toBeNull();
    expect(readHashPage('#page=-3', 'page')).toBeNull();
    expect(readHashPage('#pages=3', 'page')).toBeNull();
    expect(readHashPage('#leaf=3', 'page')).toBeNull();
  });
});

describe('writeHashPage', () => {
  it('adds or replaces its own part and keeps the rest as written', () => {
    expect(writeHashPage('', 'page', 4)).toBe('page=4');
    expect(writeHashPage('#', 'page', 4)).toBe('page=4');
    expect(writeHashPage('#page=2', 'page', 4)).toBe('page=4');
    expect(writeHashPage('#q=a%20b&page=2&x=1', 'page', 9)).toBe('q=a%20b&page=9&x=1');
    expect(writeHashPage('#other=2', 'page', 9)).toBe('other=2&page=9');
  });

  it('leaves another book alone', () => {
    expect(writeHashPage('#left=3&right=8', 'right', 10)).toBe('left=3&right=10');
  });

  it('keeps one part for its key', () => {
    expect(writeHashPage('#page=1&a=1&page=5', 'page', 2)).toBe('page=2&a=1');
  });

  it('encodes the key', () => {
    expect(writeHashPage('', 'my book', 2)).toBe('my%20book=2');
    expect(writeHashPage('#my%20book=1', 'my book', 2)).toBe('my%20book=2');
  });

  it('does not write over a fragment in another form', () => {
    expect(writeHashPage('#chapter-2', 'page', 4)).toBeNull();
    expect(writeHashPage('#/route/view', 'page', 4)).toBeNull();
    expect(writeHashPage('#intro&page=2', 'page', 4)).toBeNull();
  });
});
