"""14 A space that exists only as a formula. Its walls open and close like lungs. Loops."""

import math

from gl_lib import BLUR  # noqa: F401
import gl_lib

W, H, FPS, FRAMES = 1920, 1080, 60, 720
SAMPLES = 28

SHOT = r"""
/* P[0]: time 0..1, breath, sample, frame   P[1]: eye z, roll, aperture, focus */
float B;
const float S = 1.55;  /* the wall repeats every TAU / S */

float net(vec3 q) { return dot(sin(q), cos(q.yzx)); }
float cross_(vec3 q) { return dot(cos(q), sin(q.zxy)) + 0.35 * sin(q.x * 2.0 + q.z); }
float ribs(vec3 q) { return 0.5 + 0.5 * cos(cross_(q) * 19.0); }

float map(vec3 p) {
  float r = length(p.xy);
  vec3 q = p * S;
  float g = net(q) / S;
  float wall = abs(g) - mix(0.17, 0.075, B);                         /* thinner as it fills */
  float k = ribs(q);
  wall -= 0.022 * pow(k, 6.0);                                       /* carved ribs */
  wall += 0.012 * net(q * 6.0);
  wall -= 0.0035 * net(q * 24.0);
  float hall = mix(0.92, 1.62, B) + 0.16 * sin(atan(p.y, p.x) * 6.0 + p.z * S) - r;
  return smax(wall, hall, 0.30) * 0.58;
}
vec3 normal(vec3 p) { vec2 e = vec2(0.0012, -0.0012); return normalize(e.xyy * map(p + e.xyy) + e.yyx * map(p + e.yyx) + e.yxy * map(p + e.yxy) + e.xxx * map(p + e.xxx)); }

void main() {
  sow(gl_FragCoord.xy, P[0].w, P[0].z);
  B = P[0].y;
  vec3 ro, rd;
  float z = P[1].x;
  camera(gl_FragCoord.xy, vec3(0.0, 0.0, z), vec3(0.0, 0.0, z + 1.0), P[1].y, vec3(0.86, P[1].z, P[1].w), ro, rd);
  vec3 sun = vec3(0.0, 0.0, z + 9.5);
  vec3 cold = mix(hexc(0x0B3A5C), hexc(0x267388), B), warm = mix(hexc(0xFFB070), hexc(0xFFE2B0), B), haze = mix(hexc(0x0B2E4C), hexc(0x4F8098), B);

  float d = 0.02 + 0.05 * rnd(), glow = 0.0;
  bool hit = false;
  vec3 p = ro;
  for (int i = 0; i < 150; i++) {
    p = ro + rd * d;
    float h = map(p);
    float s = length(p - sun);
    float step_ = max(h, 0.004);
    glow += step_ * 0.55 / (0.35 + s * s);
    if (h < 0.0007 * d + 0.0003) { hit = true; break; }
    d += min(step_, 0.5);
    if (d > 26.0) break;
  }
  vec3 x = vec3(0.0);
  if (hit) {
    vec3 n = normal(p), l = sun - p;
    float ld = length(l); l /= ld;
    float ao = 1.0;
    for (int i = 1; i <= 5; i++) { float k = 0.045 * float(i * i) * 0.55; ao -= max(0.0, k - map(p + n * k) / 0.58) * 0.9 / (1.0 + 2.0 * float(i)); }
    ao = clamp(ao, 0.0, 1.0);
    /* Light through the wall: how soon does it end behind here? */
    float through = 0.0;
    for (int i = 1; i <= 4; i++) { float k = 0.055 * float(i); through += clamp(0.5 + 0.5 * map(p + (l * 0.75 - n * 0.55) * k) / (0.58 * k), 0.0, 1.0) * 0.25; }
    /* Soft shadow towards the core. */
    float sh = 1.0, sd = 0.03 + 0.02 * rnd();
    for (int i = 0; i < 26; i++) { float h = map(p + n * 0.01 + l * sd); sh = min(sh, 9.0 * h / sd + 0.25); sd += clamp(h, 0.03, 0.4); if (sh < 0.01 || sd > ld) break; }
    sh = clamp(sh, 0.0, 1.0);
    float fall = 30.0 / (1.0 + ld * ld * 0.42);
    vec3 q = p * S, e = vec3(0.004, 0.0, 0.0);
    float line = cross_(q) * 19.0 / TAU;
    vec3 g = vec3(cross_(q + e.xyy), cross_(q + e.yxy), cross_(q + e.yyx)) * 19.0 / TAU;
    g = (g - line) / 0.004 * S; g -= n * dot(n, g);
    float k = 1.0 - smoothstep(0.55, 1.0, abs(fract(line + 0.5) - 0.5) / (length(g) * 0.0085 + 1e-4));  /* even width everywhere */
    k *= smoothstep(0.6, 2.2, length(g));
    vec3 v = -rd;
    float c = max(dot(n, v), 0.0), film_ = 1.7 * (1.0 - c) + 0.35 * net(p * 2.0);
    vec3 pearl = 0.5 + 0.5 * cos(TAU * (film_ + vec3(0.0, 0.33, 0.62)));
    vec3 bone = mix(vec3(0.88, 0.86, 0.85), pearl, 0.20);
    float dif = max(dot(n, l), 0.0) * sh;
    float rim = pow(1.0 - max(dot(n, v), 0.0), 4.0);
    vec3 hv = normalize(l + v);
    float spec = pow(max(dot(n, hv), 0.0), 60.0) * sh;
    x = bone * warm * dif * fall;
    x += vec3(1.0, 0.66, 0.44) * warm * through * fall * 0.26 * mix(0.8, 1.2, B);
    x += bone * cold * ao * ao * (0.95 + 0.75 * n.y);
    x += bone * haze * ao * 0.35 * max(0.0, dot(n, v));
    x += warm * (spec * 0.7 + rim * 0.10 * ao) * fall;
    x += pearl * cold * pow(1.0 - c, 2.0) * ao * 0.9;
    x = mix(x, mix(hexc(0xFFB648), hexc(0xFFE0A0), B) * (0.85 + 0.6 * fall * (dif + spec)), 0.9 * k);
    x *= mix(0.45, 1.0, ao);
  }
  float fog = 1.0 - exp(-max(0.0, d - 1.2) * 0.075);
  x = mix(x, haze * 0.40, fog);
  x += warm * glow * mix(0.8, 1.05, B);
  col = vec4(min(x, vec3(24.0)), 1.0);
}
"""


def breath(t):
    """Lungs: 5.4 s in, a short rest, the rest out. t in seconds of a 12 s round."""
    t %= 12.0
    smooth = lambda p: p * p * p * (p * (p * 6 - 15) + 10)  # noqa: E731
    if t < 5.4:
        return smooth(t / 5.4)
    if t < 6.0:
        return 1.0
    return 1.0 - smooth(min(1.0, (t - 6.0) / 5.6))


class Scene:
    def __init__(self, gl):
        self.gl, self.shot, self.finish = gl, gl.Program(SHOT), gl_lib.Finish(gl, W, H)

    def draw(self, f):
        period = math.tau / 1.55

        def shoot(target, i):
            t = (f + 0.5 * ((i * 0.618034) % 1)) / FPS
            u = t / 12
            z = period * (u - 0.10 * math.sin(math.tau * u + 0.6))
            self.shot(target, [(u, breath(t), i, f), (z, 0.22 * math.sin(math.tau * u), 0.012, 2.2)])

        light = self.gl.mean(W, H, SAMPLES, shoot)
        b = breath(f / FPS)
        return self.finish(light, f, exposure=1.12 - 0.12 * b, bloom=0.10 + 0.05 * b, vignette=0.7, grain=0.018, contrast=0.35 + 0.25 * b)
