/**
 * Builds a real Angular app against the packed package, the way a user would get it: installs the
 * tarball, builds for production with templates checked, prerenders the page, then opens it in
 * Chromium. Run `pnpm build` first.
 *
 *   node scripts/check-angular.mjs 21        # the newest 21
 *   node scripts/check-angular.mjs 21.0.0    # that very version
 *
 * What the e2e tests cannot see: the published files and types, Angular's ahead-of-time compiler
 * finishing them, server rendering, and hydration.
 */
import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, extname, join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const wanted = process.argv[2] ?? '21';
const exact = wanted.includes('.');
const major = Number(wanted.split('.')[0]);
const version = exact ? wanted : `^${major}.0.0`;

const app = mkdtempSync(join(tmpdir(), `bookturn-angular-${major}-`));
const run = (command, args, cwd = app) => execFileSync(command, args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
const write = (path, text) => {
  mkdirSync(dirname(join(app, path)), { recursive: true });
  writeFileSync(join(app, path), typeof text === 'string' ? text : JSON.stringify(text, null, 2));
};
function check(truth, message) {
  if (!truth) throw new Error(message);
  console.log(`  ✓ ${message}`);
}

const page = (number) =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="848"><rect width="600" height="848" fill="#eee"/><text x="50" y="100" font-size="60">${number}</text></svg>`)}`;

const files = {
  'package.json': {
    name: 'bookturn-angular-check',
    private: true,
    type: 'module',
    dependencies: {
      ...Object.fromEntries(['common', 'compiler', 'core', 'platform-browser', 'platform-server', 'router'].map((name) => [`@angular/${name}`, version])),
      '@angular/ssr': version,
      bookturn: 'file:./bookturn.tgz',
      rxjs: '^7.8.0',
      tslib: '^2.3.0',
    },
    devDependencies: {
      '@angular/build': version,
      '@angular/cli': version,
      '@angular/compiler-cli': version,
      '@types/node': '^24.0.0',
      // What that Angular asks for: 21.0 stops before TypeScript 6, 22 starts there
      typescript: major >= 22 ? '~6.0.0' : '~5.9.0',
    },
  },
  'angular.json': {
    version: 1,
    cli: { analytics: false },
    projects: {
      app: {
        projectType: 'application',
        root: '',
        sourceRoot: 'src',
        architect: {
          build: {
            builder: '@angular/build:application',
            options: {
              browser: 'src/main.ts',
              index: 'src/index.html',
              outputMode: 'static',
              server: 'src/main.server.ts',
              tsConfig: 'tsconfig.json',
            },
          },
        },
      },
    },
  },
  'tsconfig.json': {
    compilerOptions: { module: 'preserve', skipLibCheck: false, strict: true, target: 'ES2022', types: ['node'] },
    angularCompilerOptions: { strictInputAccessModifiers: true, strictTemplates: true },
    files: ['src/main.ts', 'src/main.server.ts'],
  },
  'src/index.html': '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>check</title><base href="/"></head><body><app-root></app-root></body></html>',
  'src/main.ts': `import { bootstrapApplication } from '@angular/platform-browser';
import { App } from './app';
import { config } from './config';
bootstrapApplication(App, config);
`,
  'src/config.ts': `import type { ApplicationConfig } from '@angular/core';
import { provideClientHydration } from '@angular/platform-browser';
export const config: ApplicationConfig = { providers: [provideClientHydration()] };
`,
  'src/main.server.ts': `import { mergeApplicationConfig } from '@angular/core';
import { type BootstrapContext, bootstrapApplication } from '@angular/platform-browser';
import { provideServerRendering, RenderMode, withRoutes } from '@angular/ssr';
import { App } from './app';
import { config } from './config';
const server = mergeApplicationConfig(config, {
  providers: [provideServerRendering(withRoutes([{ path: '**', renderMode: RenderMode.Prerender }]))],
});
export default (context: BootstrapContext) => bootstrapApplication(App, server, context);
`,
  'src/app.ts': `import { Component, signal } from '@angular/core';
import { FLIPBOOK_IMPORTS, type Bookmark, type PageSource } from 'bookturn/angular';

@Component({
  selector: 'app-root',
  imports: [FLIPBOOK_IMPORTS],
  template: \`
    <div style="height: 500px; width: 900px">
      <bookturn-flipbook #book id="images" [pages]="pages" [(page)]="page" [(bookmarks)]="bookmarks" navButtons slider paper="magazine">
        <ng-template bookturnNext let-disabled="disabled"><b class="own-next">{{ disabled ? 'end' : 'on' }}</b></ng-template>
        <ng-template bookturnControls let-controls><button class="last" style="pointer-events: auto" (click)="controls.goTo(controls.total)">Last</button></ng-template>
      </bookturn-flipbook>
    </div>
    <bookturn-thumbnails [book]="book" />
    <p id="page">{{ page() }} {{ book.state().canNext }}</p>
    <div style="height: 500px; width: 900px">
      <bookturn-flipbook id="custom" [pages]="8" [page]="3" label="Custom" [wheel]="false">
        <ng-template bookturnPage let-number><h2>Drawn {{ number.toFixed(0) }}</h2></ng-template>
      </bookturn-flipbook>
    </div>
  \`,
})
export class App {
  protected readonly page = signal(1);
  protected readonly bookmarks = signal<Bookmark[]>([{ page: 4, label: 'Four' }]);
  protected readonly pages: PageSource[] = ${JSON.stringify([1, 2, 3, 4, 5, 6].map(page))};
}
`,
};

let browser;
let server;
try {
  console.log(`Angular ${wanted}, in ${app}`);
  const packed = JSON.parse(run('npm', ['pack', '--ignore-scripts', '--json', '--pack-destination', app], root));
  const [{ filename }] = Array.isArray(packed) ? packed : Object.values(packed);
  writeFileSync(join(app, 'bookturn.tgz'), readFileSync(join(app, filename)));
  for (const [path, text] of Object.entries(files)) write(path, text);
  run('npm', ['install', '--no-audit', '--no-fund', '--loglevel=error']);
  const installed = JSON.parse(readFileSync(join(app, 'node_modules/@angular/core/package.json'), 'utf8')).version;
  check(installed.startsWith(`${major}.`), `installed with Angular ${installed}`);
  console.log(run('npx', ['ng', 'build']));

  const dist = join(app, 'dist/app/browser');
  const html = readFileSync(join(dist, 'index.html'), 'utf8');
  check(/<img[^>]+alt="Page 1"/.test(html), 'server HTML has the first page');
  check(html.includes('Drawn 2') && html.includes('Drawn 3'), 'server HTML has the spread drawn by a template');

  const types = { '.css': 'text/css', '.html': 'text/html', '.js': 'text/javascript' };
  server = createServer((request, response) => {
    const path = join(dist, request.url === '/' ? 'index.html' : request.url.split('?')[0]);
    if (!existsSync(path)) return response.writeHead(404).end();
    response.writeHead(200, { 'Content-Type': types[extname(path)] ?? 'application/octet-stream' }).end(readFileSync(path));
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));

  browser = await chromium.launch();
  const tab = await browser.newPage({ viewport: { height: 1200, width: 1000 } });
  const errors = [];
  tab.on('pageerror', (error) => errors.push(error.message));
  tab.on('console', (message) => message.type() === 'error' && !message.text().includes('404') && errors.push(message.text()));
  await tab.goto(`http://127.0.0.1:${server.address().port}/`);
  const shows = async (selector, text) => {
    await tab.waitForFunction(([at, wantedText]) => document.querySelector(at)?.textContent.trim() === wantedText, [selector, text], { timeout: 5000 });
    check(true, `${selector} shows "${text}"`);
  };
  await shows('#page', '1 true');
  await shows('[data-bookturn-nav="next"] .own-next', 'on');
  check((await tab.locator('div[data-bookturn]').count()) === 2, 'two books, after hydration');
  check((await tab.locator('#images > div > img').count()) === 0, 'the server-rendered spread is gone');
  await tab.locator('#images [data-bookturn-nav="next"]').click();
  await shows('#page', '2 true');
  await tab.locator('.last').click();
  await shows('#page', '6 false');
  await shows('[data-bookturn-nav="next"] .own-next', 'end');
  check(await tab.getByRole('heading', { name: 'Drawn 3' }).isVisible(), 'pages drawn by a template');
  check((await tab.getByRole('listbox', { name: 'Pages' }).getByRole('option').count()) === 4, 'thumbnail strip');
  check(errors.length === 0, `no errors in the console${errors.length ? `: ${errors.join('\n')}` : ''}`);
} finally {
  await browser?.close();
  server?.close();
  // Only the folder made above; KEEP=1 leaves it for a look
  if (!process.env.KEEP) rmSync(app, { force: true, recursive: true });
}
