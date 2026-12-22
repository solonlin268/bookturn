/**
 * The code under the playground, one tab per way of using the library. Each takes the options the
 * visitor changed (in control order, already filtered to those that differ from the library's
 * defaults) and writes them the way that framework does.
 *
 * Written against the API after the rename to bookturn (package `bookturn`, element `<book-turn>`).
 * Check these whenever the public API changes before v1.
 */
export type Changed = [key: string, value: boolean | number | string][];

export interface Framework {
  id: string;
  label: string;
  lang: 'html' | 'js' | 'tsx' | 'vue';
  code: (changed: Changed) => string;
}

/**
 * The thumbnail strip is a component of its own, not a book option: `thumbnails` comes out of
 * the options, and each framework writes the strip its own way
 */
const split = (changed: Changed) => ({
  options: changed.filter(([key]) => key !== 'thumbnails'),
  thumbnails: changed.some(([key, value]) => key === 'thumbnails' && value === true),
});

const kebab = (key: string) => key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

/** Props on one line when there are few, one per line when there are many */
const props = (head: string, items: string[], close: string, indent: string) =>
  items.length <= 2
    ? `${head}${items.map((item) => ` ${item}`).join('')}${close}`
    : `${head}\n${items.map((item) => `${indent}  ${item}`).join('\n')}\n${indent}${close.trimStart()}`;

export const frameworks: Framework[] = [
  {
    id: 'js',
    label: 'JavaScript',
    lang: 'js',
    code: (changed) => {
      const { options, thumbnails } = split(changed);
      const lines = options.map(([key, value]) => `  ${key}: ${typeof value === 'string' ? `'${value}'` : value},`);
      return `import { createFlipbook${thumbnails ? ', createThumbnails' : ''} } from 'bookturn/dom';

const book = createFlipbook(document.querySelector('#book'), {
  pages: ['/p1.jpg', '/p2.jpg', '/p3.jpg'],
${lines.join('\n')}${lines.length ? '\n' : ''}});${thumbnails ? "\ncreateThumbnails(document.querySelector('#thumbnails'), book);" : ''}`;
    },
  },
  {
    id: 'html',
    label: 'HTML',
    lang: 'html',
    code: (changed) => {
      const { options, thumbnails } = split(changed);
      const attributes = [
        ...(thumbnails ? ['id="book"'] : []),
        'pages="p1.jpg p2.jpg p3.jpg"',
        ...options.map(([key, value]) => (value === true ? kebab(key) : `${kebab(key)}="${value}"`)),
        'style="height: 600px"',
      ];
      return `${props('<book-turn', attributes, '></book-turn>', '')}${thumbnails ? '\n<book-turn-thumbnails for="book"></book-turn-thumbnails>' : ''}

<script type="module">
  import { defineBookTurn } from 'https://esm.sh/bookturn/element';
  defineBookTurn();
</script>`;
    },
  },
  {
    id: 'react',
    label: 'React',
    lang: 'tsx',
    code: (changed) => {
      const { options, thumbnails } = split(changed);
      const attributes = [
        ...(thumbnails ? ['ref={book}'] : []),
        'pages={pages}',
        ...options.map(([key, value]) =>
          value === true ? key : typeof value === 'string' ? `${key}="${value}"` : `${key}={${value}}`,
        ),
      ];
      const flipbook = props('<Flipbook', attributes, ' />', '      ');
      if (!thumbnails) {
        return `import { Flipbook } from 'bookturn/react';

export function Reader({ pages }: { pages: string[] }) {
  return (
    <div style={{ height: 600 }}>
      ${flipbook}
    </div>
  );
}`;
      }
      return `import { useRef } from 'react';
import { Flipbook, type FlipbookControls, FlipbookThumbnails } from 'bookturn/react';

export function Reader({ pages }: { pages: string[] }) {
  const book = useRef<FlipbookControls>(null);
  return (
    <>
      <div style={{ height: 600 }}>
        ${flipbook.replaceAll('\n', '\n  ')}
      </div>
      <FlipbookThumbnails book={book} />
    </>
  );
}`;
    },
  },
  {
    id: 'vue',
    label: 'Vue',
    lang: 'vue',
    code: (changed) => {
      const { options, thumbnails } = split(changed);
      const attributes = [
        ...(thumbnails ? ['ref="book"'] : []),
        ':pages="pages"',
        ...options.map(([key, value]) =>
          value === true ? kebab(key) : typeof value === 'string' ? `${kebab(key)}="${value}"` : `:${kebab(key)}="${value}"`,
        ),
      ];
      return `<script setup lang="ts">
${thumbnails ? "import { ref } from 'vue';\nimport { Flipbook, FlipbookThumbnails } from 'bookturn/vue';" : "import { Flipbook } from 'bookturn/vue';"}

const pages = ['/p1.jpg', '/p2.jpg', '/p3.jpg'];${thumbnails ? '\nconst book = ref();' : ''}
</script>

<template>
  <div style="height: 600px">
    ${props('<Flipbook', attributes, ' />', '    ')}
  </div>${thumbnails ? '\n  <FlipbookThumbnails :book="book" />' : ''}
</template>`;
    },
  },
  {
    id: 'angular',
    label: 'Angular',
    lang: 'tsx',
    code: (changed) => {
      const { options, thumbnails } = split(changed);
      const attributes = [
        ...(thumbnails ? ['#book'] : []),
        '[pages]="pages"',
        ...options.map(([key, value]) =>
          value === true ? key : typeof value === 'string' ? `${key}="${value}"` : `[${key}]="${value}"`,
        ),
      ];
      const names = thumbnails ? 'Flipbook, FlipbookThumbnails' : 'Flipbook';
      return `import { Component } from '@angular/core';
import { ${names} } from 'bookturn/angular';

@Component({
  selector: 'app-reader',
  imports: [${names}],
  template: \`
    <div style="height: 600px">
      ${props('<bookturn-flipbook', attributes, ' />', '      ')}
    </div>${thumbnails ? '\n    <bookturn-thumbnails [book]="book" />' : ''}
  \`,
})
export class Reader {
  pages = ['/p1.jpg', '/p2.jpg', '/p3.jpg'];
}`;
    },
  },
];
