in vec2 ndc;
uniform sampler2D source;
uniform vec2 pixel;
out vec4 color;
float lum(vec3 c) { return dot(vec3(.249,.64,.111),c); }
void main(){
  vec2 uv=ndc*.5+.5;
  vec3 center=texture(source,uv).rgb;
  vec3 a=texture(source,uv+pixel*vec2(-1.,-1.)).rgb;
  vec3 b=texture(source,uv+pixel*vec2(1.,-1.)).rgb;
  vec3 c=texture(source,uv+pixel*vec2(-1.,1.)).rgb;
  vec3 d=texture(source,uv+pixel).rgb;
  vec3 average=.25*(a+b+c+d);
  vec2 edge=vec2(lum(c+d-a-b),lum(a+c-b-d));
  edge=clamp(edge/(min(abs(edge.x),abs(edge.y))+.037),-4.,4.)*pixel;
  vec3 neighbors=.5*(texture(source,uv-.193*edge).rgb+texture(source,uv+.193*edge).rgb);
  vec3 col=mix(center,neighbors,.66);
  col+=clamp(col-average,-.09,.09)*.165;
  // A small veil around bright highlights, strongest near the setting sun.
  if(region==3){
    vec3 dir=ray(ndc);
    float b=distance(dir,sunlight);
    col+=vec3(.27,.132,.021)*exp(-b*8.9)+vec3(.29,.227,.124)*exp(-b*31.);
    col+=vec3(.065,.038,.014)*exp(-abs(dir.z-sunlight.z)*14.-abs(dir.x-sunlight.x)*3.6);
  }
  col+=max(average-.74,0.)*.044;
  if(region==3) col=col/(1.+.34*max(col-vec3(.69),0.));
  float grainValue=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  col=col*(1.04-.061*dot(ndc,ndc))+.011*(grainValue-.5);
  color=vec4(col,1.);
}
