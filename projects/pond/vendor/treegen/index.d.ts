import type {BufferGeometry} from 'three';
export const species: readonly string[];
export type FlowerOptions = {
  seed?: number;
  density?: number;
  variant?: 'natural' | 'buds' | 'sparse' | 'peak' | 'faded' | 'windswept';
  height?: number;
  spread?: number;
  lean?: number;
  variation?: number;
  leaf?: string;
  tips?: string;
};
export function createFlowerGeometry(name: string, options?: FlowerOptions): BufferGeometry;
export function cutFlowerHead(species: "Garden Cosmos" | "Cornflower" | "Oxeye Daisy", seed?: number): BufferGeometry;
