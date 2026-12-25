"""19 The shots of the title sequence: a key, a thousand keys, a lock, a hall, a line, a title."""

import math

import gl_lib
import numpy as np

W, H, FPS, FRAMES = 1920, 804, 24, 432
CUTS = {"ridge": (0, 70), "field": (70, 146), "lock": (146, 220), "hall": (220, 300), "above": (300, 350), "title": (350, 432)}
SAMPLES = {"ridge": 176, "field": 112, "lock": 112, "hall": 128, "above": 72, "title": 80}
GUIDES = 32

COMMON = r"""
/* P[0]: sample, frame, what to draw (0 light, 1 facing and depth, 2 color), time within the shot   P[1]: eye, half height of view   P[2]: aim, aperture   P[3]: up, focus */
const vec3 AMBER = vec3(1.0, 0.60, 0.27), COLD = vec3(0.42, 0.62, 1.0);
void look(out vec3 ro, out vec3 rd) {
  vec3 f = normalize(P[2].xyz - P[1].xyz), r = normalize(cross(f, P[3].xyz)), u = cross(r, f);
  vec2 s = (2.0 * (gl_FragCoord.xy + rnd2() - 0.5) - RES) / RES.y * P[1].w;
  vec3 d = normalize(f + s.x * r + s.y * u);
  vec2 q = rnd2();
  float a = TAU * q.y, m = P[2].w * sqrt(q.x);
  vec3 o = (r * cos(a) * 0.75 + u * sin(a) * 1.25) * m;
  ro = P[1].xyz + o;
  rd = normalize(d * (P[3].w / dot(d, f)) - o);
}
"""

KEY = r"""
const float K0 = 0.62, KD = 0.42;
float cut(int i) { return i == 0 ? 0.12 : i == 1 ? 0.30 : i == 2 ? 0.18 : i == 3 ? 0.34 : 0.08; }
float bitting(float x) {
  float h = 0.34;
  for (int i = 0; i < 5; i++) h = min(h, 0.34 - cut(i) + max(0.0, abs(x - K0 - KD * float(i)) - 0.055) * 1.15);
  return min(h, 0.34 - max(0.0, x - 2.62) * 0.9);
}
float key(vec3 p) {
  float low = -0.36 + max(0.0, p.x - 2.62) * 0.9;
  float d2 = max(max(p.y - bitting(p.x), low - p.y), max(-p.x, p.x - 2.98)) * 0.72;
  float g = p.z > 0.0 ? abs(p.y + 0.10) - 0.05 : abs(p.y - 0.02) - 0.04;
  float t = 0.10 - 0.05 * smoothstep(0.015, -0.01, g) * step(0.02, p.x);
  float a = extrude(d2, p.z, t, 0.012) * 0.8;
  a = min(a, box3(p - vec3(0.02, -0.01, 0.0), vec3(0.11, 0.45, 0.125), 0.03));
  float r = length(p.xy - vec2(-0.74, 0.0));
  float b2 = max(r - 0.68, 0.17 - length(p.xy - vec2(-1.14, 0.0)));
  float b = extrude(b2, p.z, 0.125 - 0.035 * smoothstep(0.57, 0.54, r), 0.04) * 0.9;
  return min(a, b);
}
vec3 brushed(vec3 n, vec3 p, float k) {  /* p in key space: scratches run along the blade */
  float a = noise(vec3(p.x * 3.0, p.y * 210.0, p.z * 210.0)) - 0.5, b = noise(vec3(p.x * 7.0 + 9.0, p.y * 90.0, p.z * 90.0)) - 0.5;
  float c = fbm(p * 9.0, 3) - 0.45;
  return normalize(n + k * vec3(0.15 * c, a + 0.6 * b, a - 0.5 * b));
}
"""

METAL = COMMON + KEY + r"""
SCENE
vec3 normal(vec3 p) { vec2 e = vec2(NEAR, -NEAR); return normalize(e.xyy * map(p + e.xyy) + e.yyx * map(p + e.yyx) + e.yxy * map(p + e.yxy) + e.xxx * map(p + e.xxx)); }
void main() {
  sow(gl_FragCoord.xy, P[0].y, P[0].x + 100.0 * P[0].z);
  vec3 ro, rd;
  look(ro, rd);
  vec3 x = vec3(0.0), w = vec3(1.0);
  for (int i = 0; i < 4; i++) {
    float t = 0.0; bool hit = false;
    for (int k = 0; k < (i == 0 ? 150 : 60); k++) {
      float h = map(ro + rd * t);
      if (h < NEAR * 0.5 * (1.0 + t * 0.4)) { hit = true; break; }
      t += h;
      if (t > FAR) break;
    }
    if (!hit) { if (P[0].z < 0.5) x += w * (i == 0 ? vec3(0.0) : lights(ro, rd)); else { col = P[0].z < 1.5 ? vec4(0, 0, 0, FAR) : vec4(1.0); return; } break; }
    vec3 p = ro + rd * t;
    map(p);
    vec3 n = normal(p), m = n, f0, glow = vec3(0.0); float rough;
    surface(p, n, f0, rough, glow);
    if (P[0].z > 0.5) { col = P[0].z < 1.5 ? vec4(m, t) : vec4(f0, 1.0); return; }
    x += w * glow;
    vec3 v = -rd, h = facet(n, rough, rnd2());
    if (dot(v, h) <= 0.0) h = n;
    rd = reflect(rd, h);
    if (dot(rd, n) <= 0.0) break;
    w *= fresnel(f0, dot(v, h));
    if (max(w.x, w.y) < 0.004) break;
    ro = p + n * NEAR * 4.0;
  }
  col = vec4(min(x, vec3(24.0)), 1.0);
}
"""

RIDGE = METAL.replace("NEAR", "0.0006").replace("FAR", "9.0").replace("SCENE", r"""
float map(vec3 p) { return key(p); }
vec3 lights(vec3 o, vec3 d) {
  vec3 x = vec3(0.0);
  if (d.y > 0.0) { vec3 q = o + d * ((2.4 - o.y) / d.y); float s = mix(-0.5, 3.4, P[0].w); x += AMBER * 26.0 * smoothstep(0.55, 0.35, abs(q.x - s)) * smoothstep(2.2, 1.8, abs(q.z + 0.6)); }
  if (d.z < 0.0) { vec3 q = o + d * ((-3.0 - o.z) / d.z); x += COLD * 1.4 * smoothstep(0.5, 0.2, abs(q.y - 1.1)) * smoothstep(6.0, 3.0, abs(q.x - 2.0)); }
  if (d.x > 0.0) { vec3 q = o + d * ((6.0 - o.x) / d.x); x += AMBER * 3.0 * smoothstep(0.9, 0.3, length(q.yz - vec2(1.8, -0.4))); }
  return x;
}
void surface(vec3 p, inout vec3 n, out vec3 f0, out float rough, inout vec3 glow) {
  float wear = fbm(p * vec3(5.0, 16.0, 16.0), 4);
  n = brushed(n, p, abs(n.z) > 0.7 ? 0.07 : 0.03);
  f0 = mix(vec3(0.66, 0.62, 0.56), vec3(0.42, 0.30, 0.18), smoothstep(0.50, 0.68, wear) * 0.7);
  rough = 0.30 + 0.25 * smoothstep(0.40, 0.65, wear);
}""")

FIELD = METAL.replace("NEAR", "0.0025").replace("FAR", "60.0").replace("SCENE", r"""
const vec2 CELL = vec2(4.95, 1.86);
float ID;
vec3 lay(vec3 p) {  /* the key that lies here */
  p.xz = rot(-0.42) * p.xz;
  vec2 c = floor(p.xz / CELL + 0.5);
  p.xz -= c * CELL;
  return vec3(p.x + 0.77, -p.z, p.y - 0.125);
}
float map(vec3 p) {
  ID = 0.0;
  float d = p.y;
  if (p.y > 0.34) return p.y - 0.28;
  vec3 q = lay(p);
  float k = key(q), edge = min(CELL.x * 0.5 - abs(q.x - 0.77), CELL.y * 0.5 - abs(q.y)) + 0.06;
  k = min(k, edge);
  if (k < d) { d = k; ID = 1.0; }
  return d;
}
vec3 lights(vec3 o, vec3 d) {
  if (d.y <= 0.0) return vec3(0.0);
  vec3 q = o + d * ((3.2 - o.y) / d.y);
  float s = mix(-17.0, 19.0, P[0].w) + 0.35 * q.z;
  vec3 x = AMBER * 13.0 * smoothstep(1.25, 0.75, abs(q.x - s)) + AMBER * 0.10 * exp(-abs(q.x - s) * 0.16);
  x += COLD * 0.16 * smoothstep(1.4, 0.4, abs(q.z + 24.0)) ;
  return x * exp(-0.012 * dot(o - P[1].xyz, o - P[1].xyz) * 0.12);
}
void surface(vec3 p, inout vec3 n, out vec3 f0, out float rough, inout vec3 glow) {
  if (ID > 0.5) {
    vec3 q = lay(p);
    f0 = vec3(0.72, 0.60, 0.44); rough = 0.36;
  } else {
    n = normalize(n + 0.05 * (vec3(noise(p * 40.0), 0.5, noise(p * 40.0 + 7.0)) - 0.5));
    f0 = vec3(0.035); rough = 0.42;
  }
}""")

LOCK = METAL.replace("NEAR", "0.0015").replace("FAR", "14.0").replace("SCENE", r"""
/* P[4]: slide of the key, flash */
const float S = 0.95;
float ID; float WHICH;
float rest(float i) { float x = i * KD + K0 - P[4].x; return x > 2.98 ? 0.0 : max(0.0, bitting(x)); }
float map(vec3 p) {
  float i = clamp(floor(p.x / KD + 0.5), 0.0, 4.0);
  WHICH = i;
  vec3 q = vec3(p.x - i * KD, p.y, p.z);
  float r = length(q.xz);
  int k = int(i);
  float foot = rest(i), top = foot + S - (0.34 - cut(k));
  /* housing: a block cut open */
  float face = mix(-0.17, 0.0, smoothstep(0.42, 0.46, p.y));
  float d = max((p.z - face) * 0.7, 0.168 - r);
  if (p.y < 0.42) d = (p.z - face) * 0.7;
  d = max(d, 0.010 - length(vec2(p.y - S, min(0.0, p.z + 0.03))));
  ID = p.y > S ? 1.0 : 2.0;
  /* pins */
  float cone = max(r - 0.05 - max(0.0, p.y - foot) * 1.1, r - 0.148);
  float a = max(cone, max(foot - p.y, p.y - top + 0.006)) * 0.66;
  if (a < d) { d = a; ID = 3.0; }
  float b = max(max(r - 0.148, r - 0.13 - (top + 0.55 - p.y)), max(top + 0.006 - p.y, p.y - top - 0.55)) * 0.7;
  if (b < d) { d = b; ID = 4.0; }
  /* springs */
  float low = top + 0.55, high = 2.95, pitch = (high - low) / 9.0;
  float y = (p.y - low) / pitch - atan(q.z, q.x) / TAU;
  float s = (length(vec2(r - 0.108, (fract(y) - 0.5) * pitch)) - 0.021) * 0.6;
  s = max(s, low - p.y);
  if (s < d) { d = s; ID = 5.0; }
  float e = key(vec3(p.x + K0 - P[4].x, p.y, p.z));
  if (e < d) { d = e; ID = 6.0; }
  return min(d, 0.12);
}
vec3 lights(vec3 o, vec3 d) {
  vec3 x = vec3(0.0);
  if (d.z > 0.0) {
    vec3 q = o + d * ((3.6 - o.z) / d.z);
    x += AMBER * 9.0 * smoothstep(1.0, 0.6, abs(q.x + 2.6 - 0.8 * P[0].w)) * smoothstep(2.4, 1.6, abs(q.y - 2.2));
    x += COLD * 1.6 * smoothstep(0.5, 0.2, abs(q.x - 4.6)) * smoothstep(3.5, 2.0, abs(q.y - 1.0));
  }
  if (d.y > 0.0) { vec3 q = o + d * ((4.2 - o.y) / d.y); x += AMBER * 5.0 * smoothstep(0.5, 0.2, abs(q.z - 1.6)) * smoothstep(5.0, 2.0, abs(q.x - 1.0)); }
  return x;
}
void surface(vec3 p, inout vec3 n, out vec3 f0, out float rough, inout vec3 glow) {
  rough = 0.30;
  if (ID < 1.5) { f0 = vec3(0.12, 0.125, 0.14); rough = 0.44; n = brushed(n, p.yxz, 0.05); }
  else if (ID < 2.5) { f0 = vec3(0.24, 0.17, 0.09); rough = 0.42; n = brushed(n, p, 0.05); }
  else if (ID < 3.5) { f0 = vec3(0.90, 0.62, 0.28); rough = 0.24; n = brushed(n, p.yxz, 0.02); }
  else if (ID < 4.5) { f0 = vec3(0.62, 0.64, 0.68); rough = 0.22; n = brushed(n, p.yxz, 0.02); }
  else if (ID < 5.5) { f0 = vec3(0.55, 0.56, 0.60); rough = 0.25; }
  else { f0 = vec3(0.74, 0.68, 0.58); rough = 0.28; n = brushed(n, vec3(p.x + K0 - P[4].x, p.yz), 0.05); }
  float in_ = smoothstep(-0.35, -0.1, p.x) * smoothstep(2.05, 1.8, p.x);
  glow += AMBER * P[4].y * in_ * (60.0 * smoothstep(0.013, 0.006, abs(p.y - S)) + 1.6 * exp(-abs(p.y - S) * 9.0) * f0);
}""")

PEOPLE = COMMON + r"""
/* P[4]: light: width, height, strength, kind (0 gap in a wall, 1 long wall seen from above)   P[5]: fog, cold fill */
int ID;
float person(vec3 p, float tall) {
  p.y /= tall;
  float body = capsule(p, vec3(0, 0.12, 0), vec3(0, 1.16, 0), 0.155 + 0.05 * smoothstep(1.35, 0.8, p.y));
  body = smin(body, length((p - vec3(0, 1.22, 0)) / vec3(1.45, 0.75, 0.9)) * 0.75 - 0.125, 0.12);
  return smin(body, length(p - vec3(0, 1.58, 0)) - 0.118, 0.07) * 0.82;
}
const float CELL = 1.35;
float crowd(vec3 p) {
  if (p.y > 1.95) return p.y - 1.85;
  vec2 c = floor(p.xz / CELL);
  vec3 h = hash3(vec3(c, 3.0));
  vec2 q = p.xz - (c + 0.5) * CELL;
  vec2 m = (c + 0.5) * CELL;
  float edge = CELL * 0.5 - max(abs(q.x), abs(q.y)) + 0.10;
  bool here = h.z > 0.24;
  if (P[4].w < 0.5) here = here && m.y > 2.2 && length(m - P[1].xz) > 3.4 && m.y < 40.0;
  else here = here && abs(m.x) > 0.9;
  if (!here) return edge;
  return min(person(vec3(q.x - (h.x - 0.5) * 0.62, p.y, q.y - (h.y - 0.5) * 0.62), 0.92 + 0.14 * h.y), edge);
}
float map(vec3 p) {
  float d = p.y; ID = 0;
  float w = P[4].w < 0.5 ? max(abs(p.z + 0.5) - 0.5, P[4].x * 0.5 - abs(p.x)) : max(abs(p.x) - 0.035, p.y - P[4].y);
  if (w < d) { d = w; ID = 1; }
  float c = crowd(p);
  if (c < d) { d = c; ID = 2; }
  return d;
}
vec3 normal(vec3 p) { vec2 e = vec2(0.002, -0.002); return normalize(e.xyy * map(p + e.xyy) + e.yyx * map(p + e.yyx) + e.yxy * map(p + e.yxy) + e.xxx * map(p + e.xxx)); }
bool march(vec3 ro, vec3 rd, float far, int steps, float fine, out float t) {
  t = 0.0;
  for (int i = 0; i < steps; i++) {
    float h = map(ro + rd * t);
    if (h < fine) return true;
    t += h;
    if (t > far) return false;
  }
  return false;
}
/* Light that arrives at p from one random point of the lamp, without the angle at p. */
vec3 lamp(vec3 p, out vec3 l) {
  vec2 u = rnd2(); vec3 q, face; float area;
  if (P[4].w < 0.5) { q = vec3((u.x - 0.5) * P[4].x, u.y * P[4].y, 0.02); face = vec3(0, 0, 1); area = P[4].x * P[4].y; }
  else { q = vec3(0.045, u.y * P[4].y, p.z + (u.x - 0.5) * 14.0); face = vec3(1, 0, 0); area = P[4].y * 14.0; }
  l = q - p; float r = length(l); l /= r;
  float c = -dot(l, face), t;
  if (c <= 0.0) return vec3(0.0);
  if (march(p, l, r - 0.03, 56, 0.004, t)) return vec3(0.0);
  return AMBER * P[4].z * area * c / (r * r + 0.3);
}
void main() {
  sow(gl_FragCoord.xy, P[0].y, P[0].x + 100.0 * P[0].z);
  vec3 ro, rd, x = vec3(0.0);
  look(ro, rd);
  float t, far = 60.0;
  bool hit = march(ro, rd, far, 170, 0.002, t);
  if (!hit) t = far;
  vec3 p = ro + rd * t, l;
  map(p);
  int id = ID;
  vec3 n = hit ? normal(p) : vec3(0.0);
  vec3 a = id == 0 ? vec3(0.32) : id == 1 ? vec3(0.10) : vec3(0.17);
  if (P[0].z > 0.5) { col = P[0].z < 1.5 ? vec4(n, t) : vec4(a, 1.0); return; }
  if (hit) {
    bool bright = P[4].w > 0.5 && id == 1;
    if (bright) x += vec3(1.0, 0.80, 0.55) * 5.0;
    else {
      vec3 e = lamp(p + n * 0.012, l);
      x += a / PI * e * max(dot(n, l), 0.0);
      if (id == 0) {  /* a polished floor */
        vec3 h = facet(n, 0.34, rnd2()), r = reflect(rd, h); float t2;
        float f = 0.04 + 0.96 * pow(1.0 - max(dot(-rd, h), 0.0), 5.0);
        if (r.y > 0.0 && P[4].w < 0.5 && !march(p + n * 0.012, r, 60.0, 60, 0.005, t2)) {
          vec3 q = p + r * (-p.z / r.z);
          if (r.z < 0.0 && abs(q.x) < P[4].x * 0.5 && q.y < P[4].y) x += AMBER * P[4].z * f;
        }
      }
      vec3 d = around(n, rnd2()); float t3;
      if (!march(p + n * 0.012, d, 3.0, 24, 0.01, t3)) x += a * COLD * P[5].y * (P[4].w > 0.5 && p.x > 0.0 ? 0.25 : 1.0);
    }
  }
  if (P[4].w < 0.5) {
    /* the open gap itself */
    if (rd.z < 0.0) { float s = -ro.z / rd.z; vec3 q = ro + rd * s; if (s < t + 1.2 && abs(q.x) < P[4].x * 0.5 && q.y < P[4].y && s < t + 1.05) x = vec3(1.0, 0.80, 0.55) * 14.0; }
    float s = t * rnd();  /* dust in the air */
    vec3 e = lamp(ro + rd * s, l);
    float g = 0.55, c = dot(rd, l);
    x += e * P[5].x * t * (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * c, 1.5) / (4.0 * PI);
  }
  col = vec4(min(x, vec3(20.0)), 1.0);
}
"""

TITLE = COMMON + r"""
/* P[4]: width and height of the map, middle of the map   P[5]: beam: half width, half length, height, strength   P[6]: letters: height, light from above */
int ID;
float map(vec3 p) {
  float d = p.y; ID = 0;
  vec2 u = vec2((p.x - P[4].z) / P[4].x + 0.5, 0.5 + (p.z - P[4].w) / P[4].y), c = clamp(u, vec2(0.002), vec2(0.998));
  float d2 = texture(letters, vec2(c.x, 1.0 - c.y)).r + length((u - c) * P[4].xy);
  float e = extrude(d2, p.y, P[6].x, 0.02) * 0.9;
  if (e < d) { d = e; ID = 1; }
  float b = box3(p, vec3(P[5].x, P[5].z, P[5].y), 0.01);
  if (b < d) { d = b; ID = 2; }
  return d;
}
vec3 normal(vec3 p) { vec2 e = vec2(0.002, -0.002); return normalize(e.xyy * map(p + e.xyy) + e.yyx * map(p + e.yyx) + e.yxy * map(p + e.yxy) + e.xxx * map(p + e.xxx)); }
bool march(vec3 ro, vec3 rd, float far, int steps, float fine, out float t) {
  t = 0.0;
  for (int i = 0; i < steps; i++) {
    float h = map(ro + rd * t);
    if (h < fine) return true;
    t += h;
    if (t > far) return false;
  }
  return false;
}
void main() {
  sow(gl_FragCoord.xy, P[0].y, P[0].x + 100.0 * P[0].z);
  vec3 ro, rd, x = vec3(0.0);
  look(ro, rd);
  float t0 = (0.7 - ro.y) / rd.y, t;
  ro += rd * t0;
  march(ro, rd, 8.0, 90, 0.0012, t);
  vec3 p = ro + rd * t;
  map(p);
  int id = ID;
  vec3 n = normal(p);
  if (id == 0) n = normalize(n + 0.05 * (vec3(noise(p * 60.0), 0.5, noise(p * 60.0 + 5.0)) - 0.5) + 0.03 * (vec3(fbm(p * 5.0, 3), 0.45, fbm(p * 5.0 + 5.0, 3)) - 0.45));
  vec3 a = id == 0 ? vec3(0.17) * (0.8 + 0.4 * fbm(p * 2.3 + 3.0, 4)) : vec3(0.78);
  if (P[0].z > 0.5) { col = P[0].z < 1.5 ? vec4(n, t) : vec4(a, 1.0); return; }
  if (id == 2) x = vec3(1.0, 0.80, 0.55) * 6.0 * P[5].w;
  else {
    vec2 u = rnd2();
    float side = p.x < 0.0 ? -1.0 : 1.0;
    vec3 q = vec3(side * (P[5].x + 0.012), 2.0 * u.x * P[5].z * 0.5, (2.0 * u.y - 1.0) * P[5].y);
    vec3 o = p + n * 0.012, l = q - o; float r = length(l), t2; l /= r;
    float c = 0.3 + 0.7 * abs(l.x), k = max(0.0, dot(n, l));
    if (c * k > 0.0 && !march(o, l, r - 0.14, 50, 0.004, t2))
      x += a / PI * AMBER * P[5].w * 17.0 * c * k * (P[5].z * 2.0 * min(P[5].y, 3.0)) * (0.3 + 1.1 * r * r) / (r * r + 0.10);
    vec3 d = around(n, rnd2()); float t3;
    if (!march(o, d, 2.0, 24, 0.006, t3)) x += a * P[6].y * (id == 0 ? COLD * 0.05 : vec3(1.0, 0.80, 0.60)) * exp(-abs(p.x) * 0.06);
  }
  col = vec4(min(x, vec3(20.0)), 1.0);
}
"""

STREAK = """
void main() {
  sow(gl_FragCoord.xy, P[0].y, 5.0);  /* bright spots drawn out sideways, as wide film lenses do */
  vec3 s = vec3(0.0); float w = 0.0;
  float j = rnd() - 0.5;
  for (int i = -56; i <= 56; i++) {
    float e = abs(float(i)) / 57.0, g = exp(-e * 3.6) * (1.0 - e) * (1.0 - e);
    vec3 c = texture(src, uv + vec2((float(i) + j) * 8.0 / 1920.0, 0.0)).rgb;
    s += g * min(max(c - 2.2, 0.0), 6.0); w += g;
  }
  col = vec4(texture(src, uv).rgb + P[0].x * s / w * vec3(1.0, 0.72, 0.5), 1.0);
}"""


def ease(t, a, b):
    p = min(1.0, max(0.0, (t - a) / (b - a)))
    return p * p * (3 - 2 * p)


def mix(a, b, p):
    if isinstance(a, tuple):
        return tuple(x + (y - x) * p for x, y in zip(a, b))
    return a + (b - a) * p


class Scene:
    def __init__(self, gl):
        self.gl = gl
        self.runs = {"ridge": gl.Program(RIDGE), "field": gl.Program(FIELD), "lock": gl.Program(LOCK), "hall": gl.Program(PEOPLE), "above": gl.Program(PEOPLE), "title": gl.Program(TITLE, ("letters",))}
        self.letters = gl.load("letters")
        self.wide, self.tall, self.mid, self.beam = np.load(gl.baked / "layout.npy").tolist()
        self.streak, self.wider = gl.Program(STREAK, ("src",)), gl.Target(W, H, form="RGBA32F")
        self.smooth, self.finish = gl_lib.Smooth(gl, W, H), gl_lib.Finish(gl, W, H)

    def values(self, shot, t):
        a, b = CUTS[shot]
        p = (t - a) / (b - a)
        if shot == "ridge":
            eye = mix((-0.05, 0.60, 0.50), (0.95, 0.52, 0.42), p)
            return [(p,), (*eye, 0.40), (eye[0] + 0.72, 0.10, 0.02, 0.021), (0.06, 1, 0, 0.80)]
        if shot == "field":
            eye = mix((-1.2, 2.5, 6.2), (1.0, 5.2, 9.2), ease(p, -0.25, 1.15))
            return [(p,), (*eye, 0.40), (eye[0] * 0.6, 0, -2.2, 0.05), (0, 1, 0, math.dist(eye, (0, 0, 0.5)))]
        if shot == "lock":
            slide = mix(-3.25, 0.0, ease(t, a - 6, a + 54))
            flash = ease(t, a + 56, a + 59) * (1 + 1.8 * ease(t, a + 62, b))
            eye = mix((0.35, 1.05, 4.1), (0.95, 1.22, 3.3), p)
            return [(p,), (*eye, 0.36), (eye[0] - 0.05, 1.08, 0, 0.035), (0, 1, 0, eye[2] - 0.12), (slide, flash)]
        if shot == "hall":
            gap = 0.012 + 1.05 * ease(t, a + 4, a + 66) ** 1.4
            eye = (0.9 - 0.35 * p, 1.95, 17.5 - 1.5 * p)
            return [(p,), (*eye, 0.30), (0.25, 3.0, 0, 0.05), (0, 1, 0, 9.5), (gap, 9.5, 30.0, 0), (0.030, 0.010)]
        if shot == "above":
            up = 15.0 + 2.5 * p
            half = 0.36
            x = (0.5 - self.beam) * 2 * half * W / H * up
            fall = 1 - ease(t, b - 14, b - 2)
            return [(p,), (x, up, 0, half), (x, 0, 0, 0.0), (0, 0, -1, up), (0, 1.5, 34.0 * fall, 1), (0, 0.075 * fall)]
        up = 12.0 + 0.8 * p
        half = 4.9 / 12.4
        x = (0.5 - self.beam) * 2 * half * W / H * up
        shrink = ease(t, a + 4, a + 26)
        length = mix(6.0, 0.5, shrink)
        on = 0.35 + 0.65 * ease(t, a, a + 26)
        return [(p,), (x, up, 0, half), (x, 0, 0, 0.0), (0, 0, -1, up), (self.wide, self.tall, self.mid, 0), (0.082, length, 0.42, on), (0.02 + 0.20 * ease(t, a + 6, a + 30), 0.85 * ease(t, a + 14, a + 50))]

    def draw(self, f):
        shot = next(k for k, (a, b) in CUTS.items() if a <= f < b)
        run = self.runs[shot]
        more = {"letters": self.letters} if shot == "title" else {}

        def shoot(kind):
            def one(target, i):
                first, *rest = self.values(shot, f + 0.5 * ((i * 0.618034) % 1 - 0.5))
                run(target, [(i, f, kind, *first), *rest], **more)
            return one

        light = self.gl.mean(W, H, SAMPLES[shot], shoot(0), "light")
        guide = self.gl.mean(W, H, GUIDES, shoot(1), "guide")
        tint = self.gl.mean(W, H, GUIDES, shoot(2), "tint")
        clean = self.smooth(light, guide, tint, rounds=4 if shot in ("hall", "above", "title") else 3, light=0.45 if shot == "hall" else 0.3, facing=0.22, depth=0.08, specks=0.7)
        self.streak(self.wider, [({'ridge': 0.5, 'field': 0.35, 'lock': 0.7}.get(shot, 0.0), f)], src=clean)
        dim = ease(f, 0, 20) * (1 - ease(f, FRAMES - 14, FRAMES - 1))
        return self.finish(self.wider, f, exposure=1.35 * dim, bloom=0.10, vignette=0.55, grain=0.03, contrast=0.12, saturation=1.35 if shot in ('hall', 'above', 'title') else 1.12)
