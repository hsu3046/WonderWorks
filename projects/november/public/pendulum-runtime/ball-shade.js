// Wonderworks: the shadows of the swinging balls. The sun's shadow map is
// drawn once, of what stands still, and the bounce light is baked without
// them, so a ball crossed the light of a window and passed 20 cm over the
// floor without darkening either. A ball is a sphere, and both of its
// shadows are known in closed form at every point: no map, no pass.
//   sun      how much of the sun's disc the sphere leaves showing. The disc
//            is half a degree across, so the edge softens with the distance
//            from the ball.
//   ambient  the part of a cosine-weighted hemisphere of even light that
//            the sphere does not cover: cos θ · (r / d)².
import { Vector3, Vector4 } from 'three/webgpu';
import { Fn, dot, float, max, mix, normalWorldGeometry, positionWorld, smoothstep, sqrt, step, uniform } from 'three/tsl';

const SUN_RADIUS = .00465; // Its angular radius, in radians.

export function createBallShade(pendulums) {
  const spheres = pendulums.map(() => uniform(new Vector4(0, 0, 0, 1)));
  const toSun = uniform(new Vector3(0, 1, 0)), enabled = uniform(1);
  const sun = Fn(() => {
    const light = float(1).toVar();
    for (const sphere of spheres) {
      const to = sphere.xyz.sub(positionWorld).toVar(), along = dot(to, toSun).toVar();
      // How far the ray to the sun's middle passes from the ball's.
      const miss = sqrt(max(dot(to, to).sub(along.mul(along)), 0));
      const soft = max(along, 0).mul(SUN_RADIUS).add(.003);
      // Nothing on the sun's side of the ball is behind it.
      light.mulAssign(mix(1, smoothstep(sphere.w.sub(soft), sphere.w.add(soft), miss), step(0, along)));
    }
    return light;
  })();
  const ambient = Fn(() => {
    const light = float(1).toVar();
    for (const sphere of spheres) {
      const to = sphere.xyz.sub(positionWorld).toVar(), square = max(dot(to, to), 1e-4).toVar();
      const facing = max(dot(normalWorldGeometry, to).div(sqrt(square)), 0);
      light.mulAssign(max(facing.mul(sphere.w.mul(sphere.w).div(square)).oneMinus(), 0));
    }
    return light;
  })();
  return {
    sun: mix(float(1), sun, enabled),
    ambient: mix(float(1), ambient, enabled),
    // 0 while the balls are hidden: for the bake and the reflection probe.
    enabled,
    toSun: toSun.value,
    update(radius) {
      pendulums.forEach(({ ball }, i) => spheres[i].value.set(ball.position.x, ball.position.y, ball.position.z, radius));
    }
  };
}
