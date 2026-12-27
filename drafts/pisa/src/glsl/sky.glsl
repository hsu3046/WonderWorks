// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
varying vec3 way;
uniform sampler2D skyMap;
void main(){
  vec3 d=normalize(way);
  // Rotate the HDR panorama as the real sun moves. Keep its solar disc
  // and highlights aligned with the two cached shadow cameras.
  float spin=.838-asin(sun.y);
  vec3 axis=normalize(vec3(-sun.z,0.,sun.x));
  vec3 direction=d*cos(spin)+cross(axis,d)*sin(spin)+axis*dot(axis,d)*(1.-cos(spin));
  float a=atan(direction.z,direction.x)-atan(sun.z,sun.x);
  // Kloofendal's solar disc is 59.47% across the plate at elevation 48°.
  float y=max(0.,d.y);
  vec2 uv=vec2(.5947+a/6.283185,.5+asin(clamp(direction.y,.0,1.))/3.141593);
  vec3 hdr=texture2D(skyMap,uv).rgb;
  vec3 base=air(d);
  float brightness=dot(hdr,vec3(.27,.59,.14));
  vec3 plate=pow(max(vec3(0.),hdr*vec3(1.03,1.4,1.58)),vec3(.4545));
  plate=min(plate,vec3(.87))+min(vec3(.13),.46*max(vec3(0.),plate-.87));
  float cloud=smoothstep(.04,.43,brightness)*smoothstep(.02,.33,hdr.r/max(.1,hdr.b)-.27);
  vec3 colour=mix(base,plate,.55*smoothstep(.008,.14,y));
  colour=mix(colour,vec3(1.,.984,.95),min(.61,cloud*.674)*smoothstep(.015,.21,y));
  vec2 wind=d.xz/(y+.08);
  float gauze=fbm(wind*vec2(1.75,6.)+.36*fbm(wind)+clockTime*.002);
  colour=mix(colour,vec3(1.,.989,.955),smoothstep(.47,.93,gauze)*.14*smoothstep(.02,.35,y));
  float r=length(d-sun);
  vec3 dawn=mix(horizon,zenith,1.-exp(-y*3.56));
  vec3 pink=mix(vec3(1.,.73,.51),vec3(.949,.877,.813),smoothstep(.0,.64,y));
  float clear=smoothstep(.012,.23,direction.y);
  dawn=mix(dawn,pink,cloud*.59*clear);
  dawn+=sunColor*(.45*exp(-r*2.2)+.41*exp(-r*11.));
  colour=mix(colour,dawn,amber*.945);
  colour+=sunColor*(.087*exp(-r*6.)+.28*exp(-r*35.)+1.-smoothstep(.008,.01,r));
  // The profile below comes from the actual fields and ridges in hills.ts.
  colour=mix(horizon,colour,smoothstep(-.013,.102,d.y));
  vec2 edge=gl_FragCoord.xy/pixels-.5;
  gl_FragColor=vec4(colour*(1.-.12*dot(edge,edge))+dither()*.004,1.);
}
