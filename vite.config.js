import { defineConfig } from 'vite'
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, statSync } from 'node:fs'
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

const { atlas, eyeLayer, cuffs } = JSON.parse(readFileSync('public/assets/scene.json', 'utf8'))
const sizes = {}
for (const name of readdirSync('public/assets', { recursive: true }).sort()) {
  if (name.startsWith('.') || !/\.(webp|bin)$/.test(name)) continue
  sizes[name.replaceAll('\\', '/')] = statSync(join('public/assets', name)).size
}

export default defineConfig({
  define: {
    __BOOT_LOOK__: JSON.stringify({ atlas, eyeLayer, cuffs }),
    __PACK_BYTES__: JSON.stringify(sizes),
    __STUDIO_REVISION__: JSON.stringify(version('public/assets')),
    __FILMS_REVISION__: JSON.stringify(version('public/films')),
  },
  // Keep the 3D library cacheable across changes to the stage and controls.
  build: {
    rollupOptions: {
      output: {
        onlyExplicitManualChunks: true,
        manualChunks(id) {
          if (id.includes('/node_modules/three/')) return 'three'
          // Avoid an extra shader round-trip between device creation and skinning.
          if (id.endsWith('/src/deform/index.js') || id.includes('/deform/skin.wgsl')) return 'deform'
        },
      },
    },
  },
})
