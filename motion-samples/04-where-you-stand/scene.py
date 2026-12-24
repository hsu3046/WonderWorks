"""04 The gallery: a corner of two walls and a floor, floating pieces, one soft sky and two lamps."""

import math

import numpy as np

import gl_lib

W, H, FPS, FRAMES = 1920, 1080, 60, 600
SAMPLES = 96

SHOT = r"""
/* P[0]: sample, frame, flatness, sky   P[1]: view direction, 1 / distance   P[2]: aim, half height   P[3]: key lamp, lamp a, lamp b
   P[4]: cells A, layers, cells B, cell size   P[5]: words left, words right */
const float WALL = 4.35, FLOOR = -2.72;
vec3 N_, LO, HI; float CELL;

bool full(ivec3 c) { return texelFetch(grid, ivec2(c.x, c.y * int(P[4].x) + c.z), 0).r > 0.5; }  /* x: column of B, z: column of A */
float da(vec3 p) { return texture(ta, vec2(p.z / (CELL * (P[4].x + 2.0)) + 0.5, p.y / (CELL * (P[4].y + 2.0)) + 0.5)).r; }
float db(vec3 p) { return texture(tb, vec2(-p.x / (CELL * (P[4].z + 2.0)) + 0.5, p.y / (CELL * (P[4].y + 2.0)) + 0.5)).r; }

/* Walk the cells; inside a filled one, look for the cut of the two letters. kind: 1 seen from A, 2 from B, 3 other */
bool pieces(vec3 ro, vec3 rd, float far, out float t, out vec3 n, out int kind) {
  vec3 inv = 1.0 / vec3(abs(rd.x) < 1e-6 ? 1e-6 : rd.x, abs(rd.y) < 1e-6 ? 1e-6 : rd.y, abs(rd.z) < 1e-6 ? 1e-6 : rd.z);
  vec3 t0 = (LO - ro) * inv, t1 = (HI - ro) * inv, a = min(t0, t1), b = max(t0, t1);
  float tn = max(max(a.x, a.y), a.z), tf = min(min(b.x, b.y), min(b.z, far));
  if (tn > tf || tf < 0.0) return false;
  vec3 en = tn == a.x ? vec3(1, 0, 0) : (tn == a.y ? vec3(0, 1, 0) : vec3(0, 0, 1));
  bool inside = tn < 0.0;
  tn = max(tn, 0.0);
  vec3 g = (ro + rd * (tn + 1e-5) - LO) / CELL;
  ivec3 last = ivec3(int(P[4].z), int(P[4].y), int(P[4].x)) - 1;
  ivec3 c = clamp(ivec3(floor(g)), ivec3(0), last);
  ivec3 st = ivec3(sign(inv));
  vec3 next = (LO + (vec3(c) + max(sign(inv), 0.0)) * CELL - ro) * inv, dt = abs(CELL * inv);
  t = tn;
  for (int i = 0; i < 90; i++) {
    float te = min(next.x, min(next.y, next.z));
    /* columns of B run against x */
    if (full(ivec3(last.x - c.x, c.y, c.z))) {
      float s = t;
      for (int k = 0; k < 14; k++) {
        vec3 p = ro + rd * s;
        float A = da(p), B_ = db(p), d = max(A, B_);
        if (d < 0.0006) {
          t = s;
          if (k == 0 && !inside) { n = -en * sign(rd); }
          else {
            vec2 e = vec2(0.004, 0.0);
            n = A > B_ ? vec3(0.0, da(p + e.yxy) - da(p - e.yxy), da(p + e.yyx) - da(p - e.yyx)) : vec3(db(p + e.xyy) - db(p - e.xyy), db(p + e.yxy) - db(p - e.yxy), 0.0);
            n = normalize(n + vec3(1e-6));
          }
          if (k == 0 && !inside) kind = en.x > 0.5 ? 1 : (en.z > 0.5 ? 2 : 3);
          else kind = A > B_ ? 2 : 1;  /* a cut along one letter only shows from the side of the other */
          return true;
        }
        s += max(d, 0.0009);
        if (s > te) break;
      }
    }
    inside = false;
    t = te;
    if (t > tf) return false;
    if (next.x <= next.y && next.x <= next.z) { c.x += st.x; next.x += dt.x; en = vec3(1, 0, 0); }
    else if (next.y <= next.z) { c.y += st.y; next.y += dt.y; en = vec3(0, 1, 0); }
    else { c.z += st.z; next.z += dt.z; en = vec3(0, 0, 1); }
    if (c.x < 0 || c.y < 0 || c.z < 0 || c.x > last.x || c.y > last.y || c.z > last.z) return false;
  }
  return false;
}

/* Everything. what: 0 sky, 1..3 pieces, 4 wall of A, 5 wall of B, 6 floor */
int trace(vec3 ro, vec3 rd, out float t, out vec3 n) {
  int what = 0;
  t = 1e9;
  float s;
  if (rd.x > 1e-5) { s = (WALL - ro.x) / rd.x; if (s > 1e-4 && s < t) { vec3 p = ro + rd * s; if (p.z < WALL && p.y > FLOOR) { t = s; what = 4; n = vec3(-1, 0, 0); } } }
  if (rd.z > 1e-5) { s = (WALL - ro.z) / rd.z; if (s > 1e-4 && s < t) { vec3 p = ro + rd * s; if (p.x < WALL && p.y > FLOOR) { t = s; what = 5; n = vec3(0, 0, -1); } } }
  if (rd.y < -1e-5) { s = (FLOOR - ro.y) / rd.y; if (s > 1e-4 && s < t) { vec3 p = ro + rd * s; if (p.x < WALL && p.z < WALL) { t = s; what = 6; n = vec3(0, 1, 0); } } }
  float q; vec3 m; int k;
  if (pieces(ro, rd, t, q, m, k)) { t = q; n = m; what = k; }
  return what;
}

vec3 paint(int what, vec3 p) {
  if (what == 1) return hexc(0x1746FF);
  if (what == 2) return hexc(0xFF4A22);
  if (what == 3) return hexc(0xF6E9D2);
  vec3 wall = vec3(0.84, 0.81, 0.76);
  if (what == 6) wall *= 0.92;
  return wall;
}

float words(int what, vec3 p) {  /* letters of light on the walls */
  if (what != 4 && what != 5) return 0.0;
  vec2 q = vec2(what == 4 ? p.z : -p.x, p.y + 2.16) / vec2(4.5, 0.9) + 0.5;
  if (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0) return 0.0;
  return what == 4 ? texture(wl, q).r * smoothstep(0.0, 0.05, P[5].x - q.x) : texture(wr, q).r * smoothstep(0.0, 0.05, P[5].y - q.x);
}

vec3 lamp(vec3 p, vec3 n, vec3 dir, vec2 at, float soft, float power, vec3 tint) {
  if (power <= 0.0) return vec3(0.0);
  vec2 r = rnd2();
  vec3 l = normalize(-dir + soft * vec3(sqrt(r.x) * cos(TAU * r.y), sqrt(r.x) * sin(TAU * r.y), sqrt(r.x) * cos(TAU * r.y + 2.0)));
  float c = dot(n, l);
  if (c <= 0.0) return vec3(0.0);
  float disc = smoothstep(1.52, 1.47, length(at));
  if (disc <= 0.0) return vec3(0.0);
  float t; vec3 m; int k;
  if (pieces(p + n * 0.0015, l, 1e9, t, m, k)) return vec3(0.0);
  return tint * power * c * disc;
}

void main() {
  sow(gl_FragCoord.xy, P[0].y, P[0].x);
  CELL = P[4].w;
  HI = 0.5 * CELL * vec3(P[4].z, P[4].y, P[4].x);
  LO = -HI;
  vec3 ro, rd;
  /* From an infinite distance (parallel rays) to a near one without a seam. */
  vec3 f = P[1].xyz, r = normalize(cross(f, vec3(0, 1, 0))), u = cross(r, f);
  vec2 q = (2.0 * (gl_FragCoord.xy + rnd2() - 0.5) - RES) / RES.y * P[2].w;
  vec3 at = P[2].xyz + q.x * r + q.y * u;
  rd = normalize(f + P[1].w * (q.x * r + q.y * u));
  ro = at - rd * min(14.0, 1.0 / max(P[1].w, 1e-6) / dot(rd, f));
  vec3 x = vec3(0.0), w = vec3(1.0), flat_ = vec3(0.0);
  for (int i = 0; i < 4; i++) {
    float t; vec3 n;
    int what = trace(ro, rd, t, n);
    if (what == 0) { x += w * P[0].w * mix(vec3(0.86, 0.92, 1.0), vec3(1.06, 1.0, 0.92), 0.5 - 0.5 * rd.y); break; }
    vec3 p = ro + rd * t, a = paint(what, p);
    if (i == 0) flat_ = a * (what < 3 ? 1.12 : 0.98);
    x += w * a * lamp(p, n, normalize(vec3(0.62, -1.0, 0.44)), vec2(0.0), 0.16, P[3].x, vec3(1.0, 0.96, 0.90));
    x += w * a * lamp(p, n, vec3(1, 0, 0), p.zy, 0.0012, P[3].y, vec3(1.0, 0.97, 0.92));
    x += w * a * lamp(p, n, vec3(0, 0, 1), p.xy, 0.0012, P[3].z, vec3(1.0, 0.97, 0.92));
    x += w * vec3(1.15, 1.10, 1.0) * words(what, p);
    w *= a;
    ro = p + n * 0.0015;
    rd = around(n, rnd2());
  }
  col = vec4(mix(min(x, vec3(8.0)), flat_, P[0].z), 1.0);
}
"""


def ease(t, a, b):
    p = min(1.0, max(0.0, (t - a) / (b - a)))
    return p * p * p * (p * (p * 6 - 15) + 10)


def mix(a, b, p):
    return a + (b - a) * p


def shot(t):
    """Camera and light at frame t."""
    turn = ease(t, 72, 244)                     # A to B
    away = math.sin(math.pi * turn) ** 0.8 if 0 < turn < 1 else 0.0
    last = ease(t, 326, 438)                    # back to the middle
    phi = mix(90 * turn, 45 + 3.0 * math.sin((t - 420) / 95), last)
    lift = mix(13 * away, 13.5, last)
    # Near and wide between the letters, infinitely far on them.
    close = mix(away / 3.6, 1 / 14.0, last)
    tall = mix(mix(1.60, 1.46, away), 2.80, last)
    a, e = math.radians(phi), math.radians(lift)
    f = np.array([math.cos(a) * math.cos(e), -math.sin(e), math.sin(a) * math.cos(e)])
    aim = last * np.array([0.0, -0.46, 0.0])
    flat = 1 - ease(t, 50, 88) + ease(t, 232, 256) * (1 - ease(t, 318, 342))
    dim = ease(t, 352, 414)
    key, sky = mix(0.40, 0.0, dim), mix(0.82, 0.10, dim)
    lamp_a, lamp_b = 1.32 * ease(t, 393, 399), 1.32 * ease(t, 423, 429)
    words = 1.06 * ease(t, 440, 492), 1.06 * ease(t, 474, 540)
    return f, close, aim, tall, flat, sky, key, lamp_a, lamp_b, words


class Scene:
    def __init__(self, gl):
        self.gl = gl
        self.tex = dict(ta=gl.load("a"), tb=gl.load("b"), grid=gl.load("grid", smooth=False), wl=gl.load("left"), wr=gl.load("right"))
        self.na, self.rows, self.nb = np.load(gl.baked / "size.npy")
        self.shot = gl.Program(SHOT, tuple(self.tex))
        self.finish = gl_lib.Finish(gl, W, H)

    def draw(self, f):
        def shoot(target, i):
            t = f + 0.5 * ((i * 0.618034) % 1 - 0.5)
            way, close, aim, tall, flat, sky, key, la, lb, words = shot(t)
            self.shot(target, [(i, f, flat, sky), (*way, close), (*aim, tall), (key, la, lb), (self.na, self.rows, self.nb, 2 / self.rows), words], **self.tex)

        light = self.gl.mean(W, H, SAMPLES if f < 350 else 168, shoot)
        return self.finish(light, f, exposure=1.0, bloom=0.03, vignette=0.12, grain=0.012, tone=False)
