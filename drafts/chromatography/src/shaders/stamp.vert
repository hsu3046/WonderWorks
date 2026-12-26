// SPDX-License-Identifier: GPL-3.0-only
in vec4 mark; // centre, radius, rotation
in vec4 load; // density, water, aspect, kind
in vec4 motion; // impulse, random phase, bristle count
in vec4 odSlow, odFast, glint, powder, composition, fringe;
out vec2 vLocal;
flat out vec4 vMark,vLoad,vMotion,vSlow,vFast,vGlint,vPowder,vTraits,vFringe;
uniform vec2 uSize;
void main(){
    float c=cos(mark.w),s=sin(mark.w);
    vLocal=position.xy*1.60;
    vec2 offset=mat2(c,s,-s,c)*(vLocal*mark.z*vec2(load.z,1.));
    vec2 p=(mark.xy+offset)/uSize;
    gl_Position=vec4(p.x*2.-1.,1.-p.y*2.,0.,1.);
    vMark=mark;vLoad=load;vMotion=motion;
    vSlow=odSlow;vFast=odFast;vGlint=glint;vPowder=powder;vTraits=composition;vFringe=fringe;
}
