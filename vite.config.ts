import react from '@vitejs/plugin-react'
import { i18nextHMRPlugin } from 'i18next-hmr/vite'
import { readFileSync } from 'node:fs'
import {
  join,
  resolve,
} from 'node:path'
import type { Plugin } from 'vite'
import { defineConfig } from 'vite'

function serveLeaderboardJson(): Plugin {
  return {
    name: 'serve-leaderboard-json',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url?.startsWith('/hsr-optimizer/leaderboard/') && req.url.endsWith('.json')) {
          const filename = req.url.replace('/hsr-optimizer/leaderboard/', '')
          const filePath = join(server.config.root, 'public', 'leaderboard', filename)
          try {
            const content = readFileSync(filePath, 'utf-8')
            res.setHeader('Content-Type', 'application/json')
            res.end(content)
          } catch {
            next()
          }
          return
        }
        next()
      })
    },
  }
}

export default defineConfig({
  base: '/hsr-optimizer',
  plugins: [
    serveLeaderboardJson(),
    i18nextHMRPlugin({ localesDir: 'public/locales' }),
    react(),
  ],
  resolve: {
    tsconfigPaths: true,
    alias: {
      // colorthief/internals barrel includes WasmQuantizer with a broken wasm import.
      // Alias to the specific source modules we need, bypassing the barrel entirely.
      'colorthief-pipeline': resolve(import.meta.dirname, 'node_modules/colorthief/src/pipeline.ts'),
      'colorthief-swatches': resolve(import.meta.dirname, 'node_modules/colorthief/src/swatches.ts'),
      'colorthief-mmcq': resolve(import.meta.dirname, 'node_modules/colorthief/src/quantizers/mmcq.ts'),
    },
  },
  optimizeDeps: {
    include: ['colorthief-pipeline', 'colorthief-swatches', 'colorthief-mmcq'],
  },
  build: {
    target: 'esnext',
    modulePreload: { polyfill: false },
    chunkSizeWarningLimit: 1000,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'react-vendor', test: /node_modules[\\/](react|react-dom)[\\/]/, priority: 20 },
            { name: 'ag-grid', test: /node_modules[\\/]ag-grid/, priority: 15 },
            { name: 'recharts', test: /node_modules[\\/](recharts|d3-)/, priority: 15 },
            { name: 'mantine', test: /node_modules[\\/]@mantine/, priority: 15 },
            { name: 'spine', test: /node_modules[\\/]@esotericsoftware/, priority: 15 },
            { name: 'i18n', test: /node_modules[\\/](i18next|js-yaml|react-i18next)/, priority: 15 },
            { name: 'vendor-misc', test: /node_modules/, priority: 1 },
          ],
        },
        minify: {
          compress: {
            dropConsole: true,
            dropDebugger: true,
          },
        },
      },
    },
    cssCodeSplit: true,
    sourcemap: false,
  },
  preview: {
    port: 3000,
    host: '127.0.0.1',
    strictPort: true,
  },
  server: {
    open: true,
    port: 3000,
    warmup: {
      clientFiles: [
        'src/index.tsx',
        'src/App.tsx',
        'src/lib/tabs/Tabs.tsx',
        'src/lib/sets/setConfigRegistry.ts',
      ],
    },
    watch: {
      ignored: [
        '**/plans/**',
        '**/public/assets/**',
        '**/public/leaderboard/**',
        '**/.*/**',
      ],
    },
  },
  test: {
    environment: 'node',
    slowTestThreshold: 500,
    exclude: ['node_modules/**', 'tests/**', 'plans/**'],
    execArgv: ['--no-webstorage'],
  },
  worker: {
    format: 'iife',
    rolldownOptions: {
      output: {
        format: 'iife',
        codeSplitting: false,
      },
    },
  },
})
