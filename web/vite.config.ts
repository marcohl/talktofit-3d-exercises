import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { defineConfig } from 'vitest/config'
import type { Plugin } from 'vite'

/** Adds the files of the installed app: its icons, its manifest and the worker for use offline. */
function app(): Plugin {
  const read = (name: string) => readFileSync(new URL(`app/${name}`, import.meta.url))
  return {
    name: 'app',
    apply: 'build',
    enforce: 'post',
    generateBundle(_, bundle) {
      for (const name of ['manifest.webmanifest', 'icon-180.png', 'icon-512.png']) {
        this.emitFile({ type: 'asset', fileName: name, source: read(name) })
      }
      const shell = ['./', 'catalog.json', ...Object.keys(bundle).filter((name) => name.startsWith('assets/'))]
      const version = createHash('sha256').update(shell.join()).digest('hex').slice(0, 8)
      const worker = read('sw.js').toString().replaceAll('__SHELL__', JSON.stringify(shell)).replace('__VERSION__', version)
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: worker })
    },
  }
}

export default defineConfig({
  // Relative addresses, so that the build also works in a folder of a site.
  base: './',
  plugins: [app()],
  // The data folder is served as it is, and copied into the build.
  publicDir: '../data',
  build: { chunkSizeWarningLimit: 800 },
  test: { testTimeout: 30_000 },
})
