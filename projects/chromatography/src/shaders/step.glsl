// SPDX-License-Identifier: GPL-3.0-only
in vec2 vUv;
uniform sampler2D uFlux,uDyeFlux,uWater,uSlow,uFast,uDry,uPaper,uTraits,uPores;
uniform vec2 uGrid,uTilt;
uniform float uRetention,uWick,uDt,uScale,uFlowStep,uUptake;
uniform sampler2D uInside;
uniform bool uBlot;
layout(location=0) out vec4 layer0;
#ifdef PORES
uniform sampler2D uNextWater,uNextDry,uOrigin;
layout(location=2) out vec4 inside;
layout(location=1) out vec4 origin;
#else
layout(location=1) out vec4 layer1;
layout(location=2) out vec4 layer2;
layout(location=3) out vec4 layer3;
#endif
#ifdef FINISH
uniform sampler2D uGlint,uMica,uFringe;
#endif
const ivec2 E=ivec2(1,0),N=ivec2(0,1);
ivec2 p,e,w,n,s;
vec4 inward;
float outward;
// Some render targets truncate writes toward zero. Round to the nearest
// representable half before storing, avoiding cumulative loss of wet dye.
vec4 rounded(vec4 v){
    return vec4(unpackHalf2x16(packHalf2x16(v.xy)),unpackHalf2x16(packHalf2x16(v.zw)));
}
vec4 moveMass(sampler2D field,float mobility) {
    vec4 current=texelFetch(field,p,0);
    vec4 gain=texelFetch(field,w,0)*inward.x+texelFetch(field,e,0)*inward.y+
              texelFetch(field,s,0)*inward.z+texelFetch(field,n,0)*inward.w;
    return max(vec4(0.),current*(1.-outward*mobility)+gain*mobility);
}
#ifdef FINISH
// As the film thins, mica loses mobility before solutes. A dry surface keeps its
// finish. Neighbours must use the donor's mobility, not their own.
float mobile(ivec2 q){
    float bound=texelFetch(uDry,q,0).a;
    float free=texelFetch(uFast,q,0).a+texelFetch(uSlow,q,0).a;
    return free/max(.0001,free+bound);
}
#endif
#ifdef PORES
// The bound field contains BOTH the surface stain and the part inside the
// sheet. Partition it in place. This is a tracer, not a second dye source.
// Newly fixed dye enters open pores first. A slower transfer follows the
// water taken up by the fibres, including a later wash over a dry mark.
void penetrate(vec4 bed,float wet,float moisture,float absorbed,float dilute){
    vec4 bound=texelFetch(uNextDry,p,0);
    if(bound.a<.00002)return;
    vec4 prior=texelFetch(uDry,p,0);
    float mass=prior.a+texelFetch(uSlow,p,0).a+texelFetch(uFast,p,0).a;
    vec2 kinds=clamp(texelFetch(uTraits,p,0).zw/max(.0001,mass),0.,1.);
    float tendency=origin.a>.001?clamp(origin.b/origin.a,.2,1.34):.8;
    float passing=max(.08,1.-dot(kinds,vec2(.4,.63)));
    passing*=mix(1.,tendency,smoothstep(.08,.74,uUptake));
    float openings=clamp(1.+.91*bed.g+1.31*bed.b+.48*bed.r,.22,1.72);
    float access=min(.98,uUptake*openings)*passing;
    float filled=smoothstep(.008,.146,moisture);
    float supply=smoothstep(.01,1.14,wet);
    float rapid=clamp(access*(.37+.35*supply+.33*filled+.11*dilute),0.,.95);
    float slow=1.-exp(-access*(2.45*absorbed+.20*uDt*moisture));
    vec4 gain=max(vec4(0.),bound-prior);
    vec4 exposed=max(vec4(0.),min(bound,prior)-inside);
    inside=min(bound,rounded(inside+gain*rapid+exposed*slow));
}
// A carries the mass whose edge colour has not yet developed. Move that mass
// with the same donor fractions as the two dyes, including over an old stain.
// R and G remain water tracers, so changing the dry clock never speeds a brush.
// One donor fraction transports the pen dose and both paper responses.
// It still applies when a later wash lifts an old, fully developed stain.
vec2 tracers(ivec2 q,float fresh,float dose){
    if(fresh+dose<.00002)return vec2(0.);
    float a=texelFetch(uSlow,q,0).a,b=texelFetch(uFast,q,0).a;
    float mass=a+b+texelFetch(uDry,q,0).a;
    vec4 water=texelFetch(uWater,q,0);
    float life=clamp(water.w/max(.0001,water.x),12.,100.)*uRetention;
    float rate=mix(1.62,.80,smoothstep(.06,1.75,water.x))/max(4.,life);
    // The colour of an absorbed margin continues to develop in the paper.
    // Limit each increment while the tool is still supplying wet ink.
    if(water.x<.004)rate=.24;
    float rest=max(0.,min(mass,fresh)-mass*min(.065,rate*uDt));
    return vec2(rest,(.345*a+.964*b)/max(.00001,mass));
}
#endif
void faces(sampler2D flow,ivec2 last){
    inward=vec4(texelFetch(flow,w,0).x,texelFetch(flow,e,0).y,texelFetch(flow,s,0).z,texelFetch(flow,n,0).w);
    if(p.x==0)inward.x=0.;
    if(p.y==0)inward.z=0.;
    if(p.x==last.x)inward.y=0.;
    if(p.y==last.y)inward.w=0.;
    outward=dot(texelFetch(flow,p,0),vec4(1.));
}
void main(){
    p=ivec2(gl_FragCoord.xy);
    ivec2 last=ivec2(uGrid)-1;
    w=max(p-E,ivec2(0));e=min(p+E,last);s=max(p-N,ivec2(0));n=min(p+N,last);
#ifdef FINISH
    faces(uDyeFlux,last);
#else
    faces(uFlux,last);
#endif
    vec4 old=texelFetch(uWater,p,0);
    bool still=(old.x<.00001 && dot(inward,vec4(1.))<.00001);
#if defined(PORES)
    origin=texelFetch(uOrigin,p,0);
    inside=texelFetch(uInside,p,0);
    // R and G move with the film. B belongs to the sheet and stays behind
    // when a puddle runs off. Each cell has its own clock, even in one stroke.
    vec4 here=texelFetch(uPores,p,0);
    if(uBlot){
        // A manual finish fixes the film in place once. The second buffer
        // synchronisation sees zero water and cannot deepen an old stain.
        if(old.x>.00001){
            float dilution=clamp(here.r/old.x,0.,1.);
            penetrate(texture(uPaper,vUv)-.5,old.x,here.b,min(.38,old.x)*(.24+.48*uUptake),dilution);
        }
        layer0=vec4(0.);return;
    }
    vec4 west=texelFetch(uPores,w,0),east=texelFetch(uPores,e,0);
    vec4 south=texelFetch(uPores,s,0),north=texelFetch(uPores,n,0);
    float adjacent=west.b+east.b+south.b+north.b;
    if(still&&here.b+adjacent+here.a<.0001){layer0=vec4(0.);return;}
    vec4 bed=texture(uPaper,vUv)-.5;
    // The explicit four-neighbour diffusion weight must remain below 1/4.
    float diffusion=min(.232,(.145+.052*uWick)*uFlowStep)*uScale*uScale;
    float moisture=here.b+diffusion*(adjacent-4.*here.b);
    vec2 carrier=vec2(0.);
    if(!still){
        vec2 load=here.rg*(1.-outward)+west.rg*inward.x+east.rg*inward.y+south.rg*inward.z+north.rg*inward.w;
        vec4 heights=vec4(texelFetch(uWater,w,0).x,texelFetch(uWater,e,0).x,
                          texelFetch(uWater,s,0).x,texelFetch(uWater,n,0).x);
        float volume=old.x*(1.-outward)+dot(heights,inward);
        float remaining=texelFetch(uNextWater,p,0).x;
        // The first unit of exposure saturates absorption. A short
        // additional interval lets the wet perimeter settle independently.
        vec2 ratio=clamp(load/max(.00001,volume),vec2(0.),vec2(1.,1.8));
        // Capillary uptake and evaporation share the loss of surface water.
        // A hard cap prevents overflow at very heavily overpainted points.
        float uptake=min(.10,max(0.,volume-remaining))*min(1.,.39+.23*uWick+.36*ratio.r+.18*max(0.,uUptake-.055));
        float absorbed=uptake*max(0.,1.-moisture/.25);
        moisture+=absorbed;
        penetrate(bed,volume,moisture,absorbed,ratio.r);
        ratio.g=min(1.8,ratio.g+uFlowStep*(.048+.012*uWick)*(1.+.26*bed.b+.11*bed.g));
        carrier=ratio*remaining;
    }
    moisture=max(0.,moisture-uDt*(.0026+.127*moisture)/sqrt(uRetention));
    if(moisture<.00015)moisture=0.;
    vec2 localDye=tracers(p,here.a,origin.a);
    float pending=localDye.x;
    if(!still){
        faces(uDyeFlux,last);
        vec4 ow=texelFetch(uOrigin,w,0),oe=texelFetch(uOrigin,e,0);
        vec4 os=texelFetch(uOrigin,s,0),onorth=texelFetch(uOrigin,n,0);
        vec2 westDye=tracers(w,west.a,ow.a),eastDye=tracers(e,east.a,oe.a);
        vec2 southDye=tracers(s,south.a,os.a),northDye=tracers(n,north.a,onorth.a);
        inward*=vec4(westDye.y,eastDye.y,southDye.y,northDye.y);
        outward*=localDye.y;
        pending=pending*(1.-outward)+dot(inward,vec4(westDye.x,eastDye.x,southDye.x,northDye.x));
        origin=rounded(origin*(1.-outward)+ow*inward.x+oe*inward.y+os*inward.z+onorth*inward.w);
    }
    layer0=rounded(vec4(carrier,moisture,max(0.,pending)));
#elif defined(FINISH)
    if(still||uBlot){
        layer0=texelFetch(uGlint,p,0);layer1=texelFetch(uMica,p,0);layer2=texelFetch(uTraits,p,0);layer3=texelFetch(uFringe,p,0);return;
    }
    inward*=vec4(mobile(w),mobile(e),mobile(s),mobile(n));
    outward*=mobile(p);
    layer0=rounded(moveMass(uGlint,.68));
    layer1=rounded(moveMass(uMica,.255));
    layer2=rounded(moveMass(uTraits,.68));
    layer3=rounded(moveMass(uFringe,.964));
#else
    vec4 a=texelFetch(uSlow,p,0), b=texelFetch(uFast,p,0), fixedDye=texelFetch(uDry,p,0);
    if(uBlot||still){
        layer0=layer1=layer2=vec4(0.);layer3=rounded(min(vec4(180.),fixedDye+a+b));return;
    }
    vec4 bed=texture(uPaper,vUv)-.5;
    vec4 chemistry=texelFetch(uTraits,p,0)/max(.001,a.a+b.a+fixedDye.a);
    float resist=clamp(chemistry.x,0.,1.);
    vec4 east=texelFetch(uWater,e,0), west=texelFetch(uWater,w,0), north=texelFetch(uWater,n,0),south=texelFetch(uWater,s,0);
    vec4 next=old*(1.-outward)+west*inward.x+east*inward.y+south*inward.z+north*inward.w;
    // The free surface and the dye share advection. Evaporative drift
    // transports only solutes, leaving the solvent budget and clock intact.
    faces(uDyeFlux,last);
    a=moveMass(uSlow,.345);
    b=moveMass(uFast,.964);
    float h=next.x;
    float life=clamp(next.w/max(.0001,h),12.,100.)*uRetention;
    vec3 pores=texelFetch(uPores,p,0).rgb;
    float wash=clamp(pores.r/max(.0001,old.x),0.,1.);
    float exposure=clamp(pores.g/max(.0001,old.x),0.,1.);
    float settle=smoothstep(.07,.91,exposure);
    // Every pass adds its full solvent volume, including a second pass
    // through the same wet fibres. Only the uptake rate saturates.
    float depth=h;
    float excess=max(0.,depth-1.86);
    float exposed=depth-excess*(.74*excess/(1.25+excess));
    float openEdge=clamp(1.-min(min(east.x,west.x),min(north.x,south.x))/max(.01,h),0.,1.);
    float sink=(.385+.85*exposed)*(1.+(.27+uWick*.36)*bed.g+.14*bed.b+.55*openEdge);
    // Open paper takes up a first portion readily, then slows as the
    // pores fill. A second pass on a damp patch lingers at the surface.
    float openness=max(0.,uUptake-.055);
    float wetBed=smoothstep(.012,.101,pores.b);
    sink*=1.+openness*(.52+.35*bed.g+.38*bed.b-.81*wetBed);
    // Rapid initial penetration on uncoated stock leaves water in the
    // fibres. This last thin film can still wick when the gloss disappears.
    sink*=1.-.74*uWick*uWick*(1.-smoothstep(.08,.35,depth));
    // The open surface shrinks more slowly while the first fibres fill.
    // Normal wets the first fibres slowly, keeping the film glossy for longer.
    sink*=mix(.12,1.,settle)*(1.-.26*wash*(1.-smoothstep(.05,.56,depth)));
    // An absorbent sheet has a finite capacity. A heavily wetted spot
    // cannot take up more liquid at the original dry-paper rate.
    sink*=1.-.65*uWick*uWick*wash*smoothstep(.006,.067,pores.b);
    // Leave the interior of a thick pool wet for longer. Above the
    // absorption limit, make the smallest evaporation step resolvable in
    // a half-float once the wetting front has actually started moving.
    float overflow=smoothstep(1.67,3.72,h);
    float rate=max(sink/life,.016*h*settle*overflow);
    depth=max(0.,depth-uDt*rate);
    // Explicit depth and momentum on a collocated grid otherwise feed a
    // checkerboard mode at diagonal strokes. Viscous drag uses wet neighbours
    // only. The face budget in flux.glsl leaves room for this pressure update.
    vec4 neighbours=east+west+north+south;
    vec2 local=next.yz/max(.001,h);
    vec2 vel=mix(local,neighbours.yz/max(.001,neighbours.x),.39);
    vec2 slope=vec2(west.x-east.x,south.x-north.x)/max(.4,h);
    float free=smoothstep(.16-.121*wash,.76-.35*wash,depth);
    // Shallow-film pressure, pinning and drag. Pore direction also deflects flow.
    vec2 force=(.036+.052*free+.047*wash+.061*overflow)*slope*(1.-(.73-.34*wash)*openEdge)+uTilt*.053*free;
    float drag=clamp(.086-.43*bed.b-.17*bed.g,.0,.25);
    float friction=1.-drag*wash*(1.-smoothstep(.26,.95,depth));
    vel=vel*mix(.54,.986,free)*(1.-.14*openEdge)*friction+force*uScale;
    vel+=vec2(bed.r,bed.a)*(.013+.046*uWick)*free;
    if(depth>.82){
        // Rotate the gradient of a *single* coarse potential. Independent
        // noise on x and y produces artificial sources and pits in deep pools.
        vec2 base=.54*vUv+vec2(.12,.24);
        vec2 dx=vec2(.54/uGrid.x,0.),dy=vec2(0.,.54/uGrid.y);
        float ex=texture(uPaper,base+dx).b-texture(uPaper,base-dx).b;
        float ey=texture(uPaper,base+dy).b-texture(uPaper,base-dy).b;
        vel+=vec2(ey,-ex)*.35*smoothstep(.82,2.22,depth)*min(1.,length(vel)*2.6)*uScale;
    }
    vel*=mix(.1,1.,smoothstep(.025,.21,depth));
    vel=mix(local,vel,min(1.,uFlowStep)*(.09+.91*settle));
    // A pinned meniscus arrests the momentum normal to the dry face.
    // Retain tangential motion and release the downhill side on tilt.
    vec2 normal=sign(vel);
    vec2 nextDepth=mix(vec2(west.x,south.x),vec2(east.x,north.x),step(vec2(0.),vel));
    vec2 arrested=1.-smoothstep(vec2(.004),vec2(.28),nextDepth);
    vel*=1.-arrested*smoothstep(.3,.96,exposure)*(1.-clamp(uTilt*normal*1.4,0.,1.));
    vel=clamp(vel,-1.3,1.3);
    if(p.x==0||p.x==last.x)vel.x=0.;
    if(p.y==0||p.y==last.y)vel.y=0.;
    if(depth<.004)depth=0.;
    // Water over an old stain can re-mobilise dye. Pigment and iron-gall
    // residues are harder to lift. Every transfer has an equal opposite term.
    float lift=smoothstep(.21,.87,depth)*(.014+.015*min(1.,length(vel)))*pow(1.-resist,2.);
    lift*=uFlowStep*(.06+.94*settle);
    vec4 exposedDye=max(vec4(0.),fixedDye-texelFetch(uInside,p,0));
    vec4 dissolved=exposedDye*lift;
    fixedDye-=dissolved;a+=dissolved*.46;b+=dissolved*.54;
    float grab=(.0026+.0055*uWick+.004*resist+openEdge*.042)*(1.+bed.r*.45);
    // Pigment particles lodge in the outer fibre mat. Some iron-gall
    // inks also travel less readily than soluble dyes on porous paper.
    grab+=openness*(.016+.076*clamp(dot(chemistry.zw,vec2(.68,1.)),0.,1.))*(1.-.53*wetBed);
    float attach=depth==0.?1.:min(1.,grab+(.115+.16*uWick)*(1.-smoothstep(.004,.19,depth)));
    if(depth>0.)attach=min(.72,uFlowStep*(.045+.955*settle)*(1.-.42*wash*smoothstep(.0,.28,depth))*attach);
    vec4 da=a*min(1.,attach*1.35),db=b*attach;
    layer0=rounded(vec4(depth,vel*depth,depth*(life/uRetention)));
    layer1=rounded(a-da);layer2=rounded(b-db);
    layer3=rounded(min(vec4(180.),fixedDye+(da+db)));
#endif
}
