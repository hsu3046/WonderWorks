// SPDX-License-Identifier: GPL-3.0-only
// © 2026 AIB Inc. https://www.aib.vote
#include <metal_stdlib>
using namespace metal;
constant float3 sun = float3(-.40907,.1115,.9055);
constant float3 light = float3(4.9,2.71,1.16);
constant float3 skyLight = float3(.324,.429,.586);
constant float3 mist = float3(.183,.194,.24);
constant float pi=3.14159265;
constant float nearZ=.08;
constexpr sampler linearEdge(filter::linear,address::clamp_to_edge);
constexpr sampler trilinear(filter::linear,mip_filter::linear,address::clamp_to_edge);
struct Camera { float3 eye, right, up, forward; float4 lens; float4 shutter; };
struct Vertex { float3 p,n; float2 uv; float tint,kind; };
struct Raster { float4 pos [[position]]; float3 world,n; float2 uv; float tint; uint kind [[flat]]; };
struct Screen { float4 pos [[position]]; float2 uv; };
float sq(float x){return x*x;}
float hash(float2 p) {
    float3 q=fract(p.xyx*float3(.1031,.103,.0973));
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
}
float noise(float2 p){
    float2 a=floor(p),f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(hash(a),hash(a+float2(1,0)),f.x),mix(hash(a+float2(0,1)),hash(a+1),f.x),f.y);
}
float fbm(float2 p,int n=5){
    float y=0,a=.5;
    for(int i=0;i<n;i++){
        y+=a*noise(p);
        p=float2(.8*p.x-.6*p.y,.6*p.x+.8*p.y)*2.07+15.6;
        a*=.5;
    }
    return y;
}
float3 sky(float3 d) {
    float elevation=max(d.y,.003f), radius=length(d-sun);
    float3 haze=mix(float3(1.72,.623,.226),float3(.847,.361,.442),smoothstep(.03,.53,radius));
    float3 blue=float3(.11,.227,.522);
    float3 c=mix(haze,blue,1.-exp(-elevation*5.5));
    float2 p=d.xz/(elevation+.025)*float2(1.25,2.6);
    float cirrus=fbm(p*.85+fbm(.71*p)*1.3,7);
    float cover=smoothstep(.42,.628,cirrus)*smoothstep(.01,.24,elevation);
    float3 cloud=mix(float3(2.32,.87,.483),float3(.308,.244,.367),smoothstep(.45,.675,cirrus));
    c=mix(c,cloud,.84*cover);
    c+=float3(1,.625,.298)*(.007/(.002+radius*radius)+1.62*exp(-radius*6))*(1.-.59*cover);
    c+=float3(36,27,16)*(1-smoothstep(.010,.012,radius));
    return c;
}
// The far field only needs angular parallax. Trace a ridged heightfield once,
// storing both the sunlit snow and the atmosphere for the lake reflection.
float mountains(float2 p){
    float2 delta=(p-float2(-.096,2.35))*float2(1.05,1.35);
    float peak=max(0.,.74-length(delta)*.92)+max(0.,.26-length(p-float2(.54,2.53))*.6);
    float base=.065+.28*smoothstep(-1.9,.2,p.x);
    float2 q=p*3.15;
    float v=0,amp=.28;
    for(int i=0;i<8;i++){
        float ridge=1.-abs(2*noise(q)-1.);
        v+=amp*(ridge*ridge-.42);
        amp*=.48;
        q=float2(.87*q.x+.49*q.y,.87*q.y-.49*q.x)*2.06;
    }
    return max(.016,(base+peak+v)*(.09+.84*smoothstep(1.1,2.2,p.y))*.603);
}
kernel void backdrop(texture2d<half,access::write> env [[texture(0)]],uint2 gid [[thread_position_in_grid]]){
    float2 st=(float2(gid)+.5)/float2(env.get_width(),env.get_height());
    float a=(st.x-.5)*3.2, e=(st.y-.5)*1.52;
    float3 ray=float3(sin(a)*cos(e),sin(e),cos(a)*cos(e));
    float3 c=sky(ray);
    float2 dir=ray.xz;
    if(e<.51)for(float t=1.11;t<5.;){
        float2 p=dir*t;
        float h=mountains(p), y=t*ray.y;
        if(y<h){
            float lo=t-.014,hi=t;
            for(int j=0;j<6;j++){
                float m=(lo+hi)*.5;
                if(mountains(dir*m)>m*ray.y)hi=m;else lo=m;
            }
            p=dir*hi;
            h=mountains(p);
            float2 k=float2(.001,0.);
            float3 n=normalize(float3(mountains(p-k)-mountains(p+k),.002,mountains(p-k.yx)-mountains(p+k.yx)));
            float snow=smoothstep(.263,.404,h+(.48*n.y-.24)*.36+.092*noise(p*101));
            float l=saturate(dot(n,sun));
            for(float s=.007;s<.34;s*=1.7)if(mountains(p+sun.xz*s)>h+sun.y*s+.004){l*=.13;break;}
            float3 albedo=mix(float3(.067,.052,.064),float3(.91,.76,.69),snow);
            float3 rock=albedo*(skyLight*.8+light*l);
            float3 air=float3(.227,.211,.285)+float3(1,.49,.21)*.043/(.052+length(ray-sun));
            c=mix(rock,air,1-exp(-.124*t-.395*exp(-h*7)));
            break;
        }
        t+=clamp((y-h)*.14,.002,.014);
    }
    // Two broken bands of evergreen foothills give the far shore a silhouette.
    for(int i=0;i<2;i++){
        float angle=a+17.81*i;
        float woods=fbm(float2(angle*78.,e*13.+24.),5);
        float hill=fbm(float2(angle*4.,1.2),7);
        float treeLine=.009*noise(float2(angle*1064.,0.))+.002*noise(float2(angle*2544.,2.));
        float height=hill*(i==0?.121:.052)+treeLine-.015;
        float valley=smoothstep(-.025,height,e);
        float3 forest=mix(float3(.045,.054,.069),float3(.155,.118,.121),woods)*(.77+.47*woods);
        float3 veil=float3(.086,.096,.123)+float3(1,.51,.198)*(.025/(.089+abs(a+.424)));
        float3 bank=forest*(.54+.31*valley)+veil*(i==0?.91:.49);
        c=mix(c,bank,1.-smoothstep(height-.0005,height+.0005,e));
    }
    env.write(half4(half3(c),1),gid);
}
float3 landscape(texture2d<half> env,float3 d){
    float2 uv=.5+float2(atan2(d.x,d.z)/3.2,asin(clamp(d.y,-1.f,1.f))/1.52);
    return float3(env.sample(linearEdge,uv).rgb);
}
float3 direction(float2 uv,constant Camera& cam){
    float2 p=(uv*2.-1.)*cam.lens.xy+cam.lens.zw;
    return normalize(cam.forward+cam.right*p.x-cam.up*p.y);
}
vertex Screen screen(uint id [[vertex_id]]){
    float2 st=float2((id<<1)&2,id&2);
    return {float4(st*float2(2,-2)+float2(-1,1),.999999,1),st};
}
fragment half4 horizon(Screen s [[stage_in]],constant Camera& cam [[buffer(0)]],texture2d<half> env [[texture(0)]]){
    return half4(half3(landscape(env,direction(s.uv,cam))),1000);
}
float3 shadowUV(float3 p) {
    float u=dot(p.xz,float2(.911,.4116)), z=dot(p.xz,float2(-.4116,.911));
    return float3((u+70.)/540.,(100.-(p.y-.1122*z))/212.,(990.-z)/1120.);
}
vertex Raster shadow(uint i [[vertex_id]],const device Vertex* vertices [[buffer(0)]]){
    Vertex v=vertices[i];
    float3 q=shadowUV(v.p);
    return {float4(q.xy*float2(2,-2)+float2(-1,1),q.z,1),v.p,v.n,v.uv,v.tint,uint(v.kind)};
}
vertex Raster scene(uint i [[vertex_id]],const device Vertex* vertices [[buffer(0)]],constant Camera& cam [[buffer(1)]]){
    Vertex v=vertices[i];
    float3 p=v.p-cam.eye;
    float z=dot(p,cam.forward);
    float2 xy=(float2(dot(p,cam.right),-dot(p,cam.up))-cam.lens.zw*z)/cam.lens.xy;
    return {float4(xy.x,-xy.y,z-nearZ,z),v.p,v.n,v.uv,v.tint,uint(v.kind)};
}
float cutout(Raster v,texture2d_array<float> tex) {
    float a=tex.sample(trilinear,v.uv,v.kind-3).r;
    if(a<(v.kind==3?.524:.47))discard_fragment();
    return a;
}
fragment void cast(Raster v [[stage_in]],texture2d_array<float> tex [[texture(1)]]){
    if(v.kind==3||v.kind==4) cutout(v,tex);
}
constexpr sampler pcf(filter::linear,compare_func::less_equal,address::clamp_to_edge);
float lit(depth2d<float> shadowMap,float3 p,float bias){
    float3 q=shadowUV(p);
    return shadowMap.sample_compare(pcf,q.xy,q.z-bias/1120.);
}
float shade(depth2d<float> map,float3 p,float bias){
    float3 q=shadowUV(p);
    float2 k=float2(.63/float(map.get_width()),.63/float(map.get_height()));
    float z=q.z-bias/1120.;
    return .25*(map.sample_compare(pcf,q.xy+k,z)+map.sample_compare(pcf,q.xy-k,z)+
                map.sample_compare(pcf,q.xy+k*float2(1,-1),z)+map.sample_compare(pcf,q.xy+k*float2(-1,1),z));
}
float3 lacquer(float3 n,float3 ray,float rough){
    float3 h=normalize(sun-ray);
    float nH=saturate(dot(h,n)), nV=saturate(dot(-ray,n));
    float a2=sq(rough);
    float spec=.25*a2/sq(1.+nH*nH*(a2-1.));
    float f=.035+.965*pow(1.-saturate(dot(-ray,h)),5.);
    return light*spec*f*saturate(dot(n,sun))/(nV+rough);
}
fragment half4 surface(Raster v [[stage_in]],constant Camera& cam [[buffer(0)]],
    texture2d<half> env [[texture(0)]],texture2d_array<float> tex [[texture(1)]],depth2d<float> map [[texture(2)]]){
    float3 p=v.world,n=normalize(v.n), ray=normalize(p-cam.eye);
    float dist=distance(p,cam.eye);
    float2 uv=v.uv;
    float t=v.tint;
    float3 c;
    float shadow=shade(map,p,(v.kind<=1)?.59:.16);
    float3 incident=light*shadow;
    float ndl=saturate(dot(sun,n));
    if(v.kind==1) {
        float x=abs(uv.x);
        float2 st=uv*float2(2.4,.87);
        float wash=fbm(st*.53,4);
        float pebble=noise(p.xz*155),grain=noise(p.xz*37);
        float grit=(grain-.5)*.5+(pebble-.5)*.51;
        float track=smoothstep(.15,.4,abs(abs(x-1.76)-.83));
        float wet=smoothstep(.28,.67,wash+.14*(1-track)+.17*grit);
        float wear=1.-smoothstep(.012,.05,abs(noise(st*.78)-.47));
        float patch=fbm(uv*float2(3.15,.818),3);
        float albedo=(.047+.031*track+.067*grit+.022*wash)*(1.-.23*wet-.14*wear)*(.64+.78*patch);
        float3 road=albedo*float3(.92,.924,.986);
        float edge=min(.1,fwidth(x))+.001;
        float line=1.-smoothstep(.054-edge,.054+edge,abs(x-.107)+grit*.016);
        float side=1.-smoothstep(.059-edge,.059+edge,abs(x-3.53)+grit*.021);
        float paint=saturate(1.07-.56*grain+1.2*grit-.15*patch);
        road=mix(road,float3(.62,.33,.06),line*paint);
        road=mix(road,float3(.73,.746,.67),side*paint);
        road=mix(road,float3(.22,.146,.091)*(.8+grit),smoothstep(3.68,3.9,x+grit*.19));
        float3 normal=normalize(n+float3(grit,0,grain-.5)*(.14-.069*wet));
        float3 r=reflect(ray,normal);
        float fresnel=pow(1.-abs(ray.y),5.);
        c=road*(skyLight*.74+incident*(.12+ndl));
        c+=shadow*lacquer(normal,ray,mix(.163,.042,wet))*(.38+.8*wet);
        c+=fresnel*(.04+.18*wet)*float3(.51,.428,.411)*(.26+.74*shadow);
    } else if(v.kind==10) {
        float2 q=p.xz+cam.shutter.x*float2(.34,.13);
        float chop=noise(q*float2(1.24,9.2))-.5;
        float3 ripples=normalize(float3(.038*(noise(q*6)-.5),1,.124*chop+.048*(noise(q*1.8)-.5)));
        float3 reflected=reflect(ray,ripples);
        c=landscape(env,reflected)*float3(.64,.71,.76)+float3(.046,.087,.083);
        c+=shadow*lacquer(ripples,ray,.021)*.72;
    } else if(v.kind==3||v.kind==4) {
        float a=cutout(v,tex);
        float transmit=pow(saturate(dot(ray,sun)),6.);
        float3 leaves=v.kind==3?float3(.037,.074,.054):mix(float3(.44,.081,.006),float3(.84,.512,.042),saturate(t-.44));
        if(t<.54)leaves=mix(float3(.104,.154,.043),leaves,smoothstep(.22,.54,t));
        float ao=.42+.58*uv.y;
        c=leaves*t*ao*(skyLight*.57+incident*(.19+.3*abs(dot(sun,n))+.57*transmit))*(.18+.82*a);
    } else if(v.kind==2) {
        float2 bark=float2(uv.x*31,p.y*2);
        float grain=fbm(bark,4);
        float3 wood=mix(float3(.039,.023,.017),float3(.31,.222,.151),grain*grain*1.5);
        float rim=pow(1.-abs(dot(ray,n)),3.);
        c=wood*(.47+.58*t)*(skyLight*.68+incident*(ndl+rim*.43));
    } else if(v.kind==5) {
        c=mix(float3(.074,.089,.029),float3(.53,.335,.082),t*.68)*(.16+.84*uv.y)*(skyLight*.43+incident*.63);
    } else if(v.kind==7) {
        c=float3(.21,.226,.24)*t*(skyLight*.63+incident*(.14+ndl));
        c+=landscape(env,reflect(ray,n))*.09+shadow*lacquer(n,ray,.13);
    } else if(v.kind==8) {
        c=mix(float3(.143,.046,.014),float3(.72,.329,.039),t*t)*(skyLight*.58+incident*.32);
    } else if(v.kind==9) {
        c=float3(1.45,.54,.08);
    } else {
        float2 q=p.xz+p.y*float2(.32,.74);
        float grain=fbm(q*4.13,4)+.18*noise(q*108);
        float3 earth=mix(float3(.063,.052,.02),float3(.35,.19,.086),grain);
        float mineral=fbm(q*2.74+.024*noise(q*11),6);
        float seams=(1.-smoothstep(.003,.027,abs(mineral-.39)));
        float3 stone=mix(float3(.029,.031,.033),float3(.392,.326,.27),grain*mineral*1.6)*(.99-.29*seams);
        if(v.kind==6){
            float3 bumpy=normalize(n+.49*float3(mineral-.5,grain-.5,noise(q*26)-.5));
            ndl=saturate(dot(sun,bumpy));
        }
        float3 base=v.kind==6?stone*t:earth;
        c=base*(skyLight*(.26+.47*saturate(n.y))+incident*(.11+.89*ndl))*(.53+.67*grain);
    }
    return half4(half3(c),half(v.kind==10?-dist:dist));
}
// Integrate sunlight through the shadow volume. Sample positions are denser
// near the driver to keep close shafts from sliding between trees.
fragment half4 air(Screen s [[stage_in]],constant Camera& cam [[buffer(0)]],
    texture2d<half> source [[texture(0)]],texture2d<half> env [[texture(1)]],depth2d<float> map [[texture(2)]]){
    float3 ray=direction(s.uv,cam);
    float4 pixel=float4(source.sample(linearEdge,s.uv));
    float dist=abs(pixel.a);
    float end=min(125.f,dist);
    float scatter=0.,jitter=hash(s.pos.xy+cam.shutter.y);
    for(int i=0;i<32;i++){
        float u=(float(i)+jitter)/32.,t=end*u*u;
        float3 p=cam.eye+ray*t;
        scatter+=lit(map,p,.075)*u*exp(-.022*t-.11*max(0.,p.y));
    }
    float radius=distance(ray,sun);
    float forward=.091+.128/(.023+radius*radius);
    float fog=exp(-.006*min(dist,300.f));
    if(pixel.a>850)fog=.946;
    if(pixel.a<0)fog=exp(-.0036*min(dist,196.f));
    float3 veil=mix(mist,float3(.31,.204,.164),.58*exp(-radius*3.));
    float3 c=mix(veil,pixel.rgb,fog);
    if(pixel.a>0&&pixel.a<850){
        // Blend the last visible slabs continuously into the same distant field
        // drawn behind the mesh. No hard horizon as a slab enters the frustum.
        float fade=smoothstep(142.,238.,dist);
        if(fade>0)c=mix(c,mix(veil,landscape(env,ray),.946),fade);
    }
    c+=float3(1,.517,.213)*forward*scatter*end*.000394;
    return half4(half3(c),1);
}

float soft(float x,float blur=.006){return smoothstep(-blur,blur,x);}
float3 cabin(float3 c,float2 uv,float3 sunset,float grain,float3 reflection,float3 rear) {
    float x=uv.x,y=uv.y;
    // The cowl and seam follow the curvature of the windshield.
    float hood=.855-.063*x+.058*sq(x-.65);
    float trim=y-hood;
    float3 leather=float3(.014,.017,.022)*(1.+.29*grain);
    float3 dash=leather+sunset*exp(-sq((x-.242)*5.8))*.091+reflection*.031;
    dash*=.38+.62*soft(.061-trim);
    dash*=.57+.43*soft(abs(trim-.024)-.004,.003);
    dash+=float3(.022,.018,.013)*exp(-sq((trim-.064)*330.));
    // Polished hood and recessed windshield gasket.
    float sill=trim+.016*smoothstep(.106,.41,x);
    float3 lip=reflection*.23+sunset*.16*exp(-sq((x-.24)*4.8));
    c=mix(c,lip,soft(sill,.004));
    dash*=.51+.49*soft(trim-.008,.003);
    c=mix(c,dash,soft(trim,.004));
    float2 wheel=(uv-float2(.51,1.211))*float2(2.39,1.);
    float ring=length(wheel)-.395;
    float3 rim=leather*.55+float3(.024,.022,.021)*exp(-sq(48.*(ring-.027)));
    rim+=sunset*.26*exp(-sq((ring-.04)*74.))*saturate(-wheel.x*4.+.17);
    c=mix(c,rim,soft(.046-abs(ring),.014));
    float binnacle=length((uv-float2(.512,1.11))*float2(1.74,1.));
    c=mix(c,leather*.45+float3(.039,.034,.03)*exp(-sq((binnacle-.208)*115.)),soft(.212-binnacle,.011));
    for(int i=0;i<2;i++){
        float2 q=(uv-float2(.451+.123*i,1.07))*float2(2.39,1.);
        float r=length(q);
        c+=float3(.13,.123,.111)*exp(-sq((r-.119)*175.));
        c+=float3(.42,.233,.081)*exp(-sq((r-.096)*163.))*pow(.5+.5*cos(atan2(q.x,q.y)*55.),3.);
    }
    float post=x-.385*(y-.377)+.041*sq(y);
    float3 pillar=leather*(.47+exp(-sq(40.*(post+.029))));
    pillar+=sunset*.065*exp(-sq(85.*(post+.009)));
    pillar*=.47+.53*soft(abs(post+.071)-.003);
    c=mix(c,pillar,soft(-post)*soft(post+.102));
    float mirror=length((uv-float2(.032,1.006))*float2(2.19,1.));
    c=mix(c,leather*.47,soft(.193-mirror));
    c=mix(c,rear*.44+float3(.014,.021,.027),soft(.164-mirror));
    return c;
}
float3 film(float3 x){
    x=max(x,0.);
    float3 a=x*(2.51*x+.03),b=x*(2.43*x+.59)+.14;
    return pow(saturate(a/b),float3(.45455));
}
fragment half4 lens(Screen s [[stage_in]],constant Camera& cam [[buffer(0)]],
    texture2d<half> sceneTex [[texture(0)]],texture2d<half> behind [[texture(1)]],
    depth2d<float> map [[texture(2)]], texture2d<half> raw [[texture(3)]]){

    float2 uv=s.uv,st=uv-.5;
    float2 sunAt=.5+.5*float2(dot(sun,cam.right),-dot(sun,cam.up))/(dot(sun,cam.forward)*cam.lens.xy);
    float2 scale=float2(2.39,1.);
    float2 q=(uv-sunAt)*scale;
    float off=length(q);
    float3 c=float3(sceneTex.sample(trilinear,uv,level(0)).rgb);
    // A small lateral colour shift grows toward the anamorphic frame edges.
    float2 shift=st*dot(st,st)*.0028;
    c.r=float(sceneTex.sample(trilinear,uv+shift,level(0)).r);
    c.b=float(sceneTex.sample(trilinear,uv-shift,level(0)).b);
    float3 glow=0.;
    for(int i=2;i<9;i++)
        glow+=float3(sceneTex.sample(trilinear,uv,level(float(i))).rgb)/7.;
    // Sample distributed points on the solar disc over the shutter interval.
    float theta=cam.shutter.y*2.399963;
    float2 offset=float2(cos(theta),sin(theta))*sqrt((cam.shutter.y+.5)*cam.shutter.z);
    float2 disk=sunAt+offset*.0062/cam.lens.xy;
    float direct=float(raw.sample(linearEdge,disk).a>850);
    if(any(disk<0.)||any(disk>1.))direct=shade(map,cam.eye,.01);
    float3 shine=float3(1.,.487,.161)*(.045+.955*direct);
    float grain=hash(s.pos.xy)-.5;
    float3 refl=float3(sceneTex.sample(trilinear,float2(uv.x,.2),level(5)).rgb);
    c=mix(c,glow,.063);
    c+=shine*(.009/(.014+off*off)+.042*exp(-off*2.));
    float dust=pow(noise(uv*float2(590,261)),14.)+.25*pow(noise(uv*float2(181,83)),11.);
    c+=shine*exp(-3.4*off)*dust*1.18;
    float dash=abs(uv.y-.725-.074*sq(uv.x-.44));
    c+=float3(.028,.022,.017)*exp(-dash*58.)*(.34+direct);
    float2 mirrorUV=(uv-float2(.032,.947))*float2(5.7,5.2)+.5;
    float4 back=float4(behind.sample(trilinear,mirrorUV,level(3.15)));
    float3 rear=mix(back.rgb,mist,.68*smoothstep(5.,85.,abs(back.a)));
    c=cabin(c,uv,shine,grain,refl,rear);
    float streak=(.36*exp(-abs(q.y)*174.)+.053*exp(-abs(q.y)*39.))*exp(-abs(q.x)*2.1);
    c+=float3(.23,.371,.68)*streak*direct;
    for(int i=0;i<5;i++){
        float t=float(i)*.478-.35;
        float r=length((st+(sunAt-.5)*t)*float2(2.97,1.));
        float size=.024+.073*fract(i*.628);
        float3 tint=i%2==1?float3(.17,.385,.29):float3(.59,.205,.065);
        c+=tint*direct*(.043*soft(size-r)+.058*exp(-sq(102.*(r-size))));
    }
    float vignette=1.-.84*dot(st,st);
    c=film(c*.67*vignette);
    c=mix(float3(dot(c,float3(.21,.72,.07))),c,1.09);
    c+=float3(.019,.036,.056)*pow(1.-saturate(c),float3(3.));
    return half4(half3(c*cam.shutter.z),half(cam.shutter.z));
}
kernel void finish(texture2d<half,access::read> src [[texture(0)]],texture2d<float,access::write> out [[texture(1)]],
                   uint2 id [[thread_position_in_grid]],constant uint &frame [[buffer(0)]]){
    if(id.x>=out.get_width()||id.y>=out.get_height())return;
    float3 c=float3(src.read(id).rgb);
    c+=(hash(float2(id)+float2(frame%229,frame%173))-.5)*.017;
    out.write(float4(c,1),id);
}
