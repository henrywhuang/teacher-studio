// Work in discrete bands, so timing jitter does not trigger a stream of
// framebuffer reallocations. Orbiting and playback can use a lighter band.
// A stopped shot returns to native density. Detail adds supersampling.
const bands = [1, 0.875, 0.75, 0.625, 0.5]
const normalize = (quality) => (quality === 'detail' ? 'detail' : 'auto')
const stillAfter = 230

export class Quality {
  band = 0
  scale = 1
  lastMotion = -Infinity
  changed = -Infinity
  warm = 0
  cool = 0
  dirty = true

  constructor(mode, stats) {
    this.stats = stats
    this.set(mode)
  }

  set(mode) {
    this.mode = normalize(mode)
    this.stats.quality = this.mode
    this.dirty = true
    this.warm = this.cool = 0
  }

  needsRender() {
    return this.dirty || (this.scale < 1 && performance.now() - this.lastMotion >= stillAfter)
  }

  choose(moving) {
    const now = performance.now()
    if (moving) this.lastMotion = now
    const still = now - this.lastMotion >= stillAfter
    this.scale = this.mode === 'detail' || still ? 1 : bands[this.band]
    this.dirty = false
    this.stats.scale = this.scale
    return this.scale
  }

  observe(ms, delta, moving, band, exact) {
    if (!(ms > 0.02 && ms < 500)) return
    const stats = this.stats
    stats.gpuMs = stats.gpuMs ? 0.72 * stats.gpuMs + 0.28 * ms : ms
    if (!moving || this.mode === 'detail' || band !== this.band) return
    // Completion time also includes scheduling delays. Require a missed
    // presentation interval for that fallback to count as GPU pressure.
    const budget = exact ? 13.1 : 19
    const slow = ms > budget && (exact || delta > 0.0185)
    const fast = ms < (exact ? 8.3 : 12) && delta < 0.019
    this.warm = slow ? this.warm + 1 : Math.max(0, this.warm - 1)
    this.cool = fast ? this.cool + 1 : 0
    const now = performance.now()
    if (this.warm >= 3 && this.band < bands.length - 1 && now - this.changed > 350) {
      this.band += 1
    } else if (this.cool >= 9 && this.band > 0 && now - this.changed > 1200) {
      this.band -= 1
    } else return
    this.changed = now
    this.warm = this.cool = 0
  }
}

// A single asynchronous read every few frames. Never map vertex, image or
// depth data; rendering proceeds while these 48 bytes are being transferred.
export class Timer {
  busy = false
  disposed = false
  next = 0

  constructor(device, quality, stats) {
    this.device = device
    this.quality = quality
    this.stats = stats
    stats.timer = 'completion'
    if (!device.features.has('timestamp-query')) return
    this.queries = device.createQuerySet({ type: 'timestamp', count: 6, label: 'Frame cost' })
    const writes = (index) => ({
      querySet: this.queries,
      beginningOfPassWriteIndex: index,
      endOfPassWriteIndex: index + 1,
    })
    this.stamps = { pose: writes(0), shadow: writes(2), present: writes(4) }
    this.resolve = device.createBuffer({
      label: 'Frame timing',
      size: 48,
      usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC,
    })
    this.read = device.createBuffer({
      label: 'Frame timing readback',
      size: 48,
      usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
    })
    stats.timer = 'timestamp'
  }

  begin(moving, delta) {
    const now = performance.now()
    if (this.busy || now < this.next) return null
    this.next = now + (moving ? 62 : 285)
    return { now, delta, moving, band: this.quality.band, stamps: this.stamps }
  }

  finish(encoder, sample, computed) {
    if (!sample?.stamps) return
    sample.count = computed ? 6 : 4
    encoder.resolveQuerySet(this.queries, 6 - sample.count, sample.count, this.resolve, 0)
    encoder.copyBufferToBuffer(this.resolve, 0, this.read, 0, sample.count * 8)
  }

  async measure(sample) {
    if (!sample) return
    this.busy = true
    try {
      let ms
      if (sample.stamps) {
        await this.read.mapAsync(GPUMapMode.READ)
        if (this.disposed) return
        try {
          const t = new BigUint64Array(this.read.getMappedRange())
          ms = Number(t[sample.count - 1] - t[0]) / 1e6
          this.stats.computeMs = sample.count === 6 ? Number(t[1] - t[0]) / 1e6 : 0
        } finally {
          this.read.unmap()
        }
      } else {
        await this.device.queue.onSubmittedWorkDone()
        ms = performance.now() - sample.now
      }
      if (!this.disposed)
        this.quality.observe(ms, sample.delta, sample.moving, sample.band, !!sample.stamps)
    } catch {
      // Timings are optional. A lost device is handled by the stage owner.
      this.stamps = null
      this.stats.timer = 'completion'
    } finally {
      this.busy = false
    }
  }

  dispose() {
    this.disposed = true
    this.queries?.destroy()
    this.resolve?.destroy()
    this.read?.destroy()
  }
}
