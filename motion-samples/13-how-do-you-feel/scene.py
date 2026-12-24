"""13 Ink in water, computed. Words and faces are poured in as color; pressure and momentum do the rest."""

import math

import numpy as np

import gl_lib

W, H, FPS, FRAMES = 1080, 1920, 60, 600
STEPS = True
SW, SH = 540, 960          # velocity
SUB = 2                    # steps per frame
SOLVE = 44                 # pressure rounds
DT = 1 / FPS / SUB

FLOW = r"""
/* Carry velocity along itself, then stir. uv units: heights per second. P[0]: dt, time, decay, swirl   P[1..12]: pushes x, y, dx, dy (radius in P[13]) */
void main() {
  vec2 a = vec2(RES.x / RES.y, 1.0);
  vec2 back = uv - P[0].x * texture(vel, uv).xy / a;
  vec2 v = texture(vel, back).xy;
  /* sharpen lost detail */
  vec2 fwd = back + P[0].x * texture(vel, back).xy / a;
  v += 0.5 * (texture(vel, uv).xy - texture(vel, fwd).xy);
  vec2 e = 1.0 / RES;
  vec2 q = (floor(back * RES - 0.5) + 0.5) * e;  /* never beyond what surrounds it */
  vec2 n0 = texture(vel, q).xy, n1 = texture(vel, q + vec2(e.x, 0)).xy, n2 = texture(vel, q + vec2(0, e.y)).xy, n3 = texture(vel, q + e).xy;
  v = clamp(v, min(min(n0, n1), min(n2, n3)), max(max(n0, n1), max(n2, n3)));
  float c = texture(curl, uv).x;
  vec2 g = vec2(abs(texture(curl, uv + vec2(e.x, 0)).x) - abs(texture(curl, uv - vec2(e.x, 0)).x), abs(texture(curl, uv + vec2(0, e.y)).x) - abs(texture(curl, uv - vec2(0, e.y)).x));
  g = g / (length(g) + 1e-4);
  v += P[0].x * P[0].w * vec2(g.y, -g.x) * c * e.y;
  vec2 p = uv * a;
  for (int i = 1; i <= 12; i++) {
    vec2 d = p - P[i].xy;
    v += P[0].x * P[i].zw * exp(-dot(d, d) / (P[13].x * P[13].x));
  }
  /* color drives motion where a picture is being pulled apart */
  vec4 ink = texture(dye, uv);
  float n = noise(vec3(uv * a * 5.0, P[0].y * 0.35)), m = noise(vec3(uv * a * 5.0 + 31.0, P[0].y * 0.35));
  v += P[0].x * P[13].y * (vec2(n, m) - 0.5) * smoothstep(0.02, 0.25, ink.a);
  v.y += P[0].x * P[13].z * ink.a;
  v *= P[0].z;
  vec2 edge = smoothstep(vec2(0.0), vec2(0.03), uv) * smoothstep(vec2(0.0), vec2(0.03), 1.0 - uv);
  col = vec4(v * edge.x * edge.y, 0.0, 1.0);
}"""

CURL = r"""
void main() { vec2 e = 1.0 / RES; col = vec4((texture(vel, uv + vec2(e.x, 0)).y - texture(vel, uv - vec2(e.x, 0)).y - texture(vel, uv + vec2(0, e.y)).x + texture(vel, uv - vec2(0, e.y)).x) * 0.5 * RES.y); }"""
SPREAD = r"""
void main() { vec2 e = 1.0 / RES; col = vec4((texture(vel, uv + vec2(e.x, 0)).x - texture(vel, uv - vec2(e.x, 0)).x + texture(vel, uv + vec2(0, e.y)).y - texture(vel, uv - vec2(0, e.y)).y) * 0.5); }"""
PRESS = r"""
void main() { vec2 e = 1.0 / RES; col = vec4((texture(p, uv + vec2(e.x, 0)).x + texture(p, uv - vec2(e.x, 0)).x + texture(p, uv + vec2(0, e.y)).x + texture(p, uv - vec2(0, e.y)).x - texture(div, uv).x) * 0.25); }"""
FREE = r"""
void main() { vec2 e = 1.0 / RES; col = vec4(texture(vel, uv).xy - 0.5 * vec2(texture(p, uv + vec2(e.x, 0)).x - texture(p, uv - vec2(e.x, 0)).x, texture(p, uv + vec2(0, e.y)).x - texture(p, uv - vec2(0, e.y)).x), 0.0, 1.0); }"""

INK = r"""
/* Carry color, sharply. rgb is color times amount, a the amount. P[0]: dt, fade, pull to picture, clear   P[1]: tint a   P[2]: tint b   P[3]: which picture, wipe, time, radius kept clean */
vec4 sharp(vec2 q) {  /* bicubic, five taps */
  vec2 s = q * RES, c = floor(s - 0.5) + 0.5, f = s - c;
  vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f)), w1 = 1.0 + f * f * (-2.5 + 1.5 * f), w2 = f * (0.5 + f * (2.0 - 1.5 * f)), w3 = f * f * (-0.5 + 0.5 * f);
  vec2 w = w1 + w2, m = (c + w2 / w) / RES, a = (c - 1.0) / RES, b = (c + 2.0) / RES;
  vec4 r = texture(dye, vec2(m.x, a.y)) * w.x * w0.y + texture(dye, vec2(a.x, m.y)) * w0.x * w.y + texture(dye, m) * w.x * w.y + texture(dye, vec2(b.x, m.y)) * w3.x * w.y + texture(dye, vec2(m.x, b.y)) * w.x * w3.y;
  return max(r / (w.x * w0.y + w0.x * w.y + w.x * w.y + w3.x * w.y + w.x * w3.y), 0.0);
}
vec2 flow(vec2 q) {  /* without the finest ripple of the grid */
  vec2 e = 0.75 / vec2(textureSize(vel, 0));
  return 0.25 * (texture(vel, q + e).xy + texture(vel, q - e).xy + texture(vel, q + vec2(e.x, -e.y)).xy + texture(vel, q + vec2(-e.x, e.y)).xy);
}
void main() {
  vec2 a = vec2(RES.x / RES.y, 1.0);
  vec2 mid = uv - 0.5 * P[0].x * flow(uv) / a;
  vec4 c = sharp(uv - P[0].x * flow(mid) / a) * P[0].y;
  float ink = texture(mask, uv).r;
  if (P[0].z > 0.0) {
    float n = fbm(vec3(uv * a * 3.4, P[3].x * 7.0), 4);
    float show = smoothstep(P[3].y, P[3].y - 0.10, n * 0.75 + 0.25 * uv.y + 0.0);
    float t = clamp(0.5 + 0.5 * sin(uv.x * 5.0 + uv.y * 4.0 + P[3].x * 2.0 + 3.0 * n), 0.0, 1.0);
    vec3 tint = mix(P[1].rgb, P[2].rgb, smoothstep(0.25, 0.75, t));
    c = mix(c, vec4(tint, 1.0) * ink, P[0].z * show * mix(P[0].w * smoothstep(P[3].w + 0.09, P[3].w, length((uv - 0.5) * a * vec2(1.0, P[2].w))), 1.0, smoothstep(0.0, 0.5, ink)));
  }
  for (int i = 4; i < 10; i++) {  /* drops: x, y, radius, amount; colors follow in P[10..15] */
    vec2 d = uv * a - P[i].xy;
    float g = P[i].w * smoothstep(1.0, 0.75, length(d) / max(P[i].z, 1e-4));
    c = mix(c, vec4(P[i + 6].rgb, 1.0), g);
  }
  col = c;
}"""

SHOW = r"""
/* Color in milk, lit from above left so that it has a body. P[0]: paper rgb, light   P[1]: other paper, wipe */
void main() {
  vec4 c = texture(dye, uv);
  vec2 e = 2.0 / RES;
  float hx = texture(dye, uv + vec2(e.x, 0)).a - texture(dye, uv - vec2(e.x, 0)).a, hy = texture(dye, uv + vec2(0, e.y)).a - texture(dye, uv - vec2(0, e.y)).a;
  vec3 n = normalize(vec3(-hx, -hy, 0.55));
  vec3 l = normalize(vec3(-0.5, 0.75, 0.75)), h = normalize(l + vec3(0, 0, 1));
  float a = clamp(c.a, 0.0, 1.0);
  vec3 tint = c.rgb / max(c.a, 1e-3);
  vec3 paper = P[0].rgb * (1.0 + 0.10 * (uv.y - 0.5));
  vec2 s = vec2(-0.010, 0.012);
  float shade = 0.0;
  for (int i = 0; i < 12; i++) { float q = TAU * float(i) / 12.0; shade += texture(dye, uv + s + vec2(cos(q) * RES.y / RES.x, sin(q)) * 0.011).a / 12.0; }
  paper *= 1.0 - 0.26 * clamp(shade, 0.0, 1.0) * vec3(1.0, 0.92, 0.80);
  float cover = smoothstep(0.10, 0.62, a);
  vec3 body = tint * (0.92 + 0.40 * (dot(n, l) - 0.63) * 1.6);
  body = mix(body, body * body * 1.05, 0.25 * (1.0 - smoothstep(0.35, 0.7, tint.g)));
  vec3 x = mix(paper, body, cover);
  x += vec3(1.0, 0.98, 0.95) * pow(max(dot(n, h), 0.0), 90.0) * smoothstep(0.03, 0.18, length(vec2(hx, hy))) * 0.5 * cover;
  col = vec4(x, 1.0);
}"""


def lin(h):
    return [((h >> s & 255) / 255) ** 2.2 for s in (16, 8, 0)]


NAVY, PINK, SUN, AMBER, SEA, CORAL, VIOLET, SKY = map(lin, (0x1B1464, 0xFF5D8F, 0xFFD62B, 0xFFC61E, 0x00B3A6, 0xFF3B2B, 0x7B2FF7, 0x2F7CFF))
PAPER = lin(0xFFF6E9)

# What is poured in: picture, first frame, last held frame, tints, how it is torn away (turbulence, lift, vortex)
PICTURES = [
    ("ask", 0, 96, NAVY, VIOLET),
    ("happy", 176, 236, SUN, AMBER),
    ("sad", 290, 338, SKY, SEA),
    ("mad", 388, 426, CORAL, PINK),
    ("last", 486, 640, NAVY, VIOLET),
]


class Scene:
    def __init__(self, gl):
        P = gl.Program
        self.gl = gl
        self.flow, self.curl_, self.spread = P(FLOW, ("vel", "curl", "dye")), P(CURL, ("vel",)), P(SPREAD, ("vel",))
        self.press, self.free = P(PRESS, ("p", "div")), P(FREE, ("vel", "p"))
        self.ink, self.show = P(INK, ("dye", "vel", "mask")), P(SHOW, ("dye",))
        self.vel, self.p = gl.Pair(SW, SH, form="RGBA32F"), gl.Pair(SW, SH, form="RGBA32F")
        self.curl, self.div = gl.Target(SW, SH, form="RGBA32F"), gl.Target(SW, SH, form="RGBA32F")
        self.dye = gl.Pair(W, H)
        self.out = gl.Target(W, H)
        self.masks = {name: gl.load(name) for name, *_ in PICTURES}
        self.finish = gl_lib.Finish(gl, W, H)
        clear = P("void main(){ col = vec4(0.0); }")
        for t in (self.vel.now, self.vel.next, self.p.now, self.p.next, self.dye.now, self.dye.next):
            clear(t)

    def forces(self, t):
        """Hands in the water: a few that wander always, strong ones when a picture is torn."""
        push = []
        rest = next((max(0.0, 1 - (t - a) / 40) for _, a, b, _, _ in PICTURES if a <= t <= b), 1.0)
        for i in range(6):
            a = t / 60 * (0.8 + 0.13 * i) + i * 2.1
            x, y = 0.281 + 0.21 * math.sin(a * 1.3 + i), 0.5 + 0.38 * math.sin(a + 1.7 * i)
            push.append((x, y, 0.45 * rest * math.cos(a * 2.1 + i), 0.45 * rest * math.sin(a * 1.7 + 2 * i)))
        burst = 0.0
        for k, (_, start, end, _, _) in enumerate(PICTURES[:-1]):
            q = (t - end) / 62
            if 0 < q < 1:
                burst = max(burst, math.sin(math.pi * q ** 0.55))
                turn = 1 if k % 2 else -1
                for i in range(6):
                    a = math.tau * i / 6 + turn * q * 2.2 + k
                    r = 0.10 + 0.17 * q
                    force = 5.2 * math.sin(math.pi * q ** 0.6)
                    push.append((0.281 + r * math.cos(a) * 1.1, 0.5 + r * math.sin(a) * 1.5, force * (-math.sin(a) * turn + 0.5 * math.cos(a)), force * (math.cos(a) * turn + 0.5 * math.sin(a))))
        while len(push) < 12:
            push.append((0, 0, 0, 0))
        return push[:12], burst

    def step(self, t):
        push, burst = self.forces(t)
        calm = 0.0
        name, start, end, one, two = PICTURES[0]
        pull, wipe = 0.0, 0.0
        for item in PICTURES:
            if item[1] <= t <= item[2]:
                name, start, end, one, two = item
                wipe = min(1.3, (t - start + (16 if start == 0 else 0)) / 40 * 1.3)
                pull = 0.10 + 0.25 * min(1.0, (t - start) / 40)
                calm = min(1.0, (t - start) / 50)
        self.curl_(self.curl, vel=self.vel)
        self.flow(self.vel.next, [(DT, t / 60, 0.9992 - 0.016 * calm, 2.2), *push, (0.085, 2.6 * burst, 0.05)], vel=self.vel, curl=self.curl, dye=self.dye)
        self.vel.swap()
        self.spread(self.div, vel=self.vel)
        for _ in range(SOLVE):
            self.press(self.p.next, p=self.p, div=self.div)
            self.p.swap()
        self.free(self.vel.next, vel=self.vel, p=self.p)
        self.vel.swap()
        drops, colors = [(0, 0, 0, 0)] * 6, [(0, 0, 0)] * 6
        self.ink(self.dye.next, [(DT, 0.9996, pull, 0.8), (*one,), (*two, 1.08 if name == 'last' else 0.7 if name == 'ask' else 1.0), (PICTURES.index((name, start, end, one, two)), wipe, t, 0.262 if name in ('ask', 'last') else 0.235), *drops, *colors],
                 dye=self.dye, vel=self.vel, mask=self.masks[name])
        self.dye.swap()

    def draw(self, f):
        for k in range(SUB):
            self.step(f + k / SUB)
        self.gl.settle(self.p.now)
        self.show(self.out, [(*PAPER,)], dye=self.dye)
        return self.finish(self.out, f, exposure=1.0, bloom=0.02, vignette=0.10, grain=0.010, tone=False)
