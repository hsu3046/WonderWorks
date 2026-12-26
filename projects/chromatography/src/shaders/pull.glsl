// SPDX-License-Identifier: GPL-3.0-only
// A short movement of a loaded tuft. A parcel can only enter from the
// inverse displacement. Both fragments evaluate exactly the same donor.
uniform sampler2D uWater,uSlow,uFast,uDry,uPores,uPaper;
uniform vec2 uGrid,uDrag;
uniform vec4 uTuft; // centre, radius and pickup at the previous brush position
uniform bool uCopy;
layout(location=0) out vec4 layer0;
#ifdef PORES
uniform sampler2D uOrigin,uInside;
layout(location=2) out vec4 inside;
layout(location=1) out vec4 origin;
#else
layout(location=1) out vec4 layer1;
layout(location=2) out vec4 layer2;
layout(location=3) out vec4 layer3;
#endif
#ifdef FINISH
uniform sampler2D uGlint,uMica,uTraits,uFringe;
#endif

ivec2 p,source;
vec2 moveRate;
bool onSheet(ivec2 k){
    return all(greaterThanEqual(k,ivec2(0)))&&all(lessThan(k,ivec2(uGrid)));
}
float uptake(ivec2 k){
    vec2 local=(vec2(k)+.5-uTuft.xy)/uTuft.z;
    float wet=texelFetch(uWater,k,0).x;
    if(wet<.006||dot(local,local)>1.22)return 0.;
    vec4 fibre=texture(uPaper,(vec2(k)+.5)/uGrid)-.5;
    vec2 direction=normalize(uDrag);
    float lateral=dot(local,vec2(-direction.y,direction.x));
    // Only the wetter central hairs retain much liquid. The sides slip
    // through the pool, drawing out fine streaks between pinned fibres.
    float distanceToTip=length(vec2(.81*dot(local,direction),lateral));
    float contact=1.-smoothstep(.07,1.02,distanceToTip+.14*fibre.g+.18*fibre.b);
    float tuft=texture(uPaper,vec2(.57+lateral*.089,.37)).g-.5;
    return min(.90,uTuft.w*contact*(.97+.37*tuft-.09*fibre.r+.09*fibre.a)*smoothstep(.006,.42,wet));
}
float mobile(ivec2 k){
    float free=texelFetch(uSlow,k,0).a+texelFetch(uFast,k,0).a;
    return free/max(.0001,free+texelFetch(uDry,k,0).a);
}
vec4 shifted(sampler2D field,vec2 rate){
    return texelFetch(field,p,0)*(1.-rate.x)+texelFetch(field,source,0)*rate.y;
}
void main(){
    p=ivec2(gl_FragCoord.xy);
    ivec2 delta=ivec2(uDrag);
    source=clamp(p-delta,ivec2(0),ivec2(uGrid)-1);
    moveRate=vec2(0.);
    if(!uCopy){
        if(onSheet(p+delta))moveRate.x=uptake(p);
        if(onSheet(p-delta))moveRate.y=uptake(source);
    }
#if defined(FINISH) || defined(PORES)
    vec2 dissolved=moveRate;
    if(!uCopy)dissolved*=vec2(mobile(p),mobile(source));
#endif
#ifdef FINISH
    layer0=shifted(uGlint,dissolved);
    layer1=shifted(uMica,dissolved*.31);
    layer2=shifted(uTraits,dissolved);
    layer3=shifted(uFringe,dissolved);
#elif defined(PORES)
    vec4 here=texelFetch(uPores,p,0);
    layer0=vec4(shifted(uPores,moveRate).rg,here.b,shifted(uPores,dissolved).a);
    origin=shifted(uOrigin,dissolved);
    inside=texelFetch(uInside,p,0); // A tuft cannot pick up the interior stain.
#else
    layer0=shifted(uWater,moveRate);
    float volume=texelFetch(uWater,source,0).x*moveRate.y;
    layer0.yz+=volume*normalize(uDrag)*.23;
    layer1=shifted(uSlow,moveRate);
    layer2=shifted(uFast,moveRate);
    // Bound colour and moisture already in the sheet stay put.
    layer3=texelFetch(uDry,p,0);
#endif
}
