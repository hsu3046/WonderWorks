// SPDX-License-Identifier: GPL-3.0-only
in vec2 vUv;
layout(location=0) out vec4 color;
#ifdef FACETS
// Store the strongest visible platelet per pixel in the second, 8-bit target.
layout(location=1) out vec4 facetData;
#endif
uniform sampler2D uWater,uSlow,uFast,uDry,uPaper,uGlint,uMica,uTraits,uFringe,uPores,uOrigin,uInside;
uniform vec2 uGrid,uSize,uLight;
uniform vec3 uStock,uView;
uniform vec4 uGrain;
uniform float uTooth,uWick,uReflect,uGhost,uBleed,uUptake;
uniform int uRuling;
uniform bool uBack;

float hash(vec2 p){
    vec3 v=fract(p.xyx*vec3(.1031,.0997,.11369));
    v+=dot(v,v.yzx+33.33);
    return fract((v.x+v.y)*v.z);
}
float meanMass(vec2 q){
    return texture(uSlow,q).a+texture(uFast,q).a+texture(uDry,q).a;
}
// The tracer contains the colour of the mobile fraction, even on a dry
// sheet. Measure the extent of a wash in paper units, independent of zoom.
float tracer(vec2 uv){return dot(texture(uFringe,uv).rgb,vec3(.333333));}
vec2 contactLine(vec2 q,vec4 bed,float amount,vec3 tracerOD){
    float here=dot(tracerOD,vec3(.333333));
    if(here<.002)return vec2(0.);
    // A wash has a loaded side opposite an exposed side. Flat interiors
    // and isolated fine pen lines have little contrast across this span.
    float hollow=texture(uPaper,q*.41+vec2(.16,.29)).b-.5;
    vec2 stepUV=clamp(14.+17.*bed.b+8.*bed.g+25.*hollow,7.,22.)/uSize;
    vec2 x=vec2(stepUV.x,0.),y=vec2(0.,stepUV.y);
    vec4 sides=vec4(tracer(q+x),tracer(q-x),tracer(q+y),tracer(q-y));
    vec2 grad=sides.xz-sides.yw;
    float span=length(grad);
    float high=max(max(sides.x,sides.y),max(sides.z,sides.w));
    float confidence=smoothstep(.36,.87,span/max(.008,high));
    if(confidence<.001)return vec2(0.);
    vec2 inward=stepUV*grad/max(.0001,span);
    float reservoir=meanMass(q+.77*inward);
    float inside=min(tracer(q+.74*inward),tracer(q+1.14*inward)*1.5);
    // Integrate the exposed portion of the profile. The broad shoulder
    // precedes a narrower, uneven deposit at the pinned meniscus.
    float band=0.;
    for(int i=0;i<14;i++){
        float t=(float(i)+.5)/14.;
        float outside=tracer(q-t*inward)/max(.008,inside);
        band+=(1.-smoothstep(.04,.88,outside))*(1.55-1.1*t)/14.;
    }
    band*=clamp(.95+1.45*hollow+.62*bed.b+.31*bed.g,.51,1.28);
    float connected=smoothstep(.07,.52,inside/max(.01,here))*smoothstep(.015,.13,reservoir);
    float coverage=smoothstep(.009,.42,amount/max(.08,reservoir));
    return vec2(confidence*band*connected*coverage,min(reservoir,2.));
}
// A distribution of tilted platelets. The same flecks stay in the same place
// when time stops, or the observer moves. They catch a different part of the lamp.
vec3 flakes(vec2 p, float pixel, vec4 weights, float wet, float coverage, vec2 light, vec3 base, vec4 fibres){
    float total=dot(weights,vec4(1.));
    if(total<.004||coverage<.003)return base;
    vec4 c=weights/total;
    vec3 gold=vec3(1.,.78,.37),silver=vec3(.91,.955,1.),blue=vec3(.34,.66,1.),green=vec3(.27,1.,.64);
    vec3 diffuse=gold*c.x+silver*c.y+blue*c.z+green*c.w;
    float grain=hash(floor(p*2.));
    float bank=clamp(.48+fibres.g*.86+fibres.b*1.28+fibres.a*.44,.04,1.);
    float loaded=clamp((1.-exp(-1.6*total))*(1.-.35*wet)*coverage,0.,1.);
    float shine=clamp(.5+.34*sin(17.*p.x/uSize.x+3.*light.x+fibres.g)+.19*light.y,.05,1.);
    float veil=(.028+.19*grain*shine+.22*shine*smoothstep(.58,1.45,total))*bank*loaded;
    vec3 col=mix(base,diffuse,veil);
    // Fine powder, individual scales and occasional larger fragments.
    // Occupancy, size and orientation use independent paper-space samples:
    // even a dilute stroke can leave a single large flake behind.
    for(int i=0;i<3;i++){
        float pitch=i==0?1.42:i==1?3.35:7.84;
        vec2 axes=i==0?vec2(.9323,.3616):i==1?vec2(.6216,-.7833):vec2(.2482,.9687);
        vec2 m=mat2(axes.x,axes.y,-axes.y,axes.x)*p/pitch+float(i)*21.73;
        vec2 cell=floor(m);
        float chance=hash(cell+6.1);
        float count=bank*loaded*(i==0?1.07:i==1?.68:.315);
        if(chance>count+.032)continue;
        float size=hash(cell+vec2(37.,91.));
        float rad=i==0?.11+.22*size*size:i==1?.24+.52*size*size:.43+1.08*size*size;
        float inset=rad/pitch+.026;
        vec2 centre=mix(vec2(inset),vec2(1.-inset),vec2(hash(cell+5.),hash(cell+.72)));
        float angle=hash(cell-19.)*6.28318;
        vec2 axis=vec2(cos(angle),sin(angle));
        float plate=hash(cell+42.);
        vec2 q=mat2(axis.x,axis.y,-axis.y,axis.x)*(fract(m)-centre)*pitch;
        float aspect=.30+.60*plate;
        q.y/=aspect;
        // Tiny specks average into the paper. Larger scales retain broken
        // facets at high zoom, including in the print-resolution export.
        float cut=hash(cell+vec2(-9.,52.));
        float edge=max(abs(q.x),abs(q.y+.32*q.x));
        float facet=max((.68+.23*cut)*q.x-.77*q.y,.56*q.y-(.63+.34*cut)*q.x);
        float dist=max(.87*length(q),max(edge,facet));
        float aa=clamp(.50*pixel,.04,.29*pitch);
        float mask=(1.-smoothstep(rad-aa,rad+aa,dist))*min(1.,rad*sqrt(aspect)/max(.04,.78*aa));
        float facing=dot(axis,light)+.52*(plate-.5);
        float glow=exp(-28.*pow(abs(facing+.10),2.));
        float sampleMetal=hash(cell+122.);
        vec3 metal=sampleMetal<c.x?gold:sampleMetal<c.x+c.y?silver:sampleMetal<1.-c.w?blue:green;
        float shineEdge=clamp(.5+(.37*q.x-.18*q.y)/rad,0.,1.);
        vec3 spark=metal*(.60+.19*shineEdge+.49*glow)+(.21+.28*shineEdge)*glow;
        float flake=mask*smoothstep(chance-.032,chance+.032,count);
        col=mix(col,spark,flake*(.46+.52*glow));
#ifdef FACETS
        // The seeds belong to the actual cell, never to a screen pixel or a
        // frame. Metal, size and edge coverage survive in the emission mask.
        float weight=flake*(i==0?.48:i==1?.89:1.)*(.78+.22*size);
        if(weight>facetData.a){
            float tone=sampleMetal<c.x?0.:sampleMetal<c.x+c.y?.333:sampleMetal<1.-c.w?.667:1.;
            facetData=vec4(cut,plate,tone,weight);
        }
#endif
    }
    return col;
}
// A thin sheet transmits a soft, mostly neutral image of the writing.
// A stain that reached the underside is sharper and retains its own hue.
vec3 transmission(vec2 q){
    vec3 od=texture(uDry,q).rgb+texture(uSlow,q).rgb+texture(uFast,q).rgb;
    return 1.-exp(-.77*od);
}
vec3 reverseSide(vec2 q,vec3 sheet,vec4 bed,vec4 buried){
    vec2 span=(1.72-.92*uGhost)/uSize;
    vec2 a=span*vec2(1.,.42),b=span*vec2(-.42,1.);
    vec3 through=transmission(q)*.32+.17*(transmission(q+a)+transmission(q-a)
                                      +transmission(q+b)+transmission(q-b));
    float opacity=clamp(1.+.47*bed.b+.28*bed.g,.73,1.26);
    vec3 shadow=mix(through,vec3(dot(through,vec3(.24,.62,.14))),.74);
    vec3 back=sheet*(1.-shadow*(.49*uGhost*opacity));
    // A breakthrough occurs first in thin spots. The latent dose is the
    // dye actually held inside the sheet, independent of sheen and mica.
    if(buried.a<.0001)return back;
    // Some dye can stay inside the mat without reaching the far face.
    // Open sheets accept a larger interior load, but have more connected
    // paths. In a thin line only locally saturated bundles break through.
    float connected=smoothstep(.015,.10,uBleed);
    float capacity=mix(.76,.23,connected)+.22*uUptake;
    float local=buried.a*clamp(1.+.44*bed.r+.33*bed.g+.45*bed.b,.53,1.54);
    float opened=smoothstep(.78*capacity,1.21*capacity,local);
    float strength=opened*min(.97,.08+1.97*sqrt(uBleed));
    vec3 stain=exp(-buried.rgb*(1.04+.51*bed.g+.39*bed.r));
    return mix(back,sheet*(.048+.952*stain),strength);
}
void main(){
#ifdef FACETS
    facetData=vec4(0.);
#endif
    vec2 uv=(vUv-.5)*uView.z+uView.xy;
    if(uBack)uv.x=1.-uv.x;
    vec2 p=uv*uSize;
    float pixel=abs(dFdx(p.x));
    vec4 bed=texture(uPaper,uv)-.5;
    // Keep fine texture in paper coordinates too. The stock offset avoids
    // the same speckled overlay showing through unrelated sheets.
    vec2 high=floor(p*2.85)+uGrain.x*vec2(17.,29.);
    float speck=hash(high)-.5;
    float tooth=(bed.r*.067+bed.g*.058+bed.b*.04+speck*.048)*(.48+uTooth*.87);
    float illumination=1.-.036*length(uv-vec2(.32,.68))-.014*dot(uv-.5,uLight);
    vec3 paper=uStock*(illumination+tooth+bed.b*.027);
    if(uRuling!=0){
        vec2 c=abs(mod(p+vec2(12.,6.),24.)-12.);
        // Keep the same centre and pitch. Give a dot enough coverage to
        // survive a subpixel centre on smaller sheets and a darker core.
        float m=1.-smoothstep(.61,1.40,length(c)/max(1.,.80*pixel));
        if(uRuling==2)m=1.-smoothstep(.035,.7,min(c.x,c.y));
        if(uRuling==3)m=1.-smoothstep(.02,.83,c.y);
        paper=mix(paper,vec3(.28,.43,.49),m*(uRuling==1?.39:.13));
    }
    // The paper texture and the capillary flow share the same coordinate system.
    // Reconstruct sub-cell fibres at the display and export resolutions.
    vec2 thread=vec2(bed.r+bed.a*.69,bed.a-bed.g*.76);
    // Corrugation at the edge follows the same strand as capillary uptake.
    // On an open stock it matters whether the ink can pass the surface mat.
    float reach=uWick;
    if(uUptake>.20){
        vec4 imprint=texture(uOrigin,uv);
        float permeability=imprint.a>.001?clamp(imprint.g/imprint.a,.12,1.35):.60;
        reach*=mix(1.,permeability,smoothstep(.14,.93,uUptake));
    }
    vec2 q=uv+(thread*(.81+4.72*reach)+vec2(speck,hash(high+42.)-.5)*(.33+reach*1.28))/uSize;
    vec2 texel=1./uGrid;
    vec4 film=texture(uWater,q),fixedDye=texture(uDry,q);
    vec4 suspended=texture(uSlow,q)+texture(uFast,q);
    vec4 dye=fixedDye+suspended;
    float amount=dye.a;
    float h=film.x, damp=smoothstep(.013,.54,h);
    // Matte wet fibres form a soft, dark margin outside the glossy film.
    // Their own field lingers after the free water has gone.
    vec4 pore=texture(uPores,q);
    // Fresh stains start in their body colour, including dual shaders.
    // The independent drying clock survives advection, rewetting and replay.
    float progress=1.-clamp(pore.a/max(.0001,amount),0.,1.);
    float develop=smoothstep(.085,.96,progress);
    float clear=clamp(pore.r/max(h,.0001),0.,1.);
    float hollow=.77*bed.b+.40*bed.g+.065*bed.r;
    float soaked=smoothstep(.0006,.042,pore.b*(1.+.65*bed.g+.42*bed.b));
    // Average the optical wetting over short stretches of fibre. Clear
    // water darkens the paper beyond the glossy patches without a bevel.
    if(uBack){
        paper*=1.-soaked*vec3(.102,.094,.078)*(.29+.49*uUptake);
        color=vec4(reverseSide(q,paper,bed,texture(uInside,q)),1.);
        return;
    }
    if(h>.0004||pore.b>.0003){
        vec2 along=vec2(2.35,.80+2.7*bed.a)/uSize;
        vec2 across=vec2(-along.y,along.x)*.66;
        float fringe=min(.75,texture(uWater,q-along).x)+min(.75,texture(uWater,q+along).x)
                    +min(.75,texture(uWater,q-across).x)+min(.75,texture(uWater,q+across).x);
        float wicking=smoothstep(.004,.86,(.62*min(1.,h)+.125*fringe)*max(.58,1.+1.24*hollow));
        float wetPaper=.90*soaked+wicking*(1.-.77*soaked);
        paper*=1.-wetPaper*vec3(.108,.097,.078);
    }
    if(h<.0004&&amount<.00035){color=vec4(paper,1.);return;}
    vec4 finish=texture(uGlint,q),chem=texture(uTraits,q);
    vec4 traits=clamp(chem/max(.01,amount),0.,1.);
    vec2 db=texel*1.14;
    vec2 dif=vec2(meanMass(q+vec2(db.x,0))-meanMass(q-vec2(db.x,0)),
                  meanMass(q+vec2(0,db.y))-meanMass(q-vec2(0,db.y)));
    float edge=smoothstep(.019,.61,length(dif)/max(.44,amount));
    float fraction=clamp(fixedDye.a/max(.002,amount),0.,1.);
    // Suspended dye at a wet crossing returns diffuse light through
    // a thicker pool. Let the full stain show as the solvent disappears.
    float flooded=smoothstep(1.48,4.55,h);
    // The pen fraction stays with the deposited dye, even where two
    // tools overlap. A neighbouring downstroke is not a wash reservoir.
    float pen=clamp(texture(uOrigin,q).r/max(.001,amount),0.,1.);
    // Scattered light returns from overlying fibres before crossing the
    // entire stain. Keep its spectral absorption, even in a two-ink wash.
    vec4 inner=min(texture(uInside,q),fixedDye);
    float sunk=clamp(inner.a/max(.001,amount),0.,1.);
    float face=1.-sunk;
    float shade=traits.y*(1.-.46*pen)*(1.-.64*sunk);
    float richness=mix(1.,clamp(.89+(.17*amount-.085),.77,1.23),shade);
    float feather=1.+(.17+.23*uTooth)*bed.r+.13*speck+.145*bed.g;
    float line=1.+edge*(1.-.67*pen)*(1.-.76*sunk)*(.19+.7*shade)*(.53+.47*fraction)*develop*(1.-.89*flooded);
    vec3 body=fixedDye.rgb-inner.rgb*(.26+.24*uUptake)+suspended.rgb*(1.-.18*flooded);
    vec3 depth=body*richness*feather*line;
    // A second, faster dye can leave a cooler or warmer boundary. The mobile
    // population is measured against the total stain even after the sheet dries.
    vec4 halo=texture(uFringe,q);
    float mobility=halo.a/max(.01,amount);
    if(halo.a>.003){
        float fringeBand=smoothstep(1.02,1.42,mobility);
        float pooled=smoothstep(1.02,1.65,amount+bed.g*.29+bed.b*.28+edge*.39);
        float reveal=clamp(.032+.43*pooled+.46*fringeBand+.24*edge-.40*(1.-fraction),0.,1.);
        vec3 rimDepth=halo.rgb/max(.003,max(halo.a,amount));
        depth=mix(depth,rimDepth*pow(max(.001,amount),.58)*feather,develop*(1.-.72*pen)*face*clamp(reveal*mobility,0.,.93));
    }
    // Pigment adheres early and porous sheets draw the solutes down before
    // they can build up at the free surface. Clear water has no tracer.
    vec2 front=develop>0.?contactLine(q,bed,amount,halo.rgb):vec2(0.);
    float pin=(1.-.76*uWick)*face*(1.-.87*traits.w)*(1.-.24*clear*(1.-fraction));
    float bank=develop*(1.-flooded)*(1.-.84*pen)*clamp(front.x*pin*(1.24+.19*shade+.21*bed.g),0.,1.);
    if(bank>.001){
        float dual=clamp(mobility,0.,1.);
        vec3 rimOD=halo.rgb/max(.006,max(halo.a,amount));
        float reservoir=pow(max(.001,front.y),.68);
        float load=max(min(1.44,amount*richness),reservoir*(1.50+.48*bed.b+.22*bed.g));
        float hue=mix(.29+.70*smoothstep(.11,.95,front.x),1.,dual);
        vec3 margin=mix(dye.rgb/max(.006,amount),rimOD,hue);
        depth=mix(depth,margin*load*feather,bank);
    }
    // Iron gall starts paler and develops a darker, cooler line as the film recedes.
    depth*=1.-.26*traits.z*(1.-fraction);
    depth+=traits.z*fraction*amount*vec3(.08,.14,.20);
    // A soft shoulder models diffuse return from the paper under very heavy pools.
    vec3 d=depth/(1.+.053*max(vec3(0.),depth-.88));
    vec3 ink=vec3(.022,.017,.026)+.978*exp(-d);
    vec3 col=paper*min(ink,vec3(1.));
    float cover=smoothstep(.01,.29,amount);
    vec2 lamp=uLight*vec2(.94,.71)+.35*(uv-.5);
    // Distinct from a colourless wet reflection. Only concentrated surface dye
    // produces the complementary metallic band. Sizing and the nib both matter.
    if(finish.w>.002){
        vec3 metal=finish.rgb/finish.a;
        float power=clamp(finish.a/max(.04,amount),.07,2.1);
        float strength=finish.a*(1.-.80*sunk)*(1.-.32*pen)*(.62+.38*fraction)*(1.+.76*edge+.48*bed.b+.29*bed.g);
        // A thin ridge can have a high surface concentration even when the
        // mean dose is low. The reflection remains angle- and paper-dependent.
        strength+=power*bank*smoothstep(.12,.76,front.x)*min(1.38,front.y)*
                  (.70+1.79*fraction)*(.92+1.54*bed.b+.53*bed.g);
        float substrate=smoothstep(.38,1.,uReflect);
        float threshold=mix(1.49,1.19,substrate);
        float potential=strength*(.6+.4*uReflect)*mix(1.,1.35,smoothstep(1.,2.,power));
        float enabled=smoothstep(.43,1.04,power*(.13+.87*uReflect))+
                      .63*smoothstep(1.15,1.8,power);
        // On intermediate stocks a few locally smooth, dye-rich ridges
        // can reflect, even though most of the same stroke stays matte.
        float localSizing=uReflect+.15*(bed.b+bed.g)+.085*edge;
        float reflectivePatch=smoothstep(.395,.735,localSizing)*smoothstep(.28,.48,uReflect);
        enabled=max(enabled,reflectivePatch*.76);
        // Even a strongly sheening dye needs a concentrated surface film.
        enabled*=1.-smoothstep(.17,.82,sunk);
        float tint=smoothstep(threshold*.77,threshold*1.48,potential);
        vec2 normal=thread*.56+clamp(dif,-1.,1.)*.27+vec2(bed.b,bed.g)*.78;
        float incidence=exp(-3.2*dot(lamp-normal,lamp-normal));
        float lustre=clamp((.34+.71*incidence+.33*smoothstep(.3,1.,length(lamp)))*
                           (.19+.81*fraction+.12*(1.-damp)),0.,1.);
        vec3 reflection=metal*(.62+.56*incidence+bed.r*.28+speck*.19)+incidence*.068;
        col=mix(col,reflection,clamp(enabled*tint*lustre*cover*develop,.0,.94));
    }
    col=flakes(p,pixel,texture(uMica,q),damp,cover,lamp,col,bed);
    // Keep the sheet optically flat. The solver stores mobile water per
    // cell. Its gradient describes transport and would bevel the image.
    vec2 facet=lamp-thread*.065;
    float pigment=.028*exp(-16.*dot(facet,facet))*.22*traits.w*cover;
    if(h>.0004){
        // The same fibre hollows that admit the wet front in flux.glsl
        // hold small reflecting patches. Moisture in the sheet outlasts
        // the gloss as the free film is absorbed.
        float pools=smoothstep(-.045,.215,hollow+.030*soaked);
        float contact=smoothstep(.015,.61,h*(1.+.58*hollow));
        float imbibed=contact*mix(.52,1.,soaked);

        // Reflection belongs to the grain, independently of the shape
        // of a stroke. Absorbent stocks scatter more light into the paper.
        vec2 grain=vec2(.45*bed.a-.26*bed.g,.43*bed.g-.23*bed.r);
        float light=exp(-4.35*dot(lamp-grain,lamp-grain));
        float finishWet=mix(.24,1.,sqrt(uReflect))*(1.-.27*uWick);
        float wet=imbibed*finishWet*(.15+.85*pools)*(.012+.104*light);
        // Pockets connect across the grain as extra liquid arrives.
        wet+=finishWet*flooded*(.29+.71*pools)*(.029+.114*light);
        col+=vec3(.98,.994,1.)*wet*(1.-.54*col);
    }
    col+=vec3(1.,1.,.96)*pigment;
    color=vec4(clamp(col,0.,1.),1.);
}
