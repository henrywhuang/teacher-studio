/** All assets use import.meta.env.BASE_URL or new URL(..., import.meta.url), never absolute paths. */
export type Pose =
  | 'Rest'
  | 'Portrait'
  | 'Front'
  | 'Back'
  | 'Mountain'
  | 'Tree'
  | 'Triangle'
  | 'Warrior'
  | 'Chair'
  | 'Star'
  | 'Goddess'
  | 'Warrior3'
  | 'SideBend'
export type Lesson = 'Walk' | 'Jump' | 'Explain' | 'Point' | 'Wave' | 'Encourage'
export type Motion = 'Goddess' | 'Warrior' | 'Chair' | 'Speech' | Lesson
export type Gesture = 'rest' | 'relax' | 'wave' | 'point' | 'overlap' | 'present' | 'fist' | 'halt'
export type Viseme = 'Rest' | 'Smile' | 'MBP' | 'FV' | 'LTD' | 'A' | 'E' | 'I' | 'O' | 'U'
export type Channel =
  | 'GazeX'
  | 'GazeY'
  | 'LidLift'
  | 'Blink.L'
  | 'Blink.R'
  | 'Brow.L'
  | 'Brow.R'
  | 'Jaw'
  | 'Seal'
  | 'Funnel'
  | 'Spread'
  | 'Smile'
  | 'LowerLip'
  | 'Tongue'
  | 'Corner.L'
  | 'Corner.R'
export type Focus = 'body' | 'head' | 'bust' | 'hand.L' | 'hand.R' | 'feet'
export interface Actor {
  pose: Pose
  /** null for static poses. */
  clip: Motion | null
  shortStep: boolean
  outfit: {
    top: 'coat' | 'ivory' | 'knit'
    pants: 'grey' | 'navy'
    suit: '' | 'yoga' | 'form'
    watch: boolean
    hair: boolean
  }
  hands: { L: Gesture; R: Gesture }
  /** Optional position on the articulated relax-to-fist path, from 0 to 1. */
  curlL?: number
  curlR?: number
  /** null inherits the source pose or clip. 'Rest' is an explicit neutral override. */
  viseme: Viseme | null
  /** Explicit articulated performance. The manual face remains recoverable. */
  diction?: boolean
  face: Partial<Record<Channel, number>>
  wind: {
    CrownLift: number
    FringeTaper: number
    Wind: number
    Heading: number
    Tempo: number
    Fan: number
    Drape: number
    LockGuide: number
  }
  autoBlink: boolean
  /** Secondary motion time advances when true. */
  animate: boolean
}
export interface Camera {
  /** Degrees in actor space. Zero faces camera. Zoom 1 is an automatic fit. */
  yaw: number
  pitch: number
  zoom: number
  focus: Focus
  /** Normalized pan in viewport widths and heights. */
  x: number
  y: number
}
export type Progress = { progress: number; label?: string }
export type Options = { onProgress(p: Progress): void; onError(e: unknown): void }
export interface Stage {
  readonly controls?: Readonly<Partial<Record<Channel, number>>>
  /** Called when actor changes, NOT every frame. Resolve after dependent resources are ready. */
  setActor(actor: Actor): void | Promise<void>
  /** Shell handles all pointer input, easing, RAF, and time. No OrbitControls. */
  setCamera(camera: Camera): void
  /** DOM CSS dimensions and capped DPR. Shell owns ResizeObserver. */
  resize(width: number, height: number, dpr: number): void
  /** Time normalized [0,1] between first and last clip frame. elapsed and delta in seconds. */
  readonly tongueSection?: Float32Array | null
  readonly lipSection?: Float32Array
  render(time: number, elapsed: number, delta: number, reading?: Readonly<Record<string,number>> | null): void
  /** Single blink beginning now. */
  blink(side: 'LR' | 'L' | 'R'): void
  dispose(): void
}
/** Renderer implements this module in src/stage.js with the named export createStage. */
export function createStage(canvas: HTMLCanvasElement, options: Options): Promise<Stage>
