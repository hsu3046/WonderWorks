// SPDX-License-Identifier: GPL-3.0-only
// Four outgoing volume fractions. A face is read from the same texel by both
// participants, including at the dry front. Never sample beyond the sheet.
in vec2 vUv;
layout(location=0) out vec4 outFlux;
layout(location=1) out vec4 dyeFlux;
uniform sampler2D uWater,uPaper,uPores,uOrigin;
uniform vec2 uGrid,uTilt;
uniform float uWick,uScale,uDt,uFlowStep,uUptake;
const ivec2 E=ivec2(1,0),N=ivec2(0,1);
float depth(ivec2 p){return texelFetch(uWater,clamp(p,ivec2(0),ivec2(uGrid)-1),0).x;}
void main(){
    ivec2 p=ivec2(gl_FragCoord.xy);
    vec4 liquid=texelFetch(uWater,p,0);
    float h=liquid.x;
    if(h<.001){outFlux=dyeFlux=vec4(0.);return;}
    vec4 other=vec4(depth(p+E),depth(p-E),depth(p+N),depth(p-N));
    vec4 grain=texture(uPaper,vUv)-.5;
    vec3 pores=texelFetch(uPores,p,0).rgb;
    float dilute=clamp(pores.r/h,0.,1.);
    float damp=smoothstep(.004,.076,pores.b);
    float wash=clamp(dilute*(.97+.82*grain.b+.45*grain.g)+.115*damp,0.,1.);
    float settle=smoothstep(.07,.91,pores.g/h);
    vec2 v=clamp(liquid.yz/h,-1.6,1.6);
    // Sizing pins a thin meniscus. Fibres wick further along their own axis.
    // Local formation sets which pore mouths open first. It affects the
    // wet margin without increasing the permitted travel of the whole pool.
    float entry=max(0.,uUptake-.055);
    float grainDir=grain.a*(.16+uWick*1.16+.41*entry);
    vec4 aniso=vec4(1.+grainDir,1.+grainDir,1.-grainDir,1.-grainDir);
    float pore=clamp(1.+(grain.y*.95+grain.x*.72+grain.z*.63)*(.36+uWick+.86*entry),.15,2.12);
    vec4 connection=smoothstep(vec4(.012),vec4(.16),other);
    vec4 pressure=max(vec4(0.),(h-other)/h);
    float freeSurface=smoothstep(.12,.98,h);
    // Overpainting raises the pressure on an already wet patch. Send
    // surplus water to connected fibres through the same shared faces.
    float flooded=smoothstep(1.65,3.96,h);
    vec4 capillary=aniso*pore*mix(.006+.33*uWick*uWick,.032+.35*uWick,freeSurface);
    // A fibrous stock pulls liquid even between cells that already hold
    // a little water. Pressure on a glossy surface mostly levels a pool.
    vec4 porous=mix(vec4(.091),.36*aniso*pore,uWick*uWick);
    // Added water wets new pores; an already damp sheet offers less
    // resistance. Only the compensated face flux carries the dissolved dye.
    capillary+=wash*(.169+.052*freeSurface)*aniso*pore;
    porous=mix(porous,.195*aniso*pore,clamp(wash*(1.-uWick),0.,1.));
    capillary+=.114*flooded*aniso*pore;
    porous+=.066*flooded;
    vec4 conductance=mix(capillary,porous,connection);
    vec4 carry=max(vec4(0.),vec4(v.x,-v.x,v.y,-v.y))*(.46+.11*freeSurface);
    carry*=mix(vec4(.23+.64*freeSurface+.11*uWick),vec4(1.),connection);
    // In a connected film there is small bidirectional molecular exchange.
    vec4 diffuse=connection*min(vec4(1.),other/h)*(.024+.039*freeSurface+.062*flooded);
    // Surface tension arrests a front on sized stock. Flooded and porous
    // sheets pass the meniscus, while already wet neighbours remain connected.
    float pin=.007+.94*uWick*uWick+.14*smoothstep(1.27,2.25,h);
    // A wet front catches on raised fibres and opens first in adjacent
    // hollows. As a puddle flattens it can no longer push across every ridge.
    // This leaves an irregular boundary that remains fixed during recession.
    float ridge=clamp(.31-.77*grain.b-.40*grain.g-.065*grain.r,.09,.61);
    float head=h+min(.18,pores.b*2.)+.22*uWick;
    float advance=smoothstep(ridge-.08,ridge+.105,head);
    pin=mix(pin,1.,smoothstep(.045,.86,wash)*(.054+.946*advance));
    pin=mix(pin,1.,.62*flooded*advance);
    // Surface tension catches the moving meniscus as the fibres take up
    // solvent. Exposure travels with each parcel, so it cannot start a new
    // spreading cycle every time the front crosses into an empty cell.
    float open=1.-smoothstep(.38+.08*dilute,1.06+.24*dilute+.14*uWick,pores.g/h);
    vec4 downhill=clamp(vec4(uTilt.x,-uTilt.x,uTilt.y,-uTilt.y)*1.35,0.,1.);
    // Follow the water gradient into the stroke, including on diagonals.
    // A thin nib has little reserve. A separate line across a strip of dry
    // paper must not contribute pressure to this one.
    float reserve=0.;
    if(open>0.&&any(lessThan(other,vec4(.24)))){
        vec2 slope=other.xz-other.yw;
        vec2 back=slope*(3.*uScale/max(.0001,length(slope)));
        float supply=min(min(depth(p+ivec2(round(back))),depth(p+ivec2(round(2.*back)))),
                         min(depth(p+ivec2(round(3.*back))),depth(p+ivec2(round(4.*back)))));
        reserve=smoothstep(.038,.52,supply);
    }
    vec4 release=mix(vec4(open*mix(.006+.018*uWick,.47,reserve)),vec4(1.),downhill);
    // A narrow written line has no deep reservoir. On open copy stock,
    // only individual low-resistance fibres reach past its outline.
    float tufts=smoothstep(.10,.37,grain.r+.71*grain.g+.63*grain.b);
    if(entry>.10){
        vec4 response=texelFetch(uOrigin,p,0);
        float feather=response.a>.0001?clamp(response.g/response.a,.12,1.35):1.;
        float wetting=mix(feather,1.,wash);
        release+=open*(1.-reserve)*tufts*.21*entry*entry*wetting;
        release*=mix(1.,wetting,entry*(1.-.62*reserve));
    }
    vec4 contact=mix(pin*release,vec4(1.),smoothstep(vec4(.006),vec4(.24),other));
    // The same clock meters both exposure and transport. Stepping exposure
    // alone would give a slower setting many more chances to spread.
    contact*=uFlowStep*uScale*smoothstep(.001,.068,h)*(.014+.986*settle);
    // For an alternating depth error the Courant number is the sum of
    // advection AND the four conductances, even when their net flow is tiny.
    // Reserve part of the step for pressure before computing face volumes.
    float wind=dot(carry,contact);
    float room=max(.06,.84-wind);
    conductance*=min(1.,room/max(.0001,dot(conductance,contact)));
    vec4 f=(conductance*pressure+carry+diffuse)*contact;
    if(p.x==0)f.y=0.;
    if(p.y==0)f.w=0.;
    if(p.x==int(uGrid.x)-1)f.x=0.;
    if(p.y==int(uGrid.y)-1)f.z=0.;
    outFlux=f*min(1.,.61/max(.0001,dot(f,vec4(1.))));

    // Evaporation at the shallow, pinned contact line draws dissolved colour
    // outwards through the connected film. Never push dye across a dry gap.
    // The same donor fraction is subtracted here and gained next door.
    vec4 lip=smoothstep(vec4(.008),vec4(.092),other)*(1.-smoothstep(vec4(.15),vec4(.66),other));
    float pull=.49*settle*uScale*(1.-.81*uWick)*(1.-.52*dilute)*min(1.55,6.4*uDt);
    vec4 drift=lip*pressure*pull*clamp(1.+.68*grain.b+.42*grain.g,.38,1.5);
    float budget=.69-dot(outFlux,vec4(1.));
    dyeFlux=outFlux+drift*min(1.,budget/max(.0001,dot(drift,vec4(1.))));
}
