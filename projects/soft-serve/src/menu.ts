// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import type {ContainerID} from './container.ts';

export type Flavor = {name: string; /** Red, green, blue and the amount of specks, 0 to 255. */ tint: readonly [number, number, number, number]};
export const FLAVORS: readonly Flavor[] = [
  {name: 'Vanilla bean', tint: [255, 250, 236, 60]},
  {name: 'Strawberry', tint: [255, 160, 178, 24]},
  {name: 'Chocolate', tint: [128, 78, 52, 0]},
  {name: 'Matcha', tint: [174, 198, 108, 18]},
  {name: 'Mango', tint: [255, 194, 84, 0]},
  {name: 'Ube', tint: [176, 138, 214, 0]},
  {name: 'Black sesame', tint: [158, 152, 150, 190]},
  {name: 'Blue soda', tint: [132, 208, 236, 0]},
  {name: 'Raspberry', tint: [228, 66, 104, 28]},
];

export const CONTAINER_ORDER: readonly ContainerID[] = ['waffle', 'cake', 'cocoa', 'cup'];

export type ToppingID = 'sprinkles' | 'chips' | 'peanuts' | 'marshmallows' | 'stars' | 'cookies' | 'berries' | 'loops';
export const TOPPINGS: readonly {id: ToppingID; name: string; colors: readonly string[]; /** Rough radius in centimeters. */ size: number; /** Pieces in one gentle shake. */ rate: number}[] = [
  {id: 'sprinkles', name: 'Sprinkles', colors: ['#ff5d73', '#ffc93c', '#4cc4c0', '#ffffff', '#ff8fb8', '#7b6cf0', '#ff8a3c'], size: .13, rate: 58},
  {id: 'chips', name: 'Chocolate chips', colors: ['#4a2817', '#3c1f12', '#55301d'], size: .24, rate: 20},
  {id: 'peanuts', name: 'Peanuts', colors: ['#e2b170', '#d69d58', '#ecc58c'], size: .24, rate: 20},
  {id: 'marshmallows', name: 'Marshmallows', colors: ['#ffffff', '#ffd3dc', '#fff3c9', '#d5f0ea'], size: .33, rate: 11},
  {id: 'stars', name: 'Star candy', colors: ['#ffb3c7', '#ffe08a', '#bfe6ff', '#d6c4ff', '#ffffff', '#bdebcf'], size: .25, rate: 17},
  {id: 'cookies', name: 'Cookie crumbs', colors: ['#2e2422', '#3a2d29', '#241c1b', '#f1e6d6'], size: .21, rate: 26},
  {id: 'berries', name: 'Dried strawberry', colors: ['#d92f45', '#e84a58', '#c01f38'], size: .26, rate: 18},
  {id: 'loops', name: 'Fruit loops', colors: ['#ff7a5c', '#ffd24a', '#8fd16f', '#7cc7f0', '#f48fc0'], size: .36, rate: 10},
];

export const SAUCES: readonly {name: string; color: readonly [number, number, number]}[] = [
  {name: 'Hot fudge', color: [70, 32, 18]},
  {name: 'Caramel', color: [196, 106, 22]},
  {name: 'Raspberry coulis', color: [186, 14, 48]},
  {name: 'Condensed milk', color: [255, 248, 228]},
];
