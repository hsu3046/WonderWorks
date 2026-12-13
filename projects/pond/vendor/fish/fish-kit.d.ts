import type {Group, Vector3, Vector4, IUniform} from 'three'
export interface Species { id: string; en: string; ja: string; typicalCm: number }
export const FISH: Species[]
export function loadFish(base: string, ids: string[]): Promise<void>
export function fishStats(id: string): { hiTris: number; loTris: number } | null
export function createFish(id: string, length?: number): FishActor
export class FishActor {
  object: Group
  info: Species
  length: number
  readonly currentSpeed: number
  readonly phase: number
  readonly thrust: number
  readonly mesh: {
    frame: {length:number}
    uniforms: {
      uSwim: IUniform<Vector4>
      uBend3: IUniform<Vector4>
      uPower: IUniform<number>
      uSwimAmp: IUniform<number>
      uEnv: IUniform<Vector3>
    }
  }
  drive: { speed: number; turnRate: number } | null
  update(dt: number): void
  setDetail(detail: 'high'|'low'|'auto'): void
  dispose(): void
}
