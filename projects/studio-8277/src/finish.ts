// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';

const vertexShader = `
  varying vec2 coord;
  void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}
`;

function fullscreen(fragmentShader: string, uniforms: Record<string, T.IUniform>) {
  return new T.ShaderMaterial({ vertexShader, fragmentShader, uniforms, depthTest: false, depthWrite: false });
}

// Sample the four quadrants separately so narrow strips survive downsampling.
// Use one luminance value for all three channels to retain the lamp's colour.
const extract = `
  varying vec2 coord;
  uniform sampler2D frame;
  uniform vec2 pixels;
  vec3 lightAt(vec2 delta){
    vec3 c=texture2D(frame,coord+delta/pixels).rgb;
    float y=dot(c,vec3(.2126,.7152,.0722));
    float knee=clamp(y-.92,0.,.44);
    float bright=max(y-1.14,knee*knee/.88);
    return c*(min(bright,3.8)/max(y,.001));
  }
  void main(){
    vec3 sum=lightAt(vec2(-1.,-1.))+lightAt(vec2(1.,-1.))
            +lightAt(vec2(-1.,1.))+lightAt(vec2(1.,1.));
    gl_FragColor=vec4(sum*.25,1.);
  }
`;

// Bilinear sampling combines nine Gaussian taps into five for each direction.
const diffuse = `
  varying vec2 coord;
  uniform sampler2D source;
  uniform vec2 stepUV;
  void main(){
    vec2 a=1.384615*stepUV, b=3.230769*stepUV;
    vec3 c=texture2D(source,coord).rgb*.227027;
    c+=(texture2D(source,coord+a).rgb+texture2D(source,coord-a).rgb)*.316216;
    c+=(texture2D(source,coord+b).rgb+texture2D(source,coord-b).rgb)*.070270;
    gl_FragColor=vec4(c,1.);
  }
`;

// Reconstruct contact shading with the full inverse projection, including lens shift.
// The white shoulder is applied once, after both linear light spreads.
const composite = `
  uniform sampler2D frame,depth;
  #ifdef HAS_BLOOM
    uniform sampler2D nearGlow,farGlow;
  #endif
  uniform mat4 inv;
  uniform vec2 pixels;
  varying vec2 coord;
  vec3 unproject(vec2 uv){
    float d=texture2D(depth,uv).r;
    vec4 v=inv*vec4(vec3(uv,d)*2.-1.,1.);
    return v.xyz/v.w;
  }
  void main(){
    vec3 color=texture2D(frame,coord).rgb;
    vec3 p=unproject(coord);
    vec3 normal=cross(dFdx(p),dFdy(p));
    vec3 norm=normal/max(length(normal),1.e-12);
    float rand=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    float theta=rand*6.283;
    vec2 axis=vec2(cos(theta),sin(theta));
    mat2 spiral=mat2(-.7374,.6755,-.6755,-.7374);
    float radius=clamp(.138/(mix(-p.z,1.,1.-step(.001,abs(inv[2].w)))*inv[1].y),.005,.078);
    float dark=0.;
    for(int i=0;i<24;i++){
      float t=(float(i)+.4+rand)*.0405;
      vec2 xy=axis*vec2(pixels.y/pixels.x,1.);
      vec3 d=unproject(coord+xy*(.001+radius*t*t))-p;
      float dist=length(d);
      dark+=max(dot(norm,d)/max(dist,.0001)-.096,0.)*(1.-smoothstep(.037,.375,dist));
      axis=spiral*axis;
    }
    float falloff=dot(coord-.5,coord-.5);
    // Far silhouettes and the sky lack the depth precision for millimetre-scale occlusion.
    color-=min(color,vec3(.94))*min(.52,dark*.073)*(1.-smoothstep(52.,70.,-p.z));
    #ifdef HAS_BLOOM
      color+=.27*texture2D(nearGlow,coord).rgb+.25*texture2D(farGlow,coord).rgb;
    #endif
    color*=1.025-.46*falloff;
    color=pow(max(color,vec3(0.)),vec3(1.047));
    vec3 highlight=max(color-.81,vec3(0.));
    color=min(color,vec3(.81))+.19*(1.-exp(-highlight/.19));
    color+=.013*(rand-.5)*sqrt(color);
    gl_FragColor=vec4(color,1.);
    #include <colorspace_fragment>
  }
`;

export function finish(
  renderer: T.WebGLRenderer,
  camera: T.PerspectiveCamera | T.OrthographicCamera,
  hdr: boolean,
) {
  const gl = renderer.getContext();
  if (!('getInternalformatParameter' in gl)) throw new Error('WebGL 2 required');
  // Some WebGL devices allow RGBA16F textures but no multisampled 16F attachments.
  const samples: Int32Array = gl.getInternalformatParameter(
    gl.RENDERBUFFER,
    hdr ? gl.RGBA16F : gl.SRGB8_ALPHA8,
    gl.SAMPLES,
  );
  const frame = new T.WebGLRenderTarget(1, 1, {
    type: hdr ? T.HalfFloatType : T.UnsignedByteType,
    colorSpace: hdr ? T.LinearSRGBColorSpace : T.SRGBColorSpace,
    samples: samples.find((n) => n <= 4) ?? 0,
    depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
  });
  const target = () => new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, depthBuffer: false });
  const near = target(),
    buffer = target(),
    far = target(),
    wide = target();
  const pixels = new T.Vector2();
  const step = new T.Vector2();
  const uniforms = { frame: { value: frame.texture }, pixels: { value: pixels } };
  const select = fullscreen(extract, uniforms);
  const blur = fullscreen(diffuse, { source: { value: near.texture }, stepUV: { value: step } });
  const output = fullscreen(composite, {
    ...uniforms,
    depth: { value: frame.depthTexture },
    inv: { value: camera.projectionMatrixInverse },
    nearGlow: { value: near.texture },
    farGlow: { value: far.texture },
  });
  if (hdr) output.defines.HAS_BLOOM = 1;
  const lens = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), output);
  function pass(mat: T.ShaderMaterial, dest: T.WebGLRenderTarget | null) {
    quad.material = mat;
    renderer.setRenderTarget(dest);
    renderer.render(quad, lens);
  }
  function spread(from: T.WebGLRenderTarget, scratch: T.WebGLRenderTarget, dest: T.WebGLRenderTarget) {
    step.set(1 / dest.width, 0);
    blur.uniforms.source.value = from.texture;
    pass(blur, scratch);
    step.set(0, 1 / dest.height);
    blur.uniforms.source.value = scratch.texture;
    pass(blur, dest);
  }
  function render(scene: T.Scene, view: T.PerspectiveCamera | T.OrthographicCamera) {
    output.uniforms.inv.value = view.projectionMatrixInverse;
    renderer.getDrawingBufferSize(pixels);
    frame.setSize(pixels.x, pixels.y);
    renderer.setRenderTarget(frame);
    renderer.render(scene, view);
    if (hdr) {
      near.setSize(Math.ceil(pixels.x / 4), Math.ceil(pixels.y / 4));
      buffer.setSize(near.width, near.height);
      far.setSize(Math.ceil(pixels.x / 12), Math.ceil(pixels.y / 12));
      wide.setSize(far.width, far.height);
      pass(select, near);
      spread(near, buffer, near);
      spread(near, wide, far);
    }
    pass(output, null);
  }
  return Object.assign(render, { samples: frame.samples });
}
