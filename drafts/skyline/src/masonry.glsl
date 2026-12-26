// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
varying vec3 pos,norm,localPos;
#ifdef KHUFU
varying vec3 rockColor;
#endif
varying vec2 originalUV;
uniform vec3 paint;
uniform vec2 bearing;
uniform float finish,floorSize,paneWidth,origin,tower,top,scan;
uniform vec4 pbr;
uniform sampler2D atlasMap,pigment,normalTile,response;

vec3 localNormal(vec3 n){
  return vec3(bearing.x*n.x-bearing.y*n.z,n.y,bearing.y*n.x+bearing.x*n.z);
}
vec3 tangentAxis(vec3 n){
  bool horizontal=abs(n.y)>max(abs(n.x),abs(n.z));
  if(horizontal)return vec3(bearing.x,0.,-bearing.y);
  if(abs(n.x)>abs(n.z))return vec3(bearing.y,0.,bearing.x)*(-sign(n.x));
  return vec3(bearing.x,0.,-bearing.y)*sign(n.z);
}
vec2 projected(vec3 p,vec3 n){
  if(abs(n.y)>max(abs(n.x),abs(n.z)))return vec2(p.x,-p.z*sign(n.y));
  return vec2(abs(n.x)>abs(n.z)?-p.z*sign(n.x):p.x*sign(n.z),p.y);
}
vec3 mappedNormal(vec3 n,vec3 axis,vec2 shift){
  vec3 t=normalize(axis-n*dot(n,axis)),b=cross(n,t);
  return normalize(n+t*shift.x+b*shift.y);
}
vec3 probePaint(vec3 n,vec3 base,bool glass,float row,float pane){
  float dir=sat(dot(n,sun)),level=noise(floor(vec2(row,pane)));
  vec3 c=base*mix(vec3(.476,.555,.668),vec3(1.25,1.13,.927),dir);
  if(glass){
    c=mix(base,air(n)*.77,.28)*(.64+.27*dir+.22*level);
    c*=.87+.18*grout(row,.052);
    c=mix(c,vec3(.063,.102,.191)+step(.7,level)*vec3(.829,.575,.25),night);
  }else c=mix(c,base*.52+vec3(.05,.042,.035),night);
  return min(vec3(1.),c);
}

vec3 glazing(vec3 n,vec3 v,vec3 axis,vec2 grid,float h,float vis,float occ){
  float x=grid.x,row=grid.y;
  vec2 panel=floor(grid),uv=fract(grid);
  vec2 footprint=fwidth(grid);
  float close=1.-smoothstep(.27,1.05,max(footprint.x,footprint.y));
  // Preserve the value of an individual pane when it is resolved. Integrate
  // towards the mean across a footprint that covers several panes.
  float rowDetail=1.-smoothstep(.27,1.12,footprint.y);
  float unitDetail=1.-smoothstep(.21,.92,max(footprint.x/3.2,footprint.y));
  float column=(noise(panel+vec2(14.,7.))-.5)*close;
  float level=(noise(vec2(panel.y+1.,43.))-.5)*rowDetail;
  float unit=mix(.5,noise(vec2(floor(x/3.2),panel.y)+vec2(4.,.5)),unitDetail);
  // Mild warpage in the coating, attenuated when one pane is subpixel.
  float deposits=texture2D(pigment,grid*vec2(.732,1.88)).r;
  float trails=texture2D(normalTile,grid*vec2(.469,1.)+vec2(.73*panel.y,0.)).r;
  float dull=close*(.71*deposits+.29*trails);
  vec2 bevel=(uv-.5)*(1.-abs(uv-.5));
  vec2 warp=vec2(column,.74*(unit-.5)+.61*level)*(.014+.015*close);
  warp+=bevel*vec2(.022,.012)*close;
  if(finish==21.)warp.x+=.026;
  vec3 N=mappedNormal(n,axis,warp);
  float nv=max(.02,dot(N,v));
  float rough=clamp(.157+.041*unit+.149*dull+.083*(1.-close)+(finish==6.?.059:0.),.156,.36);
  vec3 r=reflect(-v,N);
  vec3 tint=paint;
  vec3 coating=mix(vec3(.137,.176,.198),vec3(.282,.346,.375),tint);
  if(finish==2.)coating*=.74;
  if(finish==16.)coating*=.89;
  if(finish==21.)coating=vec3(.272,.339,.369);
  if(tower==1.)coating=vec3(.279,.332,.389);
  if(tower==2.)coating=vec3(.208,.264,.31);
  if(tower==7.)coating=vec3(.183,.211,.23);
  float yLine=grout(row,.014),xLine=grout(x,.023);
  float frame=max(xLine,yLine);
  float gasket=max(grout(x,.046),grout(row,.029));
  float apron=grout(row+.028,finish==16.?.045:.087);
  float spine=grout(x*.25,.0096);
  float belt=grout(row/11.,.0063);
  float depth=.73+.19*unit+.12*column;
  float angle=atan(pos.x-origin,pos.z);
  if(tower==1.&&finish!=16.){
    frame=max(frame*.85,max(grout(x,.028),spine*.84));
    if(h>379.){
      float u=(h-379.)/22.;
      frame=max(frame,max(grout(x*.12+u,.018),grout(x*.12-u,.018)));
      if(h>500.)tint=mix(tint,vec3(.61,.68,.717),.23);
    }else depth*=.5+.5*smoothstep(.19,.33,abs(sin(angle+.1)));
    tint=mix(tint,vec3(.645,.747,.802),.27);
  }
  if(tower==2.&&finish!=16.){
    vec2 mid=vec2(pos.x-origin-5.1,pos.z-13.6);
    float theta=atan(mid.x,mid.y)-h*(2.094395/632.);
    float seam=1.-smoothstep(.007,.041,abs(sin(theta*1.5)));
    frame=max(frame,seam*.84);
    depth*=.86+.157*sin(theta+3.28);
    if(h>568.&&h<580.&&finish==2.)depth*=.68;
  }
  if(tower==4.&&h>29.){
    frame=max(frame,max(grout(x/18.+row/42.,.009),grout(x/19.-row/40.,.009))*.75);
    depth*=1.+.096*sign(fract(x/33.+row*.012)-.5);
  }
  if(tower==7.&&h>7.4){
    frame=max(frame,grout((h-.23)/4.22,.071));
    apron=grout((h-.234)/4.22,.154);
    tint*=vec3(.844,1.086,.97);
  }
  if(tower==5.&&h>9.){frame*=.32;apron*=.36;gasket*=.6;}
  if(finish==6.)frame=max(frame,grout(row,.091));
  if(finish==21.){frame=max(grout(x,.043),grout(row,.019));apron*=.26;}
  // Parallax of the soffit and side reveals behind the front pane. A floor
  // behind slightly offset blinds stays dark even when the sun is in the glass.
  vec3 T=normalize(axis-n*dot(n,axis)),B=cross(n,T);
  vec2 incidence=vec2(dot(v,T),dot(v,B))/max(.23,nv);
  vec2 room=uv-incidence*vec2(.219,.123);
  float soffit=smoothstep(.84,.91,room.y);
  float reveal=smoothstep(.42,.53,abs(room.x-.5));
  float blind=smoothstep(.71,.79,unit)*smoothstep(.23+unit*.34,.25+unit*.34,uv.y)*close;
  float slats=(1.-smoothstep(.017,.061,footprint.y))*cos(uv.y*100.);
  vec3 warm=vec3(.64,.49,.327);
  vec3 cold=vec3(.42,.51,.632);
  vec3 interior=linearize(tint)*depth*.47;
  interior=mix(interior,linearize(mix(warm,cold,step(.87,unit)))*(.42+slats*.094),blind*(.23+.48*close));
  interior*=1.-.446*soffit*close-.289*reveal*close;
  interior*=1.-.65*apron-.146*belt;
  interior*=.87+.18*sat(dot(n,sun))*vis;
  vec3 F=fresnel(coating,nv,rough);
  vec3 mirror=panorama(pos,r,rough);
  mirror*=mix(vec3(.83,.929,.994),clamp(.47+tint*.81,0.,1.),.81);
  vec3 reflected=mirror*F*(.676+.324*occ)*(1.-.234*apron);
  vec3 color=interior*(1.-F)*(.48+.52*occ)+reflected;
  color+=specularSun(N,v,rough,coating,vis)*(.71+.12*close);
  color*=1.+.123*column+.097*level-.42*gasket;
  color=mix(color,vec3(.33,.312,.283)*(.4+.6*occ),.139*dull);
  vec3 edgeLight=irradiance(n,h,sat(dot(n,sun))*vis,occ);
  vec3 metal=vec3(.613,.668,.693)*(.49*edgeLight+.565*mirror);
  metal+=.69*specularSun(n,v,.322,vec3(.66,.704,.724),vis);
  float strength=tower==1.?1.1:1.;
  color=mix(color,metal*strength,frame);
  vec3 result=mix(displayColor(metal),displayColor(color),smoothstep(.295,.86,1.-abs(n.y)));
  if(night>.0){
    vec3 nightTint=tint*.096+vec3(.016,.024,.049)+.107*sqrt(max(mirror,vec3(0.)));
    nightTint*=.7+.34*unit+.13*column;
    nightTint+=.063*frame+.09*min(vec3(.31),metal);
    float amp=finish==16.?1.74:finish==2.?1.32:1.49;
    nightTint+=rooms(grid,footprint,incidence,close,unit,level,column,apron,frame,amp,floorSize,paneWidth);
    if(finish==2.)nightTint+=vec3(.167,.088,.026)*(1.-frame);
    if(finish==16.)nightTint+=vec3(.275,.133,.054)*(1.-frame)*(.69+.39*unit);
    if(tower==1.)nightTint+=vec3(.32,.381,.51)*spine;
    if(tower==2.)nightTint+=vec3(.114,.235,.364)*smoothstep(540.,605.,h);
    if(tower==3.&&h>19.)nightTint+=vec3(.014,.052,.097);
    if(tower==7.)nightTint+=vec3(.283,.284,.263)*frame;
    if(tower==9.&&h>391.)nightTint+=vec3(.087,.162,.248);
    nightTint+=poolOfLight(localPos,localNormal(n))*.172;
    result=mix(result,nightTint,night);
  }
  return result;
}


vec3 opaque(vec3 n,vec3 v,vec3 axis,vec3 base,vec2 coords,vec2 grid,float h,float vis,float occ){
  float metallic=pbr.x,rough=pbr.y;
  vec3 N=n;
  if(scan>0.){
    vec2 uv=coords/pbr.z;
    vec3 albedo=texture2D(pigment,uv).rgb;
    vec3 arm=texture2D(response,uv).rgb;
    vec2 slope=texture2D(normalTile,uv).rg*2.-1.;
    // The stone scans use packed AO / roughness / metal. Metal 011 has
    // a separate scalar roughness map and retains the assigned alloy tint.
    vec3 centre=scan==1.?vec3(.453,.412,.357):scan==2.?vec3(.306):scan==3.?vec3(.62,.63,.65):scan==4.?vec3(.651,.572,.459):vec3(.53,.482,.435);
    float amount=scan==1.?.247:scan==3.?.51:scan==2.?.53:scan==5.?.69:finish==5.?1.18:.89;
    base*=clamp(1.+(albedo/centre-1.)*amount,.21,1.73);
    N=mappedNormal(n,axis,slope*pbr.w);
    rough=clamp(rough*(.46+1.035*arm.g),.104,.995);
    if(scan!=3.)occ*=.76+.24*arm.r;
    // Scale-independent colour mottling and fine grain prevent an obvious tile.
    float mottle=noise(coords*.153)*.55+noise(coords*vec2(.143,.028))*.45;
    base*=1.+(mottle-.5)*(scan==3.?.052:.169);
  }
  if(finish==3.&&tower==8.)base=mix(base,sqrt(sat(dot(base,base)/3.))*vec3(1.32,1.17,1.09),.77);
  if(finish==4.)base=mix(vec3(.94,.93,.898),vec3(.85,.229,.102),step(.42,fract((h-450.)/25.)));
  if(finish==23.){
    vec2 t=vec2(dot(localPos.xz,vec2(.9721,-.861)),h*.91+localPos.z*.118);
    float runoff=fbm(t*vec2(.237,.079)+noise(t*.408)*.81);
    float sandDrift=fbm(localPos.xz*.051+vec2(h*.126,.02*h));
    float settle=(.055+smoothstep(.47,.78,sandDrift)*.556)*exp2(-.13*h);
    float detail=1.-smoothstep(.081,.52,max(fwidth(t.x),fwidth(h)));
    float chalk=.42*noise(t*1.76)+.58*fbm(t*4.9);
    vec2 vein=coords*.64+vec2(noise(coords*1.7)*.17,noise(coords*.83)*.21);
    float pits=fbm(vein*7.6+noise(vein*1.5)*1.2);
    vec2 chips=texture2D(normalTile,vein*.8).rg*2.-1.;
    N=mappedNormal(N,axis,detail*(1.83*chips+.32*vec2(chalk-.51,pits-.51)));
    base*=1.+(.146*(pits-.484)-.29*smoothstep(.682,.876,pits))*detail;
    base*=.981+.19*noise(coords*.075+h*.081);
    base*=1.+(runoff-.5)*.307+(chalk-.5)*.217*detail+(sandDrift-.5)*.16;
    base=mix(base,vec3(.859,.68,.468),settle);
    // At survey scale many risers project to a single pixel. Integrate
    // their normals towards a worn slope rather than alternating light rows.
    vec2 lateral=abs(localPos.x)>abs(localPos.z)?vec2(sign(localPos.x),0.):vec2(0.,sign(localPos.z));
    vec2 worldFace=vec2(dot(lateral,bearing),dot(lateral,vec2(-bearing.y,bearing.x)));
    vec3 slope=normalize(vec3(worldFace.x,.764,worldFace.y));
    float soften=smoothstep(.17,1.25,length(fwidth(pos)));
    N=normalize(mix(N,slope,.87*soften));
    base=mix(base,vec3(.794,.663,.529)*(.846+.295*runoff),.32*soften);
  }
  if(finish==24.){
    float drift=fbm(pos.xz*.11);
    base*=.97+.14*drift+.04*sin(drift*12.+pos.x*5.+pos.z*6.);
    N=normalize(mix(N,vec3(0.,1.,0.),.198));
  }
  if(finish==5.){
    float erosion=fbm(localPos.xz*.3+h*.77);
    float gap=grout(h/.69,.035);
    base*=.98+.39*(erosion-.5)-.189*gap;
  }
  if(finish==12.||finish==7.){
    float thickness=finish==12.?.647:1.28;
    float mortar=max(grout(h/thickness,.012),grout(coords.x/(thickness*2.7)+floor(h/thickness)*.47,.009));
    base*=1.+.14*(noise(floor(vec2(coords.x/(thickness*2.7),h/thickness)))-.5)-.234*mortar;
  }
  if(finish==8.)base*=.84+.328*fbm(localPos.xz*.94+vec2(h*.24,h*.7));
  if(finish==14.){
    vec2 tile=coords/vec2(3.11);
    float joint=max(grout(tile.x,.006),grout(tile.y,.011));
    float variation=noise(floor(tile));
    base*=.939+.137*variation-.29*joint;
    occ*=1.-.26*joint;
    rough+=.066*variation;
  }
  if(finish==18.){
    float edge=fbm(coords*vec2(.34,1.37));
    base*=.747+.46*edge;
    occ=mix(occ,1.,.317);
  }
  if(finish==19.)base*=.86+.31*noise(floor(coords*vec2(45.,12.)));
  if(finish==20.){
    vec2 q=localPos.xz;
    N=mappedNormal(n,axis,.051*vec2(sin(q.x*9.3+q.y*3.37+clockTime),sin(q.y*15.23+clockTime*.68)));
    base*=.93+.23*fbm(q*1.42);
    metallic=.31;
  }
  float nv=max(.02,dot(N,v));
  float nl=sat(dot(N,sun));
  float direct=vis*nl;
  vec3 albedo=linearize(clamp(base,.01,1.));
  vec3 f0=mix(vec3(.041),albedo,metallic);
  if(finish==20.)f0=vec3(.088,.151,.173);
  vec3 F=fresnel(f0,nv,rough);
  vec3 light=irradiance(N,h,direct,occ);
  vec3 R=reflect(-v,N);
  vec3 reflected;
  if(metallic>.13||rough<.42)reflected=panorama(pos,R,rough);
  else reflected=linearize(mix(vec3(.67,.447,.32),air(R),smoothstep(-.72,.59,R.y)))*.67;
  // A rough conductor integrates light from a wide part of the sky. The
  // plate facing the desert stays a warm silver away from a specular highlight.
  if(metallic>.58){
    vec3 ambient=mix(vec3(.37,.408,.448),vec3(.355,.322,.292),amber);
    reflected=mix(reflected,ambient,.197+.44*rough);
    reflected+=max(0.,N.y)*vec3(.067,.066,.084);
  }
  vec3 lambert=albedo*(1.-F)*(1.-metallic)*light;
  vec3 indirect=reflected*F*occ*(1.-.5*rough);
  vec3 specular=specularSun(N,v,rough,f0,vis)*(1.-.245*metallic);
  vec3 color=lambert+indirect+specular;
  if(tower==9.&&h<64.29&&metallic>.72)color=mix(color,vec3(.26,.371,.471)*light,.59);
  if(finish==20.)color+=vec3(.013,.059,.071);
  if(finish==18.)color+=linearize(base)*(.16+.44*sat(dot(-N,sun)));
  if(tower==8.&&finish==3.)color+=albedo*vec3(.184,.166,.144);
  if(finish==22.)color*=.86+.14*grout(coords.x/.46,.132);
  vec3 c=displayColor(color);
  if(night>.0){
    vec3 lamp=vec3(1.,.616,.276);
    float face=.5+.5*dot(N,vec3(-.87,.41,.23));
    float beam=.5+.5*cos(coords.x*.764/(1.+.037*h));
    float flood=exp2(-h*.053)*(.52+.33*beam)*(1.-.62*sat(n.y));
    vec3 wall=base*(vec3(.136,.17,.252)+(.085+.24*face+flood)*lamp)*(.55+.45*occ);
    wall+=.14*indirect;
    if(finish==3.)wall+=vec3(.713,.525,.247)*smoothstep(.51,.85,base.r)*(.51+.49*step(.46,noise(floor(grid))));
    #ifdef PROJECTORS
      vec3 projected=projectedLight(localPos,localNormal(N),localNormal(v),albedo,rough,occ);
      float onset=tower==3.?20.:tower==10.?3.3:4.9;
      float rack=smoothstep(onset-1.3,onset+2.,h);
      wall=mix(wall,projected+.075*indirect,rack);
    #endif
    if(finish==8.)wall+=vec3(.033,.163,.111);
    if(finish==20.)wall+=vec3(.031,.327,.348);
    if(finish==10.)wall+=paint*.583;
    if(finish==13.)wall+=base*.6;
    vec3 lampsNear=poolOfLight(localPos,localNormal(n));
    wall+=lampsNear*(.16+.48*base)*(.51+.49*occ);
    if(tower==5.&&h>316.)wall+=vec3(.476,.327,.184)*(.43+.56*face);
    if(tower==7.&&h>16.&&pbr.x>.75)wall+=vec3(.355,.363,.362)*(.61+.38*face);
    if(tower==1.&&h>23.&&pbr.x>.12)wall+=vec3(.095,.121,.221)*(.61+.38*face);
    if(tower==9.&&h>405.)wall+=vec3(.28,.385,.609);
    c=mix(c,wall,night);
  }
  if(finish==9.)c=mix(mix(c,paint,.54),vec3(.23,.96,.65),night);
  if(finish==11.)c=paint*(.51+.29*direct);
  if(finish==17.)c=mix(vec3(.854,.77,.642),vec3(1.,.823,.532),night);
  return c;
}
void main(){
  vec3 n=norm;
  if(dot(n,n)<.0001)n=cross(dFdx(pos),dFdy(pos));
  n=normalize(n);
  vec3 v=normalize(cameraPosition-pos);
  if(ortho>.5&&probe<.5)v=vec3(0.,0.,1.);
  if(dot(n,v)<0.)n=-n;
  float h=pos.y;
  vec3 normalLocal=localNormal(n);
  vec3 axis=tangentAxis(normalLocal);
  vec2 coords=projected(localPos,normalLocal);
  float pitch=paneWidth*(max(abs(normalLocal.z),abs(normalLocal.x))>.94?1.:.87);
  float x=coords.x/pitch;
  if((tower==1.||tower==2.)&&h>22.&&finish==1.)
    x=atan(pos.x-origin,pos.z)*(tower==1.?132.:171.)/6.283185;
  vec2 grid=vec2(x,h/(finish==16.?4.45:floorSize));
  bool glass=finish==1.||finish==2.||finish==6.||finish==16.||finish==21.;
  vec3 base=finish==3.?texture2D(atlasMap,originalUV).rgb:paint;
  #ifdef KHUFU
  base*=sqrt(rockColor);
  #endif
  if(probe>.5){
    gl_FragColor=vec4(probePaint(n,base,glass,grid.y,grid.x),1.);
    return;
  }
  float vis=shadow(pos,n,.846);
  float occlusion=contact(pos,n);
  float occluded=mix(.906,1.,vis)*occlusion;
  vec3 c;
  if(glass)c=glazing(n,v,axis,grid,h,vis,occluded);
  else c=opaque(n,v,axis,base,coords,grid,h,vis,occluded);
  c=mist(c,pos,.000078/max(1.,length(cameraPosition)*.00039));
  gl_FragColor=vec4(c+dither()*.006,1.);
}

