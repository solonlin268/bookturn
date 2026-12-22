import { performCompilation, readConfiguration, createCompilerHost } from '@angular/compiler-cli';
import { relative, resolve } from 'node:path';
import ts from 'typescript';
import type { Plugin } from 'vite';

const root = resolve(import.meta.dirname, '..');
const OWN = /\/(?:src|demo)\/angular\/[^?]+\.ts$/;

/**
 * Compiles the Angular component (src/angular, and its demo) with Angular's own compiler, and hands
 * the result to Vite in place of the source. Going through Vite, not straight to dist, keeps the
 * core and DOM code in the chunks every other entry point shares.
 *
 * The output is "partial": what Angular libraries publish, finished by the compiler of the app that
 * uses it. With `declarations`, the build also writes the type declarations, which Angular's
 * compiler has to make itself: they carry the inputs and outputs templates are checked against.
 */
export function angular({ declarations = false } = {}): Plugin {
  let output: Map<string, string> | null = null;

  function compile() {
    const { options, rootNames } = readConfiguration(resolve(root, 'tsconfig.angular.json'));
    const files = new Map<string, string>();
    const outDir = resolve(root, '.angular-out');
    const compilerOptions = { ...options, noEmit: false, outDir };
    const host = createCompilerHost({ options: compilerOptions });
    // Kept in memory, by path from the root
    host.writeFile = (path, text) => void files.set(relative(outDir, path).replaceAll('\\', '/'), text);
    const { diagnostics } = performCompilation({ host, options: compilerOptions, rootNames });
    const errors = diagnostics.filter((item) => item.category === ts.DiagnosticCategory.Error);
    if (errors.length) {
      throw new Error(
        ts.formatDiagnostics(errors, {
          getCanonicalFileName: (name) => name,
          getCurrentDirectory: () => root,
          getNewLine: () => '\n',
        }),
      );
    }
    return files;
  }

  return {
    name: 'bookturn-angular',
    enforce: 'pre',
    load(id) {
      if (!OWN.test(id)) return;
      output ??= compile();
      const path = relative(root, id).replaceAll('\\', '/').replace(/\.ts$/, '.js');
      const code = output.get(path);
      if (code === undefined) throw new Error(`Angular's compiler made nothing for ${id}`);
      return { code: code.replace(/\n\/\/# sourceMappingURL=.*\s*$/, '\n'), map: output.get(`${path}.map`) };
    },
    watchChange: () => void (output = null),
    hotUpdate({ file, server }) {
      if (!OWN.test(file.replaceAll('\\', '/'))) return;
      output = null;
      server.moduleGraph.invalidateAll();
      server.ws.send({ type: 'full-reload' });
      return [];
    },
    generateBundle() {
      if (!declarations) return;
      output ??= compile();
      for (const [path, source] of output) {
        if (!path.startsWith('src/angular/') || !path.endsWith('.d.ts')) continue;
        this.emitFile({ fileName: path.replace(/^src/, 'types'), source, type: 'asset' });
      }
    },
  };
}
