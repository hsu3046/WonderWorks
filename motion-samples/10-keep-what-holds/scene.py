"""10 Glass, traced piece by piece: every piece is a body bounded by planes, found through a tree of boxes."""

import math

import gl_lib
import numpy as np

W, H, FPS, FRAMES = 1920, 1080, 60, 480
HIT, BURST = 76, 104
SAMPLES, GUIDES = 108, 12
STRIKE, BALL = np.array([-0.08, 0.64, 0.22]), 0.115

SHOT = r"""
/* P[0]: sample, frame, what to draw (0 light, 1 facing and depth, 2 color), nodes   P[1]: eye, half height of view   P[2]: aim, aperture   P[3]: focus, first block of the core   P[4]: ball, radius */
#define AT(t, i) texelFetch(t, ivec2((i) & 1023, (i) >> 10), 0)
vec3 spin(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }

bool body(int id, vec3 ro, vec3 rd, out float t0, out vec3 n0, out float t1, out vec3 n1) {
  vec4 a = AT(state, 2 * id), q = AT(state, 2 * id + 1), s = AT(start, id);
  vec4 r = vec4(-q.xyz, q.w);
  vec3 o = spin(r, ro - a.xyz), d = spin(r, rd);
  int first = int(s.x), n = int(s.y);
  t0 = -1e9; t1 = 1e9; n0 = n1 = vec3(0.0);
  for (int k = 0; k < n; k++) {
    vec4 p = AT(planes, first + k);
    float den = dot(p.xyz, d), num = p.w - dot(p.xyz, o);
    if (abs(den) < 1e-7) { if (num < 0.0) return false; continue; }
    float t = num / den;
    if (den < 0.0) { if (t > t0) { t0 = t; n0 = p.xyz; } } else if (t < t1) { t1 = t; n1 = p.xyz; }
    if (t0 > t1) return false;
  }
  n0 = spin(q, n0); n1 = spin(q, n1);
  return true;
}

/* Nearest body in the air. */
bool find(vec3 ro, vec3 rd, inout float best, out int id, out vec3 n) {
  vec3 inv = 1.0 / rd; bool any_ = false;
  int i = 0, count = int(P[0].w);
  while (i < count) {
    vec4 lo = AT(nodes, 2 * i), hi = AT(nodes, 2 * i + 1);
    vec3 a = (lo.xyz - ro) * inv, b = (hi.xyz - ro) * inv, l = min(a, b), h = max(a, b);
    float near = max(max(l.x, l.y), l.z), far = min(min(h.x, h.y), h.z);
    if (near <= far && far > 0.0 && near < best) {
      if (lo.w >= 0.0) {
        float t0, t1; vec3 n0, n1;
        if (body(int(lo.w), ro, rd, t0, n0, t1, n1) && t0 > 8e-5 && t0 < best) { best = t0; id = int(lo.w); n = n0; any_ = true; }
      }
      i++;
    } else i = int(hi.w);
  }
  return any_;
}
/* From inside piece cur, which it leaves at t1: a block of the core on the way, or the piece that touches there. */
void within(vec3 ro, vec3 rd, int cur, float t1, float grip, out float core, out int block, out vec3 nc, out int next) {
  core = t1; block = -1; next = -1;
  vec3 inv = 1.0 / rd;
  int i = 0, count = int(P[0].w), glass = int(P[3].y);
  while (i < count) {
    vec4 lo = AT(nodes, 2 * i), hi = AT(nodes, 2 * i + 1);
    vec3 a = (lo.xyz - 0.001 - ro) * inv, b = (hi.xyz + 0.001 - ro) * inv, l = min(a, b), h = max(a, b);
    float near = max(max(l.x, l.y), l.z), far = min(min(h.x, h.y), h.z);
    if (near <= far && far > 0.0 && near < t1 + 0.002) {
      int id = int(lo.w);
      if (id >= 0 && id != cur) {
        float t0, t2; vec3 n0, n1;
        if (body(id, ro, rd, t0, n0, t2, n1)) {
          if (id >= glass) { if (t0 > 8e-5 && t0 < core) { core = t0; block = id; nc = n0; } }
          else if (abs(t0 - t1) * grip < 5e-4 && t2 > t1 + 1e-4) next = id;
        }
      }
      i++;
    } else i = int(hi.w);
  }
}
/* What is left of the light on its way to the lamp. */
float shade(vec3 ro, vec3 rd) {
  vec3 inv = 1.0 / rd; float s = 1.0;
  int i = 0, count = int(P[0].w), glass = int(P[3].y);
  while (i < count) {
    vec4 lo = AT(nodes, 2 * i), hi = AT(nodes, 2 * i + 1);
    vec3 a = (lo.xyz - ro) * inv, b = (hi.xyz - ro) * inv, l = min(a, b), h = max(a, b);
    float near = max(max(l.x, l.y), l.z), far = min(min(h.x, h.y), h.z);
    if (near <= far && far > 0.0) {
      if (lo.w >= 0.0) {
        float t0, t1; vec3 n0, n1;
        if (body(int(lo.w), ro, rd, t0, n0, t1, n1) && t1 > 1e-3) { if (int(lo.w) >= glass) return 0.0; s *= mix(0.55, 0.92, abs(dot(n0, rd))) ; }
      }
      i++;
    } else i = int(hi.w);
  }
  vec3 o = ro - P[4].xyz; float b = dot(o, rd), c = dot(o, o) - P[4].w * P[4].w;
  if (b * b > c && b < 0.0) s = 0.0;
  return max(s, 0.10);
}

/* The first choices between mirror and glass are dealt out evenly over the samples of a pixel. */
float pickone(int k, float seat) {
  float i = floor(P[0].x / 3.0);
  return k == 0 ? fract(seat + i * 0.6180340) : k == 1 ? fract(seat * 7.13 + i * 0.7548777) : k == 2 ? fract(seat * 13.7 + i * 0.5698403) : rnd();
}
vec2 picktwo(inout int metal, float seat) {
  return metal++ == 0 ? fract(vec2(seat * 5.3 + P[0].x * 0.7548777, seat * 11.9 + P[0].x * 0.5698403)) : rnd2();
}
float panel(vec3 d, vec3 to, vec2 size, float soft) {
  vec3 w = normalize(to), r = normalize(cross(w, vec3(0, 1, 0))), u = cross(r, w);
  float f = dot(d, w);
  if (f <= 0.0) return 0.0;
  vec2 q = abs(vec2(dot(d, r), dot(d, u)) / f) - size;
  return smoothstep(soft, 0.0, max(q.x, q.y));
}
const vec3 KEY = vec3(-2.0, 5.0, 1.6);
vec3 sky(vec3 d, bool seen) {
  vec2 q = d.xy - vec2(0.0, 0.10);
  float g = exp(-5.5 * dot(q * vec2(1.0, 1.5), q * vec2(1.0, 1.5))) * step(d.z, 0.0);
  vec3 x = mix(vec3(0.006, 0.008, 0.020), vec3(0.020, 0.062, 0.21), g);
  if (seen) return x;
  x += vec3(1.0, 0.97, 0.92) * 9.0 * panel(d, KEY, vec2(0.42, 0.30), 0.02);
  x += vec3(0.55, 0.78, 1.0) * 5.0 * panel(d, vec3(-4.0, 0.9, 0.6), vec2(0.16, 0.85), 0.03);
  x += vec3(1.0, 0.70, 0.45) * 5.0 * panel(d, vec3(4.0, 1.1, 1.4), vec2(0.10, 0.95), 0.03);
  x += vec3(0.75, 0.88, 1.0) * 3.0 * panel(d, vec3(1.8, 1.7, -4.0), vec2(0.07, 1.1), 0.03);
  x += vec3(0.95, 0.94, 1.0) * 2.6 * panel(d, vec3(0.7, 1.7, 5.0), vec2(0.75, 0.16), 0.22);
  return x;
}
void main() {
  sow(gl_FragCoord.xy, P[0].y, P[0].x + 100.0 * P[0].z);
  vec3 ro, rd, x = vec3(0.0), w = vec3(1.0);
  camera(gl_FragCoord.xy, P[1].xyz, P[2].xyz, 0.0, vec3(P[1].w, P[2].w, P[3].x), ro, rd);
  int cur = -1, glass = int(P[3].y); bool tinted = false;
  int channel = int(P[0].x) % 3;
  float ior = 1.505 + 0.022 * float(channel);
  vec3 only = channel == 0 ? vec3(3, 0, 0) : channel == 1 ? vec3(0, 3, 0) : vec3(0, 0, 3);
  int turns = 0, choice = 0, metal = 0; bool plain = true;  /* plain: only the floor so far */
  float seat = fract(sin(dot(gl_FragCoord.xy, vec2(41.17, 289.31))) * 23421.631 + P[0].y * 0.381966);
  for (int i = 0; i < 40; i++) {
    if (cur < 0) {
      float t = 60.0; int id = -1; vec3 n;
      if (rd.y < 0.0) { float f = -ro.y / rd.y; if (f > 1e-5) { t = f; id = -2; n = vec3(0, 1, 0); } }
      vec3 o = ro - P[4].xyz; float b = dot(o, rd), c = b * b - dot(o, o) + P[4].w * P[4].w;
      if (c > 0.0) { float s = -b - sqrt(c); if (s > 1e-4 && s < t) { t = s; id = -3; n = normalize(o + rd * s); } }
      int k; vec3 m;
      if (find(ro, rd, t, k, m)) { id = k; n = m; }
      if (P[0].z > 0.5) { col = P[0].z < 1.5 ? vec4(id == -1 ? vec3(0.0) : n, id == -2 ? min(t, 60.0) : 60.0 + 900.0 * fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453)) : vec4(1.0); return; }
      if (id == -1 || t > 40.0) { x += w * sky(rd, plain); break; }
      vec3 p = ro + rd * t;
      if (++turns > 9) break;
      if (id == -2) {  /* a dark polished floor */
        float far = smoothstep(11.0, 4.0, length(p.xz));
        if (rnd() > far) { x += w * sky(normalize(vec3(rd.x, 0.0, rd.z)), true); break; }
        vec3 h = facet(n, 0.16 + 0.10 * noise(p * vec3(3.0, 1.0, 3.0)), rnd2());
        float f = 0.045 + 0.955 * pow(1.0 - max(dot(-rd, h), 0.0), 5.0), pick = clamp(f, 0.25, 0.8);
        if (rnd() < pick) { w *= f / pick; rd = reflect(rd, h); if (rd.y <= 0.0) break; ro = p + n * 1e-4; continue; }
        w *= (1.0 - f) / (1.0 - pick);
        vec2 u = rnd2() - 0.5; vec3 k1 = normalize(KEY), r = normalize(cross(k1, vec3(0, 1, 0)));
        vec3 l = normalize(k1 + 0.62 * u.x * r + 0.42 * u.y * cross(r, k1));
        x += w * vec3(0.030, 0.045, 0.095) * l.y * 3.0 * shade(p + n * 2e-4, l) * exp(-0.10 * dot(p.xz, p.xz));
        break;
      }
      plain = false;
      if (id == -3 || id >= glass) {  /* steel ball, golden core */
        vec3 h = facet(n, id == -3 ? 0.10 : 0.20, picktwo(metal, seat)), f0 = id == -3 ? vec3(0.62, 0.63, 0.66) : vec3(1.0, 0.60, 0.19);
        w *= fresnel(f0, max(dot(-rd, h), 0.0)); rd = reflect(rd, h); if (dot(rd, n) <= 0.0) break; ro = p + n * 1e-4; continue;
      }
      float c1 = max(dot(-rd, n), 0.0), eta = 1.0 / ior, k2 = 1.0 - eta * eta * (1.0 - c1 * c1), f = 0.043 + 0.957 * pow(1.0 - c1, 5.0);
      float pick = choice < 2 ? clamp(f, 0.30, 0.90) : f;  /* faint mirrors are looked at often and counted little */
      if (pickone(choice++, seat) < pick) { w *= f / pick; rd = reflect(rd, n); ro = p + n * 1e-4; }
      else { w *= (1.0 - f) / (1.0 - pick); rd = normalize(eta * rd + (eta * c1 - sqrt(k2)) * n); ro = p; cur = id; if (!tinted) { w *= only; tinted = true; } }
    } else {
      float t0, t1, tc; vec3 n0, n1, nc; int block, next;
      if (!body(cur, ro, rd, t0, n0, t1, n1) || t1 < 0.0) { cur = -1; continue; }
      within(ro, rd, cur, t1, abs(dot(rd, n1)), tc, block, nc, next);
      w *= exp(-vec3(0.42, 0.16, 0.05) * tc);
      if (block >= 0) {
        if (++turns > 9) break;
        vec3 h = facet(nc, 0.20, picktwo(metal, seat));
        w *= fresnel(vec3(1.0, 0.60, 0.19), max(dot(-rd, h), 0.0)); ro += rd * tc; rd = reflect(rd, h); if (dot(rd, nc) <= 0.0) break; ro += nc * 1e-4; continue;
      }
      ro += rd * t1;
      if (next >= 0) { cur = next; continue; }
      if (++turns > 12) break;
      float c1 = max(dot(rd, n1), 0.0), k2 = 1.0 - ior * ior * (1.0 - c1 * c1);
      float f = k2 <= 0.0 ? 1.0 : 0.043 + 0.957 * pow(1.0 - sqrt(k2), 5.0);
      float pick = f > 0.999 ? 1.0 : choice < 3 ? clamp(f, 0.16, 0.90) : f;
      if (pickone(choice++, seat) < pick) { w *= f / pick; rd = rd - 2.0 * dot(rd, n1) * n1; ro -= n1 * 2e-5; }
      else { w *= (1.0 - f) / (1.0 - pick); rd = normalize(ior * rd + (sqrt(k2) - ior * c1) * n1); ro += n1 * 2e-5; cur = -1; }
    }
  }
  col = vec4(min(x, vec3(9.0)), 1.0);
}
"""


def ease(t, a, b):
    p = min(1.0, max(0.0, (t - a) / (b - a)))
    return p * p * p * (p * (p * 6 - 15) + 10)


def between(t, *keys):
    for (a, x), (b, y) in zip(keys, keys[1:]):
        if t <= b:
            return x + (y - x) * ease(t, a, b)
    return keys[-1][1]


def turned(q, v):
    """Rotate points v (n, k, 3) by quaternions q (n, 4), stored x, y, z, w."""
    a, w = q[:, None, :3], q[:, None, 3:]
    return v + 2 * np.cross(a, np.cross(a, v) + w * v)


def tree(low, high):
    """Boxes in depth-first order; every box knows where to go on if a ray misses it."""
    rows = []

    def add(ids):
        at = len(rows)
        lo, hi = low[ids].min(0), high[ids].max(0)
        rows.append(None)
        if len(ids) == 1:
            leaf = float(ids[0])
        else:
            leaf = -1.0
            c = (low[ids] + high[ids]) / 2
            axis = int(np.argmax(c.max(0) - c.min(0)))
            order = ids[np.argsort(c[:, axis])]
            add(order[: len(ids) // 2])
            add(order[len(ids) // 2:])
        rows[at] = ((*lo, leaf), (*hi, float(len(rows))))

    add(np.arange(len(low)))
    return np.array(rows, "f4").reshape(-1, 4)


class Scene:
    def __init__(self, gl):
        self.gl = gl
        load = lambda n: np.load(gl.baked / f"{n}.npy")
        self.motion, self.corners, self.core = load("motion"), load("corners"), load("core")
        self.planes, self.start = gl.table(load("planes")), gl.table(load("start"))
        self.shot = gl.Program(SHOT, ("state", "start", "planes", "nodes"))
        self.smooth, self.finish = gl_lib.Smooth(gl, W, H), gl_lib.Finish(gl, W, H)

    def moment(self, quarter):
        """Tables for the pieces a quarter of a frame at a time."""
        m = self.motion[max(0, min(len(self.motion) - 1, quarter))]
        x, q = m[:, :3], np.roll(m[:, 3:], -1, 1)
        state = np.zeros((2 * (len(m) + len(self.core)), 4), "f4")
        state[0:2 * len(m):2, :3], state[1:2 * len(m):2] = x, q
        state[2 * len(m) + 1::2, 3] = 1
        world = turned(q, self.corners) + x[:, None]
        low, high = np.vstack([world.min(1), self.core[:, :3]]), np.vstack([world.max(1), self.core[:, 3:]])
        rows = tree(low - 1e-4, high + 1e-4)
        return self.gl.table(state), self.gl.table(rows), len(rows) // 2

    def ball(self, t):
        way = np.array([0.42, 0.10, 1.0]) / math.hypot(0.42, 0.10, 1.0)
        touch = STRIKE + (0.0, 0.0, BALL)
        if t < HIT:
            return touch + way * (HIT - t) * 0.075
        if t < BURST:
            return touch - way * 0.035 * ease(t, HIT, BURST)
        s = (t - BURST) / 60 * (1.0 if t < BURST + 8 else 0.55)
        return touch + way * 1.0 * s * 2.6 + np.array([0.5 * s, 1.0 * s - 1.2 * s * s, 0.0])

    def draw(self, f):
        moments = [self.moment(4 * f + k) for k in ((-1, 0, 1) if f > HIT else (0,))]
        side = between(f, (0, -0.52), (HIT + 6, 0.10), (BURST + 6, 0.14), (250, -0.62), (330, 0.0), (480, 0.05))
        away = between(f, (0, 3.5), (HIT, 4.7), (BURST + 8, 4.5), (190, 4.0), (330, 5.1), (480, 4.75))
        rise = between(f, (0, 0.30), (HIT, 0.62), (BURST, 0.60), (220, 1.02), (330, 0.80), (480, 0.74))
        jolt = 0.05 * math.exp(-(f - BURST) / 6) * math.sin(f * 2.3) if f >= BURST else 0.0
        eye = (away * math.sin(side) + jolt * 0.4, rise + jolt, away * math.cos(side))
        aim = (between(f, (0, -0.5), (HIT, 0.0)), between(f, (0, 0.52), (250, 0.50), (330, 0.74)) + jolt * 0.5, 0.0)

        def shoot(kind, n):
            def one(target, i):
                state, nodes, count = moments[(i // 3) % len(moments)]
                b = self.ball(f + 0.5 * ((i * 0.618) % 1 - 0.5))
                self.shot(target, [(i, f, kind, count), (*eye, 0.30), (*aim, 0.016), (math.dist(eye, (aim[0], aim[1], 0.1)), len(self.motion[0])), (*b, BALL)],
                          state=state, start=self.start, planes=self.planes, nodes=nodes)
            return one

        light = self.gl.mean(W, H, SAMPLES, shoot(0, SAMPLES), "light")
        guide = self.gl.mean(W, H, GUIDES, shoot(1, GUIDES), "guide")
        tint = self.gl.mean(W, H, 1, shoot(2, 1), "tint")
        clean = self.smooth(light, guide, tint, rounds=4, light=0.30, facing=0.30, depth=0.05, specks=1.0)
        return self.finish(clean, f, exposure=1.25, bloom=0.10, vignette=0.35, grain=0.010, contrast=0.10, saturation=1.15)
