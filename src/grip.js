// A single signed timeline makes a mid-motion reversal follow the same
// skeletal path. The negative interval releases the authored hand into
// the relaxed pose. The positive interval runs the complete grip control.
export const gripSeconds = 0.55
const approach = 0.42
export const poseToGripSeconds = gripSeconds * (1 + approach)
const paired = (name) => name === 'relax' || name === 'fist' || name === 'rest'
const ease = (x) => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x)
export class Grip {
  name = 'rest'
  target = -approach
  cursor = -approach
  path = null

  get active() { return this.name !== 'rest' || this.cursor > -approach }
  get value() { return Math.max(0, this.cursor) }
  get separation() { return ease((this.cursor + approach) / (0.77 * approach)) }

  set(name, path, animate, amount) {
    const pinned = name === 'fist' && Number.isFinite(amount)
    const valid = Array.isArray(path) && path.length > 2 && path[0] === 'relax' && path.at(-1) === 'fist'
    const move = animate && paired(name) && paired(this.name) && valid && !pinned
    this.name = name
    this.path = valid && paired(name) ? path : null
    this.target = pinned ? Math.min(1, Math.max(0, amount)) : name === 'rest' ? -approach : Number(name === 'fist')
    if (!move) this.cursor = this.target
  }

  advance(dt) {
    if (this.cursor === this.target || !(dt > 0)) return false
    const step = dt / gripSeconds
    this.cursor = this.target > this.cursor ? Math.min(this.target, this.cursor + step) : Math.max(this.target, this.cursor - step)
    if (Math.abs(this.target - this.cursor) < 1e-9) this.cursor = this.target
    return true
  }

  palmWeight() {
    return ease((this.cursor + approach * 0.84) / (0.84 * approach))
  }

  sample() {
    if (this.path) {
      const pos = this.value * (this.path.length - 1)
      const snapped = Math.round(pos)
      if (Math.abs(pos - snapped) < 1e-9) return [this.path[snapped], this.path[snapped], 0]
      const i = Math.min(this.path.length - 2, Math.floor(pos))
      return [this.path[i], this.path[i + 1], pos - i]
    }
    return [this.name, this.name, 0]
  }

  pose(target, pack, id, add) {
    const [a, b, t] = this.sample(), unit = 1 / pack.meta.units
    add(target, pack.blocks, a + '.' + id, (1 - t) * unit)
    if (t) add(target, pack.blocks, b + '.' + id, t * unit)
  }
}
