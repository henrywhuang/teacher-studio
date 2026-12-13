import { defineConfig } from 'vite'
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

function version(folder) {
  const h = createHash('sha256')
  for (const file of readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile() && !f.name.startsWith('.'))
    .map((f) => join(f.parentPath, f.name))
    .sort()) {
    h.update(file)
    h.update(readFileSync(file))
  }
  return h.digest('hex').slice(0, 16)
}

export default defineConfig({
  define: {
    __STUDIO_REVISION__: JSON.stringify(version('public/assets')),
    __FILMS_REVISION__: JSON.stringify(version('public/films')),
  },
  // Keep the 3D library cacheable across changes to the stage and controls.
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/three/')) return 'three'
        },
      },
    },
  },
})
