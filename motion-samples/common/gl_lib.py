"""GLSL shared by every shader: chance, noise, folding, lenses and the last touch on a picture."""

LIB = r"""
#define PI 3.14159265359
#define TAU 6.28318530718

uvec4 seed_;
uvec4 pcg_(uvec4 v) {
  v = v * 1664525u + 1013904223u;
  v.x += v.y * v.w; v.y += v.z * v.x; v.z += v.x * v.y; v.w += v.y * v.z;
  v ^= v >> 16u;
  v.x += v.y * v.w; v.y += v.z * v.x; v.z += v.x * v.y; v.w += v.y * v.z;
  return v;
}
void sow(vec2 pixel, float frame, float sampl) { seed_ = uvec4(uint(pixel.x), uint(pixel.y), uint(frame), uint(sampl)); }
vec4 rnd4() { seed_ = pcg_(seed_); return vec4(seed_) * (1.0 / 4294967296.0); }
vec2 rnd2() { return rnd4().xy; }
float rnd() { return rnd4().x; }

float hash1(vec3 p) { uvec4 q = pcg_(uvec4(uint(int(p.x) + 32768), uint(int(p.y) + 32768), uint(int(p.z) + 32768), 7u)); return float(q.x) * (1.0 / 4294967296.0); }
vec3 hash3(vec3 p) { uvec4 q = pcg_(uvec4(uint(int(p.x) + 32768), uint(int(p.y) + 32768), uint(int(p.z) + 32768), 7u)); return vec3(q.xyz) * (1.0 / 4294967296.0); }

float noise(vec3 x) {
  vec3 i = floor(x), f = x - i;
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(mix(hash1(i), hash1(i + vec3(1, 0, 0)), f.x), mix(hash1(i + vec3(0, 1, 0)), hash1(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(hash1(i + vec3(0, 0, 1)), hash1(i + vec3(1, 0, 1)), f.x), mix(hash1(i + vec3(0, 1, 1)), hash1(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float fbm(vec3 p, int n) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < n; i++) { s += a * noise(p); p = p * 2.03 + vec3(17.1, 5.3, 9.7); a *= 0.5; }
  return s;
}

mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }
float smax(float a, float b, float k) { return -smin(-a, -b, k); }
float box3(vec3 p, vec3 b, float r) { vec3 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r; }
float capsule(vec3 p, vec3 a, vec3 b, float r) { vec3 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0)) - r; }
/* A flat shape d2 made thick, with rounded edges. */
float extrude(float d2, float z, float h, float r) { vec2 w = vec2(d2 + r, abs(z) - h + r); return min(max(w.x, w.y), 0.0) + length(max(w, 0.0)) - r; }

vec3 around(vec3 n, vec2 u) {  /* cosine lobe about n */
  float r = sqrt(u.x), a = TAU * u.y;
  vec3 t = normalize(abs(n.x) > 0.7 ? cross(n, vec3(0, 1, 0)) : cross(n, vec3(1, 0, 0))), b = cross(n, t);
  return normalize(t * r * cos(a) + b * r * sin(a) + n * sqrt(max(0.0, 1.0 - u.x)));
}
vec3 facet(vec3 n, float rough, vec2 u) {  /* GGX microfacet about n */
  float a = rough * rough, c = sqrt((1.0 - u.x) / (1.0 + (a * a - 1.0) * u.x)), s = sqrt(max(0.0, 1.0 - c * c)), p = TAU * u.y;
  vec3 t = normalize(abs(n.x) > 0.7 ? cross(n, vec3(0, 1, 0)) : cross(n, vec3(1, 0, 0))), b = cross(n, t);
  return normalize(t * s * cos(p) + b * s * sin(p) + n * c);
}
vec3 fresnel(vec3 f0, float c) { return f0 + (1.0 - f0) * pow(clamp(1.0 - c, 0.0, 1.0), 5.0); }

/* Ray from a camera with a round lens. lens: half height of view at distance 1, aperture, focus distance */
void camera(vec2 pixel, vec3 eye, vec3 aim, float roll, vec3 lens, out vec3 ro, out vec3 rd) {
  vec3 f = normalize(aim - eye), r = normalize(cross(f, vec3(sin(roll), cos(roll), 0.0))), u = cross(r, f);
  vec2 j = rnd2(), s = (2.0 * (pixel + j - 0.5) - RES) / RES.y * lens.x;
  vec3 d = normalize(f + s.x * r + s.y * u);
  vec2 q = rnd2();
  float a = TAU * q.y, m = lens.y * sqrt(q.x);
  vec3 o = r * cos(a) * m + u * sin(a) * m;
  ro = eye + o;
  rd = normalize(d * (lens.z / dot(d, f)) - o);
}

vec3 hexc(int h) { vec3 c = vec3(float((h >> 16) & 255), float((h >> 8) & 255), float(h & 255)) / 255.0; return pow(c, vec3(2.2)); }
vec3 film(vec3 x) {  /* a soft shoulder that keeps hues */
  mat3 a = mat3(0.842, 0.0424, 0.0424, 0.0784, 0.8784, 0.0784, 0.0792, 0.0792, 0.8791);
  mat3 b = mat3(1.1968, -0.0529, -0.0529, -0.0980, 1.1519, -0.0980, -0.0990, -0.0990, 1.1511);
  x = clamp((log2(max(a * x, 1e-10)) + 12.47393) / 16.5, 0.0, 1.0);
  vec3 y = x * x, z = y * y;
  x = 15.5 * z * y - 40.14 * z * x + 31.96 * z - 6.868 * y * x + 0.4298 * y + 0.1191 * x - 0.00232;
  return clamp(b * x, 0.0, 1.0);
}
"""

BLUR = """
void main(){  /* P[0]: direction in texels, sigma */
  vec4 s = vec4(0.0); float w = 0.0;
  int n = int(ceil(P[0].z * 3.0));
  for (int i = -n; i <= n; i++) { float g = exp(-0.5 * float(i * i) / (P[0].z * P[0].z)); s += g * texture(src, uv + P[0].xy * float(i) / RES); w += g; }
  col = s / w;
}"""

COPY = "void main(){ col = max(texture(src, uv), 0.0); }"

FINISH = """
void main(){  /* P[0]: exposure, bloom, vignette, grain   P[1]: frame, saturation, contrast, tone map 0/1 */
  vec2 c = uv - 0.5;
  vec3 x = vec3(texture(src, 0.5 + c * (1.0 + P[2].x)).r, texture(src, uv).g, texture(src, 0.5 + c * (1.0 - P[2].x)).b);
  vec3 b = texture(b1, uv).rgb * 0.45 + texture(b2, uv).rgb * 0.33 + texture(b3, uv).rgb * 0.22;
  x = mix(x, b, P[0].y) * P[0].x;
  float r = dot(c * vec2(RES.x / RES.y, 1.0), c * vec2(RES.x / RES.y, 1.0));
  x *= mix(1.0, 1.0 / ((1.0 + r) * (1.0 + r)), P[0].z);
  x = P[1].w > 0.5 ? film(x) : clamp(x, 0.0, 1.0);
  x = pow(x, vec3(1.0 / 2.2) * (P[1].w > 0.5 ? 2.2 : 1.0));
  float l = dot(x, vec3(0.2126, 0.7152, 0.0722));
  x = mix(vec3(l), x, P[1].y);
  x = mix(x, x * x * (3.0 - 2.0 * x), P[1].z);
  sow(gl_FragCoord.xy, P[1].x, 77.0);
  vec4 n = rnd4();
  x += (n.x + n.y - 1.0) * P[0].w * (0.35 + 0.65 * sqrt(clamp(l, 0.0, 1.0)) * (1.0 - 0.5 * l)) + (n.z - 0.5) / 255.0;
  col = vec4(clamp(x, 0.0, 1.0), 1.0);
}"""


class Finish:
    """Bloom, tone, vignette and grain."""

    def __init__(self, gl, w, h):
        self.copy, self.blur, self.last = gl.Program(COPY, ("src",)), gl.Program(BLUR, ("src",)), gl.Program(FINISH, ("src", "b1", "b2", "b3"))
        self.levels = [(gl.Target(w // k, h // k), gl.Target(w // k, h // k)) for k in (4, 12, 36)]
        self.out = gl.Target(w, h)

    def __call__(self, src, f, exposure=1.0, bloom=0.08, vignette=0.6, grain=0.02, saturation=1.0, contrast=0.0, tone=True, fringe=0.0):
        last = src
        for a, b in self.levels:
            self.copy(a, src=last)
            self.blur(b, [(1, 0, 2.2)], src=a)
            self.blur(a, [(0, 1, 2.2)], src=b)
            last = a
        b = [level[0] for level in self.levels]
        return self.last(self.out, [(exposure, bloom, vignette, grain), (f, saturation, contrast, float(tone)), (fringe,)], src=src, b1=b[0], b2=b[1], b3=b[2])
