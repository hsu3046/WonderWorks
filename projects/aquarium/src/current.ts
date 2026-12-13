// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three'

// A shared lateral current carries the suspended sediment and the bubble
// plumes, while the anchored plants only respond to its velocity.
export const flow={value:.78}
export const currentGLSL=`
  uniform float flow;
  vec2 current(vec3 p, float t) {
    float a=t*.74+p.y*5.+p.z*3.2;
    float b=t*1.43+p.x*5.-p.y*3.;
    return flow*vec2(.76*sin(a)+.24*cos(b),.53*cos(a*.83+b*.35));
  }
`
// The light on the bed and the haze between camera and subject sample the
// same moving surface. The light arrives from the upper left.
export const rippleGLSL=`
  vec2 surface(vec3 p) {
    return p.xz+(.92-p.y)*vec2(-.28,.35);
  }
  float caustic(vec2 uv, float t) {
    vec2 a=uv*17.;
    vec2 b=a+vec2(sin(a.y*.78+t*.54)+.57*sin(a.x*1.32-t*.47),
                  cos(a.x*.64-t*.39)+.42*sin(a.y*1.6+t*.47));
    float h=sin(b.x*1.81+t*.43)+sin(b.y*2.14-t*.31)+.72*cos(dot(b,vec2(1.76,1.39))+t*.31);
    return .17*h+.78/(1.+18.*h*h);
  }
`
export function motes(time:T.IUniform<number>){
  const geo=new T.BufferGeometry()
  const points=[]
  for(let i=0;i<2100;i++)points.push(Math.random()*2.3-1.15,Math.random(),Math.random()*.88-.42)
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{time,flow},
    vertexShader:`uniform float time; varying float fade;
      ${currentGLSL}
      void main(){
        vec3 p=position;
        float seed=fract(p.z*392.13);
        float t=time*(.84+.31*seed);
        p.y=fract(p.y+time*(.001+.007*seed));
        // Return flow near the bed, faster drift in the upper column.
        p.x=mod(p.x+1.15+flow*time*(.009+.026*seed)*(position.y-.32),2.3)-1.15;
        p.xz+=.058*current(p,t);
        p.y+=flow*.018*sin(p.x*6.3+t+seed*4.);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        gl_PointSize=(.9+seed*2.45)/gl_Position.w;
        fade=.34*seed*seed*(.64+.36*sin(t+seed*31.))*smoothstep(.0,.13,p.y)*(1.-smoothstep(.8,.94,p.y));
      }`,
    fragmentShader:`varying float fade;
      void main(){float r=length(gl_PointCoord-.5);gl_FragColor=vec4(.64,.83,1.,fade*(1.-smoothstep(.06,.5,r)));}`,
  })
  return new T.Points(geo,mat)
}

export function bubbles(time:T.IUniform<number>){
  const geometry=new T.BufferGeometry()
  const origin=[],attributes=[]
  // Irregular groups of small bubbles escape from behind two stones.
  // Keep the emitter distribution interleaved for the density control.
  for(let i=0;i<340;i++){
    const left=i%3!==1
    const seed=Math.random()
    const fine=i%4===0
    const x=fine?1.48*(seed-.5):(left ? -.296 : .47)+.032*(Math.random()-.5)
    const z=fine ? .6*(Math.random()-.5) : (left ? .036 : -.09)+.04*(Math.random()-.5)
    origin.push(x,fine ? .12 : left ? .122 : .235,z)
    const r=fine ? .0008+Math.random()*.0009 : .0013+.0049*Math.pow(Math.random(),3)
    attributes.push(r,Math.random(),seed)
  }
  geometry.setAttribute('position',new T.Float32BufferAttribute(origin,3))
  geometry.setAttribute('bubble',new T.Float32BufferAttribute(attributes,3))
  geometry.setDrawRange(0,170)
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{time,flow,screenHeight:{value:720}},
    vertexShader:`
      ${currentGLSL}
      uniform float time,screenHeight;
      attribute vec3 bubble;
      varying float alpha,phase,diameter;
      void main(){
        float r=bubble.x;
        float seed=bubble.z;
        float h=.92-position.y;
        float velocity=.041+sqrt(r)*1.88+.028*seed;
        float f=fract(bubble.y+time*velocity/h);
        float age=f*h/velocity;
        phase=seed*48.+age*(5.+4.*seed);
        vec3 p=position;
        p.y+=f*h;
        p.xz+=f*vec2(.087*(seed-.5),.043*sin(seed*37.));
        p.xz+=flow*vec2(.057*f*(position.x<0.?1.:-1.),0.);
        p.xz+=current(p,time)*(.009+.041*f);
        p.xz+=vec2(sin(phase),cos(phase*.83))*(.0012+r*.87);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        diameter=screenHeight*projectionMatrix[1][1]*r*(1.+f*.14)/gl_Position.w;
        gl_PointSize=max(2.,diameter*1.26);
        alpha=smoothstep(.0,.08,f)*(1.-smoothstep(.925,1.,f))*(.61+.31*seed);
        alpha*=smoothstep(.4,2.2,diameter);
      }`,
    fragmentShader:`
      varying float alpha,phase,diameter;
      void main(){
        vec2 p=(gl_PointCoord-.5)*2.52;
        p.y*=1.05+.055*cos(phase);
        float r=length(p);
        float aa=clamp(1.3/diameter,.045,.32);
        if(r>1.+aa)discard;
        float shell=smoothstep(.63-aa,.96,r)*(1.-smoothstep(.91-aa,1.+aa,r));
        float spec=exp(-dot(p+vec2(.31,.55),p+vec2(.31,.55))*32.);
        float glint=exp(-dot(p-vec2(.18,.66),p-vec2(.18,.66))*19.);
        float band=smoothstep(.16,.9,abs(p.y-.18*p.x));
        vec3 color=mix(vec3(.005,.022,.044),vec3(.46,.78,.98),band);
        color+=vec3(spec*1.75+glint*.72);
        float opacity=.09*(1.-smoothstep(.72,1.,r))+.66*shell+spec+.64*glint;
        gl_FragColor=vec4(color,alpha*min(1.,opacity));
        #include <colorspace_fragment>
      }`,
  })
  const plume=new T.Points(geometry,material)
  plume.frustumCulled=false
  plume.renderOrder=3
  return plume
}
