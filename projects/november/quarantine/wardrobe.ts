// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Each outfit is a tint of the original fabric in linear light. The two dark uniforms
// need more light than the patient's gown and the nurse's scrubs.
export const detail = { plain: 0, badge: 1, band: 2, tape: 3, wrist: 4 } as const;
type Outfit = readonly [red: number, green: number, blue: number, trim: typeof detail[keyof typeof detail]];
const outfits: readonly Outfit[][] = [
  // Patient: unbleached cotton, powder blue, faded rose, mint and ochre.
  [
    [1.04, 1.01, 0.79, detail.plain], [0.43, 0.91, 1.56, detail.wrist],
    [1.25, 0.49, 0.45, detail.wrist], [0.46, 1.16, 0.95, detail.plain], [1.42, 0.88, 0.38, detail.wrist],
  ],
  // Guard: midnight blue, khaki, oxblood, olive and slate.
  [
    [0.82, 1.22, 2.42, detail.badge], [3.8, 2.9, 1.68, detail.band],
    [3.22, 0.63, 0.68, detail.badge], [1.62, 2.36, 1.16, detail.plain], [1.5, 2.18, 2.85, detail.band],
  ],
  // Nurse: theatre green, periwinkle, plum, chalk and lake blue.
  [
    [0.45, 1.15, 0.93, detail.badge], [0.59, 0.76, 1.82, detail.plain],
    [1.22, 0.44, 0.96, detail.badge], [1.65, 1.65, 1.64, detail.band], [0.22, 0.84, 1.46, detail.badge],
  ],
  // Maintenance: rust, denim, safety yellow, pine and canvas.
  [
    [3.25, 0.78, 0.28, detail.tape], [0.53, 1.23, 2.24, detail.badge],
    [3.5, 2.02, 0.37, detail.tape], [0.52, 1.48, 1.19, detail.tape], [1.49, 1.08, 0.7, detail.plain],
  ],
];

/** Each group of up to four gets different faces. A returning face wears its next outfit, even on restart. */
export function wardrobe(rng: () => number) {
  function shuffle<T>(items: readonly T[]) {
    const result = [...items];
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [result[i], result[j]] = [result[j]!, result[i]!];
    }
    return result;
  }
  const racks = outfits.map(shuffle);
  let order = racks.map((_, i) => i);
  return {
    lineUp() {
      order = shuffle(order);
    },
    next() {
      const kind = order.shift()!, rack = racks[kind]!, outfit = rack.shift()!;
      order.push(kind);
      rack.push(outfit);
      return { kind, outfit };
    },
  };
}
