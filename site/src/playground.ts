/**
 * The playground: the book, the options under it, and then the code for the visitor's
 * framework. Visitors can also put their own images or a PDF in the book; files never
 * leave the browser.
 */
import { createThumbnails, type Thumbnails } from '../../src/dom';
import { type Flipbook, type FlipbookOptions, mountImages, mountPlayground, playgroundThumbnail } from './books';
import { controls } from './content/playground';
import { type Changed, frameworks } from './content/snippets';
import { runtime } from './content/ui';
import { highlight } from './highlight';
import { pageLocale } from './i18n';
import { commonRatio } from './ratio';
import { $, tablist } from './ui';

type Values = Record<string, boolean | number | string>;

const locale = pageLocale();

/** Most pages a PDF is turned into; a whole book of scans would take a while in a browser */
const PDF_PAGE_LIMIT = 60;
/** Height a PDF page is drawn at; sharp up to about 2× zoom at most sizes */
const PDF_PAGE_HEIGHT = 1600;

export function setUpPlayground() {
  const form = $<HTMLFormElement>('.playground-controls');
  const found = $('#playground-book');
  const output = $('#playground-code');
  const stage = $('.playground-stage');
  if (!form || !found || !output || !stage) return;
  const container: HTMLElement = found;

  const read = (): Values => {
    const values: Values = {};
    const data = new FormData(form);
    for (const control of controls) {
      if (control.type === 'toggle') values[control.key] = data.has(control.key);
      else if (control.type === 'range') values[control.key] = Number(data.get(control.key));
      else values[control.key] = String(data.get(control.key));
    }
    return values;
  };
  // Turning the book by hand, or reaching the end, stops autoplay: the switch goes off, and the
  // option with it (once the turn under way has been set off), so switching it on again starts it
  const autoplay = $<HTMLInputElement>('[name="autoplay"]', form);
  const onPlayingChange = (playing: boolean) => {
    if (playing || !autoplay?.checked) return;
    autoplay.checked = false;
    queueMicrotask(() => book.setOptions({ autoplay: false }));
    writeCode();
  };
  /** What the book itself takes: every value but those that turn on parts of their own */
  const bookOptions = (): Partial<FlipbookOptions> => {
    const values = read();
    for (const control of controls) if (control.type === 'toggle' && control.part) delete values[control.key];
    // The stage goes fullscreen whole, so the button that leaves it comes along
    return { ...(values as Partial<FlipbookOptions>), fullscreenTarget: stage, onPlayingChange };
  };

  /** The visitor's own images bring their own thumbnails and options; the sample book's are drawn */
  let sampleInStage = true;
  const showSample = (sample: boolean) => {
    sampleInStage = sample;
    for (const control of form.querySelectorAll<HTMLElement>('[data-own-images]')) control.hidden = sample;
    writeCode();
  };

  // ── Code ──
  let framework = frameworks[0]!;
  const writeCode = () => {
    const values = read();
    const changed: Changed = controls
      .filter((control) => values[control.key] !== control.libraryDefault)
      .filter((control) => !(control.type === 'choice' && control.ownImages && sampleInStage))
      .map((control) => [control.key, values[control.key]!]);
    const code = framework.code(changed);
    output.innerHTML = highlight(code);
    output.dataset.raw = code;
  };
  const tabs = $('.code-head [role="tablist"]');
  if (tabs) {
    tablist(tabs, (tab) => {
      framework = frameworks.find((item) => item.id === tab.dataset.framework) ?? framework;
      writeCode();
    });
  }

  const optionTabs = $('.control-tabs', form);
  if (optionTabs) tablist(optionTabs, () => {});

  // ── Book ──
  let book: Flipbook = mountPlayground(container, bookOptions());

  // ── What the book does by itself: the buttons under it follow ──
  const zoomButton = $<HTMLButtonElement>('[data-zoom]', stage);
  const fullscreenButton = $<HTMLButtonElement>('[data-fullscreen]', stage);
  const write = (element: HTMLElement | null, text: string) => {
    if (element && element.textContent !== text) element.textContent = text;
  };
  const follow = () => {
    const { isFullscreen, zoom } = book.state;
    write(zoomButton, runtime[zoom > 1 ? 'zoomOut' : 'zoomIn'][locale]);
    write(fullscreenButton, runtime[isFullscreen ? 'exitFullscreen' : 'enterFullscreen'][locale]);
    stage.classList.toggle('fullscreen', isFullscreen);
  };
  book.subscribe(follow);
  zoomButton?.addEventListener('click', () => (book.state.zoom > 1 ? book.resetZoom() : book.zoomTo(2)));
  fullscreenButton?.addEventListener('click', () => void book.toggleFullscreen());

  // ── Thumbnails: a strip under the book, linked to whichever book is in the stage ──
  const strip = $('.playground-thumbnails', stage);
  let thumbnails: null | Thumbnails = null;
  const updateThumbnails = () => {
    thumbnails?.destroy();
    thumbnails = null;
    const on = Boolean(read().thumbnails);
    if (strip) strip.hidden = !on;
    if (strip && on) thumbnails = createThumbnails(strip, book, {
        label: runtime.thumbnails[locale],
        renderThumbnail: sampleInStage ? (page) => playgroundThumbnail(page) : undefined,
        size: 64,
      });
  };
  updateThumbnails();
  writeCode();
  form.addEventListener('input', (event) => {
    book.setOptions(bookOptions());
    if ((event.target as HTMLInputElement).name === 'thumbnails') updateThumbnails();
    writeCode();
    const target = event.target as HTMLInputElement;
    if (target.type === 'range') {
      const control = controls.find((item) => item.key === target.name);
      const value = target.closest('label')?.querySelector('output');
      if (value && control?.type === 'range') value.textContent = `${target.value} ${control.unit}`;
    }
  });

  // ── The visitor's own pages ──
  const input = $<HTMLInputElement>('input[type="file"]', stage);
  const sample = $<HTMLButtonElement>('[data-sample]', stage);
  const status = $('.source-status', stage);
  const defaultStatus = status?.textContent ?? '';
  let urls: string[] = [];

  const say = (text: string) => {
    if (status) status.textContent = text;
  };
  const replaceBook = (mount: () => Flipbook) => {
    thumbnails?.destroy();
    thumbnails = null;
    book.destroy();
    container.replaceChildren();
    book = mount();
    book.subscribe(follow);
    follow();
    updateThumbnails();
  };
  const release = () => {
    urls.forEach((url) => URL.revokeObjectURL(url));
    urls = [];
  };

  async function open(files: File[]) {
    const pdf = files.find((file) => file.type === 'application/pdf');
    const images = files
      .filter((file) => file.type.startsWith('image/'))
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    if (!pdf && !images.length) return say(runtime.notAFile[locale]);
    try {
      const next = pdf ? await renderPdf(pdf, say) : images.map((file) => URL.createObjectURL(file));
      const ratio = await pageRatio(next);
      // Dropped on the book in fullscreen: the new book starts out of it
      if (book.state.isFullscreen) await book.exitFullscreen();
      release();
      urls = next;
      showSample(false);
      replaceBook(() => mountImages(container, urls, ratio, bookOptions()));
      say(runtime.loaded[locale](urls.length, pdf ? pdf.name : runtime.images[locale](images.length)));
      if (sample) sample.hidden = false;
    } catch {
      say(runtime.cantOpen[locale]);
    }
  }

  input?.addEventListener('change', () => {
    if (input.files?.length) void open([...input.files]);
    input.value = '';
  });
  sample?.addEventListener('click', () => {
    release();
    showSample(true);
    replaceBook(() => mountPlayground(container, bookOptions()));
    sample.hidden = true;
    say(defaultStatus);
  });
  stage.addEventListener('dragover', (event) => {
    if (!event.dataTransfer?.types.includes('Files')) return;
    event.preventDefault();
    stage.classList.add('dropping');
  });
  stage.addEventListener('dragleave', (event) => {
    if (!stage.contains(event.relatedTarget as Node | null)) stage.classList.remove('dropping');
  });
  stage.addEventListener('drop', (event) => {
    event.preventDefault();
    stage.classList.remove('dropping');
    if (event.dataTransfer?.files.length) void open([...event.dataTransfer.files]);
  });
}

/** Page width / height: the shape most of the visitor's pages have. Fails if none of them opens */
async function pageRatio(urls: string[]) {
  const ratioOf = (src: string) =>
    new Promise<null | number>((resolve) => {
      const image = new Image();
      image.onload = () => resolve(image.naturalWidth / image.naturalHeight || null);
      image.onerror = () => resolve(null);
      image.src = src;
    });
  const ratios = await Promise.all(urls.map(ratioOf));
  const ratio = commonRatio(ratios.filter((value) => value !== null));
  if (!ratio) throw new Error('No image could be opened');
  return ratio;
}

/** Draw each page of a PDF into a JPEG; pdf.js is only loaded when someone drops a PDF */
async function renderPdf(file: File, say: (text: string) => void) {
  say(runtime.openingPdf[locale]);
  const [pdfjs, worker] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const task = pdfjs.getDocument({ data: await file.arrayBuffer() });
  const document = await task.promise;
  const count = Math.min(document.numPages, PDF_PAGE_LIMIT);
  const urls: string[] = [];
  for (let number = 1; number <= count; number += 1) {
    say(runtime.drawingPage[locale](number, count));
    const page = await document.getPage(number);
    const base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: PDF_PAGE_HEIGHT / base.height });
    const canvas = Object.assign(window.document.createElement('canvas'), {
      width: Math.round(viewport.width),
      height: Math.round(viewport.height),
    });
    await page.render({ canvas, viewport }).promise;
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.86));
    if (blob) urls.push(URL.createObjectURL(blob));
    page.cleanup();
  }
  await task.destroy();
  if (!urls.length) throw new Error('No pages');
  return urls;
}
