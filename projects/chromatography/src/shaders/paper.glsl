// SPDX-License-Identifier: GPL-3.0-only
in vec2 vUv;
out vec4 sheet;
uniform vec2 uSize;

// One deterministic, non-repeating sheet per stock. All positions are in
// paper units, so a zoom, replay or change of layout cannot move the grain.
uniform vec4 uGrain; // seed, relative fibre length, lay angle, formation variation
float hash(vec2 p) {
    vec3 p3=fract(p.xyx*vec3(.1031,.1030,.0973));
    p3+=dot(p3,p3.yzx+33.33);
    return fract((p3.x+p3.y)*p3.z);
}
float noise(vec2 p) {
    vec2 q=floor(p),f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(hash(q),hash(q+vec2(1,0)),f.x),mix(hash(q+vec2(0,1)),hash(q+1.0),f.x),f.y);
}
void main(){
    float ca=cos(uGrain.z),sa=sin(uGrain.z);
    vec2 p=mat2(ca,sa,-sa,ca)*(vUv*uSize)+uGrain.x*vec2(3.74,-5.96);
    float scale=1./uGrain.y;
    float variation=uGrain.w;
    mat2 turn=mat2(.8284,-.5601,.5601,.8284);
    vec2 clump=vec2(noise(p*.012),noise(turn*p*.017+52.))-.5;
    vec2 w=p+16.*variation*clump;
    vec2 crimp=vec2(noise(w*.067+21.),noise(turn*w*.089))-.5;
    w+=3.6*variation*crimp;
    // Local bends, broken ends and patches of differing fibre orientation.
    // Avoid a fixed horizontal warp/weft or four equally weighted lines.
    vec2 a=turn*w,b=turn*turn*a,c=turn*turn*b,d=turn*turn*c;
    float along=noise(a*vec2(.093*scale,1.03))-.5;
    float across=noise(b*vec2(.165*scale,1.34)+36.)-.5;
    float shortFibre=noise(c*vec2(.26*scale,1.18)+8.)-.5;
    float longFibre=noise(d*vec2(.064*scale,1.31)-117.)-.5;
    float direction=noise(turn*w*.037+8.);
    float fibre=mix(.76*along+.31*shortFibre,.29*along+.68*shortFibre,direction)
               +mix(.62*across,.66*longFibre,clump.x+.5);
    float tooth=.45*noise(a*.105)+.27*noise(c*.204)+.18*noise(b*.43)+.10*noise(w*.86);
    float cloud=.34*noise(c*.023)+.26*noise(a*.047)+.24*tooth+.16*noise(p*.0093+22.);
    float axis=.40*(along-across)+.26*(longFibre-shortFibre)+.35*(direction-.5)+.18*crimp.y;
    // Compact, even surfaces have less variation in the gaps that the
    // liquid can enter. A rough surface preserves the patchier fibre bundles.
    float relief=mix(1.,variation,.6);
    sheet=clamp(vec4(.5+(.79*fibre+.11*crimp.x)*relief,.5+(tooth-.5)*relief,
                     .5+(cloud-.5)*variation,.5+axis*cos(2.*uGrain.z)+.24*sin(2.*uGrain.z)*(along+longFibre)),0.,1.);
}
