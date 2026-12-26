// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { key } from './light.ts';
import { R } from './plan.ts';
const pigments: Record<string, [string, string, string]> = {
  poppy: ['#cb1308', '#ff7523', '#ffc5ae'],
  tide: ['#0051b2', '#25dcd9', '#9cdcf6'],
  honey: ['#f7650a', '#ffe334', '#ffdfa2'],
  jade: ['#008455', '#a7e836', '#b0f1cd'],
};
export function catsEye(id: string, probe: T.CubeTexture) {
  const [dark, bright, glass] = pigments[id];
  // Trace a ray through a *sphere*. The rear hit, Beer attenuation and
  // rotating twisted enamel core give the ball a visible axis of rotation.
  const shell = new T.ShaderMaterial({
    uniforms: {
      env: { value: probe },
      sun: { value: key },
      pigment: { value: new T.Color(dark) },
      accent: { value: new T.Color(bright) },
      filterColor: { value: new T.Color(glass) },
    },
    vertexShader: `
      varying vec3 vRay,vNorm;
      varying mat3 inverseSpin;
      void main(){
        mat3 spin=mat3(modelMatrix);
        vec4 w=modelMatrix*vec4(position,1.);
        vRay=w.xyz-cameraPosition;
        vNorm=spin*normal;
        inverseSpin=transpose(spin);
        gl_Position=projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader: `
      varying vec3 vRay,vNorm;
      varying mat3 inverseSpin;
      uniform samplerCube env;
      uniform vec3 pigment,accent,filterColor,sun;
      float windowPane(vec3 d) {
        vec2 xy=(d.yz/max(.04,abs(d.x))-vec2(.56,.32))*vec2(1.9,1.8);
        vec2 size=abs(xy);
        float blur=clamp(.68*length(fwidth(xy)),.083,.38);
        float inside=1.-smoothstep(1.-blur,1.+blur,max(size.x,size.y));
        // A thin mullion fades into the light as its image gets smaller.
        float bar=.044/max(.044,blur);
        return inside*step(d.x,0.)*(1.-bar*(1.-smoothstep(0.,blur,min(size.x,size.y))));
      }
      vec3 room(vec3 d){
        // Filter the footprint of each curved ray in the probe. Moving or
        // scrubbing the camera never depends on a previous video frame.
        float cone=max(length(dFdx(d)),length(dFdy(d)));
        float mip=clamp(log2(max(2.6,cone*155.)),1.38,6.);
        vec3 light=textureLod(env,d,mip).rgb;
        return min(light,vec3(2.6))+.085+vec3(3.05,2.8,2.47)*windowPane(d);
      }
      void main(){
        // Re-intersect the true sphere so only the core and trapped air
        // revolve with the tessellation, never the reflected window.
        vec3 ray=normalize(vRay);
        vec3 across=vNorm-ray*dot(vNorm,ray);
        vec3 n=across-ray*sqrt(max(0.,1.-dot(across,across)));
        vec3 l=inverseSpin*n;
        float edge=1.-clamp(-dot(ray,n),0.,1.);
        float F=.043+.955*pow(edge,4.45);
        vec3 inside=refract(ray,n,1./1.515);
        float chord=-2.*dot(n,inside);
        vec3 exitN=normalize(n+chord*inside);
        vec3 outRay=refract(inside,-exitN,1.515);
        vec3 reflected=reflect(ray,n);
        vec3 through=pow(filterColor,vec3(chord*.39));
        vec3 bg=room(outRay)*through*.72;
        // Once-reflected path at the far wall of the bead.
        vec3 second=reflect(inside,-exitN);
        vec3 lastN=normalize(exitN+second*chord);
        vec3 lastRay=refract(second,-lastN,1.515);
        bg=mix(bg,room(lastRay)*through*through,.065+.20*edge);
        // A taffy ribbon, a narrow white lip and tiny entrained beads.
        vec3 dir=inverseSpin*inside;
        vec3 color=bg;
        vec3 stride=dir*chord/48.;
        for(int i=0;i<48;i++){
          float a=(float(i)+.5)/48.;
          vec3 p=l+dir*chord*(1.-a);
          float twist=2.42*p.y+.92+.13*cos(3.*p.x);
          mat2 basis=mat2(cos(twist),sin(twist),-sin(twist),cos(twist));
          vec2 yz=basis*p.xz;
          float width=.665*(1.-p.y*p.y)+.007;
          float line=abs(yz.y-.155*sin(4.*yz.x));
          float k=abs(yz.x)/width;
          // Integrate the narrowing enamel lip across a ray step. Near
          // the poles a single sample can span the entire white stripe.
          float dx=(basis*stride.xz).x-yz.y*(2.42*stride.y-.39*sin(3.*p.x)*stride.x);
          float dk=abs(sign(yz.x)*dx+k*1.33*p.y*stride.y)/width;
          float aa=clamp(.69*dk-.024,0.,.34);
          float amount=(1.-smoothstep(.021,.082,line))*(1.-smoothstep(.92-aa,1.+aa,k));
          float thin=(1.-smoothstep(.0,.065,abs(line-.15)))*(1.-smoothstep(.77-aa,.96+aa,k));
          vec3 dye=mix(pigment,accent,smoothstep(.63-aa,.78+aa,k)*.96);
          dye=mix(dye,vec3(1.,.89,.63),smoothstep(.81-aa,.91+aa,k));
          color=mix(color,accent*(.28+.67*a),thin*.078);
          color=mix(color,dye*(.66+.49*a+.21*p.y),amount*.795);
        }
        // Keep entrained air legible without hot pinpricks at small sizes.
        const vec4 air[5]=vec4[5](vec4(.44,.52,.23,.035),vec4(-.29,.47,.66,.018),
          vec4(.18,-.66,-.32,.022),vec4(.47,.49,.28,.014),vec4(-.71,-.11,.16,.028));
        float pixel=max(length(dFdx(l)),length(dFdy(l)));
        for(int j=0;j<5;++j){
          vec3 d=air[j].xyz-l;
          vec3 localNorm=(dir*dot(d,dir)-d)/air[j].w;
          float spread=max(.0,.67*pixel/air[j].w);
          float rr=dot(localNorm,localNorm);
          if(rr<1.15+spread){
            vec3 glint=localNorm-dir*sqrt(max(0.,1.-rr));
            float size=(1.-smoothstep(.5-spread,1.13+spread,rr))/(1.+spread*spread);
            color=mix(color,vec3(.03)+max(0.,dot(glint,inverseSpin*sun))*1.24,size*.63);
          }
        }
        color=mix(color,pigment,.128+.195*edge);
        color+=.034*accent*pow(1.-edge,2.);
        color+=.59*filterColor*pow(max(dot(-n,normalize(sun+ray*.62)),0.),14.);
        color+=vec3(.11,.13,.105)*exp(-480.*(edge-.6)*(edge-.6));
        color=mix(color,room(reflected),F);
        color+=vec3(1.,.93,.82)*(windowPane(reflected)*.31+pow(max(dot(reflected,sun),0.),205.)*1.65);
        color+=vec3(.18,.21,.25)*pow(max(dot(reflected,normalize(vec3(.91,.4,-.2))),0.),72.);
        color*=.30+.70*smoothstep(-1.,.28,n.y);
        gl_FragColor=vec4(color,1.);
      }`,
  });
  const globe = new T.Mesh(new T.SphereGeometry(R, 64, 40), shell);
  globe.castShadow = true;
  return globe;
}

// The pendulums face one another at contact range. A distant studio map
// alone misses the reflected neighbours and the approaching coloured ball.
export function cradleSteel(env: T.CubeTexture, centres: T.Vector3[]) {
  return new T.ShaderMaterial({
    uniforms: { env: { value: env }, sun: { value: key }, centres: { value: centres } },
    vertexShader: `
      varying vec3 point,axis;
      void main(){
        vec4 w=modelMatrix*vec4(position,1.);
        point=w.xyz;
        axis=mat3(modelMatrix)*normal;
        gl_Position=projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader: `
      varying vec3 point,axis;
      uniform vec3 sun,centres[6];
      uniform samplerCube env;
      const float radius=${R};
      vec3 studio(vec3 d, float mip) {
        vec3 r=textureLod(env,d,mip).rgb;
        float polish=exp2(min(0.,2.7-mip));
        return r*.80+vec3(.052,.061,.064)+vec3(1.62,1.52,1.36)*polish*pow(max(0.,dot(d,sun)),154.*polish);
      }
      void main() {
        vec3 incident=normalize(point-cameraPosition);
        vec3 across=axis-incident*dot(incident,axis);
        vec3 n=across-incident*sqrt(max(0.,1.-dot(across,across)));
        vec3 d=reflect(incident,n),p=point+radius*(n-axis)+.008*n;
        vec3 coating=vec3(.91,.925,.936);
        vec3 result=vec3(0.);
        float cone=max(.02,max(length(dFdx(d)),length(dFdy(d))));
        float mip=max(2.7,log2(145.*cone));
        for(int k=0;k<3;k++) {
          int nearest=-1;
          float lengthTo=18.,span=0.;
          for(int i=0;i<6;i++){
            vec3 offset=centres[i]-p;
            float projection=dot(offset,d);
            float disc=projection*projection-dot(offset,offset)+radius*radius;
            if(projection<0.||disc<0.)continue;
            float gap=projection-sqrt(disc);
            if(gap>.005&&gap<lengthTo){nearest=i;lengthTo=gap;span=disc;}
          }
          if(nearest<0)break;
          // Only part of the reflected cone strikes a neighbouring bob
          // at grazing incidence. Let the rest see the room.
          float hit=smoothstep(0.,max(.025,2.*radius*lengthTo*cone),span);
          if(hit<1.){
            result+=coating*(1.-hit)*studio(d,mip);
            coating*=hit;
          }
          p+=d*lengthTo;
          vec3 n2=normalize(p-centres[nearest]);
          p+=.009*n2;
          float facing=clamp(-dot(n2,d),0.,1.);
          d=reflect(d,n2);
          // A convex reflector magnifies the footprint in angle space.
          // The same window is much smaller after a second reflection.
          float spread=1.+2.*lengthTo/(radius*max(.26,facing));
          cone=min(.5,cone*spread);
          mip=min(6.,mip+log2(spread));
          if(nearest>3){
            vec3 pigment=nearest==4?vec3(1.,.36,.009):vec3(.012,.46,.225);
            float light=.36+.64*max(dot(n2,sun),0.);
            result+=coating*pigment*light*.88;
            coating*=.085+.8*pow(1.-facing,4.);
            break;
          }
          coating*=.77;
        }
        result+=coating*studio(d,mip);
        result*=.65+.35*smoothstep(-1.,-.12,n.y);
        gl_FragColor=vec4(result,1.);
      }`,
  });
}
