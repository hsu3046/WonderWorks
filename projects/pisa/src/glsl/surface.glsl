// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
uniform sampler2D blockColour,blockNormal,paverColour,paverNormal,granite,turf,arm,veins,alloy,brushed,wood;
varying vec3 world,local,norm,face,albedo;
varying float kind,ao;
varying vec2 facade;
float hash(vec2 p){
  vec3 n=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  n+=dot(n,n.yzx+33.33);
  return fract((n.x+n.y)*n.z);
}
float stripe(float x,float wide){
  float w=max(.00001,fwidth(x));
  return mix(1.-smoothstep(wide-w*.52,wide+w*.52,abs(fract(x+.5)-.5)),wide*2.,smoothstep(.36,1.,w));
}
vec3 changeNormal(vec3 n, vec3 dx, vec3 dy, vec2 du, vec2 dv,vec2 detail){
  vec3 t=cross(dy,n), b=cross(n,dx);
  vec3 tangent=t*du.x+b*dv.x;
  vec3 bitangent=t*du.y+b*dv.y;
  float inv=inversesqrt(max(dot(tangent,tangent),dot(bitangent,bitangent))+1e-16);
  return normalize(n+inv*(tangent*detail.x+bitangent*detail.y));
}
vec3 metal(vec3 n,vec3 eye,vec3 base){
  vec3 dir=reflect(eye,n);
  return base*mix(vec3(.72,.57,.46),air(dir),smoothstep(-.3,.12,dir.y))+
    vec3(.16,.19,.23)*pow(1.-abs(dot(n,eye)),4.);
}
void main(){
  vec3 n=normalize(norm)*(gl_FrontFacing?1.:-1.);
  vec3 ln=normalize(face);
  vec3 eye=world-cameraPosition;
  float depth=length(eye);
  eye/=depth;
  int id=int(kind+.5);
  vec2 flatUV=abs(ln.z)>abs(ln.x)?local.xy:local.zy;
  if(abs(ln.y)>.73)flatUV=local.xz;
  vec3 col=albedo;
  float occlusion=ao;
  if((id==9||(id==8&&world.y>-.34))&&dot(world.xz,world.xz)<10.88*10.88)discard;
  float glint=.035;
  vec3 fine=n;
  float rough=.76;
  vec3 f0=vec3(.038);
  // Projecting each façade in model space keeps the block courses and
  // weathering parallel to the leaning loggias as the camera moves.
  if(id<=3){
    vec2 uv=flatUV;
    if(id==1 && abs(ln.y)<.73)uv=vec2(atan(local.x,local.z)*7.0,local.y);
    vec2 tex=uv*vec2(.34,.49);
    vec2 dx=dFdx(tex),dy=dFdy(tex);
    if(id==1){
      dx.x=mod(dx.x+7.47699,14.95398)-7.47699;
      dy.x=mod(dy.x+7.47699,14.95398)-7.47699;
    }
    vec3 stone=textureGrad(blockColour,tex,dx,dy).rgb;
    vec2 relief=textureGrad(blockNormal,tex,dx,dy).rg*2.-1.;
    float flaws=texture2D(granite,flatUV*.58).r-.25;
    float mottle=fbm(local.xz*.58+local.y*.71);
    float vein=abs(mottle-.42);
    float dirt=1.-smoothstep(0.,.038,vein);
    vec2 veinUV=vec2(dot(local.xz,vec2(.711,-.826)),local.y+local.z*.16);
    vec2 fall=vec2(noise(veinUV*.56),noise(veinUV*1.55));
    float grey=fbm(veinUV*vec2(.43,.576)+.234*fall);
    float wisps=1.-smoothstep(.0,.061+fwidth(grey)*.35,abs(grey-.52));
    col*=1.+.115*(grey-.45)-.044*wisps*(1.-smoothstep(.14,.38,fwidth(grey)));
    float runoff=fbm(flatUV*vec2(3.41,.38)+vec2(.063*noise(veinUV*.83),0.));
    col*=1.-.098*smoothstep(.55,.86,runoff);
    vec2 hair=texture2D(veins,flatUV*.653).rg*2.-1.;
    rough=.68+.19*grey;
    if(id==0)fine=changeNormal(n,dFdx(world),dFdy(world),dFdx(flatUV),dFdy(flatUV),hair*.38);
    col+=.102*(mottle-.5)+.4*flaws-.029*dirt;
    if(id>0){
      col*=1.+(stone.r-.687)*.97;
      float course=uv.y*2.45;
      vec2 b=vec2(uv.x*1.02+.5*mod(floor(course),2.),course);
      vec3 response=textureGrad(arm,tex,dx,dy).rgb;
      occlusion*=.74+.26*response.r;
      rough=clamp(.32+.61*response.g,.335,.93);
      col+=.067*(hash(floor(b))-.5);
      float joint=max(grout(course,.0118),grout(b.x,.0048));
      col*=1.-.207*joint;
      // Darken the sheltered inner drum and its floor junctions.
      if(id==1&&length(local.xz)<6.11&&local.y<48.){
        float level=fract((local.y-10.2)/6.3);
        float cover=smoothstep(0.,.13,level)*(1.-smoothstep(.78,1.,level));
        col*=.73+.27*cover;
      }
      if(id==3){
        float layer=stripe((uv.y+.21)/1.64,.113);
        col=mix(col,col*vec3(.67,.7,.755),layer);
      }
      fine=changeNormal(n,dFdx(world),dFdy(world),dx,dy,relief*.54);
    }
    col*=1.-.28*exp(-max(0.,world.y)*1.41);
  }else if(id==4){
    vec2 st=flatUV*1.51;
    vec2 relief=texture2D(brushed,st).rg*2.-1.;
    float smudge=texture2D(alloy,st).r;
    fine=changeNormal(n,dFdx(world),dFdy(world),dFdx(st),dFdy(st),relief*.46);
    vec3 specularity=fresnel(vec3(.51),clamp(-dot(fine,eye),0.,1.),.34);
    col=mix(col,metal(fine,eye,col),.67);
    col*=.971+.482*(smudge-.46)+.52*specularity;
    rough=.224+.24*smudge;
    f0=mix(vec3(.32),col,.53);
    glint=.27;
  }else if(id==5){
    col+=.046*(noise(flatUV*11.)-.5);
    if(albedo.r>.378&&albedo.r>albedo.b*1.52){
      vec3 cut=texture2D(wood,flatUV*vec2(.78,1.17)).rgb;
      col*=.68+.654*cut;
    }
  }else if(id==6||id==7){
    vec2 uv=flatUV;
    if(abs(n.y)>.1)uv=abs(n.x)>abs(n.z)?local.zx:local.xz;
    if(id==6){
      vec2 grid=uv*vec2(5.5,3.);
      float channel=cos(6.28318*grid.x);
      float edge=stripe(grid.y,.055);
      float live=1.-smoothstep(.245,.871,fwidth(grid.x));
      float shade=1.+.159*channel*live-.277*edge;
      float terracotta=hash(floor(grid));
      col*=shade*(.812+.33*terracotta);
      col*=.81+.344*fbm(uv*.43);
      col*=1.-.141*smoothstep(.59,.91,noise(uv*vec2(.67,.19)))*smoothstep(.17,.61,terracotta);
      fine=changeNormal(n,dFdx(world),dFdy(world),dFdx(uv),dFdy(uv),vec2(.58*sin(grid.x*6.2832)*live,.12*edge));
      occlusion=mix(.7,1.,occlusion);
    }else{
      float seam=stripe(uv.x*1.43,.016);
      col*=1.-seam*.34+.17*(hash(vec2(floor(uv.x*1.43),0.))-.5);
      col+=.14*(fbm(flatUV*1.4)-.5);
    }
  }else if(id==8){
    vec2 uv=local.xz*.151;
    vec3 pave=texture2D(paverColour,uv).rgb;
    vec2 relief=texture2D(paverNormal,uv).rg*2.-1.;
    fine=changeNormal(n,dFdx(world),dFdy(world),dFdx(uv),dFdy(uv),relief*.62);
    col*=.62+pave*.73;
    col+=.084*(fbm(local.xz*.61)-.5);
    // Additional aggregate for the camera at the point of impact.
    vec2 grit=texture2D(paverNormal,local.xz*1.86).rg*2.-1.;
    float textureMix=1.-smoothstep(2.,12.,depth);
    col+=textureMix*(texture2D(granite,local.xz*.73).r-.31)*.21;
    fine=normalize(fine+textureMix*vec3(grit.x,0.,grit.y)*.43);
    rough=.656;
  }else if(id==9){
    vec2 uv=local.xz*.133;
    float turfPatch=fbm(local.xz*.034);
    float blade=texture2D(turf,uv).r+texture2D(turf,uv*2.31).r;
    float strip=.5+.5*sin(local.z*.95+sin(local.x*.041)*.22);
    col=mix(vec3(.262,.398,.142),vec3(.507,.64,.206),smoothstep(.16,.93,turfPatch));
    float cutLawn=.5+.5*tanh(3.6*sin(local.z*.824+sin(local.x*.021)*.29));
    col*=.819+.283*(blade-.55)+.018*strip+.057*cutLawn;
    col*=.91+.191*noise(vec2(local.x*.021,local.z*1.15));
    col+=vec3(.023,.019,.004)*(noise(uv*464.)-.5);
    col*=.902+.18*(noise(uv*128.)-.5)*(1.-smoothstep(22.,105.,depth));
    vec2 streets=abs(world.xz-vec2(-86.,-55.))-vec2(147.,103.);
    if(max(streets.x,streets.y)>0.){
      float stain=fbm(world.xz*.25);
      col=mix(vec3(.336,.3,.257),vec3(.613,.569,.507),stain);
      float way=stripe((local.z-12.)/24.,.077);
      col*=1.-.34*way;
    }
    glint=.004;
  }else if(id==10){
    col*=.7+texture2D(granite,local.xz*.26).r;
  }else if(id==12){
    // The distant Tuscan streets have louvered green shutters and pale reveals.
    float stain=fbm(vec2(dot(world.xz,vec2(.73,.27)),world.y)*.472);
    col*=.859+.235*stain+.10*noise(flatUV*16.);
    if(abs(n.y)<.6){
      vec2 cell=abs(fract(facade)-.5);
      float variation=hash(floor(facade)+.47*floor(world.y/3.82)+vec2(floor(local.x/30.),floor(local.z/37.)));
      vec2 aa=clamp(fwidth(facade)*.56,.002,.116);
      vec2 trim=1.-smoothstep(vec2(.203,.266)-aa,vec2(.203,.266)+aa,cell);
      vec2 glass=1.-smoothstep(vec2(.155,.236)-aa,vec2(.155,.236)+aa,cell);
      vec2 panel=1.-smoothstep(vec2(.317,.228)-aa,vec2(.317,.228)+aa,cell);
      vec3 tint=mix(vec3(.126,.126,.131),vec3(.314,.348,.375),variation);
      vec3 shutter=mix(vec3(.177,.213,.181),vec3(.318,.273,.197),smoothstep(.63,.67,variation));
      float shutters=variation>.387?panel.x*panel.y:0.;
      if(variation>.098){
        col=mix(col,vec3(.958,.876,.764),trim.x*trim.y*.83);
        col=mix(col,shutter,shutters);
        col=mix(col,tint,glass.x*glass.y);
        float bar=1.-smoothstep(.008,.008+aa.x,cell.x);
        col=mix(col,vec3(.481,.459,.423),glass.x*glass.y*bar*.41);
      }
      col*=1.-.43*exp(-max(0.,world.y)*.275);
    }
    occlusion=.643+.357*occlusion;
  }else if(id==13){
    col*=.852+.287*fbm(flatUV*.14)+.151*(noise(flatUV*16.)-.5);
    col*=1.-.247*exp(-max(0.,world.y)*.74);
    occlusion=.49+.51*occlusion;
  }else if(id==14){
    col*=.97-.394*grout(local.y/.105,.113)+.066*noise(flatUV*3.);
    col*=.73+.27*occlusion;
  }else{
    col*=.88+.24*fbm(flatUV*.73)-.17*stripe(local.y*8.,.09);
  }
  if(id==8||id==9){
    occlusion*=.68+.32*smoothstep(10.9,13.42,length(world.xz));
    vec2 aps=abs(world.xz+vec2(56.,43.));
    float d=min(max(aps.x-13.7,aps.y-33.3),max(abs(world.x+75.)-46.,aps.y-17.5));
    d=min(d,length(world.xz+vec2(173.,43.))-17.65);
    d=min(d,length(world.xz+vec2(30.1,43.))-8.61);
    occlusion*=.46+.54*smoothstep(-1.,2.66,d);
  }
  float visibility=shadow(world,n,1.14);
  float cosine=max(0.,dot(fine,sun));
  float direct=pow(cosine,.83)*visibility;
  float skyView=clamp(.5+.5*n.y,0.,1.);
  vec3 diffuse=mix(vec3(.426,.382,.338),vec3(.483,.615,.786),skyView);
  diffuse*=mix(vec3(1.),vec3(.873,.808,.818),amber);
  vec3 indirect=diffuse*mix(.30,1.,pow(occlusion,.81));
  vec3 beam=mix(vec3(.763,.681,.554),vec3(.837,.514,.311),amber);
  vec3 lit=col*(indirect+beam*pow(direct,.76));
  if(id<=4||id==7||id==8){
    vec3 highlight=specularSun(fine,-eye,rough,f0,visibility);
    lit+=highlight*(id==4?.529:.225);
  }
  vec3 reflection=reflect(eye,fine);
  float shine=pow(max(0.,dot(reflection,sun)),id==4?33.:21.);
  lit+=glint*(.13+.87*shine)*sunColor*visibility*smoothstep(.0,.23,cosine);
  lit=mix(lit,vec3(1.0)-.111*exp(-max(vec3(0.),lit-.889)*9.),step(vec3(.889),lit));
  float haze=1.-exp(-max(0.,depth-48.)*.00093-max(0.,depth-135.)*.00052-max(0.,depth-315.)*.00085);
  lit=mix(lit,mix(horizon,vec3(.752,.791,.812),smoothstep(144.,548.,depth)),haze);
  float forward=clamp(dot(eye,sun),0.,1.);
  float glow=pow(forward,7.)*(1.-exp(-depth*.0052));
  lit+=amber*glow*vec3(.446,.284,.176);
  vec2 edge=gl_FragCoord.xy/pixels-.5;
  gl_FragColor=vec4(lit*(1.-.107*dot(edge,edge))+dither()*.006,1.);
}
