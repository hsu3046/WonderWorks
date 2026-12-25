"""02 The word and its sets. A slanted plane travels through the scene; behind it another world begins."""

import math

import gl_lib
import numpy as np

W, H, FPS, FRAMES = 1920, 1080, 60, 600
ICE, NEON, CHROME, FELT, GOLD, MARBLE, MIXED = range(7)
WIPES = ((136, ICE, NEON), (262, NEON, CHROME), (388, CHROME, FELT), (496, FELT, MIXED))
FLIP, CHOICE = 500, (ICE, NEON, CHROME, FELT, GOLD, MARBLE)
SAMPLES, GUIDES = 48, 16
PASS, HALF = 34, 0.268  # frames for one passage of the plane; half the height of the view

SHOT = r"""
/* P[0]: sample, frame, what to draw (0 light, 1 facing and depth, 2 color), seconds   P[1]: eye, half height of view   P[2]: aim, aperture   P[3]: map width, height, focus, exposure of neon
   P[4]: front, world behind it, world before it, seam   P[8..13]: letters: middle, half cell, turn, material   P[14], P[15].xy: hop */
const float T = 0.20;
int ID, MAT, LET; float D2, FRONT; vec3 Q;  /* Q: the point in the space of its letter */  /* ID 0 set, 1 body, 2 outer tube, 3 inner tube */

int world(vec3 p) { return int(p.x + 0.22 * p.y < P[4].x ? P[4].y : P[4].z); }
int letter(float x) { for (int i = 0; i < 5; i++) if (x < P[8 + i].x + P[8 + i].y) return i; return 5; }
float hop(int i) { return i < 4 ? P[14][i] : P[15][i - 4]; }
vec2 spot(vec2 q) { return vec2(q.x / P[3].x + 0.5, (q.y + 0.5) / P[3].y); }
float flat_(vec2 q) { vec2 u = spot(q), c = clamp(u, vec2(0.002), vec2(0.998)); return texture(word, c).r + length((u - c) * P[3].xy); }

float set_(vec3 p, int m) {
  if (m == NEON_) return min(p.y, p.z + 0.62);
  return smin(p.y, p.z + 2.9, 2.6);
}
/* A letter of material m in its own space. */
void body(vec3 q, float d2, int m, inout float d, int i) {
  float g;
  if (m == NEON_) {
    g = (length(vec2(d2 + 0.034, q.z)) - 0.020) * 0.9;
    if (g < d) { d = g; ID = 2; MAT = m; LET = i; D2 = d2; Q = q; }
    g = (length(vec2(d2 + 0.088, q.z - 0.02)) - 0.011) * 0.9;
    if (g < d) { d = g; ID = 3; MAT = m; LET = i; D2 = d2; Q = q; }
    return;
  }
  if (m == CHROME_ || m == GOLD_) {
    float t = 0.26 - 0.17 * (1.0 - smoothstep(0.0, 0.17, -d2));
    g = extrude(d2, q.z, t, 0.085) * 0.72;
  } else if (m == FELT_) {
    float t = 0.13 - 0.05 * exp(min(d2, 0.0) * 26.0);
    g = extrude(d2, q.z, t, 0.035);
    if (g < 0.11) {
      if (q.z > 0.0) { float s = texture(sewn, spot(q.xy)).r; g += 0.012 * exp(-pow((d2 + 0.058) / 0.02, 2.0)) - 0.021 * s; }
      g -= 0.016 * (noise(q * 75.0) - 0.35) + 0.018 * P[5].x * noise(q * 160.0 + 31.0 * P[0].x);
    } else g -= 0.055;
    g *= 0.7;
  } else if (m == ICE_) {
    g = extrude(d2, q.z, T, 0.045);
    if (g < 0.06 && g > -0.06) g += 0.016 * (noise(q * 7.0) - 0.5) + 0.004 * (noise(q * 23.0) - 0.5);
    g *= 0.88;
  } else g = extrude(d2, q.z, T, 0.022);
  if (g < d) { d = g; ID = 1; MAT = m; LET = i; D2 = d2; Q = q; }
}
float map(vec3 p) {
  float d = 1e3;
#ifdef FLIPS
  int wo = world(p);
  d = set_(p, wo == MIXED_ ? MIXED_ : wo); ID = 0; MAT = wo;
  for (int i = 0; i < 6; i++) {
    vec4 l = P[8 + i];
    vec3 q = p - vec3(l.x, hop(i), 0.0);
    float far = max(length(q.xz) - 0.62, max(q.y - 1.06, -q.y - 0.05));
    if (far > min(d, 0.2)) { d = min(d, far); continue; }
    q.xz = rot(l.z) * q.xz;
    float x = clamp(q.x, -l.y, l.y);
    float d2 = flat_(vec2(x + l.x, q.y));
    d2 = max(d2, abs(q.x) - l.y + 0.012);
    body(vec3(q.x + l.x, q.yz), d2, int(l.w), d, i);
  }
#else
  int wo = world(p);
  d = set_(p, wo); ID = 0; MAT = wo;
  float far = max(abs(p.z) - 0.30, max(p.y - 1.06, abs(p.x) - P[3].x * 0.5 + 0.2));
  if (far > min(d, 0.12)) d = min(d, far); else body(p, flat_(p.xy), wo, d, letter(p.x));
#endif
  FRONT = abs(p.x + 0.22 * p.y - P[4].x) * 0.976;
  return min(d, FRONT + 0.012);
}
vec3 normal(vec3 p, float s) { vec2 e = vec2(0.0014, -0.0014); return normalize(s * (e.xyy * map(p + e.xyy) + e.yyx * map(p + e.yyx) + e.yxy * map(p + e.yxy) + e.xxx * map(p + e.xxx))); }
bool march(vec3 ro, vec3 rd, float far, int steps, float fine, float s, out float t) {
  t = 0.0;
  for (int i = 0; i < steps; i++) {
    float h = s * map(ro + rd * t);
    if (h < fine) return true;
    t += h;
    if (t > far) return false;
  }
  return false;
}

float panel(vec3 d, vec3 to, vec2 size, float soft) {
  vec3 w = normalize(to), r = normalize(cross(w, vec3(0, 1, 0))), u = cross(r, w);
  float f = dot(d, w);
  if (f <= 0.0) return 0.0;
  vec2 q = abs(vec2(dot(d, r), dot(d, u)) / f) - size;
  return smoothstep(soft, 0.0, max(q.x, q.y));
}
const vec3 KEY = vec3(-3.2, 5.5, 4.2);
vec3 backdrop(int m, vec3 p) {
  float v = smoothstep(-0.5, 5.0, p.y), r = exp(-dot(p.xy - vec2(0.0, 1.0), p.xy - vec2(0.0, 1.0)) * 0.10);
  if (m == ICE_) return mix(hexc(0x2F86C4), hexc(0x0D3F78), v) * (0.30 + 0.55 * r);
  if (m == CHROME_) return mix(hexc(0xFF5A6E), hexc(0xFFA24A), v) * (0.75 + 0.4 * r);
  if (m == FELT_) return hexc(0xE9A93A);
  if (m == MIXED_) return mix(hexc(0x35506A), hexc(0x1B2B3A), v) * (0.6 + 0.8 * r);
  return vec3(0.2);
}
/* What a ray sees that leaves the set. */
vec3 sky(int m, vec3 d) {
  float key = panel(d, KEY, vec2(0.34, 0.26), 0.03);
  if (m == ICE_) return mix(vec3(0.24, 0.46, 0.74), vec3(0.80, 0.93, 1.0), smoothstep(-0.2, 0.9, d.y)) * 0.80 + vec3(5.0) * key + vec3(2.6, 3.0, 3.4) * panel(d, vec3(4.0, 2.0, -1.5), vec2(0.18, 0.9), 0.05) - vec3(0.50, 0.55, 0.50) * panel(d, vec3(-4.0, 0.6, 1.5), vec2(0.30, 1.4), 0.12);
  if (m == NEON_) return vec3(0.004, 0.006, 0.014);
  if (m == CHROME_) {
    float h = d.y;
    vec3 x = h > 0.0 ? mix(hexc(0xFFF0C8) * 1.3, mix(hexc(0xFF7A3C), hexc(0x7A1E8C), smoothstep(0.25, 0.95, h)), smoothstep(0.0, 0.30, h)) : mix(hexc(0x3A0A3C), hexc(0xFF3D6E), smoothstep(0.0, -0.8, h));
    x += vec3(7.0, 6.6, 6.0) * key + vec3(4.0, 3.2, 3.8) * panel(d, vec3(4.0, 1.4, 2.4), vec2(0.10, 1.1), 0.02);
    return mix(x, vec3(0.02, 0.0, 0.03), panel(d, vec3(1.2, 0.7, 5.0), vec2(0.05, 1.6), 0.02) + panel(d, vec3(-1.6, 0.9, 5.0), vec2(0.09, 1.6), 0.02));
  }
  if (m == FELT_) return vec3(0.95, 0.92, 0.88) * (0.55 + 0.25 * d.y);
  return vec3(0.10, 0.15, 0.22) * (1.0 + 0.6 * d.y) + vec3(7.0, 6.4, 5.6) * key + vec3(1.2, 2.2, 3.6) * panel(d, vec3(4.2, 1.8, 0.4), vec2(0.13, 1.1), 0.03) + vec3(2.6, 1.7, 1.0) * panel(d, vec3(-1.0, 1.2, 5.0), vec2(0.8, 0.05), 0.03);
}
vec4 lamp(int m) { return m == ICE_ ? vec4(1.0, 1.0, 1.0, 1.05) : m == CHROME_ ? vec4(1.0, 0.95, 0.88, 1.0) : m == FELT_ ? vec4(1.0, 0.94, 0.84, 1.15) : m == MIXED_ ? vec4(1.0, 0.92, 0.82, 1.1) : vec4(0.0); }
const vec3 PINK = vec3(1.0, 0.08, 0.32), CYAN = vec3(0.10, 0.75, 1.0);
float lit(int i) {  /* neon catches after a few tries */
#ifdef FLIPS
  return 1.0;
#else
  float t = (P[4].x + 2.4 - P[8 + i].x) * 26.0 / 5.2 + P[5].y - float(i % 3) * 2.0;
  return t < 5.0 ? 0.0 : t < 8.0 ? 0.8 : t < 13.0 ? 0.06 : t < 15.0 ? 0.6 : t < 19.0 ? 0.15 : 1.0;
#endif
}
/* Light of the tubes on a surface close by. */
vec3 tubes(vec3 p, vec3 n) {
  vec3 x = vec3(0.0);
#ifndef FLIPS
  int i = letter(p.x);
  vec2 q = vec2(p.x, max(p.y, 0.06));
  float d2 = flat_(q), z = abs(p.z), on = lit(i), side = (p.x - P[8 + i].x) / P[8 + i].y;
  int j = clamp(i + (side > 0.0 ? 1 : -1), 0, 5);
  on = mix(on, lit(j), 0.5 * smoothstep(0.35, 1.0, abs(side))) * P[3].w;
  float h = abs(d2 + 0.034), e = z * n.z + (1.0 - n.z) * 0.35;
  x += PINK * 0.95 * max(0.05, e) / (h * h + z * z + 0.03) * (0.25 + 0.75 * exp(-h * 1.6));
  h = abs(d2 + 0.088);
  x += CYAN * 0.42 * max(0.05, e) / (h * h + z * z + 0.03) * exp(-h * 0.8);
  x *= on;
#endif
  return x;
}
vec3 cloth(int i) { return i == 0 ? hexc(0xE4452F) : i == 1 ? hexc(0xF7EBD6) : i == 2 ? hexc(0x1E7F78) : i == 3 ? hexc(0xF58FA8) : i == 4 ? hexc(0x27407E) : hexc(0xE4452F); }

void main() {
  sow(gl_FragCoord.xy, P[0].y, P[0].x + 100.0 * P[0].z);
  vec3 ro, rd, x = vec3(0.0), w = vec3(1.0);
  camera(gl_FragCoord.xy, P[1].xyz, P[2].xyz, 0.0, vec3(P[1].w, P[2].w, P[3].z), ro, rd);
  float inside = 1.0, travel = 0.0; bool mirror = true;
  vec3 tag_n = vec3(0.0), tag_c = vec3(1.0); float tag_t = 60.0, soft = 1.0; bool first = true;
  float pixel = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) * 900.0;
  for (int i = 0; i < 9; i++) {
    float t;
    bool hit = march(ro, rd, 24.0, i == 0 ? 150 : 70, i == 0 ? 0.0008 : 0.0016, inside, t);
    int wo = world(ro + rd * min(t, 6.0));
    if (!hit) { if (P[0].z > 0.5) break; x += w * (mirror ? sky(wo, rd) : min(sky(wo, rd), vec3(1.2))); break; }
    vec3 p = ro + rd * t;
    map(p);
    int id = ID, m = MAT, let_ = LET; vec3 own = Q;
    vec3 n = normal(p, inside), v = -rd;
    float front = FRONT;
    if (first) { tag_n = n; tag_t = t; }
    if (inside < 0.0) {  /* in the ice */
      float s = 0.0; bool caught = false;
      for (int k = 0; k < 5; k++) {
        s += t / 5.0 * (k == 0 ? rnd() : 1.0);
        vec3 q = ro + rd * s;
        float a = fbm(q * vec3(5.0, 3.2, 5.0) + 4.0, 3), c = abs(fbm(q * 2.6 + 11.0, 3) - 0.44);
        float thick = 1.6 * smoothstep(0.50, 0.64, a) + 5.0 * smoothstep(0.006, 0.0, c) + 0.05;
        if (rnd() < 1.0 - exp(-thick * t / 5.0)) { caught = true; ro = q; break; }
      }
      w *= exp(-vec3(1.10, 0.34, 0.16) * (caught ? s : t) * 1.3);
      if (caught) {  /* a cloud or a crack: light turns around */
        x += w * vec3(0.42, 0.50, 0.56) * (wo == 0 ? 0.72 : 0.62);
        w *= vec3(0.93, 0.97, 1.0);
        rd = normalize(mix(around(normalize(rnd4().xyz * 2.0 - 1.0), rnd2()), normalize(KEY), 0.35));
        mirror = false; first = false;
        continue;
      }
    }
    if (front < 0.010 && P[4].w > 0.0) { x += w * vec3(1.0, 0.98, 0.94) * 3.0 * P[4].w; if (first) tag_t += pixel; break; }
    if (id >= 2) {
      float c = pow(max(dot(n, v), 0.0), 1.6);
      vec3 e = id == 2 ? mix(PINK * vec3(1.0, 1.0, 0.9), vec3(1.0, 0.62, 0.74), pow(c, 5.0)) * 1.75 : mix(CYAN, vec3(0.80, 0.97, 1.0), pow(c, 5.0)) * 1.7;
      float on = lit(let_);
      x += w * (e * on + (1.0 - on) * vec3(0.05, 0.05, 0.06) * (1.0 - c)) * P[3].w;
      if (first) tag_t += pixel;
      break;
    }
    if (id == 1 && m == ICE_) {
      if (first) soft = 0.0;
      float rough = 0.05 + 0.30 * smoothstep(0.50, 0.66, fbm(p * 4.0 + 2.0, 3));
      vec3 h = facet(n, rough, rnd2());
      float eta = inside > 0.0 ? 1.0 / 1.31 : 1.31, c = max(dot(v, h), 0.0), k = 1.0 - eta * eta * (1.0 - c * c);
      float f = k < 0.0 ? 1.0 : 0.018 + 0.982 * pow(1.0 - (inside > 0.0 ? c : sqrt(max(k, 0.0))), 5.0);
      if (P[0].z > 0.5) break;
      if (rnd() < f) { rd = reflect(rd, h); if (dot(rd, n) <= 0.0) rd = reflect(-v, n); ro = p + n * 0.008; }
      else { rd = normalize(refract(-v, h, eta)); ro = p - n * 0.008; inside = -inside; }
      mirror = true; first = false;
      continue;
    }
    if (id == 1 && (m == CHROME_ || m == GOLD_)) {
      if (first) soft = 0.0;
      if (P[0].z > 0.5) break;
      vec3 h = m == GOLD_ ? facet(n, 0.30, rnd2()) : n;
      vec3 f0 = m == GOLD_ ? vec3(1.0, 0.70, 0.29) : vec3(0.93, 0.93, 0.95);
      w *= fresnel(f0, max(dot(v, h), 0.0));
      rd = reflect(rd, h);
      if (dot(rd, n) <= 0.0) rd = reflect(-v, n);
      ro = p + n * 0.006; mirror = true; first = false;
      continue;
    }
    /* everything that scatters */
    vec3 a; float coat = 0.0, rough = 0.3, sheen = 0.0;
    if (id == 0) {
      a = backdrop(m, p);
      if (m == NEON_) {
        if (n.z > 0.5) {  /* bricks */
          vec2 b = vec2(p.x / 0.44, p.y / 0.145);
          b.x += 0.5 * mod(floor(b.y), 2.0);
          vec2 g = abs(fract(b) - 0.5);
          float joint = max(smoothstep(0.462, 0.478, g.x), smoothstep(0.40, 0.445, g.y));
          a = mix(vec3(0.20, 0.17, 0.19) * (0.65 + 0.7 * hash1(vec3(floor(b), 5.0))) * (0.75 + 0.5 * fbm(p * 14.0, 3)), vec3(0.10), joint);
          n = normalize(n + vec3((fract(b.x) - 0.5) * 0.5 * smoothstep(0.42, 0.48, g.x), (fract(b.y) - 0.5) * 0.5 * smoothstep(0.34, 0.44, g.y), 0.0) + 0.25 * (vec3(noise(p * 30.0), noise(p * 30.0 + 5.0), 0.5) - 0.5));
          coat = 0.0;
        } else { a = vec3(0.035); coat = 1.0; rough = 0.10 + 0.25 * smoothstep(0.45, 0.62, fbm(p * vec3(1.3, 1.0, 2.0), 3)); n = normalize(n + 0.05 * (vec3(noise(p * 9.0), 0.5, noise(p * 9.0 + 3.0)) - 0.5)); }
      } else if (m == FELT_) { sheen = 0.5; a *= 0.86 + 0.28 * noise(p * vec3(170.0, 60.0, 170.0)); n = normalize(n + 0.35 * (hash3(floor(p * 260.0)) - 0.5)); }
      else { coat = p.y < 0.4 ? 0.8 : 0.0; rough = m == ICE_ ? 0.22 : 0.30; }
    } else if (m == FELT_) {
      float s = texture(sewn, spot(own.xy)).r;
      a = cloth(let_) * (0.80 + 0.40 * noise(own * vec3(150.0, 55.0, 150.0)));
      if (own.z > 0.07) a = mix(a, let_ == 1 ? hexc(0xE4452F) : hexc(0xFFF6E6), smoothstep(0.35, 0.6, s));
      sheen = 1.0; n = normalize(n + 0.45 * (hash3(floor(own * 300.0)) - 0.5));
    } else {  /* marble */
      float k = abs(fbm(own * vec3(2.6, 1.7, 2.6) + 1.5 * fbm(own * 2.7 + 5.0, 3), 5) - 0.46), g = abs(fbm(own * vec3(1.6, 1.0, 1.6) + 1.2 * fbm(own * 1.9 + 15.0, 3) + 8.0, 4) - 0.45);
      a = mix(vec3(0.86, 0.84, 0.82), vec3(0.22, 0.24, 0.28), 0.75 * smoothstep(0.045, 0.0, k)) * (0.92 + 0.12 * fbm(own * 5.0, 3));
      a = mix(a, vec3(0.85, 0.52, 0.16), smoothstep(0.012, 0.004, g));
      coat = 1.0; rough = 0.12;
    }
    if (first) tag_c = a;
    if (P[0].z > 0.5) break;
    if (coat > 0.0) {
      vec3 h = facet(n, rough, rnd2());
      float f = coat * (0.04 + 0.96 * pow(1.0 - max(dot(v, h), 0.0), 5.0)), pick = clamp(f, 0.12, 0.8);
      if (m == NEON_) { f = max(f, 0.10); pick = clamp(f, 0.3, 0.8); }
      if (rnd() < pick) { w *= f / pick; rd = reflect(rd, h); if (dot(rd, n) <= 0.0) break; ro = p + n * 0.008; mirror = true; first = false; continue; }
      w *= (1.0 - f) / (1.0 - pick);
    }
    float edge = pow(1.0 - max(dot(n, v), 0.0), 2.5), lift = m == 3 && id == 1 ? 0.045 : 0.008;
    if (m == NEON_ && id == 0) { x += w * a * tubes(p, n); break; }
    vec4 k = lamp(id == 0 ? m : wo);
    if (k.w > 0.0) {
      vec2 u = rnd2() - 0.5;
      vec3 c = normalize(KEY), r = normalize(cross(c, vec3(0, 1, 0))), l = normalize(c + 0.62 * u.x * r + 0.5 * u.y * cross(r, c));
      float nl = dot(n, l), t2;
      if (nl > 0.0 && !march(p + n * lift, l, 7.0, 44, 0.003, 1.0, t2)) x += w * a * k.rgb * k.w * nl * (1.0 + sheen * 0.6 * edge);
    }
    w *= a * (1.0 + sheen * 0.7 * edge);
    rd = around(n, rnd2()); ro = p + n * lift; mirror = false; first = false;
    if (i > 3) break;
  }
  if (P[0].z > 0.5) { col = P[0].z < 1.5 ? vec4(tag_n, tag_t) : vec4(tag_c, soft); return; }
  col = vec4(min(x, vec3(7.0)), 1.0);
}
"""
MERGE = "void main() { col = mix(texture(sharp, uv), texture(calm, uv), smoothstep(0.0, 1.0, texture(tint, uv).a)); }"
for name, number in (("ICE_", ICE), ("NEON_", NEON), ("CHROME_", CHROME), ("FELT_", FELT), ("GOLD_", GOLD), ("MARBLE_", MARBLE), ("MIXED_", MIXED)):
    SHOT = SHOT.replace(name, str(number))


def ease(t, a, b):
    p = min(1.0, max(0.0, (t - a) / (b - a)))
    return p * p * p * (p * (p * 6 - 15) + 10)


def between(t, *keys):
    for (a, x), (b, y) in zip(keys, keys[1:]):
        if t <= b:
            return x + (y - x) * ease(t, a, b)
    return keys[-1][1]


def camera(t):
    """Eye, aim and distance at frame t."""
    away = between(t, (0, 2.5), (96, 7.2), (150, 7.2), (262, 6.6), (330, 7.0), (388, 6.9), (470, 6.5), (530, 7.2), (600, 6.5))
    side = between(t, (0, -1.15), (96, 0.0), (136, 0.10), (240, -0.42), (350, 0.40), (450, -0.22), (520, 0.0), (600, 0.05))
    aim = between(t, (0, -0.95), (96, 0.0), (136, 0.05), (240, -0.34), (350, 0.34), (450, -0.20), (520, 0.0), (600, 0.0))
    rise = between(t, (0, 0.55), (96, 0.62), (240, 0.50), (350, 0.72), (450, 1.10), (530, 0.66), (600, 0.66))
    return (aim + away * math.sin(side), rise, away * math.cos(side)), (aim, 0.52, 0.0)


def reach(start):
    """How far the plane must travel to come from outside the picture and to leave it again."""
    low, high = 1e9, -1e9
    for t in (start, start + PASS / 2, start + PASS):
        eye, aim = (np.array(v) for v in camera(t))
        ahead = (aim - eye) / np.linalg.norm(aim - eye)
        right = np.cross(ahead, (0, 1, 0))
        right /= np.linalg.norm(right)
        up = np.cross(right, ahead)
        for x in (-1.02, 1.02):
            for y in np.linspace(-1, 1, 9):
                ray = ahead + right * x * HALF * W / H + up * y * HALF
                far = min((v for v in ((-2.9 - eye[2]) / ray[2], -eye[1] / ray[1]) if v > 0), default=0)
                for at in (eye, eye + ray * far):
                    low, high = min(low, at[0] + 0.22 * at[1]), max(high, at[0] + 0.22 * at[1])
    return low - 0.1, high + 0.1


class Scene:
    def __init__(self, gl):
        self.reach = {start: reach(start) for start, _, _ in WIPES}
        self.gl = gl
        self.word, self.sewn = gl.load("word"), gl.load("sewn")
        self.wide, self.tall, *cells = np.load(gl.baked / "layout.npy").tolist()
        self.cells = list(zip(cells[::2], cells[1::2]))
        self.calm, self.flip = gl.Program(SHOT, ("word", "sewn")), gl.Program("#define FLIPS\n" + SHOT, ("word", "sewn"))
        self.smooth, self.gentle, self.finish = gl_lib.Smooth(gl, W, H), gl_lib.Smooth(gl, W, H), gl_lib.Finish(gl, W, H)
        self.merge, self.both = gl.Program(MERGE, ("sharp", "calm", "tint")), gl.Target(W, H, form="RGBA32F")

    def values(self, t):
        start, old, new = next((w for w in reversed(WIPES) if t >= w[0]), (0, ICE, ICE))
        front, seam = -90.0, 0.0
        if start:
            p = (t - start) / PASS
            low, high = self.reach[start]
            front, seam = (low + (high - low) * 0.5 * (p + ease(p, 0, 1)), 1.0) if p < 1 else (90.0, 0.0)
        eye, aim = camera(t)
        letters, hops = [], []
        for i, (x, half) in enumerate(self.cells):
            q = (t - FLIP - 7 * i) / 26
            turn = 2 * math.pi * ease(q, 0, 1)
            letters.append((x, half, turn, CHOICE[i] if turn > math.pi * 0.5 else FELT))
            hops.append(0.42 * math.sin(math.pi * min(1, max(0, q))) ** 1.2 + (0.05 * math.sin(math.pi * min(1, max(0, (q - 1) / 0.45))) if q > 1 else 0))
        aperture = 0.030 if t < 90 else 0.018
        return [(*eye, HALF), (*aim, aperture), (self.wide, self.tall, math.dist(eye, (aim[0], 0.52, 0.12)), 1.0), (front, new, old, seam),
                (1.0, 0.0 if new == NEON else 1000.0), (), (), *letters, tuple(hops[:4]), tuple(hops[4:])]

    def draw(self, f):
        run = self.flip if f >= FLIP - 1 else self.calm

        def shoot(kind):
            return lambda target, i: run(target, [(i, f, kind, f / FPS), *self.values(f + 0.5 * ((i * 0.618034) % 1 - 0.5))], word=self.word, sewn=self.sewn)

        glassy = f < 172 or f > FLIP
        light = self.gl.mean(W, H, 84 if glassy else SAMPLES, shoot(0), "light")
        guide = self.gl.mean(W, H, GUIDES, shoot(1), "guide")
        tint = self.gl.mean(W, H, GUIDES, shoot(2), "tint")
        clean = self.smooth(light, guide, tint, rounds=4, light=0.30, facing=0.30, depth=0.05, specks=1.5)
        crisp = self.gentle(light, guide, tint, rounds=2, light=0.10, facing=0.12, depth=0.05, specks=1.2)
        clean = self.merge(self.both, sharp=crisp, calm=clean, tint=tint)
        return self.finish(clean, f, exposure=1.0, bloom=0.09, vignette=0.18, grain=0.008, tone=False, contrast=0.12)
