// SPDX-License-Identifier: GPL-3.0-only
in vec2 vLocal;
flat in vec4 vMark,vLoad,vMotion,vSlow,vFast,vGlint,vPowder,vTraits,vFringe;
uniform sampler2D uPaper;
uniform vec2 uGrid,uSize,uResponse;
uniform float uWick,uTooth,uUptake;
layout(location=0) out vec4 layer0;
#ifdef PORES
layout(location=1) out vec4 origin;
layout(location=2) out vec4 inside;
#else
layout(location=1) out vec4 layer1;
layout(location=2) out vec4 layer2;
layout(location=3) out vec4 layer3;
#endif
float h12(vec2 p){
    vec3 p3=fract(p.xyx*vec3(.1031,.11369,.13787));
    p3+=dot(p3,p3.yzx+19.19);
    return fract((p3.x+p3.y)*p3.z);
}
float wobble(vec2 p){
    vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(h12(i),h12(i+vec2(1,0)),f.x),mix(h12(i+vec2(0,1)),h12(i+1.),f.x),f.y)-.5;
}
void main(){
    vec2 q=vLocal;
    float r=length(q);
    if(r>1.59)discard;
    vec4 bed=texture(uPaper,gl_FragCoord.xy/uGrid)-.5;
    float radius=vMark.z;
    float seed=vMotion.z;
    float kind=vLoad.w;
    bool impact=kind>5.5;
    bool resting=kind>4.5&&!impact;
    float rim=0., body=1., bristle=0., jet=0., contact=1.;
    // Pigment particles and iron-gall inks stay closer to the contact
    // patch on absorbent stock. A mobile dye can enter exposed fibres.
    float filterInk=mix(1.,uResponse.x,smoothstep(.12,.91,uUptake))*(1.-uUptake*dot(vTraits.zw,vec2(.28,.41)));
    float jag=((.022+uWick*.126)*bed.r+(.022+.105*uTooth)*bed.g)*filterInk;
    float aa=clamp(.60*fwidth(r),.004,.49);
    if(kind<.5){ // nib
        r+=jag*.6;
        body=1.02-.07*r*r+.04*bed.r;
        rim=.025;
    }else if(kind<1.5||resting){ // brush. Channels in the hairs drag ink along the tangent.
        // Sample a brush in two frames. The hairs follow the tangent, but
        // clumps separate and rejoin at irregular intervals on the sheet.
        vec2 place=gl_FragCoord.xy*uSize/uGrid;
        float swell=wobble(place*.012+seed);
        float split=wobble(place*.034+vec2(28.,seed*.63)+swell);
        float crossHair=q.y+.19*swell+.071*split+.055*bed.b;
        float tuft=wobble(vec2(crossHair*5.8+seed,1.87*split+2.4*swell+seed*.36));
        float strand=wobble(vec2((crossHair+.036*tuft)*vMotion.w+seed,split*3.5+seed));
        float broken=smoothstep(-.29,.34,split+.58*swell+.28*bed.g);
        bristle=(.16+.23*broken)*strand+(.34-.15*broken)*tuft+.13*split;
        float bend=.043*strand+.075*tuft+.071*split+.047*swell;
        r+=jag+smoothstep(.43,.94,r)*bend;
        body=1.12-.38*r*r+bristle+.48*bed.b+.23*bed.g+.11*bed.r;
        // Smooth the moving footprint along the hairs. A hard leading edge at
        // repeated sample positions leaves regular crossbars in broad washes.
        contact=1.41*(1.-smoothstep(.13,1.,abs(q.x))*.86);
        rim=.14+vTraits.y*.24;
        if(resting){
            // Resting bristles feed low spots between fixed groups of fibres.
            // A soft, warped load prevents the wet front from tracing a stamp.
            vec2 ray=q/max(.001,length(q));
            float spread=wobble(ray*2.25+seed)+.42*wobble(ray*5.5+seed*2.);
            float wick=.76*bed.b+.55*bed.g+.10*bed.a+.31*split+.13*strand;
            float reach=clamp(.32*spread+wick*(.71+.25*uWick),-.36,.39);
            r-=smoothstep(.21,.84,r)*reach;
            contact=(1.52-.4*abs(q.x))*(1.-smoothstep(.22,1.03,r)*.91);
            body=max(.38,1.+bristle*.73+.48*bed.b+.18*bed.g);
            rim=.02;
        }
    }else{
        // Spikes at the pinned perimeter of an impact are radial, never a tiled noise mask.
        vec2 ray=q/max(.001,r);
        float spur=max(0.,wobble(ray*max(6.,radius*.37)+seed));
        float shape=.11*wobble(ray*2.5+seed)+.067*wobble(ray*7.6+seed*2.);
        if(kind>3.5&&!impact)shape+=.36*wobble(q*2.3+seed)+.15*wobble(ray*7.4-seed);
        jet=pow(spur*2.,5.)*(.17+.17*uWick)*smoothstep(.6,.95,r);
        if(impact)jet*=1.25;
        r+=shape+jag-jet;
        float pool=wobble(q*3.2+seed)+.35*wobble(q*7.8+seed);
        body=.94+.21*pool+.18*bed.b;
        rim=kind>2.5&&!impact?.09:.37+vTraits.y*.44;
        if(impact){
            // A falling bead carries colour throughout its volume. Spread
            // the old annular load over the disc (mean coverage ≈ .25),
            // with a thicker middle. Only the receding film builds the rim.
            body=(body+.25*rim)*(1.09-.18*r*r);
            rim=0.;
        }
    }
    if(r>1.+aa)discard;
    float mask=(1.-smoothstep(1.-aa,1.+aa,r))*contact;
    if(impact){
        // The lamella opens out during contact. The two adjacent masks
        // complement each other so no circular seams are stamped.
        float start=vMotion.x,end=vMotion.y;
        float inner=start==0.?0.:1.-smoothstep(start-.11,start+.11,r);
        float outer=end>=1.?1.:1.-smoothstep(end-.11,end+.11,r);
        mask*=max(0.,outer-inner);
    }
    float edge=smoothstep(.71,1.01,r);
    float weight=mask*max(.05,body+rim*edge)*max(.3,1.+bed.r*(uTooth*.24+.08));
    float water=mask*vLoad.y*max(.12,1.075-.36*r*r+.3*bristle+.19*bed.g);
    float dye=weight*vLoad.x;
    #if defined(PORES)
        // A fresh mark has not had time to penetrate through the sheet.
        inside=vec4(0.);
        // Fresh solvent has no exposure time. Depositing over an older pool
        // averages the two ages in proportion to their water volumes.
        layer0=vec4(water*vFast.w,impact?.79*water:0.,0.,dye);
        origin=vec4(kind<.5?1.:0.,uResponse,1.)*dye;
    #elif defined(FINISH)
        layer0=vGlint*dye;
        // Some hairs carry more platelets than others. Elongated deposits
        // survive even when the two dye components spread into a smooth wash.
        float drag=1.;
        if((kind>.5&&kind<1.5)||resting){
            float ridge=1.-smoothstep(.08,.77,abs(q.y+.12*wobble(q*3.+seed)));
            drag=.45+ridge*1.07+.85*bristle;
        }
        layer1=vPowder*dye*max(.075,drag+.73*bed.b+.65*bed.r);
        layer2=vTraits*dye;
        layer3=vFringe*dye;
    #else
        vec2 push=vec2(vMotion.x,-vMotion.y);
        if(resting){
            // Pore orientation breaks the radial symmetry of a quiet pool.
            vec2 axis=normalize(vec2(1.,bed.a*2.5+.84*bed.g));
            vec2 ray=normalize(vLocal+.00001);
            push=(.11*ray+.26*axis*dot(ray,axis))*(1.+bed.b+.55*bed.g);
            push.y=-push.y;
        }else if(kind>1.5){
            float a=vMark.w;
            vec2 ray=mat2(cos(a),sin(a),-sin(a),cos(a))*q;
            if(impact)push=vec2(0.);
            // Water laid down by a brush enters the paper with a small
            // radial impulse. A falling bead still opens on impact.
            float radial=impact?1.44:kind>3.5?1.35:kind>2.5?.42:.87;
            push+=ray*vec2(1.,-1.)*radial*(1.+2.*jet);
        }
        layer0=vec4(water,water*push,water*(vLoad.x<=0.?24.:vSlow.a));
        // A thin stroke stains the fibres on contact. Only the remaining
        // dissolved fraction can migrate into a dark line along the edge.
        // Both portions are still fresh in the colour development clock.
        float stain=kind<.5?dye*(.58-.18*vFast.w):0.;
        layer1=vec4(vSlow.rgb,.46)*(dye-stain);
        layer2=vec4(vFast.rgb,.54)*(dye-stain);
        layer3=vec4(vSlow.rgb+vFast.rgb,1.)*stain;
    #endif
}
