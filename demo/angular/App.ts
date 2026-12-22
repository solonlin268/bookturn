import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';

import type { PaperName } from '../../src/core/paper';
import type { Bookmark } from '../../src/dom/flipbook';

import { FLIPBOOK_IMPORTS } from '../../src/angular';
import { PAGE_RATIO, samplePage } from '../pages';

const TOTAL = 12;
const PAPERS: [PaperName, string][] = [['newspaper', 'Newspaper'], ['book', 'Book'], ['magazine', 'Magazine'], ['cardstock', 'Cardstock'], ['bible', 'Bible paper']];

const OPTIONS = {
  html: { label: 'HTML pages', on: false },
  chinese: { label: '中文 labels', on: false },
  tearable: { label: 'Tearable', on: true },
  crumple: { label: 'Crumple (shake a torn page)', on: true },
  rtl: { label: 'Right to left', on: false },
  'hard-cover': { label: 'Hard cover', on: true },
  'page-edges': { label: 'Page edges', on: true },
  'nav-buttons': { label: 'Turn buttons', on: true },
  slider: { label: 'Slider', on: false },
  'own-slider': { label: 'Own slider content', on: false },
  thumbnails: { label: 'Thumbnails', on: true },
  'edit-bookmarks': { label: 'Edit bookmarks', on: true },
  autoplay: { label: 'Autoplay', on: false },
  arrows: { label: 'Own arrows', on: false },
  shown: { label: 'Show the book', on: true },
};
type Option = keyof typeof OPTIONS;

@Component({
  selector: 'demo-root',
  imports: [FLIPBOOK_IMPORTS],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
  template: `
    <div class="shell">
      <header class="topbar">
        <div class="brand"><h1>bookturn</h1><p>Angular, with the page bound both ways</p></div>
        <nav aria-label="Demos" class="tabs">
          <a href="./index.html">Vue</a>
          <a href="./react.html">React</a>
          <a aria-current="page" href="./angular.html">Angular</a>
          <a href="./vanilla.html">JavaScript</a>
          <a href="./element.html">Web Component</a>
        </nav>
      </header>
      @if (on().shown) {
        <main class="stage">
          <bookturn-flipbook
            #book
            [(page)]="page"
            [(bookmarks)]="bookmarks"
            [pages]="on().html ? total : pages()"
            [aspectRatio]="ratio"
            [autoplay]="on().autoplay && 3000"
            [direction]="on().rtl ? 'rtl' : 'ltr'"
            [editBookmarks]="on()['edit-bookmarks']"
            [hardCover]="on()['hard-cover']"
            [navButtons]="on()['nav-buttons']"
            [pageEdges]="on()['page-edges']"
            [pageLabel]="on().chinese ? chineseLabel : englishLabel"
            [paper]="paper()"
            [slider]="on().slider"
            [crumple]="on().crumple"
            [tearable]="on().tearable"
            (playingChange)="set('autoplay', $event)"
          >
            @if (on().html) {
              <ng-template bookturnPage let-number let-zoomed="zoomed">
                <article class="html-page" [attr.data-zoomed]="zoomed">
                  <span class="kicker">Rendered by Angular</span>
                  <h2>Angular page {{ number }}</h2>
                  <p>Rendered by Angular into the page, so it shares this app’s state. Lift the corner to see its ink through the back of the sheet.</p>
                  <div class="form">
                    <input [attr.aria-label]="'Note ' + number" [name]="'note-' + number" placeholder="Type here" />
                    <button type="button" (click)="click()">Clicked {{ clicks() }}</button>
                  </div>
                  <span class="folio">{{ number }}</span>
                </article>
              </ng-template>
            }
            @if (on().arrows) {
              <ng-template bookturnPrev let-disabled="disabled">
                <svg class="own-arrow" [attr.data-disabled]="disabled" fill="none" height="20" width="20" stroke="currentColor" stroke-width="1.75" viewBox="0 0 24 24"><path d="M19 12H5M11 6l-6 6 6 6" /></svg>
              </ng-template>
              <ng-template bookturnNext let-disabled="disabled">
                <svg class="own-arrow" [attr.data-disabled]="disabled" fill="none" height="20" width="20" stroke="currentColor" stroke-width="1.75" viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
              </ng-template>
            }
            @if (on()['own-slider']) {
              <ng-template bookturnSliderThumb><b class="own-thumb">◆</b></ng-template>
              <ng-template bookturnSliderTip let-spread let-label="label">
                @if (spread[0] > 1) {
                  <i class="own-tip">Angular {{ spread[0] }}, clicked {{ clicks() }}</i>
                } @else {
                  {{ label }}
                }
              </ng-template>
            }
            <ng-template bookturnControls let-controls>
              <button class="float-button" type="button" (click)="controls.toggleFullscreen()">
                {{ controls.isFullscreen ? 'Exit' : 'Fullscreen' }}
              </button>
            </ng-template>
          </bookturn-flipbook>
        </main>
        @if (on().thumbnails) {
          <bookturn-thumbnails class="strip" [book]="book" [size]="72" />
        }
      }
      <div class="toolbar">
        <div class="group">
          @for (option of options; track option.name) {
            <label><input type="checkbox" [name]="option.name" [checked]="on()[option.name]" (change)="set(option.name, $any($event.target).checked)" /> {{ option.label }}</label>
          }
          <label>
            Paper
            <select name="paper" (change)="paper.set($any($event.target).value)">
              @for (item of papers; track item[0]) {
                <option [value]="item[0]">{{ item[1] }}</option>
              }
            </select>
          </label>
        </div>
        <span class="divider"></span>
        <div class="group">
          <button type="button" (click)="renders.set(renders() + 1)">Re-render ({{ renders() }})</button>
          <button type="button" (click)="page.set(999)">Set page 999</button>
          <button type="button" (click)="swapBook()">Short book, page 1</button>
          <button type="button" (click)="toggleBookmark()">Bookmark</button>
        </div>
        <div class="status">
          <span data-testid="page">page {{ page() }}</span>
          <span data-testid="marks">{{ bookmarks().length }} bookmarks</span>
        </div>
      </div>
    </div>
  `,
})
export class App {
  protected readonly total = TOTAL;
  protected readonly ratio = PAGE_RATIO;
  protected readonly papers = PAPERS;
  protected readonly options = (Object.keys(OPTIONS) as Option[]).map((name) => ({ label: OPTIONS[name].label, name }));

  protected readonly page = signal(1);
  /** Bound both ways: the toolbar edits them, and so does the reader in the book */
  protected readonly bookmarks = signal<Bookmark[]>([{ label: 'Folding', page: 4 }, { page: 9 }]);
  protected readonly paper = signal<PaperName>('newspaper');
  protected readonly clicks = signal(0);
  protected readonly renders = signal(0);
  protected readonly length = signal(TOTAL);
  protected readonly on = signal(
    Object.fromEntries((Object.keys(OPTIONS) as Option[]).map((name) => [name, OPTIONS[name].on])) as Record<Option, boolean>,
  );
  /** A new array with the same pages on every "re-render", which must not redraw them */
  protected readonly pages = computed(() => {
    this.renders();
    const total = this.length();
    return Array.from({ length: total }, (_, index) => samplePage(index + 1, total));
  });

  protected readonly englishLabel = (page: number) => `Page ${page}`;
  protected readonly chineseLabel = (page: number) => `第 ${page} 頁`;

  protected set(name: Option, value: boolean) {
    this.on.update((all) => ({ ...all, [name]: value }));
  }

  /** Another book and where to open it, in one go */
  protected swapBook() {
    this.length.set(6);
    this.page.set(1);
  }

  protected click() {
    this.clicks.update((count) => count + 1);
  }

  protected toggleBookmark() {
    const page = this.page();
    this.bookmarks.update((list) =>
      list.some((mark) => mark.page === page) ? list.filter((mark) => mark.page !== page) : [...list, { page }],
    );
  }
}
