<script setup lang="ts">
import { computed, ref } from 'vue';

import type { PaperName } from '../src/core/paper';
import type { Bookmark } from '../src/dom/flipbook';

import { Flipbook, FlipbookThumbnails } from '../src/vue';
import { PAGE_RATIO, samplePage } from './pages';

const TOTAL = 16;
const pages = Array.from({ length: TOTAL }, (_, index) => samplePage(index + 1, TOTAL));

const page = ref(1);
const zoom = ref(1);
const mode = ref<'auto' | 'double' | 'single'>('auto');
const paper = ref<PaperName>('newspaper');
const cover = ref(true);
const html = ref(false);
const tearable = ref(true);
const crumple = ref(true);
const rtl = ref(false);
const hardCover = ref(true);
const pageEdges = ref(true);
const navButtons = ref(true);
const slider = ref(false);
const ownSlider = ref(false);
const thumbnails = ref(true);
const editBookmarks = ref(true);
/** Unticked again by the book once the reader turns a page or it reaches the end */
const autoplay = ref(false);
const bookmarks = ref<Bookmark[]>([
  { label: 'Folding', page: 4 },
  { label: 'Letters', page: 6 },
]);
const log = ref<string[]>([]);
const clicks = ref(0);
const note = ref('');
const book = ref<InstanceType<typeof Flipbook> | null>(null);

const spreadText = computed(() => {
  const [start, end] = book.value?.spread ?? [page.value, page.value];
  return start === end ? `${start}` : `${start}–${end}`;
});

function record(text: string) {
  log.value = [text, ...log.value].slice(0, 4);
}
</script>

<template>
  <div class="shell">
    <header class="topbar">
      <div class="brand">
        <h1>bookturn</h1>
        <p>Drag a corner, or anywhere on a page. Double-click to zoom.</p>
      </div>
      <nav class="tabs" aria-label="Demos">
        <a href="./index.html" aria-current="page">Vue</a>
        <a href="./react.html">React</a>
        <a href="./angular.html">Angular</a>
        <a href="./vanilla.html">JavaScript</a>
        <a href="./element.html">Web Component</a>
      </nav>
    </header>

    <main class="stage">
      <Flipbook
        ref="book"
        v-model:page="page"
        v-model:zoom="zoom"
        v-model:bookmarks="bookmarks"
        :pages="html ? TOTAL : pages"
        :mode="mode"
        :paper="paper"
        :cover="cover"
        :aspect-ratio="PAGE_RATIO"
        :crumple="crumple"
        :tearable="tearable"
        :direction="rtl ? 'rtl' : 'ltr'"
        :hard-cover="hardCover"
        :page-edges="pageEdges"
        :edit-bookmarks="editBookmarks"
        :nav-buttons="navButtons"
        :slider="slider"
        :autoplay="autoplay && 3000"
        @playing-change="autoplay = $event"
        @flip-start="record(`flipStart ${$event.join('–')}`)"
        @flip-end="record(`flipEnd ${$event.join('–')}`)"
        @tear="record(`tear ${$event.join('–')}`)"
      >
        <template v-if="html" #page="{ page: number }">
          <article class="html-page">
            <span class="kicker">HTML page {{ number }}</span>
            <h2>Chapter {{ number }}</h2>
            <p>
              Any markup can be a page. This one is plain HTML from the <code>#page</code> slot. Lift
              the corner: its ink shows through the back of the sheet, like newsprint.
            </p>
            <div class="form">
              <input v-model="note" type="text" :name="`note-${number}`" placeholder="Type here" />
              <button type="button" @click="clicks++">Clicked {{ clicks }}</button>
            </div>
            <span class="folio">{{ number }}</span>
          </article>
        </template>

        <!-- The slider with a thumb and tip of our own -->
        <template v-if="ownSlider" #slider-thumb><b class="own-thumb">◆</b></template>
        <template v-if="ownSlider" #slider-tip="{ spread: at, label }"><i class="own-tip">Vue {{ at[0] }}: {{ label }}</i></template>
        <!-- The built-in buttons with arrows of our own; drawn for left to right, the book mirrors them in rtl -->
        <template #prev>
          <svg class="nav-arrow" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
            <path d="M19 12H5M11 6l-6 6 6 6" />
          </svg>
        </template>
        <template #next>
          <svg class="nav-arrow" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </template>

        <template #default="{ toggleFullscreen, isFullscreen }">
          <button type="button" class="float-button" @click="toggleFullscreen">
            {{ isFullscreen ? 'Exit' : 'Fullscreen' }}
          </button>
        </template>
      </Flipbook>
    </main>

    <FlipbookThumbnails v-if="thumbnails" :book="book" class="strip" :size="72" />

    <form class="toolbar" @submit.prevent>
      <div class="group">
        <label>Mode
          <select v-model="mode" name="mode">
            <option value="auto">Auto</option>
            <option value="double">Double</option>
            <option value="single">Single</option>
          </select>
        </label>
        <label>Paper
          <select v-model="paper" name="paper">
            <option value="newspaper">Newspaper</option>
            <option value="book">Book</option>
            <option value="magazine">Magazine</option>
            <option value="cardstock">Cardstock</option>
            <option value="bible">Bible paper</option>
          </select>
        </label>
        <label><input v-model="cover" type="checkbox" name="cover" /> Cover</label>
        <label><input v-model="html" type="checkbox" name="html" /> HTML pages</label>
        <label><input v-model="tearable" type="checkbox" name="tearable" /> Tearable</label>
        <label><input v-model="crumple" type="checkbox" name="crumple" /> Crumple (shake a torn page)</label>
        <label><input v-model="rtl" type="checkbox" name="rtl" /> Right to left</label>
        <label><input v-model="hardCover" type="checkbox" name="hard-cover" /> Hard cover</label>
        <label><input v-model="pageEdges" type="checkbox" name="page-edges" /> Page edges</label>
        <label><input v-model="navButtons" type="checkbox" name="nav-buttons" /> Turn buttons</label>
        <label><input v-model="slider" type="checkbox" name="slider" /> Slider</label>
        <label><input v-model="ownSlider" type="checkbox" name="own-slider" /> Own slider content</label>
        <label><input v-model="thumbnails" type="checkbox" name="thumbnails" /> Thumbnails</label>
        <label><input v-model="editBookmarks" type="checkbox" name="edit-bookmarks" /> Edit bookmarks</label>
        <label><input v-model="autoplay" type="checkbox" name="autoplay" /> Autoplay</label>
      </div>
      <span class="divider" />
      <div class="group">
        <button type="button" @click="book?.goTo(1)">Back to start</button>
        <button type="button" @click="book?.goTo(TOTAL)">Jump to end</button>
        <button type="button" @click="page = 999">Bind page 999</button>
      </div>
      <span class="divider" />
      <div class="group">
        <button type="button" @click="book?.toggleBookmark()">Bookmark</button>
      </div>
      <div class="status">
        <span data-testid="spread">Page {{ spreadText }} / {{ TOTAL }}</span>
        <span>Zoom {{ zoom.toFixed(1) }}×</span>
        <span data-testid="bound-page">v-model {{ page }}</span>
        <span data-testid="marks">{{ bookmarks.length }} bookmarks</span>
      </div>
      <div v-if="log.length" class="log">{{ log.join(" · ") }}</div>
    </form>
  </div>
</template>

<style>
@import './style.css';
</style>
