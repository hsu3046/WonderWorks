// SPDX-License-Identifier: GPL-3.0-only
uniform vec3 uFlow,uAcross;
uniform float uDuration;
in vec2 pieces;
out vec2 vParam;
out vec3 vPoint;
out vec2 vBand;
void main() {
  float age = uv.y;
  float w = uv.x*pieces.y+pieces.x;
  float clock = age*uDuration-uTime;
  vec3 p = position;
  vec2 err = textureLod(tNoise,vec2(w*3.,clock*5.)/256.,0.).rg-.5;
  float strength = (.054+.53*max(age,0.)*max(age,0.))+.58*smoothstep(.73,1.,age);
  // Air entering the sheet breaks up the thin edges first. Advect the
  // displacement with each parcel so the lip itself stays anchored.
  vec2 jitter=textureLod(tNoise,vec2(w*11.,clock*17.)/256.,0.).ba-.5;
  float spread=smoothstep(.06,.94,age);
  #ifdef VEIL
    err+=jitter*.29;
    p+=uAcross*(.056+.13*spread)*jitter.x*smoothstep(.02,.37,age);
  #else
    err+=jitter*.18;
  #endif
  p += (err.x*uFlow+err.y*uAcross*.86)*strength;
  p.y += strength*.34*err.y;
  vPoint = p;
  vParam = uv;
  vBand = vec2(w,clock);
  gl_Position = projectionMatrix*viewMatrix*vec4(p,1.);
}
