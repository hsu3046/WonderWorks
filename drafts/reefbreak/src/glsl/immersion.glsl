// Camera-space distances, in metres. Convert the depth buffer before
// subtracting so a centimetre at the tail stays a centimetre in every view.
uniform sampler2D behindColor;
uniform highp sampler2D behindDepth;
uniform vec2 screenSize;
uniform vec4 frustum;
float cameraZ(float d) {
  return frustum.z*frustum.w / (frustum.w-d*(frustum.w-frustum.z));
}
float thicknessAt(vec2 uv,float z){
  return cameraZ(texture2D(behindDepth,uv).x)-z;
}
vec3 transmit(vec3 sea,vec3 normal,vec3 toEye,float foam,float fleck,vec2 ripples){
  vec2 uv=gl_FragCoord.xy/screenSize;
  float z=cameraZ(gl_FragCoord.z);
  float straight=thicknessAt(uv,z);
  vec3 transmitted=refract(-toEye,normal,1./1.333);
  vec3 ray=mat3(viewMatrix)*transmitted;
  float incidence=sat(dot(toEye,normal));
  // At grazing angles the straight sightline can be several times as
  // long as the refracted path. Start on the local tangent plane, then
  // converge on the actual board surface in the auxiliary depth buffer.
  vec2 bend=.5*frustum.xy*ray.xy/max(.25,-ray.z)-(uv-.5);
  bend=clamp(bend,vec2(-.55),vec2(.55));
  float tangent=incidence*max(.15,-ray.z)/
    max(.14,-dot(transmitted,normal)*(mat3(viewMatrix)*toEye).z);
  bool onscreen=straight>0.&&straight<2.4;
  float stepZ=onscreen?clamp(straight*tangent,.001,.69):.096;
  float lo=0.,hi=1.37,dz=0.,best=2.4;
  vec2 sampleUV=uv;
  for(int i=0;i<4;i++){
    vec2 q=uv+bend*stepZ/(z+stepZ);
    float depth=thicknessAt(q,z);
    if(depth>=2.4){
      if(!onscreen)break;
      hi=stepZ;
    }else{
      float residual=depth-stepZ;
      if(depth>0.&&abs(residual)<best){
        sampleUV=q;dz=stepZ;best=abs(residual);
        if(best<.004)break;
      }
      if(residual>0.)lo=stepZ;
      else hi=stepZ;
      // Use the secant from the eye pixel when it sees the same object.
      float next=onscreen?stepZ*straight/max(.0001,straight-residual):depth;
      if(next>lo+.0001&&next<hi-.0001){stepZ=next;continue;}
    }
    stepZ=(lo+hi)*.5;
  }
  float coverage=1.-smoothstep(.025,.18,best);
  // Preserve a continuous meniscus at sub-pixel crossings. A miss far
  // from the interface sees the sea instead of a second board outline.
  if(onscreen&&straight<.09&&best>.04){
    sampleUV=uv;dz=straight*max(.14,tangent);
    coverage=max(coverage,1.-smoothstep(.018,.09,straight));
  }
  if(coverage<=0.)return sea;
  float path=dz/max(.42,-ray.z);
  float turbidity=smoothstep(.0,.34,path);
  vec2 blur=(.45+3.65*turbidity+2.7*min(path,1.))/screenSize;
  vec3 through=texture2D(behindColor,sampleUV).rgb;
  vec3 soft=texture2D(behindColor,sampleUV+blur*vec2(.86,.51)).rgb+
    texture2D(behindColor,sampleUV-blur*vec2(.86,.51)).rgb+
    texture2D(behindColor,sampleUV+blur*vec2(.51,-.86)).rgb+
    texture2D(behindColor,sampleUV-blur*vec2(.51,-.86)).rgb;
  through=mix(through,soft*.25,.68*turbidity);
  vec3 submerged=sRGBTransferOETF(vec4(through,1.)).rgb;
  vec3 absorb=exp(-vec3(3.8,1.48,1.03)*path);
  submerged=mix(vec3(.017,.41,.47),submerged,absorb);
  float interfaceLoss=pow(1.-incidence,4.);
  float edge=smoothstep(.002,.092,path);
  float veil=mix(.025,.53,edge)*sat(foam)+(.16+.64*edge)*interfaceLoss;
  float visible=coverage*exp(-1.17*path)*(1.-sat(veil));
  vec3 c=mix(sea,submerged,visible);
  // Thin broken line of surface tension and bubbles at the moving contact.
  float meniscus=1.-smoothstep(.003,.026,abs(path-.013-.017*ripples.y));
  return mix(c,vec3(.85,.98,1.),coverage*meniscus*(.055+.27*fleck+.097*foam));
}
