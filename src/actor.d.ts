import type { Actor, Options, Channel } from './contract'
import type { Group, Mesh, BufferGeometry, Material, Vector3, Texture } from 'three'
export type Area =
  | 'head'
  | 'ear'
  | 'lash'
  | 'lid'
  | 'brow'
  | 'iris'
  | 'sclera'
  | 'teeth'
  | 'tongue'
  | 'mouth'
  | 'crown'
  | 'ponytail'
  | 'fringe'
  | 'tie'
  | 'hand'
  | 'nail'
  | 'foot'
  | 'shoe'
  | 'sole'
  | 'coat'
  | 'lining'
  | 'top'
  | 'pants'
  | 'yoga'
  | 'form'
  | 'watch'
  | 'pin'
  | 'button'
  | 'detail'
export interface Surface {
  occluders?: { field: Float32Array; update: (transforms: Float32Array) => void }
  /** Unique id. Use area for shading. All coordinates are world metres: +Z up, front is −Y. */
  id: string
  area: Area
  side: 'R' | 'L' | ''
  wardrobe: 'core' | 'hair' | 'watch' | 'coat' | 'grey' | 'navy' | 'ivory' | 'knit' | 'yoga' | 'form'
  /** Actor owns/disposes geometry. Stage owns its material. Mesh always uses identity matrix.
   * position & normal vec3 (world coordinates), color & lidColor normalized sRGB vec3,
   * cloth, cut, stitch vec3 as in the old surface shader (cloth=Lobe for iris).
   * uv vec2, mask float (weight of the optional albedo atlas). Zero if absent.
   * Geometry positions/normals and boundingBox refreshed by actor; culling can be disabled.
   */
  mesh: Mesh<BufferGeometry, Material>
  /** Linear-filtered optional sRGB image treated as raw sRGB in shader, texture.colorSpace = NoColorSpace. */
  map: Texture | null
}
export interface Tick {
  moved: boolean
  motionChanged: boolean
  frame: number
  track: null | {
    clip: string
    frames: number
    stride: number
    points: Float32Array
    path: Float32Array
  }
  funnel: number
  /** Lip half-gap, forward distance and height about the head anchor, in metres. */
  aperture: number
  lipDepth: number
  lipLevel: number
  blinkL: number
  blinkR: number
  /** Head position between ears, head forward, head up, wrists, ankles, forefeet, all world metres. */
  points: Record<
    'head' | 'forward' | 'up' | 'hand.L' | 'hand.R' | 'foot.L' | 'foot.R' | 'toe.L' | 'toe.R',
    Vector3
  >
}
export interface Avatar {
  readonly controls: Readonly<Partial<Record<Channel, number>>>
  group: Group
  surfaces: Surface[]
  /** Last request wins. Loading keeps previous geometry available. */
  setActor(actor: Actor): Promise<void>
  readonly tongueSection: Float32Array | null
  readonly lipSection: Float32Array
  update(time: number, elapsed: number, delta: number, reading?: Readonly<Record<string,number>> | null): Tick
  blink(side: 'LR' | 'L' | 'R'): void
  dispose(): void
}
/** onSurface is called once per new surface. Assign surface.mesh.material there. */
export function createActor(options: Options, onSurface: (surface: Surface) => void): Promise<Avatar>
