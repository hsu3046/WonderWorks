// SPDX-License-Identifier: GPL-3.0-only
// An airborne bead and its penumbra. Neither is written to the paper fields.
in vec2 vUv;
out vec4 color;
uniform vec2 uSize,uLight;
uniform vec3 uView,uDropInk;
uniform vec4 uBead;
uniform float uRaise;
void main(){
    vec2 uv=(vUv-.5)*uView.z+uView.xy;
    vec2 p=vec2(uv.x,1.-uv.y)*uSize-uBead.xy;
    float phase=max(0.,uBead.w);
    float fall=clamp((phase-.17)/.83,0.,1.);
    float height=1.-fall*fall;
    float r=clamp(4.+.239*uBead.z,6.,26.);
    // Early detachment forms a neck. Gravity accelerates the centre and
    // surface tension restores a near-spherical silhouette before impact.
    float detach=smoothstep(.04,.34,phase);
    float clearance=smoothstep(.0,1.18*r,uRaise*height);
    float rx=r*(.79+.21*detach);
    float ry=r*(1.18-.19*detach+.04*sin(11.*fall))*(.83+.17*clearance);
    vec2 light=vec2(uLight.x,-uLight.y);
    vec2 shadow=p+height*light*19.;
    float penumbra=exp(-dot(shadow,shadow)/(r*r*(.94+1.46*height)));
    float shade=(.30-.19*height)*penumbra*clearance;
    vec2 d=p+vec2(0.,uRaise*height);
    d.x*=1.+(1.-detach)*.67*max(-d.y/r,0.);
    vec2 q=d/vec2(rx,ry);
    float l=length(q);
    float surface=1.-smoothstep(.93,1.045,l);
    if(surface+shade<.002)discard;
    float z=sqrt(max(.0,1.-l*l));
    vec3 n=normalize(vec3(q,max(.01,z)));
    vec3 halfWay=normalize(vec3(.78*light+vec2(-.08,-.18),1.));
    float hit=max(0.,dot(n,halfWay));
    // A curved reflection of the studio window and a softer light from
    // the sheet. The bright crescent shifts under the thinning lower rim.
    vec3 reflected=reflect(vec3(0.,0.,-1.),n);
    vec2 offset=reflected.xy-reflect(vec3(0.,0.,-1.),halfWay).xy;
    offset=mat2(.94,.34,-.34,.94)*offset;
    float pane=max(abs(offset.x)*.84,abs(offset.y)*1.9);
    float sheen=.66*(1.-smoothstep(.08,.22,pane))*smoothstep(.88,.97,hit)
        +.30*pow(hit,43.)+.27*pow(hit,265.);
    float lip=pow(1.-z,1.7);
    float bounce=pow(max(0.,dot(n,normalize(vec3(.36,.79,.48)))),5.)
        *smoothstep(.41,.88,l);
    vec3 ink=exp(-uDropInk*(1.14+1.16*z-.47*bounce));
    vec3 bead=mix(ink,vec3(.72,.86,.93),.042+.47*lip*clearance)+(bounce*(ink+.17)*.85+sheen)*clearance;
    bead*=1.-.32*smoothstep(.78,.98,l);
    float alpha=surface+shade*(1.-surface);
    color=vec4((bead*surface+vec3(.105,.11,.135)*shade*(1.-surface))/max(.001,alpha),alpha);
}
