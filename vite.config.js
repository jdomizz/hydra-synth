import { defineConfig } from 'vite'
import { resolve } from 'path'

export default defineConfig({
  // Dev: serves the root index.html (dev/ playground) as entry
  root: '.',

  build: {
    // Keep dist/index.html (smoke test), which is tracked in git
    emptyOutDir: false,
    lib: {
      entry: resolve(__dirname, 'src/index.js'),
      name: 'Hydra',
      // UMD keeps the original hydra-synth.js filename (unpkg/jsDelivr compat)
      fileName: (format) => `hydra-synth.${format === 'es' ? 'esm.js' : 'js'}`,
      formats: ['es', 'umd']
    },
    rollupOptions: {
      // Dependencies are bundled, not externalized
      output: {
        // Manual exports for UMD
        exports: 'default'
      }
    }
  },

  define: {
    global: 'globalThis'
  },

  // Dev server
  server: {
    port: 8000,
    open: true
  }
})
