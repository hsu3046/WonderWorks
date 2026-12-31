// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import {Passes,pass} from '../runtime/flow';
import {light} from './air';

// Resolve the flight photograph in linear light. A small second buffer
// spreads highlights into the sky and water without blurring the ridgelines.
export class Lens {
  readonly image=new T.WebGLRenderTarget(1,1,{colorSpace:T.SRGBColorSpace});
  private readonly glare=new T.WebGLRenderTarget(1,1,{
    depthBuffer:false,minFilter:T.LinearMipmapLinearFilter,generateMipmaps:true,
  });
  private readonly pixel=new T.Vector2();
  private readonly preview={value:false};
  private readonly passes:Passes;
  private readonly bright=pass(/* glsl */`
    precision highp float;
    in vec2 vUv;
    uniform sampler2D source;
    uniform vec2 pixel;
    out vec4 color;
    vec3 bright(vec2 d){
      vec3 c=texture(source,vUv+d*pixel).rgb;
      return c*smoothstep(.54,.98,dot(c,vec3(.257,.61,.133)));
    }
    void main(){
      vec2 o=vec2(1.,-1.);
      color=vec4((bright(o.xy)+bright(o.xx)+bright(o.yx)+bright(o.yy))*.25,1.);
    }`,{source:{value:this.image.texture},pixel:{value:this.pixel}});
  // Edge direction and the small amount of sharpening follow the last
  // pass in Dreaming of the Amazon. Grain is below a single display step.
  private readonly print=pass(/* glsl */`
    precision highp float;
    in vec2 vUv;
    uniform sampler2D source,halo;
    uniform bool preview;
    uniform vec2 pixel;
    uniform vec3 uLight;
    out vec4 frame;
    float lum(vec3 c){return dot(vec3(.249,.64,.111),c);}
    void main(){
      vec2 uv=vUv;
      vec2 ndc=2.*uv-1.;
      vec3 center=texture(source,uv).rgb;
      if(preview){
        frame=linearToOutputTexel(vec4(center*(1.036-.057*dot(ndc,ndc)),1.));
        return;
      }
      vec3 a=texture(source,uv+pixel*vec2(-1.,-1.)).rgb;
      vec3 b=texture(source,uv+pixel*vec2(1.,-1.)).rgb;
      vec3 c=texture(source,uv+pixel*vec2(-1.,1.)).rgb;
      vec3 d=texture(source,uv+pixel).rgb;
      vec3 average=.25*(a+b+c+d);
      vec2 edge=vec2(lum(c+d-a-b),lum(a+c-b-d));
      edge=clamp(edge/(min(abs(edge.x),abs(edge.y))+.04),-4.,4.)*pixel;
      vec3 neighbors=.5*(texture(source,uv-.193*edge).rgb+texture(source,uv+.193*edge).rgb);
      vec3 col=mix(center,neighbors,.69);
      col+=clamp(col-average,-.09,.09)*.127;
      vec3 spread=textureLod(halo,uv,1.76).rgb*.48+textureLod(halo,uv,3.68).rgb*.52;
      col+=spread*(.099+.134*uLight.z+.046*uLight.y)*(1.-min(col,vec3(.98)));
      col*=1.036-.057*dot(ndc,ndc);
      float dust=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      frame=linearToOutputTexel(vec4(col,1.));
      frame.rgb+=(dust-.5)*.0037;
    }`,
    {source:{value:this.image.texture},pixel:{value:this.pixel},preview:this.preview,halo:{value:this.glare.texture},...light});

  constructor(renderer:T.WebGLRenderer){this.passes=new Passes(renderer)}
  resize(w:number,h:number){
    this.image.setSize(w,h);
    this.pixel.set(1/w,1/h);
    this.glare.setSize(Math.ceil(w/4),Math.ceil(h/4));
  }
  develop(full=true){
    this.preview.value=!full;
    if(full)this.passes.draw(this.bright,this.glare);
    this.print.uniforms.halo.value=full?this.glare.texture:this.image.texture;
    this.passes.draw(this.print,null);
  }
  dispose(){
    this.passes.dispose();
    for(const a of [this.image,this.glare,this.bright,this.print])a.dispose();
  }
}
