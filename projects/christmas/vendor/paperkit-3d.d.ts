import type * as T from 'three'
export type Point = [number, number]
export type Brush = CanvasRenderingContext2D
export interface Print {
  g: Brush
  box: { x0: number; x1: number; y0: number; y1: number; w: number; h: number }
  fill(color: string): void
  gradient(a: string, b: string, angle?: number): void
  layer(shape: Point[] | ((g: Brush) => void), color: string, options?: { depth: number; rim?: number }): void
  glow(fn: (g: Brush) => void): void
}
export type Paint = (p: Print) => void
export interface Stock {
  sheet: HTMLCanvasElement
  map: T.Texture
  normalMap: T.Texture
}
interface Card {
  paper: Stock
  thickness: number
  edgeWidth: number
  paint: Paint
  pxPerUnit: number
  seed: number
  back: string
  glowColor: string
  glow: number
}
export function makeCard(points: Point[], opts: Card): T.Mesh
export function crossCard(points: Point[], opts: Card): T.Group
export function boxFold(
  opts: Pick<Card, 'paper' | 'thickness' | 'edgeWidth' | 'seed'> & {
    w: number
    d: number
    wallH: number
    roofH: number
    overhang: number
    paints: Record<'front' | 'gable' | 'roof', Paint>
    print: { pxPerUnit: number }
  },
): T.Group
export function paperTextures(renderer: T.WebGLRenderer, opts: object): Stock
export function paperLights(
  scene: T.Scene,
  opts: object,
): { key: T.DirectionalLight; fill: T.DirectionalLight; sky: T.HemisphereLight }
export function enableSoftShadows(light: T.DirectionalLight, opts: object): void
export const PAPER_LIGHT: { leak: { value: T.Color } }
export class PaperPost {
  constructor(renderer: T.WebGLRenderer, scene: T.Scene, camera: T.PerspectiveCamera, opts: object)
  setSize(w: number, h: number): void
  focus: T.Vector3
  render(t: number): void
  bandScale: number
}
