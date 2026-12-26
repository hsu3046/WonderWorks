// SPDX-License-Identifier: GPL-3.0-only
// A diffuse window stays still. A narrower reflection travels across the
// mica. The sheet, ink, sheen and grains under each facet are unchanged.
uniform sampler2D uPicture,uFacets;
uniform vec3 uView;
uniform float uSeconds;
in vec2 vUv;
out vec4 color;

void main(){
    ivec2 px=ivec2(gl_FragCoord.xy);
    vec4 base=texelFetch(uPicture,px,0);
    vec4 facet=texelFetch(uFacets,px,0);
    color=base;
    if(facet.a<.004)return;

    // A broad, slowly wandering patch of light favours nearby flecks.
    // Differences in their normals stagger the glints within that patch.
    vec2 p=(vUv-.5)*uView.z+uView.xy;
    float t=uSeconds;
    float sweep=dot(p,vec2(8.3,-4.7))-t*1.57+1.06*sin(5.8*p.y+.49*t);
    float windowLight=smoothstep(-.68,.96,sin(sweep));
    float phase=t*(.117+.26*facet.g)+facet.r;
    float beat=abs(fract(phase+.048*sin(1.43*t+facet.g*36.))-.5);
    float flash=1.-smoothstep(.004,.055+.048*facet.g,beat);
    float power=flash*(.20+.80*windowLight)*(.68+.32*facet.g);
    // Each metal keeps its hue through the rise to a white specular core.
    vec3 metal=facet.b<.17?vec3(1.,.78,.36):facet.b<.5?vec3(.89,.95,1.):
               facet.b<.83?vec3(.40,.73,1.):vec3(.41,1.,.72);
    vec3 radiance=mix(metal,vec3(1.),.18+.64*power);
    color.rgb=base.rgb+(1.-base.rgb)*radiance*min(1.,1.64*power*facet.a);
}
