// SPDX-License-Identifier: GPL-3.0-only
uniform vec3 uFlow,uAcross,uJump;
uniform float uDuration;
in vec4 flight;
out vec2 vUv;
out float vAlpha,vCloud;
out vec3 vPoint;
void main() {
  vec3 p = position;
  float cloud = float(flight.x<0.);
  float speed = abs(flight.z);
  float life = mix((.265+.093*uDuration)*speed,2.89*speed,cloud);
  float age = fract((flight.y+uTime)/life);
  float time = age*life;
  float width = abs(flight.x)*mix(1.,.6+age,cloud);
  p.y += mix(4.905*time*(life-time),age*1.26*speed,cloud);
  p += time*(uFlow*(.68+.89*speed)+uAcross*flight.w*3.)*mix(1.,.56,cloud);
  vUv=uv-.5;
  vPoint=p;
  vAlpha=mix(.81,.073,cloud)*sin(age*3.14159);
  vCloud=cloud;
  if(flight.z<0.){
    age=fract((uTime+flight.y)/uDuration);
    float drift=age*age*flight.w;
    // Stagger breakup so the spray fills the gaps between ribbons.
    float grit=fract(flight.y*3.14159);
    float fan=smoothstep(.1,.95,age)*(.42+.58*grit);
    p=position+uJump*vec3(age,age*age,age);
    p+=(uFlow*speed*.47+uAcross*drift*2.3)*age;
    p+=fan*(uAcross*(grit-.5)*.84+uFlow*(.24+.44*flight.w));
    width*=.57+age;
    vPoint=p;
    vAlpha=smoothstep(.1,.77,age)*(.36+.5*grit)*(.96+.27*flight.w);
  }
  vec4 camera=viewMatrix*vec4(p,1.);
  // Cap the angular size of nearby drops and orient streaks along
  // their projected velocity, including the downward part of the arc.
  if(cloud<.5){
    width=min(width,-camera.z*.009);
    vec3 velocity=flight.z<0.?uJump*vec3(1.,2.*age,1.)/uDuration:
      uFlow*(.68+.89*speed)+uAcross*flight.w*3.+vec3(0.,4.905*(life-2.*time),0.);
    vec2 travel=(viewMatrix*vec4(velocity,0.)).xy;
    vec2 axis=travel/max(length(travel),.001);
    camera.xy+=vUv.x*width*vec2(axis.y,-axis.x)
              +vUv.y*axis*(width+min(length(travel)*.011,4.*width));
  }else{
    camera.xy+=vUv*width;
  }
  gl_Position=projectionMatrix*camera;
}
