// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { flyWing } from './fly'
import {
  Color,
  DoubleSide,
  DynamicDrawUsage,
  FrontSide,
  Group,
  InstancedMesh,
  Matrix4,
  Quaternion,
  ShaderMaterial,
  Vector3,
  type BufferGeometry,
  type Texture,
} from 'three'
import { common, type Light } from './light'

const vertex = `
  varying vec3 surface,slope,tint,local;
  varying float visibility;
  varying vec2 texCoord;
  #ifdef HINGED
    attribute float hinge;
    varying float root;
  #endif
  uniform float kind;
  uniform float clockTime;
  uniform sampler2D ambientMap;
  uniform int base, stride;
  void main() {
    mat3 R=mat3(instanceMatrix);
    vec3 invScale=vec3(dot(R[0],R[0]),dot(R[1],R[1]),dot(R[2],R[2]));
    vec3 q=position;
    float phase=clockTime*1.57+2.1*instanceMatrix[3].x+instanceMatrix[3].y;
    if(kind==4.) {
      float curl=1.-smoothstep(-.5,.3,q.x);
      q.y+=.026*sin(phase)*curl;
      q.x+=.017*cos(phase*.58)*curl;
      q.z+=.019*sin(phase+q.x*7.)*curl;
    }
    if(kind==17.){
      // The two flagella in the original mesh are separate islands.
      // Pivot them at the sockets. Only the raised front foot can slide.
      float side=sign(q.y);
      float t=clockTime;
      float alert=smoothstep(-.19,.89,sin(.89*t-.74));
      float sway=sin(4.82*t+side*.92);
      if(q.x>.462 && abs(q.y)>.044 && abs(q.z+.065)<.009){
        vec2 pivot=vec2(.465,side*(side<0.?.057:.047));
        vec2 v=q.xy-pivot;
        float a=side*(-.19+(.135+.38*alert)*sway);
        q.xy=pivot+mat2(cos(a),sin(a),-sin(a),cos(a))*v;
        q.z+=length(v)*(.059+.194*alert*cos(t*3.4+side));
      }
      float front=smoothstep(.143,.269,q.x)*smoothstep(.125,.206,abs(q.y));
      float reach=front*(1.-smoothstep(-.28,-.171,q.z));
      float step=alert*pow(.5+.5*sin(4.2*t+side*1.57),2.);
      q.x+=reach*.043*step;
      q.z+=reach*.048*step;
      float turn=alert*.092*sin(2.4*t)*smoothstep(.281,.396,q.x);
      q.y+=turn*(q.x-.26);
      q.z+=smoothstep(-.28,-.13,q.z)*(.5+q.x)*.012*sin(t*2.3);
    }
    surface=R*q+instanceMatrix[3].xyz;

    slope=normalize(R*(normal/invScale));
    local=q;
    texCoord=uv;
    #ifdef HINGED
      root=hinge;
    #endif
    tint=instanceColor;
    visibility=1.;
    if(stride>0) {
      int offset=base+gl_InstanceID*stride+gl_VertexID;
      visibility=texelFetch(ambientMap,ivec2(offset%1024,offset/1024),0).r;
    }
    #ifdef USE_COLOR
      tint*=color.rgb;
    #endif
    gl_Position=projectionMatrix*viewMatrix*vec4(surface,1.);
  }
`

const fragment =
  common +
  flyWing +
  `
  varying vec3 surface,slope,tint,local;
  varying float visibility;
  varying vec2 texCoord;
  #ifdef HINGED
    varying float root;
  #else
    const float root=0.;
  #endif
  uniform sampler2D pigmentMap,microMap;
  uniform float withNormals,stripedHull;
  uniform int stride;
  // Rebuild the glTF tangent frame in world space after anisotropic scaling.
  mat3 tangentFrame(vec3 normal,vec3 point,vec2 coords){
    vec3 dx=dFdx(point),dy=dFdy(point);
    vec2 tx=dFdx(coords),ty=dFdy(coords);
    vec3 a=cross(dy,normal),b=cross(normal,dx);
    vec3 u=a*tx.x+b*ty.x,v=a*tx.y+b*ty.y;
    float s=inversesqrt(max(1.e-16,max(dot(u,u),dot(v,v))));
    return mat3(u*s,v*s,normal);
  }
  uniform float kind;
  const vec3 warm=vec3(1.,.859,.667);
  // Soft, elongated sources reflected in the shell. The studio window
  // and the sky slit stay fixed in world space when the viewer moves.
  float glint(vec3 r,vec3 axis,float width,float sharpness) {
    vec3 q=r-axis;
    q.x*=width;
    return exp2(-dot(q,q)*sharpness);
  }
  void main() {
    vec3 p=surface;
    vec3 n=normalize(slope);
    if(!gl_FrontFacing)n=-n;
    vec3 albedo=tint;
    float rough=.5;
    if(withNormals>.5){
      vec4 details=texture2D(microMap,texCoord);
      vec3 m=details.xyz*2.-1.;
      rough=details.a;
      m.xy*=kind==5.||kind>14.?1.07:.9;
      n=normalize(tangentFrame(n,p,texCoord)*m);
    }
    float closeup=max(antEye,smoothstep(3.,9.,humanZoom));
    if(kind==12.){
      vec2 soil=local.xy+local.z*vec2(-.56,.93);
      float grain=texture2D(pigmentMap,.086*soil+.084*p.xy).r;
      float fleck=noise(soil*32.);
      float clay=noise(soil*5.+p.xy);
      albedo*=.49+.69*grain+.24*clay+.147*fleck;
      n=normalize(n+vec3(fleck-.5,grain-.5,clay-.5)*(.32+.33*closeup));
    }
    if((kind<3.||kind==8.)&&closeup>.03) {
      vec2 st=local.xy+local.z*vec2(-.54,.91);
      vec2 striation=vec2(noise(st*vec2(71.,167.)),noise(st.yx*vec2(99.,135.)))-.5;
      float fine=kind==1.?.026:kind==2.?.07:.112;
      n=normalize(n+vec3(striation,striation.x-striation.y)*fine*closeup);
    }
    if(kind==3. || kind==5. || kind==6. || kind==7. || kind==9. || kind>=14.) {
      vec4 paint=texture2D(pigmentMap,texCoord);
      if(kind==7. && paint.a<.41)discard;
      albedo*=paint.rgb;
    }
    // Keep the micro-relief fixed to the specimen as the jaws turn it.
    vec2 poreUV=local.xy+local.z*vec2(.417,-.816)+tint.gb*15.;
    float textureWeight=closeup*(1.-smoothstep(.003,.022,length(fwidth(local))));
    if(stripedHull>.5){
      // Follow the elongated fibres around the shell. Break the regular
      // bands up where the outer skin is scuffed and the pale core shows.
      float a=atan(local.y,local.z);
      float along=local.x;
      float fibre=noise(vec2(along*7.4,a*26.+.48*sin(along*9.)));
      float pits=noise((local.xy+local.z*vec2(.3,.91))*103.);
      float seam=sin(a*32.+fibre*.77+along*2.7);
      float visible=1.-smoothstep(.018,.13,fwidth(a));
      float end=smoothstep(.335,.51,abs(along)+.073*(pits-.5));
      float fleck=smoothstep(.77,.95,pits+.17*fibre)*(.25+end);
      vec3 reed=vec3(.73,.593,.405);
      albedo=mix(albedo*vec3(.9,.902,.886),reed,clamp(.062+end*.18+.38*fleck,0.,1.));
      albedo*=.82+.30*fibre+.084*pits+.077*seam*visible;
      // Fine cellulose bundles run lengthwise inside the broader bands.
      // Use two coordinates on the cylinder so that the texture closes
      // across the seam. Avoid pixel-sized stripes at longer distances.
      vec2 ring=normalize(local.yz*vec2(.64,1.)+vec2(1.e-6));
      vec2 uv=ring*86.+vec2(along*11.,along*6.)+.85*fibre;
      float thread=noise(uv)-.5;
      float whisker=noise(uv*2.37+vec2(along*41.,along*18.))-.5;
      float detail=visible*closeup*(1.-smoothstep(.008,.037,length(fwidth(ring))));
      float ridge=(thread*.32+whisker*.17)*detail;
      float wear=noise(poreUV*66.);
      albedo*=1.+ridge+.16*detail*(wear-.5);
      albedo+=vec3(.07,.043,.02)*detail*smoothstep(.74,.98,wear+.25*thread);
      n=normalize(n+vec3(.14,n.z,-n.y)*(.088*seam+.065*(fibre-.5)+ridge*1.2)*visible);
    }
    if ((kind==10.||kind==4.) && textureWeight>.01) {
      vec2 grain=vec2(noise(poreUV*81.), noise(poreUV.yx*133.))-.5;
      n=normalize(n+vec3(grain,grain.x-grain.y)*textureWeight*(kind==10.?.039:.071));
    }
    vec3 delta=cameraPosition-p;
    vec3 eye=normalize(delta);
    float light=lightAt(p);
    float pool=antEye/(1.+.015*dot(delta,delta));
    float gloss=dot(n,eye);
    float edge=pow(1.-clamp(gloss,0.,1.),3.);
    vec3 r=reflect(-eye,n);
    if(kind==14.){
      vec4 m=film(local,albedo,gloss,r,root);
      m.rgb*=.89+.11*light+.13*pool;
      gl_FragColor=vec4(finish(m.rgb,p),clamp(m.a,0.,1.));
      return;
    }
    float face=max(0.,dot(n,beam));
    float sun=mix(.46,1.,light)*(.93+.07*smoothstep(-30.,20.,p.y));
    float bounce=clamp(n.z*.5+.5,.0,1.);
    vec3 fill=mix(vec3(.24,.126,.071),vec3(.51,.475,.437),bounce);
    vec3 daylight=fill+vec3(.76,.7,.63)*face*sun+vec3(.18,.155,.125)*light;
    daylight+=warm*pool*(.164+.29*max(0.,gloss));
    vec3 col=daylight*albedo;
    if(kind<=2. || kind==8.) {
      float groove=0.;
      if(kind==8.) {
        // Articulated tergites with a fine amber cuticular seam.
        float u=local.x+.105*local.z-.015*local.y;
        float d=min(min(abs(u+.27),abs(u+.095)),min(abs(u-.077),abs(u-.25)));
        float aa=max(.003,fwidth(u));
        groove=1.-smoothstep(.003,.006+aa,d);
        col+=vec3(.038,.03,.023)*groove;
        col*=1.-.32*smoothstep(.003,.007,d)*(1.-smoothstep(.009,.019,d));
      }
      float fleck=noise(local.xy*163.+local.z*72.);
      float scale=kind==2.?1.18:kind==1.?.46:.92;
      if(kind==1.)col*=.75+.22*smoothstep(.0,.51,abs(local.y));
      if(kind==2.){
        vec2 uv=local.xz*26.;
        uv.y+=.5*mod(floor(uv.x),2.);
        col+=vec3(.075,.043,.027)*(1.-smoothstep(.24,.6,length(fract(uv)-.5)))*closeup;
      }
      vec3 window=vec3(.96,.93,.88)*glint(r,beam,.58,27.)*.68;
      window+=vec3(.67,.78,.85)*glint(r,vec3(.14,.32,.937),.43,37.)*.41;
      window+=vec3(.9,.76,.51)*glint(r,vec3(.813,-.34,.474),1.4,7.)*.25;
      float highlight=pow(max(0.,dot(n,normalize(eye+beam))),kind==2.?92.:27.);
      col+=((window+.15*highlight*warm)*(.72+.4*fleck)+edge*vec3(.245,.231,.216)*(.6+.66*bounce))
           *scale*(.72+sun*.33)*(1.-.67*groove);
      col+=vec3(.056,.047,.04)*pow(1.-face,5.)*edge*.83;
      col+=pool*(.024*warm+.195*glint(r,eye,.6,14.));
      if(kind!=1.){
        float flecks=noise(local.xy*82.+local.z*55.);
        vec3 reflected=textureLod(environment,vec2(.46+.4*atan(r.z,r.x)*.318,.5-.36*r.y),3.6).rgb;
        col+=.157*reflected*reflected*(.27+edge+face*.41)*mix(.62,1.,flecks)*closeup;
      }
    } else if(kind==4. || kind==10.) {
      // Translucent ivory. A broad, wrapped key lights the inner tissue.
      // The narrower reflection belongs to the moist outer membrane.
      float wrapLight=clamp(.46+.54*dot(n,beam),0.,1.);
      float transmitted=pow(max(0.,dot(eye,-beam)),2.);
      float cloud=noise(poreUV*6.7+local.z*4.);
      float fleck=noise(poreUV*96.)-.5;
      float thin=pow(1.-clamp(gloss,0.,1.),1.8);
      float veil=glint(r,vec3(.16,.30,.94),.48,45.);
      float key=glint(r,beam,.66,33.);
      vec3 tissue=albedo;
      if(kind==10.) {
        vec3 axis=local*vec3(.82,.48,.48);
        float core=1.-smoothstep(.16,.44,length(axis-vec3(.055,-.027,.008))+.054*(cloud-.5));
        tissue*=mix(vec3(1.,.998,1.02),vec3(1.,.90,.749),core*(.38+.36*cloud)*(1.-thin));
        float vesicles=noise(poreUV*41.+local.z*8.);
        float mottling=smoothstep(.26,.82,cloud*.67+vesicles*.33);
        tissue*=.92+.084*mottling+.060*fleck*textureWeight;
        tissue+=vec3(.042,.021,.008)*core*mottling;
        col=tissue*(.337+.265*wrapLight+.202*bounce+.061*pool)*(.876+.164*light);
        col+=vec3(.106,.092,.07)*(thin+.52*transmitted);
        col+=vec3(.143,.139,.127)*(veil+.78*key+.38*glint(r,eye,.39,38.)*pool);
      }else{
        float hidden=1.-smoothstep(.065,.30,length((local.xy-vec2(.17,-.052))*vec2(.75,1.)));
        float mouth=1.-smoothstep(.063,.21,length((local-vec3(-.305,-.157,-.02))*vec3(1.,.94,.5)));
        float furrow=smoothstep(.24,.84,length(fwidth(n))/max(.05,15.*length(fwidth(local))));
        tissue*=mix(vec3(1.),vec3(.69,.51,.34),hidden*(.60+.28*cloud));
        tissue*=mix(vec3(1.),vec3(.735,.49,.29),mouth);
        float cells=noise(poreUV*70.)*noise(poreUV.yx*32.);
        tissue*=.943+.092*cloud+textureWeight*(.075*fleck-.045*furrow+.114*(cells-.25));
        tissue*=mix(vec3(1.),vec3(.97,.83,.735),smoothstep(.4,.85,cells)*.64);
        col=tissue*(.356+.284*wrapLight+.211*bounce+.05*pool)*(.89+.14*light);
        col+=vec3(.135,.103,.07)*(thin+.41*transmitted);
        col+=vec3(.17,.153,.114)*(veil+.72*key+.45*pool*glint(r,eye,.7,22.));
      }
    } else if(kind==7.) {
      float leaf=leafShadow(p.xy);
      col=albedo*vec3(1.07,1.18,.86)*(.72+.64*abs(dot(n,beam))+.15*edge)*leaf;
      col+=vec3(.14,.186,.029)*smoothstep(31.,43.,p.y);
      col+=antEye*.235*vec3(.87,1.,.38)*smoothstep(.35,.95,-eye.y)*(.51+.49*face);
      vec2 under=(p.xy-vec2(44.39,33.86))/vec2(3.,2.36);
      col*=1.-.61*(1.-smoothstep(.29,1.12,dot(under,under)))*(1.-smoothstep(-3.53,-1.88,p.z));
    } else if(kind==5.||kind>14.) {
      float varnish=.82+.65*(1.-rough);
      float grain=noise(local.xy*180.+local.z*53.);
      col*=.89+.18*grain;
      col+=varnish*(.34*glint(r,beam,.7,15.+17.*(1.-rough))*warm+vec3(.18,.18,.175)*edge);
      col+=varnish*.12*vec3(.73,.86,1.)*glint(r,vec3(.65,.04,.744),.54,31.);
      col+=.215*glint(r,eye,.56,25.)*pool;
      col+=.085*vec3(.76,.89,1.)*glint(r,vec3(.18,.28,.94),.6,14.);
      if(kind==15.){
        float facets=smoothstep(.061,.19,albedo.r-albedo.g)*smoothstep(.21,.31,local.x);
        vec2 cell=vec2(local.y+local.x*.61,local.z+local.x*.79)*211.;
        cell.x+=.5*mod(floor(cell.y),2.);
        float dots=1.-smoothstep(.26,.57,length(fract(cell)-.5));
        float pattern=1.-smoothstep(.49,1.4,fwidth(local.x+local.z)*211.);
        col*=1.-facets*(.15+pattern*(.17-.215*dots));
        col+=facets*(vec3(.38,.212,.15)*glint(r,eye,.74,22.)+.175*edge*warm);
        if(local.x<-.06&&local.z>.026){
          float s=local.x+local.y*local.y*2.;
          float crease=min(min(abs(s+.269),abs(s+.215)),abs(s+.162));
          col*=1.-.36*(1.-smoothstep(.001,.006,crease));
        }
      }else if(kind==16.){
        float e=smoothstep(.03,.168,local.z)*(1.-smoothstep(-.08,.04,local.x));
        float u=abs(local.y)+.075*local.x*local.x;
        float ribs=1.-smoothstep(.021,.145,abs(fract(u*42.)-.5));
        float channel=1.-smoothstep(.0005,.0053,abs(local.y));
        col*=1.-e*channel*.67-.168*e*ribs;
        col+=e*vec3(.02,.066,.07)*(.38+.62*ribs);
        col+=glint(r,vec3(-.384,.46,.83),.38,9.)*vec3(.096,.134,.147);
      }else if(kind==17.){
        float shell=(1.-smoothstep(.204,.277,local.x))*smoothstep(-.092,.022,local.z);
        float line=1.-smoothstep(.001,.004+fwidth(local.y)*.74,abs(local.y));
        vec3 ref=textureLod(environment,vec2(.36+.34*atan(r.z,r.x)*.318,.5-.37*r.y),3.).rgb;
        col*=vec3(.906,.839,.79)*(.95+.082*grain);
        col+=shell*(ref*ref*(.083+.21*edge)+.13*glint(r,vec3(.61,.07,.795),.63,17.)*warm);
        col*=1.-.48*shell*line;
      }
    } else {
      float fleck=hash21(floor((local.xy+local.z)*420.));
      col*=.935+.13*fleck;
      col+=.081*pow(max(0.,dot(n,normalize(eye+beam))),13.)*warm;
    }
    if(kind==3.||kind==11.) {
      col*=1.-.12*pool;
      float line=noise(vec2(local.x*7.+local.z*2.,atan(local.y,local.z)*15.));

      float furrow=kind==3.?1.-smoothstep(.013,.085,abs(local.y+.025*sin(local.x*5.))):0.;
      col*=.79+.19*line+.1*noise(local.xy*84.)-.21*furrow;
      col*=vec3(1.,.978,.948);
      float angle=atan(local.y,local.z);
      float fibre=noise(vec2(local.x*16.+.73*line,angle*48.+2.8*local.x));
      float scar=noise(poreUV*125.);
      float worn=smoothstep(.73,.94,scar+.19*fibre)*smoothstep(.13,.46,abs(local.x));
      col*=1.+textureWeight*(.21*(fibre-.5)+.084*(scar-.5));
      col+=vec3(.125,.089,.044)*textureWeight*worn;
      col+=vec3(.054,.044,.029)*glint(r,beam,.46,19.)*(.48+.74*fibre);
    }
    if(kind==6.||kind==12.)col*=1.-.16*smoothstep(-2.,-.2,p.z);
    if(kind==13.)col=albedo*(.63+.4*face+.53*edge)*(.74+.26*sun);
    if(kind==4.)col*=.37+.63*movingShade(p.xy);
    if((kind==3.||kind==10.)&&stride==0)col*=.76+.24*movingShade(p.xy);
    if(kind!=7.) {
      vec3 field=texture2D(relief,centreUV(p.xy)).rgb;
      float floorZ=field.r*8.-8.;
      float contact=1.-smoothstep(-.032,.29,p.z-floorZ);
      col*=mix(vec3(1.),vec3(.55,.45,.38),contact*(1.-smoothstep(32.,35.,p.y)));
    }
    col*=mix(vec3(.36,.274,.207),vec3(1.06,1.055,1.04),pow(visibility,.76));
    gl_FragColor=vec4(finish(col,p),1.);
  }
`
export type Tint = [number, number, number]
export const white: Tint = [1, 1, 1]
const color = new Color()
const m = new Matrix4(),
  s = new Vector3()
const delta = new Vector3(),
  mid = new Vector3(),
  axis = new Vector3(0, 1, 0)
const spin = new Quaternion()

export class Batch {
  readonly mesh: InstancedMesh<BufferGeometry, ShaderMaterial>
  constructor(
    parent: Group,
    geometry: BufferGeometry,
    capacity: number,
    light: Light,
    kind: number,
    map?: Texture,
    dynamic = false,
  ) {
    const mat = new ShaderMaterial({
      vertexColors: !!geometry.getAttribute('color'),
      defines: geometry.getAttribute('hinge') ? { HINGED: 1 } : {},
      vertexShader: vertex,
      fragmentShader: fragment,
      uniforms: {
        ...light,
        base: { value: 0 },
        stride: { value: 0 },
        kind: { value: kind },
        pigmentMap: { value: map || light.environment.value },
        microMap: { value: map?.userData.normal || light.environment.value },
        withNormals: { value: map?.userData.normal ? 1 : 0 },
        stripedHull: { value: map?.name === 'sunflower' ? 1 : 0 },
      },
      side: kind === 7 || kind === 13 ? DoubleSide : FrontSide,
      transparent: kind === 14,
      depthWrite: true,
    })
    this.mesh = new InstancedMesh(geometry, mat, capacity)
    this.mesh.setColorAt(0, color)
    this.mesh.count = 0
    if (dynamic) {
      this.mesh.frustumCulled = false
      this.mesh.instanceMatrix.setUsage(DynamicDrawUsage)
      this.mesh.instanceColor!.setUsage(DynamicDrawUsage)
    }
    parent.add(this.mesh)
  }
  baked([base, stride]: [number, number]) {
    if (stride !== this.mesh.geometry.getAttribute('position').count)
      throw new Error('Baked mesh vertex count mismatch')
    const u = this.mesh.material.uniforms
    u.base.value = base
    u.stride.value = stride
    return this
  }
  clear() {
    this.mesh.count = 0
  }
  push(p: Vector3, r: Quaternion, x: number, y: number, z: number, tint: Tint = white) {
    const i = this.mesh.count++
    if (i >= this.mesh.instanceMatrix.count) throw new Error('Instance capacity exceeded')
    this.mesh.setMatrixAt(i, m.compose(p, r, s.set(x, y, z)))
    this.mesh.setColorAt(i, color.setRGB(...tint))
  }
  segment(a: Vector3, b: Vector3, radius: number, tint: Tint) {
    delta.subVectors(b, a)
    const length = delta.length()
    if (length < 0.00001) return
    mid.lerpVectors(a, b, 0.5)
    spin.setFromUnitVectors(axis, delta.multiplyScalar(1 / length))
    this.push(mid, spin, radius, length + radius * 0.65, radius, tint)
  }
  done() {
    this.mesh.instanceMatrix.needsUpdate = true
    this.mesh.instanceColor!.needsUpdate = true
    this.mesh.visible = this.mesh.count > 0
    if (this.mesh.frustumCulled) this.mesh.computeBoundingSphere()
  }
}
