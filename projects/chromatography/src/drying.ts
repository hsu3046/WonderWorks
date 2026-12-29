// SPDX-License-Identifier: GPL-3.0-only · © 2026 AIB Inc.
// Keep the rate used by older drawings during contact. Once the tool
// lifts, a short settling interval ends with the same dry command as a tap.
export const instantRate=12;
export const instantTicks=4;
export const drying=[
  {rate:1,name:'Slow',glyph:'breeze',hint:'Let the ink spread and dry slowly.'},
  {rate:5,name:'Fast',glyph:'wind',hint:'Speed up the flow and the change in colour.'},
  {rate:instantRate,name:'Instant',glyph:'sun',hint:'Dry the sheet immediately. New strokes dry just after you lift.'}
] as const;
export type DryingRate=typeof drying[number]['rate'];
