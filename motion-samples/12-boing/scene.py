"""12 The toy set: puffy letters with eyes, a ball, one large window light."""

import math

import gl_lib
from motion import BALL, COLUMN, FREE, HIT, HOME, NAMES, X, solve

W, H, FPS, FRAMES = 1080, 1920, 60, 480
SAMPLES, GUIDES = 26, 14

SHOT = r"""
/* P[0]: sample, frame, what to draw (0 light, 1 facing and depth, 2 color), blink   P[1]: camera x, y, z, aim y   P[2]: ball x, y, z, stretch
   P[3]: point the letters look at, -   P[4+2i]: letter x, foot, height, turn   P[5+2i]: lean, eye x, eye size, height at rest */
const float CELL = 2.3, R = 0.36;
int ID; vec3 LOCAL;   /* what is nearest: 0 ground, 1..6 letters, 7 ball, 8 eye */
int EYE;

float ground(vec3 p) { return smin(p.y, p.z + 3.4, 3.2); }

vec3 into(int i, vec3 p) {  /* world to the letter at rest: x from its middle, y from its foot */
  vec4 a = P[4 + 2 * i], b = P[5 + 2 * i];
  float sy = a.z / b.w, sx = 1.0 / sqrt(sy);
  p -= vec3(a.x, a.y + a.z * 0.5, 0.0);
  p.xy = rot(a.w) * p.xy;
  p.y += a.z * 0.5;
  p.y /= sy;
  p.x -= b.x * p.y * 1.0;
  p.xz /= sx;
  return p;
}
vec2 eyes(int i) { return vec2(P[5 + 2 * i].y, P[5 + 2 * i].w - 0.27); }

float puff(int i, vec3 q) {
  vec2 u = vec2(q.x / CELL + 0.5, (q.y + 0.3) / CELL);
  vec2 c = clamp(u, vec2(0.004), vec2(0.996));
  float d2 = texture(letters, vec2((float(i) + c.x) / 6.0, c.y)).r + length(u - c) * CELL;
  float t = 0.36 - 0.10 * (1.0 - smoothstep(0.0, 0.20, -d2));
  return extrude(d2 - 0.035, q.z, t, 0.20);
}

float map(vec3 p) {
  float d = ground(p); ID = 0;
  /* ball, stretched along y */
  float st = P[2].w, sy = 1.0 + st, sx = 1.0 / sqrt(sy);
  vec3 b = (p - P[2].xyz) / vec3(sx, sy, sx);
  float e = (length(b) - R) * min(sx, sy);
  if (e < d) { d = e; ID = 7; LOCAL = b; }
  if (e < 0.3) for (int k = -1; k <= 1; k += 2) {
    vec3 q = b - vec3(0.125 * float(k), 0.07, 0.30);
    float g = (length(q / vec3(1, 1.12, 0.7)) - 0.098) * 0.66;
    if (g < d) { d = g; ID = 8; EYE = 6; LOCAL = q; }
  }
  for (int i = 0; i < 6; i++) {
    vec4 a = P[4 + 2 * i];
    vec3 q0 = p - vec3(a.x, a.y + a.z * 0.5, 0.0);
    float far = length(max(abs(q0) - vec3(1.0, 1.05, 0.55), 0.0));
    if (far > min(d, 0.35)) { d = min(d, max(far, 0.05)); if (far <= d) ID = 9; continue; }
    vec3 q = into(i, p);
    float k = min(a.z / P[5 + 2 * i].w, 1.0) * 0.86;
    float g = puff(i, q) * k;
    if (g < d) { d = g; ID = 1 + i; LOCAL = q; }
    vec2 c = eyes(i);
    float r = P[5 + 2 * i].z;
    for (int m = -1; m <= 1; m += 2) {
      vec3 w = q - vec3(c.x + 1.12 * r * float(m), c.y, 0.33);
      float h = (length(w / vec3(1, 1.12, 0.8)) - r) * 0.72 * k;
      if (h < d) { d = h; ID = 8; EYE = i; LOCAL = w; }
    }
  }
  return d;
}
vec3 normal(vec3 p) { vec2 e = vec2(0.0016, -0.0016); return normalize(e.xyy * map(p + e.xyy) + e.yyx * map(p + e.yyx) + e.yxy * map(p + e.yxy) + e.xxx * map(p + e.xxx)); }

bool march(vec3 ro, vec3 rd, float far, int steps, float fine, out float t) {
  t = 0.0;
  for (int i = 0; i < steps; i++) {
    float h = map(ro + rd * t);
    if (h < fine) return true;
    t += h;
    if (t > far) return false;
  }
  return t < far;
}

vec3 tone(int id) {
  if (id == 1) return hexc(0xFF4A32);
  if (id == 2) return hexc(0xFFC21F);
  if (id == 3) return hexc(0x16BFA0);
  if (id == 4) return hexc(0x8557FF);
  if (id == 5) return hexc(0xFF8522);
  if (id == 6) return hexc(0xFF4D94);
  if (id == 7) return hexc(0x007BFF);
  return hexc(0xFFC9D6);
}

const vec3 WINDOW = vec3(-3.6, 9.5, 7.0);
vec3 sky(vec3 d, bool lamp) {
  vec3 x = mix(vec3(0.98, 0.80, 0.84), vec3(0.92, 0.94, 1.05), smoothstep(-0.2, 0.9, d.y)) * 0.80;
  if (lamp) {
    vec3 w = normalize(WINDOW - vec3(0, 2.5, 0)), r = normalize(cross(w, vec3(0, 1, 0))), u = cross(r, w);
    vec2 q = vec2(dot(d, r), dot(d, u)) / max(dot(d, w), 1e-3);
    if (dot(d, w) > 0.0) x += vec3(1.0, 0.97, 0.92) * 9.0 * smoothstep(0.25, 0.22, abs(q.x)) * smoothstep(0.25, 0.22, abs(q.y)) * step(0.012, abs(q.x)) * step(0.012, abs(q.y));
  }
  return x;
}

void main() {
  sow(gl_FragCoord.xy, P[0].y, P[0].x + 100.0 * P[0].z);
  vec3 ro, rd;
  camera(gl_FragCoord.xy, P[1].xyz, vec3(0.0, P[1].w, 0.0), 0.0, vec3(0.272, 0.05, P[1].z), ro, rd);
  vec3 x = vec3(0.0), w = vec3(1.0);
  bool mirror = true;
  float t0 = 0.0;
  if (rd.z < 0.0) t0 = max(0.0, (1.75 - ro.z) / rd.z);
  if (rd.y < 0.0) t0 = min(t0, 0.98 * ro.y / -rd.y);
  ro += rd * t0;
  for (int i = 0; i < 3; i++) {
    float t;
    if (!march(ro, rd, 26.0, i == 0 ? 110 : 44, i == 0 ? 0.0014 : 0.005, t)) { x += w * sky(rd, mirror); if (P[0].z > 0.5) x = vec3(0.0); break; }
    vec3 p = ro + rd * t;
    map(p);
    int id = ID, eye = EYE; vec3 q = LOCAL;
    vec3 n = normal(p);
    vec3 a = tone(id);
    float gloss = id == 0 ? 0.0 : 1.0, rough = 0.30;
    if (id == 8) {
      vec3 look = eye == 6 ? vec3(P[1].xy, 6.0) - P[2].xyz : P[3].xyz - vec3(P[4 + 2 * eye].x, P[4 + 2 * eye].y + 1.2, 0.0);
      look = normalize(vec3(look.xy * vec2(1.0, 1.0), max(2.2, look.z)));
      vec3 m = normalize(q / vec3(1.0, 1.12, eye == 6 ? 0.7 : 0.8));
      float open = P[0].w;  /* 1 open, 0 shut */
      a = dot(m, look) > 0.80 ? vec3(0.012) : vec3(0.93);
      if (dot(m, normalize(look + vec3(-0.28, 0.34, 0.1))) > 0.965) a = vec3(1.0);
      if (m.y > mix(-0.75, 0.86, open)) { a = eye == 6 ? tone(7) : tone(1 + eye); a *= 0.86; }
      rough = 0.06;
    }
    if (P[0].z > 0.5) { col = P[0].z < 1.5 ? vec4(n, (t + t0) * 1.0) : vec4(a, 1.0); return; }
    vec3 v = -rd;
    /* a thin clear skin */
    if (gloss > 0.0) {
      vec3 h = facet(n, rough, rnd2());
      float f = 0.04 + 0.96 * pow(1.0 - max(dot(v, h), 0.0), 5.0);
      float pick = clamp(f, 0.12, 0.7);
      if (rnd() < pick) {
        w *= f / pick;
        rd = reflect(rd, h);
        if (dot(rd, n) <= 0.0) break;
        ro = p + n * 0.014;
        mirror = true;
        continue;
      }
      w *= (1.0 - f) / (1.0 - pick);
    }
    /* the window */
    vec2 s = rnd2() - 0.5;
    vec3 c = normalize(WINDOW - vec3(0, 2.5, 0)), r = normalize(cross(c, vec3(0, 1, 0))), u = cross(r, c);
    vec3 l = normalize(c + 0.48 * (s.x * r + s.y * u));
    float nl = dot(n, l), t2;
    if (nl > 0.0 && !march(p + n * 0.014, l, 9.0, 34, 0.004, t2)) x += w * a * nl * vec3(1.0, 0.97, 0.92) * 0.74;
    /* soft matter passes some light on */
    if (id > 0 && id < 8) x += w * a * a * 0.05 * (1.0 - max(dot(n, v), 0.0));
    w *= a;
    rd = around(n, rnd2());
    ro = p + n * 0.014;
    mirror = false;
  }
  if (P[0].z > 0.5) { col = P[0].z < 1.5 ? vec4(0.0, 0.0, 0.0, 40.0) : vec4(1.0); return; }
  col = vec4(min(x, vec3(6.0)), 1.0);
}
"""

EYES = {"B": (-0.10, 0.125), "O": (0.0, 0.13), "I": (0.0, 0.098), "N": (-0.36, 0.105), "G": (0.02, 0.13), "!": (0.0, 0.10)}


def ease(t, a, b):
    p = min(1.0, max(0.0, (t - a) / (b - a)))
    return p * p * (3 - 2 * p)


class Scene:
    def __init__(self, gl):
        self.gl = gl
        self.letters = gl.load("letters")
        self.shot = gl.Program(SHOT, ("letters",))
        self.smooth, self.finish = gl_lib.Smooth(gl, W, H), gl_lib.Finish(gl, W, H)
        self.path, self.ball, _ = solve()

    def at(self, table, t):
        t = min(max(t, 0.0), FRAMES - 0.01)
        i = int(t)
        return table[i] + (table[i + 1] - table[i]) * (t - i)

    def values(self, t, sample, f, kind):
        ball = self.at(self.ball, t) if not (HIT - 1 < t < HIT) else self.ball[HIT - 1]
        # Eyes: the next one to fall, then the sky, then the ball, then us.
        seen = next(((X[COLUMN[k]], self.path[k][min(int(t), FRAMES)][0] + 0.8) for k, land in (("G", 14), ("!", 29), ("I", 44), ("N", 59), ("B", 74), ("O", 89)) if t < land), None)
        look = (*seen, 0.0) if seen else (0.0, 9.0, 1.0) if t < HIT - 24 else tuple(ball[:3])
        us = ease(t, HOME + 60, HOME + 84)
        look = tuple(a + (b - a) * us for a, b in zip(look, (0.0, 3.0, 9.0)))
        shut = max([0.0] + [math.exp(-((t - at) / 2.4) ** 2) for at in (118, 124, HIT + 6, HIT + 9, HIT + 12, 352, 420, 426)])
        shake = 0.05 * math.exp(-abs(t - HIT) / 7) * math.sin(t * 2.2) if t > HIT else 0
        drift = 0.35 * math.sin(t / 150)
        v = [(sample, f, kind, 1 - min(1.0, 1.15 * shut)), (drift, 3.3 + shake, 13.2, 2.62 + shake * 0.6), tuple(ball), (*look, 0)]
        for k in NAMES:
            low, tall, turn, lean = self.at(self.path[k], t)
            x, size = EYES[k]
            v += [(X[COLUMN[k]], low, max(0.4, tall), turn), (lean, x, size, 1.62 - 2 * BALL + 0.02 if k == "!" else 1.62)]
        return v

    def draw(self, f):
        fast = HIT - 40 < f < 330 or f < 110
        shutter = 0.5 if fast else 0.3

        def shoot(kind, seed):
            return lambda target, i: self.shot(target, self.values(f + shutter * ((i * 0.618034 + seed) % 1 - 0.5), i, f, kind), letters=self.letters)

        light = self.gl.mean(W, H, SAMPLES if shutter < 0.4 else SAMPLES + 10, shoot(0, 0.0), "light")
        guide = self.gl.mean(W, H, GUIDES, shoot(1, 0.0), "guide")
        tint = self.gl.mean(W, H, GUIDES, shoot(2, 0.0), "tint")
        clean = self.smooth(light, guide, tint, rounds=4, light=0.30, facing=0.22, depth=0.05)
        return self.finish(clean, f, exposure=1.0, bloom=0.03, vignette=0.10, grain=0.008, tone=False, contrast=0.12)
