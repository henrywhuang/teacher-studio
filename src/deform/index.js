import { adjacency, localNormals } from './adjacency.js'

// A page holds the complete current wardrobe, including alternate outfits.
// Further pages preserve already-recorded render bundle offsets if new
// assets arrive. No readback, base-pose rewrite or GPU allocation per tick.
const LANES = 128
const STRIDE = 40
// All ten groups are resident after changing outfits. The complete
// hands and clothing need 540,358 vertices and 3,192,120 corners.
// Size one page for the whole selection to avoid a second allocation.
export const PAGE_VERTICES = 544 * 1024
const CAPACITY = PAGE_VERTICES
const SLOTS = 256
const JOINTS = 256
const WORLD = 1 << 22
const defaultTravel = [0.006, 0.006, 0, 0]
const LOCAL_NORMAL = 1 << 23
const TAIL = 1 << 20
const FRINGE = 2 << 20

/** A renderer-owned GPUDevice is shared by skinning and all render passes.
 * Bind the returned vertex buffer using its byte offset and count * stride.
 * Position, normal, radial use float32x3, float32x3, float32x4 at 0,12,24.
 */
export async function createDeformer(device, { source } = {}) {
  const code = source ?? (await import('./skin.wgsl?raw')).default
  const module = device.createShaderModule({ label: 'Teacher · rig and fibre kernels', code })
  const bindLayout = device.createBindGroupLayout({
    label: 'Teacher · deformation resources',
    entries: [
      'uniform',
      'read-only-storage',
      'read-only-storage',
      'read-only-storage',
      'read-only-storage',
      'storage',
    ].map((type, binding) => ({ binding, visibility: GPUShaderStage.COMPUTE, buffer: { type } })),
  })
  const layout = device.createPipelineLayout({ bindGroupLayouts: [bindLayout] })
  const [skin, normals] = await Promise.all(
    ['skin', 'normals'].map((entryPoint) =>
      device.createComputePipelineAsync({
        label: 'Teacher · ' + entryPoint,
        layout,
        compute: { module, entryPoint, constants: { lanes: LANES } },
      }),
    ),
  )
  const { STORAGE, UNIFORM, COPY_DST, COPY_SRC, VERTEX } = GPUBufferUsage
  const queue = device.queue
  const pages = [],
    surfaces = new Map()
  const header = 16 // wind, gust phases, shape, cheek-lock travel
  const pose = new Float32Array(header + JOINTS * 12)
  const stats = {
    vertices: 0,
    dispatches: 0,
    uploadBytes: 0,
    positionBytes: 0,
    writeCalls: 0,
    allocatedBytes: 0,
    pageCount: 0,
  }
  let disposed = false,
    pending = 0,
    paletteBytes = 0,
    jointCount = 0
  let rigVersion = 0,
    windVersion = 0
  const breeze = new Float32Array(header)

  function buffer(label, size, usage) {
    stats.allocatedBytes += size
    return device.createBuffer({ label: 'Teacher · ' + label, size, usage })
  }
  const uniforms = buffer('joints and wind', pose.byteLength, UNIFORM | COPY_DST)
  function pageFor(count, corners) {
    let page = pages.find(
      (p) => p.n + count <= CAPACITY && p.corners + corners <= 6 * CAPACITY && p.slots < SLOTS,
    )
    if (page) return page
    const jobs = new Uint32Array(2 * (CAPACITY / LANES + SLOTS))
    const tasks = buffer('work ranges', jobs.byteLength, STORAGE | COPY_DST)
    const meta = buffer('vertex topology', CAPACITY * 8, STORAGE | COPY_DST)
    const pairs = buffer('cyclic triangle pairs', CAPACITY * 6 * 4, STORAGE | COPY_DST)
    const working = buffer('joint space', CAPACITY * 12, STORAGE | COPY_DST)
    const vertex = buffer('posed attributes', CAPACITY * STRIDE, STORAGE | VERTEX | COPY_SRC)
    const group = device.createBindGroup({
      label: 'Teacher · skin batch',
      layout: bindLayout,
      entries: [uniforms, tasks, meta, pairs, working, vertex].map((buffer, binding) => ({
        binding,
        resource: { buffer },
      })),
    })
    page = {
      values: new Float32Array(CAPACITY * 3),
      n: 0,
      corners: 0,
      slots: 0,
      groups: 0,
      jobs,
      tasks,
      meta,
      pairs,
      working,
      vertex,
      group,
      dirty: [],
    }
    pages.push(page)
    stats.pageCount = pages.length
    return page
  }

  function attach(surface, bone) {
    if (disposed) throw Error('骨架求解器已釋放。')
    if (surfaces.has(surface)) return surfaces.get(surface).view
    const { geometry } = surface.mesh
    const count = geometry.attributes.position.count
    const page = pageFor(count, geometry.index.array.length)
    const { meta, pairs, fine, maxBone, repaired } = adjacency(surface, bone, page.corners)
    const start = page.n
    const mode = surface.area === 'ponytail' ? TAIL : surface.area === 'fringe' ? FRINGE : 0
    const working = page.values.subarray(start * 3, (start + count) * 3)
    working.set(geometry.attributes.position.array)
    const view = {
      vertex: page.vertex,
      offset: start * STRIDE,
      count,
      stride: STRIDE,
      fine,
      working,
      repaired,
    }
    queue.writeBuffer(page.meta, start * 8, meta)
    queue.writeBuffer(page.pairs, page.corners * 4, pairs)
    page.n += count
    page.corners += pairs.length
    page.slots++
    surfaces.set(surface, {
      page,
      view,
      start,
      maxBone,
      mode,
      local: localNormals(surface, bone),
      flags: 0,
      initialized: false,
      queued: false,
      upload: null,
      last: null,
      rigVersion: -1,
      windVersion: -1,
    })
    return view
  }

  // begin can be called twice before the first render (initial load + RAF).
  // Pending surfaces survive that transition and use the most recent palette.
  function begin(M, wind, phase, fan, thorax = 0, limits = defaultTravel) {
    if (M.length % 12 || !M.length || M.length > JOINTS * 12) throw Error('關節矩陣長度錯誤。')
    let changed = jointCount * 12 !== M.length
    if (!changed)
      for (let i = 0; i < M.length; i++) {
        if (pose[header + i] !== M[i]) {
          changed = true
          break
        }
      }
    if (changed) {
      rigVersion++
      pose.set(M, header)
      jointCount = M.length / 12
      paletteBytes = 4 * (header + M.length)
    }
    const angle = (wind.Heading * Math.PI) / 180
    breeze[0] = Math.cos(angle)
    breeze[1] = Math.sin(angle)
    breeze[2] = wind.Wind
    // Split the slow, common clock from the per-strand phase offsets.
    // Reducing only the first harmonic would make the others jump at a
    // wrap. Reduce all three before passing single-precision values to Metal.
    const omega = wind.Wind ? phase * wind.Tempo * 2.4 : 0
    const turn = 2 * Math.PI
    breeze[3] = omega % turn
    breeze[4] = (omega * 1.73 + .41) % turn
    breeze[5] = (omega * 3.1) % turn
    breeze[8] = (wind.Fan - fan) * 0.66
    breeze[9] = 1 - wind.Drape
    breeze[10] = 1 - wind.LockGuide
    if (!Number.isInteger(thorax) || thorax < 0 || thorax >= jointCount) throw Error('胸椎索引錯誤。')
    breeze[11] = 3 * thorax
    breeze.set(limits, 12)
    // Inspect from the end so a regular wind-only tick still writes just
    // 32 bytes. Changes to the groom can also update the last two vectors.
    for (let i = header - 1; i >= 0; i--)
      if (pose[i] !== breeze[i]) {
        pose.set(breeze)
        windVersion++
        paletteBytes = Math.max(paletteBytes, i < 8 ? 32 : 4 * header)
        break
      }
  }

  // Rebuilding the actor for a new expression or an outfit can mark the
  // whole character dirty. Compare against an owned snapshot, never a
  // mutable working-array reference. Rigid motion and wind skip this scan.
  function same(a, b) {
    if (!a) return false
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false
    return true
  }
  function move(surface, working, upload = true, world = false) {
    const rec = surfaces.get(surface)
    if (!rec || rec.maxBone >= jointCount) throw Error('分件尚未綁定至有效骨架。' + surface.id)
    const switched = !!(rec.flags & WORLD) !== !!world
    if (upload || !rec.initialized || switched) {
      if (!(working instanceof Float32Array) || working.length !== rec.view.count * 3)
        throw Error('分件座標長度錯誤。' + surface.id)
      rec.upload = same(rec.last, working) ? null : working
    }
    if (
      !rec.upload &&
      !switched &&
      !rec.queued &&
      (world || (rec.rigVersion === rigVersion && (!rec.mode || rec.windVersion === windVersion)))
    )
      return
    rec.flags = rec.start | rec.mode | (world ? WORLD : rec.local ? LOCAL_NORMAL : 0)
    if (!rec.queued) {
      rec.page.dirty.push(rec)
      rec.queued = true
      pending++
    }
  }

  function put(target, offset, data, bytes) {
    queue.writeBuffer(target, offset, data.buffer, data.byteOffset, bytes)
    stats.uploadBytes += bytes
    stats.writeCalls++
  }
  function putRange(page, first, end) {
    const bytes = (end - first) * 12
    queue.writeBuffer(page.working, first * 12, page.values.buffer, first * 12, bytes)
    stats.uploadBytes += bytes
    stats.writeCalls++
  }
  function updatePage(page) {
    let used = 0,
      changed = false
    const jobs = page.jobs
    let first = 0,
      end = 0
    for (const rec of page.dirty) {
      const { count } = rec.view
      if (rec.upload) {
        // Joint-space inputs reside in one CPU staging array. Combine
        // adjacent surfaces into a single upload, without a redundant
        // typed-array copy. Seam-constrained garments have their own
        // final world-space arrays and keep these independent.
        if (rec.upload === rec.view.working) {
          if (end !== rec.start) {
            if (end > first) putRange(page, first, end)
            first = rec.start
          }
          end = rec.start + count
        } else put(page.working, rec.start * 12, rec.upload, count * 12)
        stats.positionBytes += count * 12
        rec.last ??= new Float32Array(count * 3)
        rec.last.set(rec.upload)
        rec.upload = null
        rec.initialized = true
      }
      // Surface start, mode and count uniquely identify this whole range.
      const countWord = (count << 16) >>> 0
      const groups = Math.ceil(count / LANES)
      if (jobs[used] !== rec.flags || jobs[used + 1] !== countWord) {
        changed = true
        for (let j = 0; j < count; j += LANES) {
          jobs[used++] = rec.flags
          jobs[used++] = countWord | j
        }
      } else used += groups * 2
      rec.queued = false
      rec.rigVersion = rigVersion
      rec.windVersion = windVersion
      stats.vertices += count
    }
    if (end > first) putRange(page, first, end)
    page.dirty.length = 0
    if (changed || page.groups !== used / 2) put(page.tasks, 0, jobs, used * 4)
    page.groups = used / 2
    return page.groups
  }

  // The renderer submits this encoder. Both dispatches are ordered before
  // its shadow and colour passes; GPU results never round-trip via JS.
  function encode(encoder, timestampWrites) {
    stats.vertices = stats.dispatches = stats.uploadBytes = stats.positionBytes = stats.writeCalls = 0
    if (!pending || disposed) return false
    if (paletteBytes) put(uniforms, 0, pose, paletteBytes)
    paletteBytes = pending = 0
    const pass = encoder.beginComputePass({ label: 'Teacher · pose then surface normals', timestampWrites })
    for (const page of pages) {
      if (!page.dirty.length) continue
      const count = updatePage(page)
      pass.setBindGroup(0, page.group)
      pass.setPipeline(skin)
      pass.dispatchWorkgroups(count)
      pass.setPipeline(normals)
      pass.dispatchWorkgroups(count)
      stats.dispatches += 2
    }
    pass.end()
    return true
  }

  function dispose() {
    if (disposed) return
    disposed = true
    uniforms.destroy()
    for (const page of pages) {
      for (const b of [page.tasks, page.meta, page.pairs, page.working, page.vertex]) b.destroy()
    }
    surfaces.clear()
    pages.length = 0
    stats.allocatedBytes = stats.pageCount = 0
  }
  return { attach, begin, move, get: (s) => surfaces.get(s)?.view, encode, dispose, stats }
}
