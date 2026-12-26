// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { Vector3, MathUtils, type PerspectiveCamera } from 'three';
import { end, type Tracks } from './track.ts';
import { START, MID, RAIL, tiles, coil, pivot, funnel } from './plan.ts';
import { cue as c, domino, pendulum } from './cues.ts';
const { clamp, lerp, smoothstep } = MathUtils;
export const scenes = [
  [0, '연필과 바람개비'],
  [c.first - 0.022, '도미노 행렬'],
  [c.blue, '여덟 개의 건반'],
  [c.coil, '찻통 나선길'],
  [c.exit - 0.17, '저울과 도르래'],
  [c.gate + 0.15, '나무 자'],
  [c.strike - 0.094, '진자의 충돌'],
  [c.green + 0.173, '편지지 다리'],
  [c.bend, '반 바퀴 회전'],
  [c.drum - 0.27, '강철 원반 점프'],
  [c.rim + 0.029, '법랑 깔때기'],
  [c.scale - 0.13, '지레와 걸쇠'],
  [c.scale + 0.67, '우편 열차'],
  [c.button - 0.127, '새해 카드가 왔어요'],
] as const;
export function chapter(t: number) {
  let i = scenes.length - 1;
  while (i > 0 && scenes[i][0] > t) i--;
  return i;
}
const point = new Vector3(),
  center = new Vector3(),
  subject = new Vector3();
export function follow(tracks: Tracks, t: number, target: Vector3) {
  const chase = (id: string) => tracks[id].sample(t, target);
  if (t < c.first) return chase('poppy');
  if (t < c.blue) {
    let i = 0;
    while (t >= domino[i + 1]) i++;
    const f = (t - domino[i]) / (domino[i + 1] - domino[i]);
    return target.set(lerp(-64 + i * 3, i === tiles - 1 ? 3.82 : -61 + i * 3, f), 89.85, START);
  }
  if (t < c.pan) return chase('tide');
  if (t < c.gate + 0.03) {
    const f = smoothstep(t, c.pan + 0.015, c.gate - 0.015);
    return chase('tide').lerp(tracks.honey.sample(t, point), f);
  }
  if (t < c.strike) return chase('honey');
  if (t < c.green) {
    let i = 0;
    while (t >= pendulum[i + 1]) i++;
    const f = (t - pendulum[i]) / (pendulum[i + 1] - pendulum[i]);
    return target.set(pivot[0] + 1.855 - 3.71 * (i + f), pivot[1], MID);
  }
  if (t < c.scale + 0.12) return chase('jade');
  if (t < c.scale + 0.62)
    return chase('jade').lerp(tracks.coach.sample(t, point), smoothstep(t, c.scale + 0.12, c.scale + 0.62));
  if (t < c.button - 0.025) return chase('coach');
  if (t < c.button + 0.384)
    return chase('coach').lerp(tracks.letter.sample(t, point), smoothstep(t, c.button - 0.025, c.button + 0.384));
  return chase('letter');
}
// A hand-controlled orbit has no cuts. Blend the short gaps between the
// centres of touching bodies without rotating the camera at each handoff.
const transfers = [
  [c.first, 0.042],
  [c.blue, 0.042],
  [c.strike, 0.007],
  [c.green, 0.007],
] as const;
export function orbitFocus(tracks: Tracks, t: number, target: Vector3) {
  for (const [hit, radius] of transfers) {
    if (Math.abs(t - hit) >= radius) continue;
    const a = hit - radius,
      b = hit + radius;
    return follow(tracks, a, target).lerp(follow(tracks, b, subject), smoothstep(t, a, b));
  }
  return follow(tracks, t, target);
}

/** Short zero-phase filter follows impacts without a frame-rate-dependent lag.
 * Camera offsets are in world space. They never rotate with a rolling ball. */
export function direct(camera: PerspectiveCamera, tracks: Tracks, t: number, target: Vector3) {
  const portrait = clamp((1.28 - camera.aspect) / 0.85, 0, 1);
  const aim = (lead: number, radius: number) => {
    target.set(0, 0, 0);
    for (let i = -4; i <= 4; i++) {
      follow(tracks, clamp(t + lead + (i * radius) / 4, 0, end), subject);
      target.addScaledVector(subject, (5 - Math.abs(i)) / 25);
    }
    return target;
  };
  const pullBack = (1 + portrait * 0.12) * Math.max(1, 0.438 / camera.aspect);
  const frame = (x: number, y: number, z: number, angle = 34, factor = pullBack) => {
    camera.position.set(x, y, z).multiplyScalar(factor).add(target);
    camera.fov = angle + portrait * 16;
  };
  if (t < c.coil - 0.55) {
    // One continuous dolly from the pencils through the last domino.
    const u = smoothstep(t, 0, c.first + 0.26),
      v = smoothstep(t, c.first + 0.065, c.blue - 0.07);
    const w = smoothstep(t, c.blue - 0.16, c.blue + 0.56);
    aim(lerp(0.052, 0.029, u) + 0.006 * w, 0.18 - 0.01 * u + 0.04 * w);
    target.y += 0.62 * (1 - u);
    frame(lerp(17, -15, u) + 11 * v - 8 * w, 10 + 10 * u + 8 * w, 30 + 4 * u - w, 33 + u + w);
  } else if (t < c.exit - 0.09) {
    // Start above the tin. Follow from outside as the next lane crosses over it.
    const drift = smoothstep(t, c.coil - 0.55, c.coil + 0.2);
    aim(lerp(0.035, 0.018, drift), lerp(0.21, 0.14, drift));
    center.set(coil.x, target.y, coil.z);
    const a = Math.atan2(target.x - coil.x, target.z - coil.z);
    const cut = c.coil + (c.exit - c.coil) * 0.31;
    if (t < cut) {
      target.lerp(center, 0.17 * drift);
      const high = 16 - 13 * smoothstep(t, cut - 0.55, cut - 0.16);
      frame(
        lerp(-12, high * Math.sin(a), drift),
        28 + 11 * drift,
        lerp(33, 26 + 9 * Math.cos(a), drift),
        35 + 4 * drift,
      );
    } else {
      // Below the first lap, keep the lens outside the rail. Aim slightly
      // ahead of the ball, shooting past it along the curve rather than down.
      const u = smoothstep(t, cut, c.exit - 0.09);
      const low = 1 - smoothstep(t, cut + 0.44, cut + 0.733);
      // The upright supporting the pulley sits just outside the second
      // bend. Ease the orbit inward as the lens passes the post.
      const inset = 1.36 * (1 - low) * smoothstep(-Math.sin(a), 0.5, 0.9);
      const out = 15.45 - 0.9 * low + 1.32 * Math.cos(4 * u) - inset;
      const shift = 7.3 * Math.cos(u * 5);
      frame(
        out * Math.sin(a) + shift * Math.cos(a),
        lerp(11.3 + u * 1.35, 0.1, low),
        out * Math.cos(a) - shift * Math.sin(a),
        // The camera passes between the shelf and the spiral. On narrow
        // screens widen this lens in place to clear the posts and shelf.
        43 + 5 * u + 5 * portrait,
        1,
      );
    }
  } else if (t < c.gate + 0.23) {
    const mix = lerp(0.69, 0.29 + 0.29 * smoothstep(t, c.pan - 0.3, c.pan + 0.02), portrait);
    aim(0, 0.16).lerp(center.set(40, 58, -16), mix);
    frame(5, 37, 66, 40);
  } else if (t < c.strike - 0.094) {
    aim(0.035, 0.17);
    frame(-4, 19, 36, 34);
  } else if (t < c.green + 0.1) {
    aim(0, 0.08).lerp(
      center.set(-30, 54, MID),
      0.82 - 0.39 * portrait - 0.095 * smoothstep(t, c.green, c.green + 0.1),
    );
    frame(-4, 12, 37 + 10 * portrait, 37);
  } else if (t < c.bend - 0.006) {
    aim(0.025, 0.17);
    frame(12, 23, 34, 35);
  } else if (t < c.jump + 0.25) {
    aim(0.045, 0.22).lerp(center.set(-106, 43, 4), 0.36);
    frame(-27, 54, 24, 38);
  } else if (t < c.rim + 0.013) {
    aim(0.05, 0.29).lerp(center.set(-67 + 7 * smoothstep(t, c.jump + 0.26, c.rim - 0.05), 34, 24), 0.29);
    frame(-6, 19, 52, 35);
  } else if (t < c.scale - 0.062) {
    // As the orbits tighten, centre the frame on the outlet. Otherwise each
    // turn produces a whip-pan just before the ball falls through the hole.
    const u = smoothstep(t, c.rim + 0.35, c.scale - 0.125);
    const tilt = smoothstep(t, c.rim + 0.06, c.rim + 2.3);
    aim(0, 0.18).lerp(center.set(funnel.x, 26 - 2.75 * u, funnel.z), 0.68 + 0.235 * u);
    frame(18 * (1 - u), 65 + 13 * tilt - u * 38, 48 - 24 * tilt - u * 18, 40 - u * 8);
  } else if (t < c.scale + 0.245) {
    const u = smoothstep(t, c.scale + 0.075, c.scale + 0.615);
    aim(0.012, 0.16).lerp(center.set(-39 + 2 * portrait - 3 * u, 13.4, 42 - 3 * portrait + 4 * u), 0.75);
    // Look between the legs of the bowl, with the catch and the tray
    // simultaneously visible on the wide shot.
    // Under the funnel leave room for the corners of ultrawide frames.
    const wide = smoothstep(camera.aspect, 1.8, 3.4);
    frame(24.8, 13.46 - portrait * 2 - 1.12 * wide + 3 * u, -4.15 + 2 * u, 49);
  } else if (t < c.button - 0.106) {
    aim(0.048, 0.24);
    target.y += 3;
    if (t < c.scale + 0.775)
      target.lerp(
        tracks.coach.sample(t, point).add(center.set(4 + 3 * portrait, 1, -4)),
        1 - smoothstep(t, c.scale + 0.285, c.scale + 0.775),
      );
    frame(11 - 24 * smoothstep(t, c.scale + 0.73, c.button - 0.106), 19, 48, 38);
  } else {
    const u = smoothstep(t, c.button - 0.03, c.button + 0.504);
    // On phones show the right edge of the slot before the stamp emerges.
    const mail = lerp(u, smoothstep(t, c.button - 0.148, c.button + 0.158), portrait);
    // Catch the spring's rise before the horizontal pan finishes. Ease in
    // to read both lines of the greeting, preserving margins on narrow phones.
    const lift = smoothstep(t, c.button - 0.047, c.button + 0.27);
    const settle = smoothstep(t, c.button + 0.24, end);
    const read = settle * (1 + 0.4 * (1 - settle));
    target.set(
      98 + 10 * mail - portrait * 10 * (1 - mail) + 1.6 * read,
      12 + 10.5 * lift + (4.05 - 1.33 * portrait) * read,
      RAIL,
    );
    frame(
      lerp(-20, -10, u) + 4 * read,
      lerp(18, 9, u) - 3.1 * read,
      lerp(68, 50, u) - (16.1 - 12.4 * portrait) * read,
      38 - 1.68 * read,
      pullBack *
        (1 + 0.142 * portrait * (1 - u) + (0.06 + 0.065 * (1 - smoothstep(camera.aspect, 1.15, 1.73))) * read),
    );
  }
  camera.lookAt(target);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}
