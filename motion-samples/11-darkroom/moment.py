"""The moment in the photograph: a whale crosses a sea of clouds, and somebody on a hill waves."""

MOMENT = r"""
/* P[0]: exposure number, seconds */
#define T P[0].y
const vec3 SUN = normalize(vec3(-0.78, 0.30, -0.36));
const float S = 10.5;
const vec3 HOME = vec3(-0.6, 3.35, -7.5);

vec3 local(vec3 p) {  /* 0 at the tip of the jaw, 1 at the root of the tail */
  p -= HOME + vec3(-0.35 * T, 0.10 * sin(T * 0.9), 0.0);
  p.xz = rot(0.42) * p.xz; p.xy = rot(-0.13) * p.xy;
  p = p / S + vec3(0.5, 0.0, 0.0);
  float s = clamp(p.x, 0.0, 1.15);
  p.y -= 0.050 * sin(PI * min(s, 1.0)) - 0.022 + s * s * 0.075 * sin(T * 1.5 - 3.2 * s + 0.9);
  return p;
}
float girth(float s) { return 0.118 * pow(max(sin(PI * pow(clamp(s, 0.0, 0.995), 0.60)), 0.0), 0.86) + 0.010 * smoothstep(0.7, 1.0, s); }
float paddle(vec3 q, float len, float chord, float thick) {  /* a flat fin along +z */
  float f = clamp(q.z / len, 0.0, 1.0);
  q.x -= 0.10 * len * f * f * 3.0;
  float c = chord * sqrt(max(1.0 - pow(f * 0.985, 2.6), 0.0004)) * (0.80 + 0.45 * f * (1.0 - f) * 2.0) * (1.0 + (q.x < 0.0 ? 0.07 * cos(f * 40.0) : 0.0));
  float d = length(vec2(q.x * thick / c, q.y)) - thick * (1.0 - 0.75 * f);
  return max(d, max(q.z - len * 0.965, -q.z - 0.02)) * 0.9;
}
float whale(vec3 w) {
  vec3 p = local(w);
  float s = p.x, r = girth(s);
  float low = step(p.y, 0.0);
  vec2 e = p.yz / vec2(mix(0.84 + 0.10 * smoothstep(0.1, 0.4, s), 1.06, low), 0.94);
  float d = length(vec3(e, max(max(-s, s - 1.0), 0.0) * 0.8)) - r;
  /* pleats under the throat, the line of the mouth, knobs on the head */
  float a = atan(p.z, -p.y);
  float throat = smoothstep(0.58, 0.40, s) * smoothstep(0.015, 0.07, s) * smoothstep(1.25, 0.95, abs(a));
  d += throat * 0.0016 * (0.5 + 0.5 * cos(a * 34.0));
  float mouth = abs(p.y + 0.012 - 0.16 * s * s + 0.02 * smoothstep(0.16, 0.24, s));
  d += 0.0035 * exp(-mouth * mouth * 9e4) * smoothstep(0.24, 0.19, s);
  if (s < 0.24) { vec3 k = floor(p * 46.0), g = fract(p * 46.0) - 0.5 - 0.3 * (hash3(k) - 0.5); d -= step(0.62, hash1(k + 3.0)) * 0.0032 * smoothstep(0.36, 0.0, length(g)) * (1.0 - throat); }
  /* small fin on the back */
  vec3 h = p - vec3(0.665, girth(0.66) * 0.93, 0.0);
  h.x -= 0.5 * h.y;
  d = smin(d, (length(vec3(h.x * 0.30, h.y * 0.55, h.z)) - 0.0105) * 0.9, 0.022);
  /* tail */
  vec3 q = p - vec3(0.985, 0.0, 0.0);
  q.xy = rot(-0.42 * cos(T * 1.5 - 2.6)) * q.xy;
  float u = clamp(abs(q.z) / 0.185, 0.0, 1.0);
  float front = -0.030 + 0.150 * pow(u, 1.35), back = 0.052 + 0.068 * u + 0.030 * sin(PI * sqrt(u)) - 0.030 * exp(-u * 16.0);
  float flat_ = max(max(front - q.x, q.x - back) * 0.72, (abs(q.z) - 0.185));
  d = smin(d, max(flat_, abs(q.y) - 0.0085 * (1.0 - 0.80 * u)) * 0.85, 0.020 * (1.0 - u) + 0.0015);
  /* long arms */
  for (int i = 0; i < 2; i++) {
    float side = i == 0 ? 1.0 : -1.0;
    vec3 f = p - vec3(0.285, -0.050, side * 0.075);
    f.z *= side;
    f.yz = rot(1.02 + 0.20 * sin(T * 1.1 + 0.6)) * f.yz;
    f.xz = rot(-0.50) * f.xz;
    d = smin(d, paddle(f, 0.30, 0.040, 0.0125), 0.022 * smoothstep(0.25, 0.05, f.z) + 0.0015);
  }
  return d * S * 0.72;
}
vec3 skin(vec3 w, vec3 n) {
  vec3 p = local(w);
  float a = atan(abs(p.z), -p.y), belly = smoothstep(1.30, 0.75, a + 0.5 * (fbm(p * 22.0, 4) - 0.5)) * smoothstep(0.74, 0.50, p.x);
  float arm = smoothstep(0.10, 0.15, length(p.yz)) * smoothstep(0.7, 0.55, p.x);
  float white = max(belly, arm * smoothstep(0.42, 0.62, fbm(p * 14.0 + 4.0, 4) + 0.10));
  float scar = smoothstep(0.66, 0.72, fbm(p * vec3(60.0, 170.0, 170.0), 3)) * 0.4 + smoothstep(0.80, 0.86, noise(p * 90.0)) * smoothstep(0.35, 0.05, p.x) * 0.8;
  float pleat = throatline(p);
  float eye = length((p - vec3(0.165, 0.012, 0.0)).xy) ; vec3 c = mix(vec3(0.026, 0.033, 0.046) * (0.6 + 0.8 * fbm(p * 30.0, 4)), vec3(0.62, 0.62, 0.60), clamp(white * 0.85 + scar * 0.35, 0.0, 1.0));
  c *= 1.0 - 0.9 * smoothstep(0.0062, 0.0046, eye); c += 0.25 * smoothstep(0.0016, 0.0008, length(p.xy - vec2(0.1636, 0.0140)));
  return c * (1.0 - 0.60 * pleat);
}

float ground(vec2 p) {
  float h = -1.02 + 0.36 * smoothstep(-2.5, 4.5, p.x + 0.4 * p.y) - 0.10 * max(0.0, -p.y - 1.0) * max(0.0, -p.y - 1.0);
  return h + 0.26 * (fbm(vec3(p * 0.7, 2.0), 3) - 0.5) + 0.030 * noise(vec3(p.x * 55.0 + 6.0 * sin(p.y * 3.0), p.y * 16.0, 1.0)) + 0.022 * noise(vec3(p.x * 130.0, p.y * 40.0, 4.0));
}
const vec2 STAND = vec2(2.35, -0.35);
float someone(vec3 p) {
  p -= vec3(STAND.x, ground(STAND) - 0.02, STAND.y);
  p /= 0.50;
  float wind = 0.03 * sin(T * 5.0 + p.y * 8.0);
  float d = capsule(p, vec3(0.05, 0.0, 0.0), vec3(0.035, 0.34, 0.0), 0.038);
  d = min(d, capsule(p, vec3(-0.06, 0.0, 0.03), vec3(-0.035, 0.34, 0.0), 0.038));
  vec3 q = p - vec3(wind * smoothstep(0.7, 0.3, p.y), 0.0, 0.0);
  float coat = max(abs(q.y - 0.53) - 0.22, length(q.xz * vec2(1.0, 1.35)) - mix(0.150, 0.085, smoothstep(0.32, 0.76, q.y)));
  d = smin(d, coat * 0.8, 0.03);
  d = smin(d, capsule(p, vec3(0.0, 0.76, 0.0), vec3(-0.012, 0.82, 0.0), 0.030), 0.02);
  d = min(d, length((p - vec3(-0.022, 0.885, 0.0)) * vec3(1.0, 0.88, 1.0)) - 0.062);
  d = smin(d, capsule(p, vec3(0.09, 0.71, 0.0), vec3(0.135, 0.47, 0.03), 0.028), 0.02);
  float wave = 0.35 * sin(T * 4.2);
  vec3 elbow = vec3(-0.19, 0.86, -0.02), hand = elbow + vec3(-0.20 * sin(0.35 + wave), 0.20 * cos(0.35 + wave), 0.0);
  d = smin(d, capsule(p, vec3(-0.08, 0.71, 0.0), elbow, 0.027), 0.02);
  d = smin(d, capsule(p, elbow, hand, 0.021), 0.01);
  vec3 k = p - vec3(0.05, 0.775, 0.05); k.y -= 0.02 * sin(k.x * 22.0 - T * 9.0) * smoothstep(0.0, 0.2, k.x);
  d = min(d, box3(k - vec3(0.11, 0.0, 0.0), vec3(0.13, 0.026, 0.006), 0.005) * 0.8);
  return d * 0.50 * 0.85;
}

float cloud(vec3 p, int n) {
  float far = length(p.xz) * 0.02;
  float top = -1.9 + 0.5 * far;
  float base = (top - p.y) * 0.42;
  if (base < -1.25) {  /* thin veils higher up */
    float v = smoothstep(2.6, 0.0, abs(p.y - 1.7 - 0.10 * p.x)) ;
    if (v <= 0.0) return 0.0;
    float x = fbm(p * vec3(0.30, 0.75, 0.42) + vec3(T * 0.10 + 3.0, 1.0, 0.0), n);
    return v * max(0.0, x - 0.615) * 0.42;
  }
  float x = fbm(p * vec3(0.30, 0.44, 0.30) + vec3(T * 0.05, 0.0, 0.0), n);
  return clamp(base + (x - 0.5) * 4.6, 0.0, 1.0) * 1.5;
}
vec3 sky(vec3 d) {
  float h = max(d.y, 0.0), s = max(dot(d, SUN), 0.0);
  vec3 c = mix(vec3(1.15, 0.58, 0.31), vec3(0.36, 0.42, 0.60), smoothstep(0.0, 0.24, h));
  c = mix(c, vec3(0.045, 0.10, 0.26), smoothstep(0.12, 0.75, h));
  c += vec3(1.1, 0.55, 0.22) * (0.55 * pow(s, 5.0) + 0.6 * pow(s, 40.0));
  vec2 q = d.xz / (d.y + 0.10);
  float w = fbm(vec3(q * vec2(0.7, 2.2) + vec2(T * 0.01, 3.0), 1.0), 6);
  c += vec3(1.0, 0.66, 0.50) * smoothstep(0.48, 0.80, w) * smoothstep(0.02, 0.18, d.y) * 0.42 * (0.4 + pow(s, 1.5));
  return c;
}
float solid(vec3 p, out int id) {
  float a = whale(p), b = (p.y - ground(p.xz)) * 0.5, c = someone(p);
  id = a < b ? (a < c ? 1 : 3) : (b < c ? 2 : 3);
  return min(a, min(b, c));
}
void main() {
  sow(gl_FragCoord.xy, floor(T * 24.0), P[0].x);
  vec3 ro, rd; camera(gl_FragCoord.xy, vec3(0.35, -0.18, 6.4), vec3(0.25, 1.75, -4.0), 0.0, vec3(0.47, 0.012, 11.0), ro, rd);
  float t = 0.5, end = 90.0; int id = 0, hit = 0;
  for (int i = 0; i < 170; i++) {
    vec3 p = ro + rd * t; float d = solid(p, id);
    if (d < 0.0009 * t) { hit = id; break; }
    t += d; if (t > 32.0) break;
  }
  vec3 light = vec3(0.0); float through = 1.0;
  vec3 back;
  const vec3 sun = vec3(5.6, 3.2, 1.6);
  if (hit > 0) {
    end = t;
    vec3 p = ro + rd * t, n; vec2 e = vec2(0.0012 * t, 0.0); int k;
    float d0 = solid(p, k);
    n = normalize(vec3(solid(p + e.xyy, k), solid(p + e.yxy, k), solid(p + e.yyx, k)) - d0);
    float sh = 1.0, s = 0.06;
    for (int i = 0; i < 30; i++) { float d = solid(p + n * 0.02 + SUN * s, k); sh = min(sh, 14.0 * d / s); s += clamp(d, 0.03, 0.5); if (sh < 0.01 || s > 9.0) break; }
    sh = clamp(sh, 0.0, 1.0);
    float ao = clamp(solid(p + n * 0.35, k) / 0.25, 0.25, 1.0);
    vec3 a = hit == 1 ? skin(p, n) : hit == 2 ? mix(vec3(0.010, 0.011, 0.008), vec3(0.042, 0.031, 0.014), fbm(p * vec3(60.0, 30.0, 22.0), 3)) * (0.5 + 0.9 * fbm(p * 1.3, 3)) : vec3(0.030, 0.028, 0.034);
    vec3 up = mix(vec3(0.85, 0.52, 0.42), vec3(0.42, 0.50, 0.72), 0.5 + 0.5 * n.y);
    back = a * (sun * max(dot(n, SUN), 0.0) * sh + up * ao * 0.95);
    float f = pow(1.0 - max(dot(-rd, n), 0.0), 5.0);
    vec3 r = reflect(rd, n);
    if (hit == 1) back += (0.03 + 0.55 * f) * sky(normalize(vec3(r.x, abs(r.y), r.z))) * ao * 0.7 + sun * 0.10 * pow(max(dot(r, SUN), 0.0), 26.0) * sh;
    else back += a * 9.0 * f * sun * max(0.0, dot(rd, SUN) + 0.4) * 0.3;
  } else back = sky(normalize(vec3(rd.x, max(rd.y, 0.0), rd.z)));
  /* the clouds in between */
  float s = 0.6 + rnd() * 0.35, g = dot(rd, SUN);
  float phase = 0.55 + 0.9 * pow(max(g, 0.0), 6.0) + 0.25 * (1.0 - g) * 0.5;
  for (int i = 0; i < 90; i++) {
    float step_ = 0.09 + 0.035 * s;
    vec3 p = ro + rd * s;
    if (s > end || through < 0.02 || p.y > 7.0) break;
    float d = cloud(p, s < 25.0 ? 6 : 5);
    if (d > 0.003) {
      float o = 0.0, q = 0.25;
      for (int j = 0; j < 4; j++) { o += cloud(p + SUN * q, 4) * q; q *= 1.75; }
      float lit = 0.75 * exp(-o * 1.5) + 0.25 * exp(-o * 0.35);
      float h = clamp((p.y + 3.2) / 3.0, 0.0, 1.0);
      vec3 c = sun * lit * phase * 0.62 + mix(vec3(0.20, 0.17, 0.26), vec3(0.42, 0.46, 0.62), h) * 0.85;
      float haze = 1.0 - exp(-s * 0.016);
      c = mix(c, vec3(1.0, 0.66, 0.50), haze * 0.75);
      float a = 1.0 - exp(-d * step_ * 2.1);
      light += through * a * c; through *= 1.0 - a;
    }
    s += step_;
  }
  if (hit > 0) back = mix(back, vec3(0.92, 0.64, 0.54), 1.0 - exp(-max(0.0, end - 6.0) * 0.010));
  col = vec4(light + through * back, 1.0);
}
""".replace("vec3 skin(", r"""float throatline(vec3 p) {
  float a = atan(p.z, -p.y);
  return smoothstep(0.58, 0.40, p.x) * smoothstep(0.02, 0.07, p.x) * smoothstep(1.25, 0.95, abs(a)) * smoothstep(0.1, 0.9, 0.5 + 0.5 * cos(a * 34.0)) * step(length(p.yz), 0.135);
}
vec3 skin(""")
