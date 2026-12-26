// The USB build: the whole game inlined into one file, usb/Quest.html, that runs when
// double-clicked from disk (file://) with no web server. The desktop apps wrap this file.
import { readFileSync } from 'node:fs';
import { rename } from 'node:fs/promises';
import { defineConfig, type Plugin } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

/** A page opened from disk cannot fetch a manifest; swap the PWA links for an inlined icon. */
function standaloneHead(): Plugin {
  const icon = readFileSync('public/icon-192.png').toString('base64');
  return {
    name: 'quest-standalone-head',
    transformIndexHtml: (html) =>
      html
        .replace(/\s*<link rel="manifest"[^>]*>/, '')
        .replace(
          /<link rel="apple-touch-icon"[^>]*>/,
          `<link rel="icon" type="image/png" href="data:image/png;base64,${icon}" />`,
        ),
    closeBundle: () => rename('usb/index.html', 'usb/Quest.html'),
  };
}

export default defineConfig({
  base: './',
  publicDir: false,
  plugins: [viteSingleFile({ removeViteModuleLoader: true }), standaloneHead()],
  build: { outDir: 'usb', emptyOutDir: true },
});
