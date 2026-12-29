// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Each outfit is a tint of the original fabric in linear light. The two dark uniforms
// need more light than the patient's gown and the nurse's scrubs.
export const detail = { plain: 0, badge: 1, band: 2, wrist: 3 } as const;
type Outfit = readonly [red: number, green: number, blue: number, trim: typeof detail[keyof typeof detail]];
export const DOCTOR = 4, HAZMAT = 5, HOUND = 6;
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
  // Nurse: theatre green, periwinkle, lavender, chalk and lake blue.
  [
    [0.41, 1.19, 1.05, detail.badge], [0.69, 0.97, 1.95, detail.badge],
    [1.26, 0.78, 1.35, detail.badge], [1.78, 1.78, 1.7, detail.badge], [0.25, 0.97, 1.66, detail.badge],
  ],
  // Maintenance: washed twill, denim, khaki, pine and graphite.
  [
    [1.63, 1.08, 0.73, detail.plain], [0.64, 1.04, 1.56, detail.plain],
    [1.57, 1.36, 0.9, detail.badge], [0.66, 1.19, 1.08, detail.plain], [0.81, 0.87, 0.96, detail.badge],
  ],
  // Pale cotton coats, then the isolation suits and dog coats.
  [
    [1.05, 1, 0.9, detail.plain], [0.81, 0.95, 1.12, detail.plain], [0.79, 1, 0.97, detail.plain],
    [1.08, 0.89, 0.85, detail.plain], [0.86, 0.88, 0.94, detail.plain],
  ],
  [
    [1.32, 0.82, 0.09, detail.plain], [1.56, 0.46, 0.08, detail.plain], [0.53, 1.12, 0.83, detail.plain],
    [1.26, 1.26, 1.18, detail.plain], [0.3, 0.78, 1.27, detail.plain],
  ],
  [
    [1.35, 0.74, 0.39, detail.plain], [0.46, 0.55, 0.59, detail.plain], [1.65, 1.49, 1.15, detail.plain],
    [0.78, 0.45, 0.29, detail.plain], [0.92, 1.05, 1.13, detail.plain],
  ],
];

/** Each group of seven gets different silhouettes. A returning face wears its next outfit, even on restart. */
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
      // Even the four-member opening wave includes a dog and a nurse or doctor.
      // Keep the dog in the opening pair, but vary which way it comes in.
      const dog = Math.floor(rng() * 2);
      for (const [kind, slot] of [[HOUND, dog], [rng() < 0.5 ? DOCTOR : 2, 2 + Math.floor(rng() * 2)]] as const) {
        const index = order.indexOf(kind);
        [order[slot], order[index]] = [kind, order[slot]!];
      }
    },
    next() {
      const kind = order.shift()!, rack = racks[kind]!, outfit = rack.shift()!;
      order.push(kind);
      rack.push(outfit);
      return { kind, outfit };
    },
  };
}
