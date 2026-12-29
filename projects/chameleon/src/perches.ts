// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {MathUtils, Mesh, InstancedMesh, Raycaster, Vector3, type PerspectiveCamera} from 'three';
import type {BiomeConfig} from './biomes.ts';
import type {HabitatInstance, PerchSpot} from './habitat.ts';

function along(template: PerchSpot, t: number, direction: 1 | -1): PerchSpot {
  const {branch} = template;
  const tangent = branch.curve.getTangentAt(t);
  return {
    ...template,
    t,
    direction,
    tangent,
    position: branch.curve.getPointAt(t),
    up: new Vector3(0, 1, 0).projectOnPlane(tangent).normalize(),
    radius: branch.radiusAt(t),
  };
}

/** Walk to the indicated section of the same piece of wood. Limit the trip
 * to one stride sequence and leave room at either end for the coiled tail. */
export function walkDestination(spots: readonly PerchSpot[], from: PerchSpot, requested: number) {
  const range = 0.77 / from.branch.curve.getLength();
  const t = MathUtils.clamp(requested, Math.max(0.17, from.t - range), Math.min(0.816, from.t + range));
  if (Math.abs(t - from.t) * from.branch.curve.getLength() < 0.084) return null;
  const pair = spots.filter((p) => p.branch === from.branch);
  const target = pair.find((p) => p.id !== from.id) ?? pair[0]!;
  return along(target, t, from.direction);
}

const samples = [
  [0.316, 0.285],
  [0.241, 0.355],
  [0.129, 0.25],
  [-0.018, 0.214],
  [-0.166, 0.207],
] as const;

/** A new search has no camera travel to give away its answer. Test the
 * sight lines from the actual starting camera, including on tall displays. */
export class HidePlanner {
  private readonly previous: Vector3[] = [];
  private readonly ray = new Raycaster();
  private readonly sample = new Vector3();
  private readonly projection = new Vector3();
  private readonly axis = new Vector3();
  private readonly hits: ReturnType<Raycaster['intersectObjects']> = [];
  private occluders: Mesh[] = [];
  private lastHabitat?: HabitatInstance;

  visibility(spot: PerchSpot, camera: PerspectiveCamera, scale: number): number {
    let visible = 0,
      head = 0;
    for (const [z, y] of samples) {
      this.sample
        .copy(spot.position)
        .addScaledVector(spot.up, spot.radius + scale * y)
        .addScaledVector(spot.tangent, spot.direction * scale * z);
      const p = this.projection.copy(this.sample).project(camera);
      if (p.z > 1 || p.z < -1 || Math.abs(p.x) > 0.92 || p.y > 0.76 || p.y < -0.56) return 0;
      this.axis.subVectors(this.sample, camera.position);
      this.ray.far = this.axis.length() - 0.04;
      this.ray.set(camera.position, this.axis.normalize());
      this.hits.length = 0;
      this.ray.intersectObjects(this.occluders, false, this.hits);
      if (!this.hits.length) {
        visible++;
        if (z > 0.22) head++;
      }
    }
    return head || visible >= 3 ? visible : 0;
  }

  next(habitat: HabitatInstance, biome: BiomeConfig, camera: PerspectiveCamera, scale: number, random = Math.random) {
    if (this.lastHabitat !== habitat) {
      this.lastHabitat = habitat;
      // Include the near ground plants and rocks as well as the boughs.
      // The sky dome, floor plane and fine moss hairs cannot cover a perch.
      this.occluders = habitat.root.children.filter(
        (item): item is Mesh =>
          item instanceof Mesh && (item.castShadow || item instanceof InstancedMesh) && item.visible,
      );
    }
    habitat.root.updateMatrixWorld(true);
    camera.updateMatrixWorld(true);
    let best: PerchSpot | undefined,
      bestScore = -Infinity,
      exposed = 5;
    for (let attempt = 0; attempt < 48; attempt++) {
      const candidate = habitat.perches[Math.floor(random() * habitat.perches.length)]!;
      const t = 0.18 + random() * 0.615;
      const pose = along(candidate, t, random() < 0.5 ? 1 : -1);
      if (this.previous.some((p) => p.distanceToSquared(pose.position) < 0.84) && attempt < 36) continue;
      const visible = this.visibility(pose, camera, scale);
      if (visible < 3) continue;
      const distanceToLast = this.previous[0]?.distanceTo(pose.position) ?? 3;
      // Prefer a glimpse through leaves, but keep at least three body samples in sight.
      const cover = visible === 3 ? 1 : visible === 4 ? 0.7 : 0.35;
      const score = cover + random() * 0.23 + 0.09 * Math.min(distanceToLast, 3);
      if (score > bestScore) {
        bestScore = score;
        best = pose;
        exposed = visible;
      }
      if (bestScore > 1.2 || (best && attempt > 9)) break;
    }
    // After an unlucky run of samples, select the clearest established
    // perch in the current view rather than assuming the first is visible.
    if (!best) {
      let maxVisible = -1;
      for (const spot of habitat.perches) {
        const count = this.visibility(spot, camera, scale);
        if (count > maxVisible) {
          best = spot;
          maxVisible = count;
          exposed = count;
        }
      }
    }
    const chosen = best!;
    this.previous.unshift(chosen.position.clone());
    this.previous.length = Math.min(3, this.previous.length);
    // Petal colours belong near actual flowers. Elsewhere alternate between
    // a foliage and a wood pattern, with less contrast than the display pose.
    const [a, b, c] = biome.surfaces;
    const nearLeaves = exposed < 5;
    const signature =
      biome.id === 'conservatory'
        ? nearLeaves
          ? a
          : c
        : biome.id === 'desert'
          ? nearLeaves
            ? b
            : random() < 0.5
              ? c
              : a
          : nearLeaves
            ? b
            : a;
    return {...chosen, signature};
  }
}
