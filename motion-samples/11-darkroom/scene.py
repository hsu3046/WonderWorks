"""11 A darkroom, traced: a sheet of paper in a tray remembers something that has not happened yet."""

import math
import sys
from pathlib import Path

import gl_lib

sys.path.insert(0, str(Path(__file__).parent))
from moment import MOMENT  # noqa: E402

W, H, FPS, FRAMES = 1920, 1080, 24, 240
TRAY, OVER, HANG = 0, 62, 150      # first frames of the three shots
ALIVE = 184                        # the picture starts to move
PHOTO = (2304, 1494)
SAMPLES, GUIDES = 96, 12

ROOM = r"""
/* P[0]: exposure, frame, what to draw (0 light, 1 facing and depth, 2 color), seconds   P[1]: eye, half height of view   P[2]: aim, aperture
   P[3]: focus, how far developed, glow of the picture, color in it   P[4]: sheet, turn   P[5]: tongs, turn   P[6]: strength of the waves, sway */
#define TIME P[0].w
const vec2 INNER = vec2(1.78, 1.28), PRINT = vec2(1.36, 0.91), PICTURE = vec2(1.28, 0.83);
const float LEVEL = 0.34;

float plate2(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }

/* water: many small waves; height, slope and curvature */
void water(vec2 p, out vec2 g, out vec3 bend) {
  g = vec2(0.0); bend = vec3(0.0);
  for (int i = 0; i < 11; i++) {
    float a = 2.39996 * float(i) + 0.4, k = 2.1 * pow(1.29, float(i));
    vec2 d = vec2(cos(a), sin(a));
    float amp = P[6].x * 0.040 / k / (1.0 + 0.10 * float(i)), x = dot(p, d) * k - TIME * 2.1 * sqrt(k * 1.5) + float(i * i);
    x += 0.7 * sin(dot(p, vec2(-d.y, d.x)) * k * 0.45 + float(i));
    g += d * k * amp * cos(x); bend -= k * k * amp * sin(x) * vec3(d.x * d.x, d.y * d.y, d.x * d.y);
  }
}

vec3 sheet(vec3 p) {  /* into the space of the paper: x, y on the picture, z off it */
#ifdef HANGING
  p -= vec3(0.0, 0.93, 0.0);
  p.yz = rot(P[6].y) * p.yz;
  p.y += 0.93;
  return vec3(p.x, p.y, p.z - 0.05 * (p.x * p.x / 1.8 - 0.5) * smoothstep(1.1, -1.0, p.y) - 0.012 * sin(p.x * 3.0 + 1.0));
#else
  p -= P[4].xyz; p.xz = rot(P[4].w) * p.xz;
  return vec3(p.x, -p.z, p.y - 0.035 * p.x * p.x + 0.030 * p.z * p.z - 0.010 * sin(p.x * 2.6 + 0.7) * p.z);
#endif
}

float tongs(vec3 p) {
  p -= P[5].xyz; p.xz = rot(P[5].w) * p.xz;
  p.xy = rot(-0.50) * p.xy;
  float d = 1e3;
  for (int i = 0; i < 2; i++) {
    float s = i == 0 ? 1.0 : -1.0;
    vec3 q = p; q.y -= s * (0.014 + 0.085 * smoothstep(0.0, 2.8, q.x));
    d = min(d, box3(q - vec3(1.95, 0.0, 0.0), vec3(1.95, 0.010, 0.085 - 0.02 * smoothstep(0.7, 0.0, q.x)), 0.008));
  }
  return d;
}
float rubber(vec3 p) {
  p -= P[5].xyz; p.xz = rot(P[5].w) * p.xz;
  p.xy = rot(-0.50) * p.xy;
  p.y = abs(p.y) - 0.030;
  return box3(p - vec3(0.13, 0.0, 0.0), vec3(0.17, 0.022, 0.088), 0.020);
}

float bottle(vec3 p, float r, float h) {
  float l = length(p.xz);
  float neck = r * 0.36, y = p.y / h;
  float w = mix(r, neck, smoothstep(0.66, 0.82, y));
  float d = max(l - w, max(-p.y, p.y - h)) * 0.75;
  return min(d, max(l - neck * 1.25, max(h * 0.93 - p.y, p.y - h * 1.09)));
}

#define TABLE 1
#define ENAMEL 2
#define PAPER 3
#define STEEL 4
#define RUBBER 5
#define GLASS 6
#define LABEL 7
#define WALL 8
#define LAMP 9
#define WOOD 10
#define CORD 11
#define CLOCK 12
#define OTHER 13
#define DROP 14
void near_(inout vec2 a, float d, int id) { if (d < a.x) a = vec2(d, float(id)); }

#ifdef HANGING
const vec3 LAMP_AT = vec3(-3.1, 2.3, 3.6), FILL_AT = vec3(3.9, 1.0, 3.2);
vec2 map(vec3 p) {
  vec2 a = vec2(1e3, 0.0);
  near_(a, p.z + 5.2, WALL);
  near_(a, p.y + 3.2, TABLE);
  vec3 q = sheet(p);
  near_(a, box3(q, vec3(PRINT, 0.006), 0.004) * 0.9, PAPER);
  near_(a, length(vec2(p.y - 1.03 + 0.012 * p.x * p.x * 0.3, p.z)) - 0.010, CORD);
  for (int i = 0; i < 2; i++) {
    vec3 c = p - vec3(i == 0 ? -0.94 : 0.90, 1.02, 0.0); c.xy = rot(i == 0 ? 0.05 : -0.08) * c.xy;
    float legs = min(box3(c - vec3(0.0, 0.02, 0.030 + 0.05 * max(c.y, 0.0)), vec3(0.042, 0.21, 0.020), 0.008), box3(c - vec3(0.0, 0.02, -0.030 - 0.05 * max(c.y, 0.0)), vec3(0.042, 0.21, 0.020), 0.008));
    near_(a, legs, WOOD);
    near_(a, max(length(vec2(length(c.yz * vec2(1.0, 0.8)) - 0.048, 0.0)) - 0.009, abs(c.x) - 0.030), STEEL);
  }
  /* other sheets, further down the room */
  for (int i = 0; i < 4; i++) {
    float f = float(i);
    vec3 c = p - vec3(-4.4 + 2.75 * f, 0.55 - 0.25 * mod(f, 2.0), -2.6 - 0.35 * mod(f * 1.7, 2.0)); c.xz = rot(0.25 * sin(f * 2.3)) * c.xz;
    near_(a, box3(c, vec3(1.02, 0.74, 0.008), 0.004), OTHER);
  }
  near_(a, length(vec2(p.y - 1.42, p.z + 2.75)) - 0.012, CORD);
  near_(a, box3(p - vec3(-2.35, 2.05, -5.0), vec3(0.48, 0.36, 0.22), 0.10), LAMP);
  /* drops that gather at the lower edge and let go */
  for (int i = 0; i < 3; i++) {
    float t = fract(TIME * 0.62 + 0.37 * float(i)), x = i == 0 ? -0.62 : i == 1 ? 0.18 : 0.97;
    float fall = max(0.0, t - 0.45);
    vec3 c = p - vec3(x, -0.925 - 26.0 * fall * fall, 0.03 + 0.04 * (x * x / 1.8 - 0.5));
    near_(a, (length(c * vec3(1.0, 0.75, 1.0)) - 0.021 * smoothstep(0.0, 0.42, t)) * 0.8, DROP);
  }
  return a;
}
#else
const vec3 LAMP_AT = vec3(-2.7, 3.3, -4.9), FILL_AT = vec3(4.6, 3.8, 2.6);
vec2 map(vec3 p) {
  vec2 a = vec2(1e3, 0.0);
  near_(a, p.y, TABLE);
  near_(a, p.z + 5.6, WALL);
  float y = p.y, e = plate2(p.xz, INNER + 0.10 * y, 0.26);
  float shell = max(abs(e) - 0.028, max(-y, y - 0.60));
  shell = min(shell, max(e, abs(y - 0.05) - 0.03 - 0.008 * smoothstep(0.3, 0.7, 0.5 + 0.5 * cos(p.x * 16.0))) * 0.8);
  shell = min(shell, length(vec2(max(abs(e - 0.055) - 0.050, 0.0), y - 0.60)) - 0.026);
  near_(a, shell, ENAMEL);
  vec3 q = sheet(p);
  near_(a, box3(q, vec3(PRINT, 0.006), 0.004) * 0.85, PAPER);
  near_(a, tongs(p), STEEL);
  near_(a, rubber(p), RUBBER);
  if (p.z < -1.6) {
    near_(a, bottle(p - vec3(-1.05, 0.0, -3.4), 0.42, 1.55), GLASS);
    near_(a, bottle(p - vec3(-0.05, 0.0, -3.9), 0.36, 1.30), GLASS);
    near_(a, bottle(p - vec3(3.05, 0.0, -3.3), 0.46, 1.75), GLASS);
    vec3 c = p - vec3(1.45, 0.78, -3.3);
    near_(a, box3(c, vec3(0.78, 0.78, 0.22), 0.06), CLOCK);
    vec3 l = p - vec3(-2.7, 3.3, -5.4);
    near_(a, box3(l, vec3(0.62, 0.46, 0.26), 0.12), LAMP);
  }
  return a;
}
#endif

vec3 facing(vec3 p, float e) {
  vec2 h = vec2(e, 0.0); float d = map(p).x;
  return normalize(vec3(map(p + h.xyy).x, map(p + h.yxy).x, map(p + h.yyx).x) - d);
}
bool march(vec3 ro, vec3 rd, float far, out float t, out int id) {
  t = 0.004;
  for (int i = 0; i < 110; i++) {
    vec2 m = map(ro + rd * t);
    if (m.x < 0.0006 + 0.0003 * t) { id = int(m.y + 0.5); return true; }
    t += m.x;
    if (t > far) break;
  }
  return false;
}
vec3 picture(vec2 q, out vec3 shine) {
  vec2 b = abs(q) - PICTURE;
  float inside = smoothstep(0.004, -0.004, max(b.x, b.y));
  vec3 c = texture(photo, q / PICTURE * 0.5 + 0.5).rgb;
  float g = dot(c, vec3(0.30, 0.58, 0.12));
  g = mix(g, smoothstep(0.02, 0.92, g), 0.65);
  vec3 silver = pow(vec3(g), vec3(1.0, 1.02, 1.06)) * 0.90 + 0.012;
  float dev = P[3].y;
  if (dev < 1.0) {  /* the dark parts come first, and not evenly */
    float patchy = 0.16 * (fbm(vec3(q * 1.7, 3.0), 4) - 0.5) * (1.0 - dev);
    float u = clamp(dev + patchy, 0.0, 1.0);
    silver = mix(vec3(0.90), pow(silver, vec3(pow(u, 1.6))), smoothstep(0.0, 0.10, u));
  }
  c = mix(silver, c, P[3].w); shine = c * inside * P[3].z;
  return mix(vec3(0.90), c, inside);
}
void main() {
  sow(gl_FragCoord.xy, P[0].y, P[0].x + 100.0 * P[0].z);
  vec3 ro, rd, x = vec3(0.0), w = vec3(1.0);
  camera(gl_FragCoord.xy, P[1].xyz, P[2].xyz, 0.0, vec3(P[1].w, P[2].w, P[3].x), ro, rd);
  vec2 ripple = vec2(0.0);
  bool under = false, mirror = true, first = true;
  float room = 1.0 - 0.94 * P[3].z;
  const vec3 RED = vec3(1.0, 0.070, 0.022), AMBER = vec3(1.0, 0.24, 0.05);
  for (int b = 0; b < 7; b++) {
    float t; int id = 0;
    bool hit = march(ro, rd, 16.0, t, id);
#ifndef HANGING
    if (!under && rd.y < 0.0) {
      float tl = (LEVEL - ro.y) / rd.y; vec2 at = (ro + rd * tl).xz;
      if (tl > 0.0 && (!hit || tl < t) && plate2(at, INNER + 0.10 * LEVEL, 0.26) < -0.02) {
        vec2 g; vec3 bend; water(at, g, bend); ripple = g;
        /* the water climbs a little where it touches the tray and the tongs */
        float edge = plate2(at, INNER + 0.10 * LEVEL, 0.26) + 0.02;
        vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
        n = normalize(n - 0.6 * exp(edge * 45.0) * vec3(at.x > 0.0 ? 1.0 : -1.0, 0.0, 0.0) * step(abs(at.y), abs(at.x) - 0.5));
        float c = max(dot(-rd, n), 0.0), f = 0.02 + 0.98 * pow(1.0 - c, 5.0), pick = first ? clamp(f, 0.30, 0.85) : f;
        if (P[0].z < 0.5 && rnd() < pick) { w *= f / pick; rd = reflect(rd, n); if (rd.y < 0.0) rd.y = -rd.y; ro = vec3(at.x, LEVEL + 0.003, at.y); mirror = true; if (first) first = false; continue; }
        w *= (1.0 - f) / (1.0 - pick);
        rd = refract(rd, n, 1.0 / 1.33); ro = vec3(at.x, LEVEL, at.y); under = true; continue;
      }
    }
#endif
    if (!hit) { if (P[0].z > 0.5) { col = P[0].z < 1.5 ? vec4(0.0, 0.0, 0.0, 60.0) : vec4(1.0); return; }
#ifndef HANGING
      if (mirror && !first && rd.y > 0.0) {  /* a lamp under the ceiling, seen only in the water */
        vec2 c = (ro + rd * (7.0 - ro.y) / rd.y).xz - vec2(-2.7, -5.4);
        x += w * RED * 46.0 * smoothstep(0.12, 0.0, plate2(c, vec2(1.0, 0.55), 0.2));
        c = (ro + rd * (7.0 - ro.y) / rd.y).xz - vec2(3.6, -4.2);
        x += w * AMBER * 16.0 * smoothstep(0.12, 0.0, plate2(c, vec2(0.35, 1.1), 0.2));
      }
#endif
      break; }
    vec3 p = ro + rd * t;
    vec3 n = facing(p, 0.0015);
    if (dot(n, rd) > 0.0) n = -n;
    vec3 a = vec3(0.05), glow = vec3(0.0); float f0 = 0.04, rough = 0.3; vec3 metal = vec3(0.0);
    if (id == TABLE) { a = vec3(0.045) * (0.6 + 0.8 * fbm(p * vec3(3.0, 1.0, 9.0), 3)); rough = 0.18 + 0.25 * smoothstep(0.42, 0.60, fbm(vec3(p.xz * 1.3, 1.0), 4)); }
    else if (id == ENAMEL) { a = vec3(0.62); rough = 0.12; }
    else if (id == PAPER) { a = picture(sheet(p).xy, glow); rough = 0.16; f0 = under ? 0.0 : 0.04; }
    else if (id == STEEL) { metal = vec3(0.72, 0.70, 0.67); rough = 0.24; }
    else if (id == RUBBER) { a = vec3(0.10, 0.04, 0.03); rough = 0.45; }
    else if (id == GLASS) { a = vec3(0.030, 0.012, 0.006); rough = 0.06; f0 = 0.05; float l = p.y; if (l > 0.30 && l < 0.85) { a = vec3(0.55, 0.52, 0.44); rough = 0.5; } }
    else if (id == WALL) { a = vec3(0.16) * (0.8 + 0.4 * fbm(p * 1.5, 4)); rough = 0.6; vec3 l = p - vec3(LAMP_AT.x, LAMP_AT.y, p.z);
#ifdef HANGING
      l = p - vec3(-2.35, 2.05, p.z);
#endif
      glow = RED * 0.13 * exp(-0.55 * dot(l, l)); }
    else if (id == LAMP) { glow = n.z > 0.5 ? RED * 4.2 : vec3(0.0); a = vec3(0.02); }
    else if (id == WOOD) { a = vec3(0.46, 0.30, 0.17) * (0.75 + 0.5 * noise(p * vec3(60.0, 5.0, 60.0))); rough = 0.5; }
    else if (id == CORD) { a = vec3(0.35); rough = 0.6; }
    else if (id == OTHER) { a = vec3(0.72) * mix(1.0, 0.25, smoothstep(0.45, 0.62, fbm(vec3(p.xy * 1.4, floor(p.x * 0.36 + 9.0)), 4))); rough = 0.2; }
    else if (id == DROP) { metal = vec3(0.35); rough = 0.05; }
    else if (id == CLOCK) {
      a = vec3(0.05); rough = 0.3;
#ifndef HANGING
      vec2 c = (p - vec3(1.45, 0.78, -3.3)).xy; float r = length(c), g = atan(c.x, c.y);
      if (n.z > 0.5) {
        float marks = smoothstep(0.050, 0.030, abs(r - 0.60)) * smoothstep(0.16, 0.10, abs(fract(g / TAU * 12.0 + 0.5) - 0.5));
        float hand = (floor(TIME) + smoothstep(0.0, 0.10, fract(TIME)) - 9.0) / 60.0 * TAU; vec2 h = vec2(sin(hand), cos(hand));
        float d1 = length(c - h * clamp(dot(c, h), 0.0, 0.50)) - 0.018; vec2 h2 = vec2(sin(0.9), cos(0.9));
        float d2 = length(c - h2 * clamp(dot(c, h2), 0.0, 0.33)) - 0.026;
        glow = vec3(0.35, 1.0, 0.45) * 0.55 * max(marks, smoothstep(0.008, 0.0, min(d1, d2)));
      }
#endif
    }
    if (P[0].z > 0.5) {
      col = P[0].z < 1.5 ? vec4(n + vec3(ripple.x, 0.0, ripple.y) * 5.0, id == PAPER ? length(P[1].xyz) : t) : vec4(id == PAPER ? a : id == OTHER ? a : metal + a + 0.02, 1.0);
      return;
    }
    if (first && id == PAPER) x += w * glow; else x += w * glow * (id == LAMP ? (mirror ? room : 0.0) : room);
    first = false;
    if (id == LAMP) break;
    if (metal.x > 0.0) {
      vec3 h = facet(n, rough, rnd2()); w *= fresnel(metal, max(dot(-rd, h), 0.0)); rd = reflect(rd, h); if (dot(rd, n) <= 0.0) break; ro = p + n * 0.003; mirror = true; under = under && rd.y < 0.0; 
      /* what the steel sees of the two lamps out of the picture */
      for (int k = 0; k < 2; k++) { vec3 l = (k == 0 ? LAMP_AT : FILL_AT) - ro; float d = length(l); x += w * room * (k == 0 ? RED * 7.0 : AMBER * 2.6) * smoothstep(0.55 / d, 0.30 / d, acos(clamp(dot(l / d, rd), -1.0, 1.0))); }
      continue;
    }
    float f = f0 > 0.0 ? fresnel(vec3(f0), max(dot(-rd, n), 0.0)).x : 0.0, pick = f0 > 0.0 ? clamp(f, 0.22, 0.8) : 0.0;
    if (rnd() < pick) {
      vec3 h = facet(n, rough, rnd2()); w *= f / pick; rd = reflect(rd, h); if (dot(rd, n) <= 0.0) break; ro = p + n * 0.003; mirror = true;
#ifdef HANGING
      for (int k = 0; k < 2; k++) { vec3 l = (k == 0 ? LAMP_AT : FILL_AT) - ro; float d = length(l); x += w * room * (k == 0 ? RED * 7.0 : AMBER * 2.6) * smoothstep(0.55 / d, 0.30 / d, acos(clamp(dot(l / d, rd), -1.0, 1.0))); }
#endif
      continue;
    }
    w *= a * (1.0 - f) / (1.0 - pick);
    /* the lamps */
    for (int k = 0; k < 2; k++) {
      if (k == 1 && b > 1) break;
      vec3 at = (k == 0 ? LAMP_AT : FILL_AT) + 0.34 * (rnd4().xyz - 0.5) * 2.0 * vec3(1.0, 0.8, 0.3), l = at - p; float d = length(l); l /= d;
      float c = dot(n, l);
      if (c <= 0.0) continue;
      float t2; int id2; vec3 o = p + n * 0.004;
      bool dark = march(o, l, d - 0.75, t2, id2);
      if (dark && id2 != LAMP && t2 < d - 0.8) continue;
      float caustic = 1.0;
      if (under) { vec2 g; vec3 bend; vec2 s = p.xz + l.xz / l.y * (LEVEL - p.y) * 0.75; water(s, g, bend); bend *= 1.25 * (LEVEL - p.y + 0.10); caustic = clamp(0.92 / max(abs((1.0 + bend.x) * (1.0 + bend.y) - bend.z * bend.z), 0.05), 0.35, 4.5); }
      x += w * room * (k == 0 ? RED * 30.0 : AMBER * 7.0) * c / (d * d) * caustic;
    }
    x += w * room * vec3(0.030, 0.004, 0.0025);
    rd = around(n, rnd2()); ro = p + n * 0.004; mirror = false; if (under && rd.y > 0.0) under = false;
    float keep = clamp(max(w.x, max(w.y, w.z)) * 1.4, 0.15, 1.0);
    if (b > 1) { if (rnd() > keep) break; w /= keep; }
  }
  col = vec4(min(x, vec3(7.0)), 1.0);
}
"""


def ease(t, a, b):
    p = min(1.0, max(0.0, (t - a) / (b - a)))
    return p * p * p * (p * (p * 6 - 15) + 10)


def mix(a, b, p):
    return a + (b - a) * p


class Scene:
    def __init__(self, gl):
        self.gl = gl
        self.moment = gl.Program(MOMENT, ())
        self.trays, self.hang = gl.Program(ROOM, ("photo",)), gl.Program("#define HANGING\n" + ROOM, ("photo",))
        self.develop, self.photo, self.shown = gl_lib.Finish(gl, *PHOTO), None, None
        self.smooth, self.finish = gl_lib.Smooth(gl, W, H), gl_lib.Finish(gl, W, H)
        self.line = gl.Program("void main() { vec3 c = texture(src, uv).rgb; col = vec4(pow(c, vec3(2.2)), 1.0); }", ("src",))
        self.film = gl.Target(*PHOTO, form="RGBA16F")

    def expose(self, f):
        """The photograph itself, in linear light."""
        t = 0.8 + max(0, f - ALIVE) / FPS
        if self.shown != t:
            x = self.gl.mean(*PHOTO, 14, lambda target, i: self.moment(target, [(i, t)]), "photo")
            x = self.develop(x, f, exposure=0.74, bloom=0.08, vignette=0.15, grain=0.0, saturation=1.22, contrast=0.12)
            self.line(self.film, src=x)
            self.photo, self.shown = self.film, t
        return self.photo

    def draw(self, f):
        t = f / FPS
        photo = self.expose(f)
        room, glow, color, dev, waves, sway = self.trays, 0.0, 0.0, 0.0, 1.0, 0.0
        sheet, tongs = (0, 0.17, 0, 0), (9.0, 9.0, 9.0, 0)
        if f < OVER:
            p = f / OVER
            eye, aim, view = (mix(1.35, 0.85, p), mix(1.72, 1.62, p), mix(3.70, 3.45, p)), (mix(-0.10, -0.02, p), mix(0.42, 0.46, p), -0.60), 0.31
            focus, lens = 3.35, 0.050
            down = ease(f, 6, 44)
            sheet = (mix(0.30, 0.02, down), mix(0.40, 0.17, down), mix(0.10, 0.0, down), mix(-0.16, -0.05, down))
            tongs = (sheet[0] + 1.18, sheet[1] + 0.075 + 0.30 * ease(f, 40, 60), sheet[2] + 0.52, mix(-0.55, -0.50, p))
            waves = 0.55 + 1.0 * math.exp(-((f - 26) / 20) ** 2)
        elif f < HANG:
            u = f - OVER
            p = u / (HANG - OVER)
            eye, aim, view = (mix(0.42, 0.10, p), mix(4.55, 3.95, p), mix(2.65, 2.05, p)), (0.0, 0.17, mix(0.10, 0.04, p)), 0.30
            focus, lens = math.dist(eye, (0, 0.2, 0.1)), 0.040
            rock = 0.05 * math.sin(t * 2.2) * (1 - 0.5 * p)
            sheet = (0.02 + rock, 0.17, 0.4 * rock, -0.05 + 0.10 * rock)
            tongs = (sheet[0] + mix(1.22, 1.9, ease(u, 6, 30)), 0.25 + 0.5 * ease(u, 2, 26), 0.55, -0.50)
            dev = min(1.0, max(0.0, (u - 8) / 70))
            waves = mix(0.95, 0.40, ease(u, 0, 60))
        else:
            u = f - HANG
            room = self.hang
            p = ease(u, 4, 78)
            eye, aim, view = (mix(-1.35, 0.0, p), mix(-0.22, -0.165, p), mix(5.2, 2.17, p)), (mix(0.10, 0.0, p), mix(0.10, -0.165, p), 0.0), 0.30
            focus, lens = math.dist(eye, (0, 0, 0)), mix(0.060, 0.010, p)
            dev, glow, color = 1.0, ease(u, 26, 66), ease(u, 40, 74)
            sway = 0.035 * math.sin(t * 2.4) * (1 - p)

        def shoot(kind):
            return lambda target, i: room(target, [(i, f, kind, t), (*eye, view), (*aim, lens), (focus, dev, glow, color), sheet, tongs, (waves, sway)], photo=photo)

        n = SAMPLES if glow < 0.98 else 24
        light = self.gl.mean(W, H, n, shoot(0), "light")
        guide = self.gl.mean(W, H, GUIDES, shoot(1), "guide")
        tint = self.gl.mean(W, H, GUIDES, shoot(2), "tint")
        clean = self.smooth(light, guide, tint, rounds=4, light=0.28, facing=0.35, depth=0.08, specks=1.2)
        return self.finish(clean, f, exposure=mix(1.15, 1.0, glow), bloom=mix(0.07, 0.04, glow), vignette=mix(0.60, 0.25, glow), grain=0.022, saturation=mix(1.22, 1.05, color),
                           contrast=mix(0.22, 0.05, glow), tone=1.0 - glow)
