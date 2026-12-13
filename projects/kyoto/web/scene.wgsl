// SPDX-License-Identifier: GPL-3.0-only
// © 2026 AIB Inc. · Kyoto After Rain
diagnostic(off, derivative_uniformity);

struct View {
    eye: vec4f,
    right: vec4f,
    up: vec4f,
    forward: vec4f,
}
struct Camera {
    live: View,
    a: View,
    b: View,
    // shot, time, reflected, width
    params: vec4f,
    // plate A, plate B, interpolation, motion blur
    plates: vec4f,
    // scene origin, dissolve factor
    origin: vec4f,
}
struct Vertex {
    @location(0) p: vec3f,
    @location(1) color: vec4f,
    @location(2) normal: vec4f,
    @location(3) uv: vec2f,
}
struct Pixel {
    @builtin(position) clip: vec4f,
    @location(0) p: vec3f,
    @location(1) color: vec3f,
    @location(2) normal: vec3f,
    @location(3) uv: vec2f,
    @location(4) @interpolate(flat) kind: i32,
}

@group(0) @binding(0) var<uniform> cam: Camera;
@group(0) @binding(1) var linearS: sampler;
@group(0) @binding(2) var repeatS: sampler;
@group(0) @binding(3) var maps: texture_2d_array<f32>;
@group(0) @binding(4) var glyph: texture_2d_array<f32>;
@group(0) @binding(5) var foliage: texture_2d_array<f32>;
@group(0) @binding(6) var atlas: texture_2d_array<f32>;
@group(0) @binding(7) var closeups: texture_2d_array<f32>;
@group(0) @binding(8) var gallery: texture_2d_array<f32>;
@group(1) @binding(0) var<storage,read> lights: array<vec4f>;
@group(1) @binding(1) var shadows: texture_2d_array<u32>;
@group(1) @binding(2) var city: texture_2d_array<f32>;
@group(1) @binding(3) var reflected: texture_2d<f32>;
const Timber: i32 = 0;
const Emit: i32 = 1;
const Paving: i32 = 2;
const Water: i32 = 3;
const City: i32 = 4;
const Leaves: i32 = 5;
const Roof: i32 = 6;
const Road: i32 = 7;
const Vermilion: i32 = 8;
const Land: i32 = 9;
const Stone: i32 = 10;
const Moss: i32 = 11;
const Soil: i32 = 12;
const Bark: i32 = 13;
const Bronze: i32 = 14;
const Paper: i32 = 15;
const Shop: i32 = 16;
const Metal: i32 = 17;
const Paint: i32 = 18;
const Tile: i32 = 19;
const Shaft: i32 = 20;
const Glass: i32 = 21;
const Fabric: i32 = 22;
const Shoji: i32 = 23;
const Wall: i32 = 24;
const Lantern: i32 = 25;
const Sprig: i32 = 26;
const Facade: i32 = 27;
const Lacquer: i32 = 28;
const Ink: i32 = 29;
const CarEast: i32 = 30;
const LampEast: i32 = 31;
const CarWest: i32 = 32;
const LampWest: i32 = 33;
const Letter: i32 = 40;

fn project(p:vec3f)->vec4f {
    var d=p-cam.live.eye.xyz;
    if cam.params.z>0. { d.z-=2*p.z; }
    let z=dot(d,cam.live.forward.xyz);
    let xy=vec2f(dot(d,cam.live.right.xyz)/1.125,dot(d,cam.live.up.xyz)/.6328125);
    // Pixel shifts are zero during flight. Paused samples cover a rotated grid.
    return vec4f(xy+vec2f(cam.live.eye.w,cam.live.right.w)*z,z-.055,z);
}

@vertex fn geometry(v:Vertex)->Pixel {
    var p=v.p;
    let k=i32(v.color.w);
    if(k==Sprig || k==Leaves) {
        let phase=cam.params.y*(6.2831853/37.);
        let wave=.038*sin(phase*11.+dot(p.xy,vec2f(.43,.51)))+.016*sin(phase*26.+p.z);
        p+=vec3f(wave,wave*.49,0.)*v.uv.y;
    } else if(k>=CarEast && k<=LampWest) {
        p.x+=select(-1.,1.,k<=LampEast)*clamp((cam.params.y-30.54)*5.,-9.,7.5);
    }
    // Reject entire wet triangles before rasterizing the reflection.
    let wet=k==Paving || k==Water || k==Road || k==Paint;
    let clip=select(project(p),vec4f(0.,0.,-1.,1.),cam.params.z>0. && wet);
    return Pixel(clip,p,v.color.rgb,v.normal.xyz,v.uv,k);
}

// Each slice holds the six faces of one static light. Depth is packed in
// 16 bits, with face-local clamping to avoid sampling an adjacent face.
fn visibilityPCF(index:u32,toPoint:vec3f)->f32 {
    let m=abs(toPoint);
    let axis=select(select(2,1,m.y>m.z),0,m.x>m.y && m.x>m.z);
    let pos=select(select(toPoint,toPoint.zxy,axis==1),toPoint.yzx,axis==0);
    let d=abs(pos.z);
    if(d<.415) {return 1.;}
    let face=2*axis+i32(pos.z<0.);
    let tile=vec2i(face%3,face/3)*160;
    let uv=pos.xy*vec2f(.5,-.5)/d+.5;
    let z=u32(65535.*(1.-.375/(d*.989-.024)));
    // Interpolate comparisons, not depths, for continuous sub-texel shadows.
    let p=clamp(uv*160.-.5,vec2f(0),vec2f(158.9999));
    let w=fract(p);
    let xy=tile+vec2i(p);
    let hits=vec4f(vec4<bool>(textureLoad(shadows,xy,index,0).x>=z,
                   textureLoad(shadows,xy+vec2i(1,0),index,0).x>=z,
                   textureLoad(shadows,xy+vec2i(0,1),index,0).x>=z,
                   textureLoad(shadows,xy+vec2i(1),index,0).x>=z));
    let visible=mix(mix(hits.x,hits.y,w.x),mix(hits.z,hits.w,w.x),w.y);
    return .146+.854*visible;
}

struct Light {diffuse:vec3f, specular:vec3f}
struct Relief {colour:vec3f, normal:vec3f, rough:f32, ao:f32}

fn reflection(uv:vec2f)->vec4f {
    let d=0.67/vec2f(textureDimensions(reflected));
    return .25*(textureSampleLevel(reflected,linearS,uv+d,0.)+
        textureSampleLevel(reflected,linearS,uv-d,0.)+
        textureSampleLevel(reflected,linearS,uv+vec2f(d.x,-d.y),0.)+
        textureSampleLevel(reflected,linearS,uv+vec2f(-d.x,d.y),0.));
}
fn hash(p:vec2f)->f32 {
    var q:vec3f= fract(vec3f(p.xyx)*vec3f(.1031,.103,.0973));
    q += dot(q, q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
}
fn noise(p:vec2f)->f32 {
    var i:vec2f=floor(p); var f:vec2f=fract(p);
    f=f*f*(3-2*f);
    return mix(mix(hash(i),hash(i+vec2f(1,0)),f.x),
               mix(hash(i+vec2f(0,1)),hash(i+1),f.x),f.y);
}
fn fine(p:vec2f)->f32 {
    return noise(p)*.51+noise(p*2.32)*.27+noise(p*5.25)*.15+noise(p*12.5)*.07;
}
fn sky(ray:vec3f, shot:i32)->vec3f {
    var uv:vec2f=ray.xy*5;
    var h:f32=ray.z;
    var cloud:f32=fine(ray.xy/(abs(h)+.12)*vec2f(.91,2.31));
    var haze:vec3f=select(vec3f(.088,.192,.315),vec3f(.159,.189,.256),shot==3);
    var c:vec3f=mix(haze,vec3f(.009,.034,.097),smoothstep(-.09,.654,h));
    c *= .58+cloud*.78;
    var hills:f32=.019+fine(uv*1.43)*.119;
    var ridge:f32=.008+fine(uv*2.42+13.)*.098;
    c+=vec3f(.11,.058,.029)*exp(-10.*abs(h-.053))*(.29+.71*cloud);
    var mist:vec3f=vec3f(.08,.115,.163)+.033*cloud;
    c=mix(mist,c,smoothstep(hills-.003,hills+.003,h));
    c=mix(vec3f(.021,.048,.076)+.028*cloud,c,smoothstep(ridge-.002,ridge+.002,h));
    if(shot==3){
        var beam:f32=abs(ray.x-.04-.15*ray.z);
        c+=vec3f(.084,.361,.814)*exp(-beam*61.)*exp(-abs(h)*2.57);
    }
    return c*c;
}

fn lighting(p:vec3f, n:vec3f, v:vec3f, rough:f32, gloss:f32, shot:i32)->Light {
    var up:f32=.5+.5*n.z;
    var ambient:vec3f=mix(vec3f(.038,.031,.028),vec3f(.125,.164,.229),up);
    if(shot==0) { ambient*=.43; }
    if(shot==3) { ambient*=.79; }
    var result:Light=Light(ambient,vec3f(0));
    var cell:vec2i=vec2i(floor(p.xy*.125))+vec2i(16,40);
    if(any(cell<vec2i(0))||any(cell>=vec2i(32,128))) { return result; }
    var v_range:vec2i=vec2i(lights[cell.x+cell.y*32].xy);
    var nv:f32=saturate(dot(n,v));
    var fresnel:f32=.047+.74*pow(1.-nv,5.);
    var alpha:f32=max(.041,rough*rough);
    var alpha2:f32=alpha*alpha;
    for(var i:i32=0;i<v_range.y;i++){
        var at:i32=v_range.x+2*i;
        var source:vec4f=lights[at];
        var l:vec3f=source.xyz-p;
        var d2:f32=dot(l,l);var r2:f32=source.w*source.w;
        if(d2>=r2) { continue; }
        var cut:f32=1.-d2/r2;
        var irradiance:vec3f=lights[at+1].rgb*cut*cut/(.68+d2);
        irradiance*=visibilityPCF(u32(lights[at+1].w),-l+n*(.018+.012*sqrt(d2)));
        var wi:vec3f=l*inverseSqrt(max(.00001,d2));
        var nl:f32=saturate(dot(n,wi));
        result.diffuse+=irradiance*(.115+.885*nl);
        var h:vec3f=normalize(wi+v+vec3f(0,.000001,0));
        var nh:f32=saturate(dot(n,h));
        var denom:f32=nh*nh*(alpha2-1.)+1.;
        var dist:f32=alpha2/(3.14159265*denom*denom+.00001);
        var visibility:f32=1./(4.*(nv*(1.-alpha)+alpha)*(nl*(1.-alpha)+alpha)+.006);
        result.specular+=irradiance*nl*min(dist*visibility,12.)*fresnel*gloss;
    }
    return result;
}

fn material(materialId:i32, st:vec2f, n:vec3f, posDx:vec3f, posDy:vec3f, strength:f32)->Relief {
    var idx:u32=u32(materialId*3);
    var colour:vec3f=textureSample(maps,repeatS,st,idx).rgb;
    var normal:vec3f=textureSample(maps,repeatS,st,idx+1).rgb*2.-1.;
    var arm:vec3f=textureSample(maps,repeatS,st,idx+2).rgb;
    var dx:vec2f=dpdx(st);var dy:vec2f=dpdy(st);
    var a:vec3f=cross(posDy,n);var b:vec3f=cross(n,posDx);
    var tangent:vec3f=a*dx.x+b*dy.x;
    var binormal:vec3f=a*dx.y+b*dy.y;
    var area:f32=max(dot(tangent,tangent),dot(binormal,binormal));
    var bump:vec3f=(tangent*normal.x-binormal*normal.y)*inverseSqrt(max(1.e-19,area));
    // Unresolved normal-map detail widens a specular highlight instead of sparkling.
    let variance=max(0.,1.-dot(normal,normal));
    return Relief(colour,normalize(n+strength*bump),sqrt(arm.g*arm.g+.16*variance),arm.r);
}

fn cityBlock(p:vec3f, n:vec3f, v:vec3f, base:vec3f, d:f32, street:bool, st:vec2f)->vec3f {
    var seed:f32=hash(floor(base.rg*491.));
    if(abs(n.z)>.73){
        var pt:vec2f=p.xy*(.25+seed*.26);
        var edge:vec2f=abs(fract(pt)-.5);
        var seam:f32=smoothstep(.459,.498,max(edge.x,edge.y));
        var unit:vec2f=abs(fract(pt*.37+seed)-.5);
        var grille:f32=(1.-smoothstep(.12,.14,unit.x))*(1.-smoothstep(.23,.24,unit.y));
        var louver:f32=mix(.56+.29*sin(pt.y*43.),.56,smoothstep(.04,.18,fwidth(pt.y)));
        var scan:vec3f=textureSample(maps,repeatS,pt*.47,15).rgb;
        var puddle:f32=smoothstep(.31,.68,noise(pt*.61)*.62+.38*scan.g);
        var wet:f32=pow(1.-saturate(v.z),3.)*puddle;
        var roof:vec3f=base*base*vec3f(.29,.365,.49)*(.27+.84*scan-.29*seam);
        return roof*mix(1.,louver,grille)+vec3f(.016,.032,.055)*wet;
    }
    if(st.x<0.) { return base*base*.13; }
    var id:vec2f=floor(st);var uv:vec2f=fract(st);
    var unit:vec2f=floor(base.rg*752);
    var row:f32=hash(vec2f(id.y,unit.x));
    var variant:f32=hash(id+unit);
    var style:u32=u32(round(base.r*684.))%4;
    var cell:u32=style*4+min(3u,u32(variant*4.));
    var photo:vec3f=textureSampleGrad(atlas,linearS,vec2f(uv.x,1.-uv.y),cell,dpdx(st),dpdy(st)).rgb;
    var luma:f32=dot(photo,vec3f(.24,.61,.15));
    var light:f32=hash(id+unit+39.);
    var occupied:f32=select(smoothstep(.42,.88,light),smoothstep(.21,.68,row)*(.53+.47*light),style==1);
    var pane:vec2f=abs(uv-.5);
    var glass:f32=(1.-smoothstep(.339,.42,pane.x))*(1.-smoothstep(.268,.359,pane.y));
    var warmth:f32=smoothstep(.041,.265,photo.r-photo.b);
    var paint:vec3f=mix(vec3f(.066,.095,.147),base*base*.77,.49);
    var ambient:vec3f=paint*(.74+.31*n.y+.3*row);
    var exterior:vec3f=photo*photo*ambient;
    var bulb:f32=pow(luma,2.6)*(.38+.62*glass+.38*warmth);
    var lightTint:vec3f=mix(vec3f(.79,.9,1.08),vec3f(1.18,.845,.536),hash(id+seed)*.76);
    var interior:vec3f=photo*lightTint*bulb*(.06+occupied*(select(2.28,1.54,street)));
    var reflection:f32=pow(1.-saturate(dot(n,v)),2.);
    var spec:vec3f=vec3f(.013,.026,.051)*reflection*glass*(.4+.87*row);
    var c:vec3f=exterior+interior+spec;
    // Conserve small lit windows as their highlights fall below one pixel.
    var coverage:f32=smoothstep(.052,.59,max(fwidth(st.x),fwidth(st.y)));
    var warm:vec3f=mix(vec3f(1.12,.55,.21),vec3f(.58,.82,1.1),smoothstep(.33,.82,seed));
    var avg:vec3f=warm*(.002+.115*occupied*occupied)+paint*.072;
    var v_point:f32=smoothstep(.44,.91,variant)*occupied;
    var windows:f32=(1.-smoothstep(.23,.37,pane.x))*(1.-smoothstep(.17,.33,pane.y));
    c+=warm*v_point*windows*(.13+.62*smoothstep(90.,370.,d));
    return mix(c,avg,coverage*.76);
}

fn river(p:vec3f, uv:vec2f, t:f32, eye:vec3f, aerial:bool)->vec3f {
    // Low swells carry long ribbons of light. Distance-limited capillary waves ride on top.
    var g:vec2f=p.xy;
    var a:vec2f=g*vec2f(1.12,3.91)+vec2f(.47,-1.45)*t;
    var b:vec2f=g*vec2f(2.82,7.71)+vec2f(-.59,1.8)*t;
    var c:vec2f=g*vec2f(5.67,18.58)+vec2f(.392,.778)*t;
    var chop:f32=1.-smoothstep(.05,1.67,length(fwidth(c)));
    var slope:f32=(noise(a)-.5)*.83+(noise(b)-.5)*.41+(noise(c)-.5)*chop*.32;
    var offset:vec2f=vec2f(.038*(noise(b*.65)-.5),slope*.241);
    if(aerial) { offset*=vec2f(.49,.28)*(1.-.84*smoothstep(.42,3.8,length(fwidth(a)))); }
    var coord:vec2f=uv+offset*mix(.23,1.,smoothstep(.18,.91,1.-eye.z));
    var r:vec3f=reflection(coord).rgb;
    r+=vec3f(textureSampleLevel(reflected,linearS,coord+vec2f(.0017,.0048),0.).rgb)*.39;
    r+=vec3f(textureSampleLevel(reflected,linearS,coord-vec2f(.0017,.0048),0.).rgb)*.39;
    var fresnel:f32=pow(1.-saturate(eye.z+.126*slope),4.);
    var reflection:vec3f=vec3f(.00094,.00297,.0041)+r*(.176+.536*fresnel)*
           (.72+.37*noise(g+vec2f(0,t*.42)));
    if(aerial) {
        // Trace the reflected sight line to the height of the bridge lanterns.
        // A broad lobe in the direction of travel breaks into ribbons on ripples.
        var hit:vec2f=g-eye.xy*7.62/max(.04,eye.z);
        var cross:f32=abs(hit.x+49.+slope*1.7);
        var dx:f32=abs(cross-round(cross*.1)*10.);
        var dy:f32=min(min(abs(hit.y-342.),abs(hit.y-487.)),min(abs(hit.y-658.),abs(hit.y-812.)));
        var waves:f32=noise(a)+.5*noise(b);
        var ribbon:f32=exp(-dx*dx*.75-dy*dy*.004)*smoothstep(.27,1.22,waves);
        var bank:f32=exp(-.27*pow(abs(cross-17.),2.))*smoothstep(.36,1.25,waves);
        reflection+=vec3f(.003,.009,.018)*(.6+.51*waves);
        reflection+=vec3f(.84,.57,.32)*(.43*ribbon+.065*bank)*(1.-smoothstep(1.3,5.,length(fwidth(g))));
    }
    return reflection;
}

// Distances on curved surfaces are in metres. Preserve subpixel highlights
// without turning fine seams into one-pixel black lines in the distance.
fn strip(dist:f32, radius:f32, footprint:f32)->f32 {
    var aa:f32=max(.0001,footprint*.56);
    return (1.-smoothstep(max(0.,radius-aa),radius+aa,abs(dist)))*min(1.,radius/aa);
}
fn towerShell(p:vec3f, n:vec3f, v:vec3f)->vec3f {
    var turn:f32=6.28318530718;
    var az:f32=atan2(p.x,-p.y)/turn+.5;
    var canopy:bool=p.z>94.999;
    var h:f32=select(p.z-37.,(p.z-95.)*2.156,canopy);
    var rowHeight:f32=select(2.41666667,2.155,canopy);
    var rows:f32=h/rowHeight;
    var count:f32=select(12.,64.,canopy);
    var ring:f32=floor(rows);
    var grid:vec2f=vec2f(az*count+(select(.5*(ring%2.),0.,canopy)),rows);
    var bay:vec2f=floor(grid);
    var panel:vec2f=fract(grid);
    var size:vec2f=vec2f(length(p.xy)*turn/count,rowHeight);
    var fromEdge:vec2f=(panel-.5)*size;
    var edge:vec2f=size*.5-abs(fromEdge);
    var fp:vec2f=vec2f(length(fwidth(p.xy)),max(.0005,fwidth(h)));
    var panelTone:f32=hash(bay+31.);
    var uv:vec2f=vec2f(az*16.,p.z*.176);
    var scan:vec3f=textureSample(closeups,repeatS,uv,1).rgb;
    var grain:f32=clamp(1.+(scan.g-.921)*2.35,.66,1.24);
    var g:vec2f=vec2f(az*39.,p.z*.129);
    var runs:f32=.55*noise(g)+.29*noise(g*vec2f(5.1,2.3))+.16*noise(g*vec2f(17.,4.4));
    var wash:f32=1.-.22*smoothstep(.48,.82,runs)*(.28+.72*panel.y);
    var vertical:f32=strip(edge.x,.009,fp.x);
    var weld:f32=strip(edge.y,.017,fp.y);
    var bevel:f32=strip(edge.y-.026,.015,fp.y)*sign(fromEdge.y);
    var stain:f32=exp(-edge.y*7.)*(.058+.19*runs);
    var fittings:f32=length(vec2f((fract(grid.x*12.+.5)-.5)*size.x/12.,edge.y-.063));
    var studs:f32=strip(fittings,.021,max(fp.x,fp.y));
    var join:f32=(1.-.41*weld-.29*vertical+.16*bevel-.34*studs-stain);
    // Grazing white floodlights leave headroom for enamel grain at the centre.
    var radial:vec3f=normalize(vec3f(p.xy,0.));
    var key:f32=dot(radial,normalize(vec3f(.49,-1.,0.)));
    var top:f32=saturate((p.z-37.)/58.);
    var pools:f32=.5+.5*cos(az*turn*8.);
    var uplight:f32=(.55+.45*pools)*pow(1.-top,3.);
    var downlight:f32=(.42+.58*pools)*pow(top,7.);
    var flank:f32=pow(saturate(.5+.5*key),2.);
    var paint:vec3f=mix(vec3f(.134,.147,.201),vec3f(.674,.53,.443),flank);
    paint+=vec3f(.61,.43,.294)*uplight+vec3f(.66,.341,.176)*downlight;
    paint+=vec3f(.043,.074,.134)*pow(1.-saturate(dot(n,v)),3.);
    if(canopy) {
        var bands:f32=strip(edge.x,.044,fp.x);
        var sheen:f32=.7+.3*sin(panel.x*3.14159);
        paint=vec3f(.968,.303,.087)*(.59+.47*flank)*sheen*(1.-.58*bands);
        paint*=.79+.21*smoothstep(0.,1.6,h);
    }
    var spec:f32=pow(saturate(dot(reflect(-v,n),normalize(vec3f(.21,-.96,-.15)))),30.);
    return paint*grain*wash*max(.23,join)*(.902+.18*panelTone)+vec3f(.156,.114,.079)*spec;
}

// Rain beads have a rounded highlight and a short wet tail. Suppress any
// pattern whose cells are smaller than the fragment footprint.
fn droplets(coord:vec2f)->vec3f {
    var cell:vec2f=coord*vec2f(57.,37.);
    var id:vec2f=floor(cell);
    var seed:f32=hash(id);
    var center:vec2f=.22+.56*vec2f(hash(id+34.),hash(id+81.));
    var delta:vec2f=(fract(cell)-center)*vec2f(1.,1.31);
    var r:f32=.038+.125*seed;
    var mask:f32=(1.-smoothstep(r*.57,r,length(delta)))*smoothstep(.52,.94,seed);
    mask*=1.-smoothstep(.11,.58,length(fwidth(cell)));
    return vec3f(delta/r*mask,mask);
}

@fragment fn surface(v_input:Pixel)->@location(0) vec4f {
    var k:i32=v_input.kind;var shot:i32=i32(cam.params.x);
    var p:vec3f=v_input.p;
    var mirror:bool=cam.params.z>0;
    if(mirror && p.z<.017) { discard; }
    var eye:vec3f=cam.live.eye.xyz;
    if(mirror) { eye.z=-eye.z; }
    var q:vec3f=eye-p; var posDx:vec3f=dpdx(p); var posDy:vec3f=dpdy(p);
    var d:f32=max(.0001,length(q));
    var view:vec3f=q/d;
    var n:vec3f=normalize(v_input.normal);
    if(dot(n,view)<0) { n=-n; }
    var uv:vec2f=v_input.clip.xy/cam.params.w;
    uv.y*=16./9.;
    var c:vec3f=v_input.color;
    var st:vec2f=v_input.uv;
    var lightOut:vec3f=vec3f(0.);
    if(k==Water){
        lightOut=river(p,uv,cam.params.y,view,shot==4);
    } else if(k==City || k==Facade) {
        lightOut=cityBlock(p,n,view,c,d,k==Facade,st);
        if(k==Facade){
            var l:Light=lighting(p,n,view,.48,.153,shot);
            var plaster:vec2f=vec2f(p.x+p.y,p.z)*vec2f(.357,.387);
            var worn:f32=textureSample(maps,repeatS,plaster,15).g;
            var tile:f32=.68+.32*smoothstep(.028,.104,min(fract(plaster.x*3.),fract(plaster.y*4.)));
            lightOut+=c*c*l.diffuse*(.049+.097*worn)*tile;
        }
    } else if(k==Land) {
        var world:vec2f=p.xy+cam.origin.xy;
        var block:vec2f=vec2f(74.,98.);
        var edge:vec2f=abs(fract(world/block+.5)-.5)*block;
        var lane:f32=min(edge.x,edge.y);
        var street:f32=1.-smoothstep(3.4,4.2,lane);
        var along:f32=select(world.x,world.y,edge.x<edge.y);
        var kerb:f32=1.-smoothstep(.08,.31,abs(lane-3.1));
        var lampDist:f32=abs(fract(along/18.)-.5)*18.;
        var lamps:f32=exp(-.094*(lampDist*lampDist+pow(abs(lane-3.4),2.)));
        var pavement:vec3f=vec3f(.005,.008,.013)*(.4+.71*noise(world*.28));
        lightOut=pavement+street*.004+vec3f(.245,.134,.072)*lamps*(.51+.48*noise(world*.85))+.041*kerb;
    } else if(k==LampEast || k==LampWest) {
        lightOut=c;
    } else if(k==Emit || k==Lantern || k==Paper || k==Shoji || k==Shop || k>=Letter+2){
        lightOut=c;
        if(k==Paper || k==Lantern){
            var grain:f32=.86+.18*noise(st*153.);
            var rib:f32=1.-.46*smoothstep(.874,.964,fract(p.z*32.));
            var hot:f32=pow(saturate(dot(n,view)),1.52);
            lightOut*=grain*(select(1.,rib,k==Lantern))*(.266+hot*.784);
        } else if(k==Shop || k==Shoji){
            var layer:u32=u32(max(0.,floor(st.y*.5)));
            if(shot==3 && k==Shoji) { layer=select(11u,9u,layer%2==0); }
            var tc:vec2f=vec2f(fract(st.x),1.-(st.y-2.*f32(layer)));
            var dx:vec2f=dpdx(st);var dy:vec2f=dpdy(st);
            if(st.x<0.) { lightOut=c*.015; }
            else {
                var image:vec3f=textureSampleGrad(atlas,linearS,tc,16+min(layer,15u),dx,dy).rgb;
                var tint:vec3f=mix(vec3f(1.),normalize(c)*1.3,.34);
                var glass:vec3f=vec3f(.022,.033,.061)*pow(1.-saturate(dot(n,view)),3.);
                lightOut=image*image*tint*(select(.48,1.36,k==Shop))*sqrt(length(c)) + glass;
                if(k==Shoji) {
                    var f:vec2f=fract(tc*vec2f(6,8));
                    var mullion:f32=smoothstep(.0,.067,min(f.x,f.y));
                    lightOut*=.66+.34*mullion;
                }
            }
        } else if(k>=Letter+2) {
            var word:f32=textureSample(glyph,linearS,st,u32(k-Letter)).a;
            lightOut= select(mix(c*.743,vec3f(.016,.008,.004),word),mix(c*.073,vec3f(3.7,2.96,2.31),word),k%3==0);
        }
    } else if(k==Leaves || k==Sprig) {
        var layer:u32=u32(floor(st.x*.5));
        var coord:vec2f=vec2f(st.x-2.*f32(layer),st.y);
        var leaf:vec4f=textureSample(foliage,linearS,coord,layer+(select(4u,0u,k==Sprig)));
        if(leaf.a<mix(.39,.18,smoothstep(12.,82.,d))) { discard; }
        var pigment:vec3f=leaf.rgb/max(leaf.a,.01);
        var v_patch:f32=fine(p.xy*.27+p.z*.119);
        var sun:f32=.38+.56*abs(n.z)+.26*pigment.g;
        var irradiance:vec3f=vec3f(.131,.181,.237)*sun;
        if(shot==3){
            var pool:f32=pow(v_patch,2.37)*(.62+.57*sun);
            irradiance+=vec3f(1.48,1.072,.647)*pool;
        }
        if(d<43.) { irradiance+=lighting(p,n,view,.58,.13,shot).diffuse*.48; }
        if(k==Sprig) { c*=vec3f(1.,.67+.83*pigment.b,.77+.47*pigment.b); }
        var rim:f32=pow(1.-saturate(dot(n,view)),2.)*pigment.g;
        lightOut=c*c*irradiance*pow(pigment.r,2.)*(1.46+.67*rim)*(.56+.88*v_patch);
    } else if(k==Shaft) {
        lightOut=towerShell(p,n,view);
    } else if(k==Glass) {
        var ray:vec3f=reflect(-view,n);
        var reflectedSky:vec3f=sky(ray,shot);
        lightOut=reflectedSky*.53+vec3f(.013,.019,.024);
        if(shot==4 && p.z>99.9) {
            // Project the ray behind the exterior glass onto a recessed
            // cylindrical gallery. The outer jambs stay fixed as the eye moves.
            var az:f32=atan2(p.x,-p.y)/6.2831853+.5;
            var depth:f32=.94/max(.51,dot(n,view));
            var back:vec3f=p-view*depth;
            var theta:f32=atan2(back.x,-back.y)/6.2831853+.5;
            var room:vec2f=vec2f(theta*4.,clamp(1.-(back.z-99.98)/6.1,.012,.987));
            var image:vec3f=textureSample(gallery,repeatS,room,0).rgb;
            var rain:vec3f=droplets(vec2f(az*66.,p.z));
            var angle:f32=1.-saturate(dot(n,view));
            var edge:f32=abs(fract(az*64.+.5)-.5);
            var rib:f32=smoothstep(.011,.048,edge);
            var panel:f32=hash(vec2f(floor(az*64.),3.));
            var fresnel:f32=.15+.76*pow(angle,3.);
            var band:f32=exp(-abs(ray.z+.164)*12.);
            var reflectedUV:vec2f=vec2f(atan2(ray.x,ray.y)*.97,.524+ray.z*.52);
            var reflectedLights:vec3f=textureSample(gallery,repeatS,reflectedUV,0).rgb;
            var reflectedCity:vec3f=reflectedLights*reflectedLights*vec3f(.62,.76,1.04)*band;
            var stain:f32=textureSample(closeups,repeatS,vec2f(az*25.,p.z*.254),1).g;
            var behind:vec3f=image*image*vec3f(1.,.98,.95)*(.76+.35*panel);
            var gleam:vec3f=vec3f(.036,.061,.117)*(.75+.67*noise(st*.82));
            lightOut=(behind*(1.-fresnel)+fresnel*(reflectedCity+reflectedSky)+gleam)*(.37+.63*rib);
            lightOut*=.76+.26*stain+rain.z*.13;
            lightOut+=vec3f(.035,.056,.092)*strip(edge-.064,.012,fwidth(edge));
        }
    } else {
        var base:vec3f=c;
        var rough:f32=.58; var gloss:f32=.245; var occlusion:f32=1.;
        var bump:vec2f=vec2f(0.);
        var wet:f32=0.;
        var v_map:i32=-1;
        var strength:f32=.81;
        if(k==Timber || k==Ink) {v_map=1;strength=.61;}
        if(k==Paving){v_map=0;strength=.74;}
        if(k==Roof || k==Tile){v_map=3;strength=.86;}
        if(k==Road){v_map=4;strength=.42;}
        if(k==Stone || k==Wall){v_map=5;strength=.74;}
        if(k==Moss){v_map=6;}
        if(k==Soil){v_map=7;}
        if(k==Bark){v_map=8;}
        if(k==Vermilion || k==Lacquer || k==Letter || k==Letter+1){v_map=2;strength=.42;}
        if(v_map>=0) {
            var coord:vec2f=select(select(st,st.yx,v_map==2),vec2f(p.z*.53,st.x),k==Letter || k==Letter+1);
            var mat:Relief=material(v_map,coord,n,posDx,posDy,strength);
            let avg=array<f32,9>(.351,.391,.131,.361,.51,.697,.409,.373,.341);
            var grain:vec3f=clamp(mat.colour/avg[v_map],vec3f(.193),vec3f(2.16));
            base*=mix(vec3f(1.),grain,select(.79,.286,v_map==2));
            bump=mat.normal.xy-n.xy;
            n=mat.normal;
            rough=mat.rough;
            occlusion=mix(.264,1.,mat.ao);
        }
        if(k==Vermilion || k==Lacquer || k==Letter || k==Letter+1){
            var shaft:bool=k==Letter || k==Letter+1;
            var black:bool=k==Lacquer;
            var seed:f32=hash(vec2f(round((p.y+15.)/1.41),round(c.r*135.)));
            var grainUV:vec2f=select(st.yx*1.52,vec2f(st.x*2.,p.z*.603),shaft);
            if(!shaft) { seed=hash(floor(c.rg*263.)); }
            grainUV+=vec2f(seed,seed*.57);
            var lacquer:vec3f=textureSample(closeups,repeatS,grainUV,0).rgb;
            var second:vec3f=textureSample(closeups,repeatS,grainUV*vec2f(2.,1.67)+.317,0).rgb;
            var relief:f32=mix(lacquer.r,second.r,.19);
            var pits:f32=smoothstep(.045,.239,.88-relief);
            var wear:f32=smoothstep(.625,.829,fine(grainUV*vec2f(7.1,3.3))+.21*pits);
            var physical:vec2f=grainUV*vec2f(.73,1.55);
            var rain:vec3f=droplets(physical);
            var tangent:vec3f=normalize(vec3f(-n.y,n.x,.001));
            var axis:vec3f=normalize(cross(n,tangent));
            var ridges:f32=(textureSample(closeups,repeatS,grainUV+vec2f(.0018,0.),0).r-relief);
            n=normalize(n+tangent*(ridges*.53+rain.x*.59)+axis*rain.y*.54);
            var pigment:vec3f=base*vec3f(1.036,1.124,1.05);
            var wood:f32=clamp(.99+1.54*(relief-.866),.39,1.28);
            var streaks:f32=noise(physical*vec2f(85.,2.6));
            pigment*=wood*(.883+.19*streaks);
            pigment*=1.-.28*pits;
            var chips:f32=wear*smoothstep(.036,.169,lacquer.b)+smoothstep(.16,.39,lacquer.g-lacquer.r*.12)*.45;
            if(shaft) {
                var feet:f32=1.-smoothstep(1.09,1.37,p.z);
                pigment*=1.-.31*feet*(.48+.52*streaks);
                chips+=feet*wear*.48;
            }
            base=mix(pigment,vec3f(.573,.244,.097),saturate(chips));
            var ink:f32=0.;
            if(shaft) {
                var side:f32=select(-1.,1.,k==Letter);
                var glyphUV:vec2f=vec2f(.5+((st.x-.5)*6.2831853+.23*side)/.84,(2.86-p.z)/.60);
                ink=textureSample(glyph,linearS,glyphUV,u32(k-Letter)).a;
                if(any(glyphUV<vec2f(0.))||any(glyphUV>vec2f(1.))) { ink=0.; }
                var fade:f32=.955-.118*wear-.125*pits;
                base=mix(base,vec3f(.034,.018,.016),ink*fade);
            }
            rough=clamp(.261+.165*rough+.085*pits+.079*wear-.164*rain.z+.14*ink,.11,.71);
            gloss=(1.24+rain.z*1.61)*(1.-.85*ink);
            if(black) {
                base=c*(1.14+.46*streaks)+vec3f(.03,.038,.057)*wear;
                rough=.24+.19*rough;
            }
        }
        if(k==Timber || k==Wall || k==Ink) {
            var grainUV:vec2f=vec2f(st.x*5.28,st.y*.72);
            var stains:f32=noise(grainUV)+.38*noise(grainUV*4.);
            base*=.81+.26*stains;
            if(k!=Wall){
                var ring:f32=noise(grainUV*vec2f(28.,2.)+stains*.8)-.5;
                base*=1.+.27*ring*(1.-smoothstep(.003,.016,fwidth(st.x)));
                gloss+=.28;
            }
        }
        if(k==Bronze || k==Metal) {
            gloss=1.22;
            rough=.247+.247*noise(16.*st);
            base*=.681+.47*fine(st*12.);
        }
        if(k==Paving || k==Road || k==Paint) {
            wet=saturate(.764+.57*(fine(p.xy*.97)-.46)-.304*(rough-.55));
            rough=mix(.49,.124,wet);
            gloss=.95;
            base*=1.-.48*wet;
            n=normalize(mix(n,vec3f(0,0,1),.29*wet));
        }
        var illumination:Light=lighting(p,n,view,rough,gloss,shot);
        lightOut=base*base*illumination.diffuse*occlusion+illumination.specular;
        if(k==Roof || k==Tile) {
            var glaze:f32=pow(1.-saturate(dot(n,view)),4.);
            var tile:vec2f=st*vec2f(9.,10.8);
            var f:vec2f=fract(tile);
            var rib:f32=pow(.5+.5*cos(6.2831853*f.x),5.);
            var course:f32=smoothstep(.015,.146,f.y);
            var filtered:f32=1.-smoothstep(.17,.88,length(fwidth(tile)));
            var aged:f32=hash(floor(tile));
            var value:f32=(.68+.59*aged)*(.61+.39*course)*(.84+.52*rib);
            lightOut*=mix(1.,value,filtered);
            lightOut+=vec3f(.016,.033,.061)*glaze*(1.+filtered*rib*.63);
            lightOut+=vec3f(.007,.012,.021)*filtered*rib*course;

        }
        // Enamel access doors receive the same floodlights as the cylinder.
        if(shot==4 && k==Metal && p.z>38. && p.z<93. && length(p.xy)<8.) {
            var facing:f32=saturate(dot(n,normalize(vec3f(.4,-1.,.15))));
            lightOut+=base*base*vec3f(.81,.67,.51)*(.38+.54*facing);
        }
        if(shot==0 && (k==Lacquer || k==Letter || k==Letter+1 || k==Vermilion)){
            var edge:f32=pow(1.-saturate(dot(n,view)),3.);
            var r:vec3f=reflect(-view,n);
            var flicker:f32=.26+.74*noise(p.xy*.49+vec2f(r.y*2.,r.z*4.));
            lightOut+=vec3f(.019,.032,.052)*edge*flicker;
            if(k==Lacquer){
                var lan:f32=pow(saturate(-r.y),10.)*exp(-abs(r.z+.27)*3.);
                lightOut+=vec3f(.013,.017,.027)*(.19+.76*edge)*flicker;
                lightOut+=vec3f(.044,.022,.009)*lan*flicker;
            }
        }
        if(wet>0. && !mirror){
            var warp:vec2f=bump*vec2f(.079,.264)+(noise(p.xy*12.)-.5)*vec2f(.013,.061);
            var glossLevel:f32=pow(1.-saturate(view.z),3.);
            var a:vec3f=vec3f(reflection(uv+warp).rgb);
            let b=textureSampleLevel(reflected,linearS,uv+warp*.53,0.).rgb;
            lightOut+=mix(a,b,.41)*(.098+.785*glossLevel)*wet*wet*occlusion;
        }
    }
    var fog:f32=1.-exp(-d*.000876);
    var haze:vec3f=vec3f(.004,.009,.016);
    if(shot==4 && d>130.) {
        var v_patch:f32=noise(p.xy*.008);
        haze+=vec3f(.019,.021,.028)*v_patch*smoothstep(130.,770.,d);
        var district:f32=noise(p.xy*.019);
        lightOut*=.77+.56*district;
    }
    if(d>640.) { haze=mix(haze,sky(-view,shot),smoothstep(640.,2540.,d)); }
    lightOut=mix(lightOut,haze,fog);
    return vec4f(clamp(lightOut,vec3f(0.),vec3f(19.)),min(1./v_input.clip.w,64000.));
}


struct Screen {
    @builtin(position) clip: vec4f,
    @location(0) uv: vec2f,
}
@vertex fn screen(@builtin(vertex_index) id:u32)->Screen {
    let st=vec2f(f32((id<<1)&2u),f32(id&2u));
    return Screen(vec4f(st*2.-1.,.999999,1.),vec2f(st.x,1.-st.y));
}
fn projected(d:vec3f,key:View)->vec3f {
    let z=max(.001,dot(d,key.forward.xyz));
    let xy=vec2f(dot(d,key.right.xyz)/2.25,-dot(d,key.up.xyz)/1.265625)/z+.5;
    return vec3f(xy,z);
}
fn reproject(ray:vec3f,key:View,layer:i32)->vec4f {
    let delta=cam.live.eye.xyz-key.eye.xyz;
    var proj=projected(ray,key);
    let coord=vec2i(saturate(proj.xy)*(vec2f(textureDimensions(city))-1.));
    let depth=textureLoad(city,coord,layer,0).a;
    if depth>0. {
        let distance=64.*exp2(depth*255./32.);
        let shift=dot(delta,key.forward.xyz);
        proj=projected(ray*((distance-shift)/proj.z)+delta,key);
    }
    if any(proj.xy<vec2f(0)) || any(proj.xy>vec2f(1)) {return vec4f(0);}
    let sample=textureSampleLevel(city,linearS,proj.xy,layer,0.);
    return vec4f(sample.rgb*sample.rgb*1.032,sample.a);
}
@fragment fn horizon(px:Screen)->@location(0) vec4f {
    let s=px.uv*2.-1.+vec2f(-cam.live.eye.w,cam.live.right.w);
    let dir=cam.live.forward.xyz+(s.x*1.125*cam.live.right.xyz-s.y*.6328125*cam.live.up.xyz)*cam.live.forward.w;
    if cam.live.up.w>0. {
        if cam.params.z>0. {return vec4f(.001,.003,.007,6500.);}
        return vec4f(sky(normalize(dir),i32(cam.params.x)),6500.);
    }
    let a=reproject(dir,cam.a,i32(cam.plates.x));
    let b=reproject(dir,cam.b,i32(cam.plates.y));
    var fallback=vec3f(.001,.003,.007);
    if cam.params.z==0 && (a.a<.008 || b.a<.008) {fallback=sky(normalize(dir),i32(cam.params.x));}
    return vec4f(mix(select(fallback,a.rgb,a.a>=.008),select(fallback,b.rgb,b.a>=.008),cam.plates.z),6500.);
}

// Low-frequency light is gathered on progressively smaller render targets.
@group(0) @binding(9) var scene: texture_2d<f32>;
@group(0) @binding(10) var bloom: texture_2d<f32>;
@group(0) @binding(11) var wide: texture_2d<f32>;
@group(0) @binding(12) var alternate: texture_2d<f32>;
fn filtered(img:texture_2d<f32>,uv:vec2f,radius:f32)->vec3f {
    let d=vec2f(radius)/vec2f(textureDimensions(img));
    let e=vec2f(d.x,-d.y);
    return (textureSampleLevel(img,linearS,uv+d,0.).rgb+textureSampleLevel(img,linearS,uv-d,0.).rgb+
            textureSampleLevel(img,linearS,uv+e,0.).rgb+textureSampleLevel(img,linearS,uv-e,0.).rgb)*.25;
}
@fragment fn down(px:Screen)->@location(0) vec4f {
    return vec4f(filtered(scene,px.uv,1.),1.);
}
fn contact(uv:vec2f,z:f32)->f32 {
    if z<=.13 || z>86. {return 1.;}
    var total=0.;
    let radius=clamp(.101/z,1.62/cam.params.w,.025);
    let probes=array<vec2f,4>(vec2f(1,0),vec2f(0,1),vec2f(.27,.27),vec2f(-.27,.27));
    for(var i=0;i<4;i++) {
        let d=probes[i]*radius*vec2f(1.,1.77778);
        let dz=z-vec2f(textureSampleLevel(scene,linearS,uv+d,0.).a,textureSampleLevel(scene,linearS,uv-d,0.).a);
        let reach=.088+.32*length(probes[i])+.004*z;
        let hit=smoothstep(vec2f(.009),vec2f(.061),dz)*(1.-smoothstep(vec2f(reach),vec2f(2.*reach),dz));
        total+=(hit.x+hit.y)*smoothstep(.014,.093,dz.x+dz.y);
    }
    return clamp(1.-.096*total,.37,1.);
}
@fragment fn finish(px:Screen)->@location(0) vec4f {
    let uv=px.uv;
    let s=uv*2.-1.;
    let a=textureSampleLevel(scene,linearS,uv,0.);
    var c=a.rgb*contact(uv,a.a);
    if cam.plates.w>0.001 && a.a<6400. {
        for(var j=1;j<=8;j++) {
            c+=textureSampleLevel(scene,linearS,uv-s*(f32(j)*.0285*cam.plates.w),0.).rgb;
        }
        c/=9.;
    }
    let glow=filtered(bloom,uv,.68);
    let air=filtered(wide,uv,.72);
    c+=glow*.078+air*.081+max(glow-.53,vec3f(0.))*.176;
    c*=1.19-.216*dot(s,s);
    c=max((c-.00085)*vec3f(1.043,.985,.976),vec3f(0));
    c=(c*(2.32*c+.192))/(c*(2.24*c+1.168)+.259);
    c=pow(saturate(c),vec3f(.461));
    c+=(hash(px.clip.xy)-.5)*.007;
    if cam.origin.w>0. {
        c=mix(c,textureSampleLevel(alternate,linearS,uv,0.).rgb,smoothstep(0.,1.,cam.origin.w));
    }
    return vec4f(c,1.);
}

// The flight plates are directional. For wide turns replace them with the
// surrounding PLATEAU city, excluding triangles already in this district.
struct Outer {
    @builtin(position) clip:vec4f,
    @location(0) p:vec3f,
    @location(1) color:vec3f,
    @location(2) @interpolate(flat) kind:i32,
}
@vertex fn district(@location(0) a:vec4i,@location(1) b:vec4u)->Outer {
    let p=vec3f(a.xyz)*vec3f(.125,.125,.0078125)+vec3f(600,0,0)-cam.origin.xyz;
    let color=vec3f(b.rgb)/85.;
    let duplicate=(u32(a.w)&(1u<<u32(cam.params.x)))!=0u;
    return Outer(select(project(p),vec4f(0.,0.,-1.,1.),duplicate),p,color*color,i32(b.w));
}
@fragment fn skyline(px:Outer)->@location(0) vec4f {
    let p=px.p;
    if cam.params.z>0 && p.z<.017 {discard;}
    let d=length(p-cam.live.eye.xyz);
    let normal=normalize(cross(dpdx(p),dpdy(p)));
    let seed=hash(floor(px.color.rg*491.));
    var c=px.color*px.color*.16;
    if px.kind==Emit {
        c=px.color;
    } else if px.kind==Leaves {
        let leaves=noise(p.xy*.63)*.65+noise(p.xy*.15)*.35;
        let warm=smoothstep(.43,.74,noise(p.xy*.035));
        c=mix(vec3f(.003,.013,.012),vec3f(.043,.009,.003),warm)*(.32+leaves);
        c*=.55+.63*abs(normal.z);
    } else if px.kind==Land {
        let xy=p.xy+cam.origin.xy;
        let block=vec2f(74.,98.);
        let edge=abs(fract(xy/block+.5)-.5)*block;
        let road=min(edge.x,edge.y);
        let along=select(xy.x,xy.y,edge.x<edge.y);
        let lamp=abs(fract(along/16.)-.5)*16.;
        let curb=abs(road-3.);
        let light=exp(-.094*(lamp*lamp+curb*curb))*(.37+.64*noise(xy*.42));
        c=vec3f(.005,.009,.014)*(.4+.7*noise(xy*.24))+.005*(1.-smoothstep(2.8,3.6,road));
        let lamps=smoothstep(.31,.67,noise(xy*.047))*(1.-smoothstep(280.,910.,d));
        c+=(vec3f(.21,.102,.048)*light+vec3f(.012)*(1.-smoothstep(.1,.45,curb)))*lamps;
    } else if abs(normal.z)<.65 {
        let st=vec2f(dot(p.xy,vec2f(-normal.y,normal.x)),p.z)/3.25;
        let window=abs(fract(st)-.5);
        let lit=hash(floor(st)+seed*57.);
        let coverage=1.-smoothstep(.22,.38,max(window.x,window.y));
        let tint=mix(vec3f(1.07,.51,.19),vec3f(.56,.77,1.14),seed);
        c+=tint*smoothstep(.55,.96,lit)*mix(coverage*.47,.099,smoothstep(.2,1.2,length(fwidth(st))));
    }
    let fog=1.-exp(-d*.000876);
    var haze=vec3f(.004,.009,.016);
    if d>640. {haze=mix(haze,sky(normalize(p-cam.live.eye.xyz),i32(cam.params.x)),smoothstep(640.,2540.,d));}
    return vec4f(mix(c,haze,fog),min(1./px.clip.w,64000.));
}

// Contrast-adaptive, directional antialiasing in display space. Keep quiet
// regions untouched, particularly the wood grain and shadow detail.
fn colorAt(uv:vec2f)->vec3f {return textureSampleLevel(scene,linearS,uv,0.).rgb;}
fn lum(c:vec3f)->f32 {return dot(c,vec3f(.299,.587,.114));}
@fragment fn antialias(px:Screen)->@location(0) vec4f {
    let uv=px.uv;
    let center=colorAt(uv);
    let d=.62/vec2f(textureDimensions(scene));
    let a=lum(colorAt(uv-d));
    let b=lum(colorAt(uv+vec2f(d.x,-d.y)));
    let c=lum(colorAt(uv+vec2f(-d.x,d.y)));
    let e=lum(colorAt(uv+d));
    let low=min(lum(center),min(min(a,b),min(c,e)));
    let high=max(lum(center),max(max(a,b),max(c,e)));
    let contrast=high-low;
    if contrast<max(.033,high*.099) {return vec4f(center,1.);}
    let edge=vec2f(c+e-a-b,a+c-b-e);
    let span=1./(min(abs(edge.x),abs(edge.y))+max(.012,(a+b+c+e)*.035));
    let axis=clamp(edge*span,vec2f(-6),vec2f(6))*d*1.61;
    let close=.5*(colorAt(uv-axis/6.)+colorAt(uv+axis/6.));
    let far=.5*close+.25*(colorAt(uv-axis*.5)+colorAt(uv+axis*.5));
    let y=lum(far);
    let aa=select(far,close,y<low || y>high);
    return vec4f(mix(center,aa,smoothstep(.03,.22,contrast)*.88),1.);
}
@fragment fn present(px:Screen)->@location(0) vec4f {
    return vec4f(colorAt(px.uv),1.);
}
