// SPDX-License-Identifier: GPL-3.0-only
// © 2026 AIB Inc. https://www.aib.vote
#pragma once
#include <simd/simd.h>
#include <cmath>
#include <algorithm>
#include <random>
#include <vector>

namespace valley {
using V = simd_float3;
using UV = simd_float2;
using F = simd_float4;
using std::sin, std::cos, std::pow, std::abs, std::max, std::min;
constexpr float tau = 6.2831853f;
static std::mt19937 rng(21315378);
float randf(float a=0, float b=1) { return a+(b-a)*(rng()>>8)/16777216.f; }
float sq(float x) { return x*x; }
float smooth(float a,float b,float x) {
    float u=std::clamp((x-a)/(b-a),0.f,1.f);
    return u*u*(3-2*u);
}
float center(float z){ return 5.55f*sin(.025f*z+1.01f)+2.38f*sin(.037f*z+3.05f)+1.65f*cos(.013f*z); }
float grade(float z){ return .64f*sin(.024f*z-.4f)+.32f*sin(.045f*z+.7f); }
float ground(float x,float z) {
    float r=abs(x), k=max(0.f,r-4.1f);
    float low=sin(x*.52f+z*.23f)*cos(z*.41f)+.32f*sin(x*1.87f-z*.79f)+.12f*sin(x*4+z*2);
    float hills=.31f+.153f*sin(z*.053f)+.1f*sin(z*.117f+1.7f);
    float bank=x>0?k*hills+.75f*low:-k*(.39f+.18f*cos(z*.05f))+.38f*low;
    return grade(z)-.017f*min(r,4.f)+smooth(0,2.6f,k)*bank;
}
V point(float x,float z) { return {center(z)+x,ground(x,z),z}; }
V dir(float a){ return {cos(a),0,sin(a)}; }
constexpr V up={0,1,0};

// Hand-grown cutout masks. A tree has a bent trunk and whorls of individual
// branches, each carrying several sprays of needles or clusters of leaves.
struct Sprays {
    static constexpr int size=512;
    std::vector<unsigned char> pixels=std::vector<unsigned char>(size*size*2);
    void stroke(int layer, UV a, UV b, float w, float value) {
        int n=1+int(simd_length(b-a)*1.5f);
        for(int j=0;j<=n;j++){
            UV p=a+(b-a)*(float(j)/n);
            for(int y=max(0,int(p.y-w));y<=min(size-1,int(p.y+w));y++)
                for(int x=max(0,int(p.x-w));x<=min(size-1,int(p.x+w));x++){
                    float d=sqrtf(sq(x-p.x)+sq(y-p.y));
                    auto& v=pixels[(size*layer+y)*size+x];
                    v=max(v,(unsigned char)(value*std::clamp(w+.5f-d,0.f,1.f)));
                }
        }
    }
    Sprays() {
        stroke(0,{256,0},{256,495},2,230);
        for(int i=0;i<46;i++) {
            float t=randf(.02f,.94f), side=i%2?-1:1;
            UV a={256,t*500}, b=a+UV{side*randf(105,218)*sqrtf(1-t),randf(32,105)};
            stroke(0,a,b,1.45f,220);
            for(int j=0;j<25;j++) {
                UV c=a+(b-a)*randf(), e=c+UV{side*randf(14,48),randf(-28,49)};
                stroke(0,c,e,1.2f,230);
                for(int k=0;k<17;k++) {
                    UV f=c+(e-c)*randf();
                    stroke(0,f,f+UV{side*randf(-8,15),randf(-9,12)},randf(.65f,1.7f),randf(155,255));
                }
            }
        }
        for(int i=0;i<44;i++){
            float t=randf(0,tau);
            UV a={256,0}, b=UV{256,264}+UV{cos(t),sin(t)}*randf(50,201);
            stroke(1,a,b,1.1f,211);
            for(int j=0;j<13;j++){
                UV c=b+UV{randf(-40,40),randf(-41,41)};
                stroke(1,b,c,1,200);
                for(int k=0;k<9;k++){
                    UV e=c+UV{randf(-19,19),randf(-13,13)};
                    stroke(1,e,e+UV{randf(-7,7),randf(-9,7)},randf(2,5),randf(135,255));
                }
            }
        }
    }
};

enum Material { Earth, Asphalt, Bark, Pine, Leaf, Grass, Stone, Steel, Litter, Amber, Water };
struct Vertex { V p,n; UV uv; float tint,kind; };
struct Range { int first,count; float z; };
struct World {
    std::vector<Vertex> vertices;
    std::vector<Range> ranges;
    void quad(V a,V b,V c,V d,V n,float tint,Material m,UV uv={0,0},UV end={1,1}){
        Vertex A{a,n,uv,tint,float(m)},B{b,n,{end.x,uv.y},tint,float(m)},
               C{c,n,end,tint,float(m)},D{d,n,{uv.x,end.y},tint,float(m)};
        vertices.insert(vertices.end(),{A,B,C,A,C,D});
    }
    void pipe(V a,V b,float r,float s,int sides,float tint,Material m){
        V axis=simd_normalize(b-a);
        V u=simd_normalize(simd_cross(axis,abs(axis.y)>.9f?V{1,0,0}:up)),v=simd_cross(axis,u);
        auto normal=[&](int i){float t=tau*i/sides;return u*cos(t)+v*sin(t);};
        for(int i=0;i<sides;i++){
            V x=normal(i),y=normal(i+1);
            float l=float(i)/sides,h=float(i+1)/sides;
            Vertex A{a+x*r,x,{l,0},tint,float(m)},B{a+y*r,y,{h,0},tint,float(m)},
                   C{b+y*s,y,{h,1},tint,float(m)},D{b+x*s,x,{l,1},tint,float(m)};
            vertices.insert(vertices.end(),{A,B,C,A,C,D});
        }
    }
    void spray(V a,V b,V w,float tint,Material m) {
        quad(a-w,a+w,b+w,b-w,simd_normalize(simd_cross(b-a,w)),tint,m);
    }
    void tree(float x,float z,float height,bool deciduous){
        V root=point(x,z)-up*.4f;
        if(root.y < -3.1f) return;
        bool far=abs(x)>26;
        float r=height*randf(.0065f,.014f), tone=deciduous?randf(.69f,1.53f):randf(.4f,1.f);
        V lean=dir(randf(0,tau))*randf(.03f,.095f);
        auto trunk=[&](float u){return root+height*(up*u+lean*(u*(1.55f-u)));};
        for(int j=0;j<5;j++){
            float f=j*.2f;
            pipe(trunk(f),trunk(f+.2f),r*(j==0?1.55f:1-f),r*(.8f-f),far?5:10,tone,Bark);
        }
        float crown=deciduous?randf(.28f,.57f):randf(.29f,.7f);
        int branches=far?39:(deciduous?39:91);
        for(int j=0;j<branches;j++){
            float t=(j+randf())/branches, f=crown+(1-crown)*t;
            V a=trunk(f),d=dir(j*2.39996f+randf(-.33f,.33f));
            V w=simd_cross(d,up);
            float size=height*(deciduous?.24f:.175f)*randf(.38f,1.3f)*powf(1.04f-t,.48f);
            V bend=a+size*(d*.54f+up*(deciduous?.46f:randf(-.27f,.13f)));
            V b=bend+size*(d*.49f+up*(deciduous?.51f:randf(-.04f,.31f)));
            if(!far){
                pipe(a,bend,r*.14f,r*.066f,3,.5f,Bark);
                pipe(bend,b,r*.07f,0,3,.5f,Bark);
            }
            if(deciduous){
                // Split the limb into twigs with independent clusters at their tips.
                for(int k=0;k<(far?5:15);k++){
                    V base=bend+(b-bend)*randf();
                    V twig=dir(randf(0,tau))*randf(.16f,.69f)+up*randf(-.21f,.44f);
                    V tip=base+size*twig;
                    if(!far) pipe(base,tip,.018f,.007f,3,.52f,Bark);
                    float hue=tone*randf(.42f,1.38f), radius=height*randf(.022f,.058f);
                    V axis=dir(randf(0,tau));
                    V cross=simd_cross(axis,up);
                    spray(tip-radius*up*.13f,tip+radius*(up+axis*.64f),
                          radius*(cross*.83f+up*randf(-.45f,.45f)),hue,Leaf);
                    if(!far)spray(tip,tip+radius*(cross+up*.16f),radius*(axis*.62f+up*.31f),hue,Leaf);
                }
            }else{
                float tint=tone*randf(.56f,1.36f);
                spray(a,b,w*size*.18f,tint,Pine);
                spray(a,b,up*size*.11f,tint,Pine);
                if(!far) for(int k=0;k<6;k++){
                    float sign=k%2?-1:1;
                    V base=a+(bend-a)*(k/2)*.43f;
                    V end=base+size*(d*randf(.29f,.59f)+w*sign*randf(.21f,.54f)+up*randf(-.36f,.13f));
                    pipe(base,end,.018f,.002f,3,.53f,Bark);
                    spray(base,end,(w*.1f+up*randf(.045f,.128f))*size,tint*randf(.72f,1.27f),Pine);
                }
            }
        }
        if(!far)for(int i=0;i<16;i++){
            V p=trunk(randf(.09f,crown));
            pipe(p,p+dir(i*2.4f)*randf(.16f,.83f)+up*randf(-.31f,.3f),.03f,0,4,.49f,Bark);
        }
    }
    void rock(float x,float z,float size){
        // Keep the largest boulders outside the asphalt and its painted shoulder.
        x=copysignf(max(abs(x),4.16f+1.68f*size),x);
        V p=point(x,z)-up*size*.15f;
        float angle=randf(0,tau), tone=randf(.4f,1.4f);
        V scale=V{randf(.72f,1.43f),randf(.68f,1.45f),1}*size;
        V ring[4][9];
        for(int i=0;i<4;i++)for(int j=0;j<9;j++){
            float t=i*.66f-.45f;
            ring[i][j]=p+scale*(dir(angle+j*tau/9+i*.23f)*cos(t)*randf(.72f,1.13f)+up*(sin(t)+randf(-.1f,.1f)));
        }
        for(int i=0;i<3;i++)for(int j=0;j<9;j++){
            int k=(j+1)%9;
            V a=ring[i][j],b=ring[i+1][j],c=ring[i+1][k],d=ring[i][k];
            V facet=simd_normalize(simd_cross(b-a,d-a));
            auto stone=[&](V q) {
                V n=simd_normalize((q-p)/(scale*scale));
                return Vertex{q,simd_normalize(n+.51f*facet),{0,0},tone,Stone};
            };
            vertices.insert(vertices.end(),{stone(a),stone(b),stone(c),stone(a),stone(c),stone(d)});
        }
    }
    void rail(float z) {
        V a=point(-4.37f,z),b=point(-4.37f,z+1);
        if(int(z)%4==0){
            pipe(a-up*.18f,a+up*.74f,.089f,.089f,6,.53f,Steel);
            quad(a+up*.55f,a+up*.55f+V{.115f,0,0},a+up*.63f+V{.115f,0,0},a+up*.63f,{0,0,-1},1,Amber);
        }
        auto edge=[](float f){return V{.103f+.039f*cos(f*12.56637f),.49f+f*.286f,0};};
        for(int i=0;i<8;i++){
            V v=edge(i/8.f),w=edge((i+1)/8.f);
            quad(a+v,a+w,b+w,b+v,simd_normalize(simd_cross(w-v,b-a)),1,Steel);
        }
    }
    World(){
        vertices.reserve(27000000);
        // Separate the distribution of the trees from the detail inside their crowns.
        std::mt19937 placement(105);
        auto pick=[&](float a,float b){ return a+(b-a)*(placement()>>8)/16777216.f; };
        for(int slab=-120;slab<910;slab+=10){
            // The approach behind the mirror has its own seed sequence.
            if(slab==0){ placement.seed(105);rng.seed(171); }
            int first=vertices.size();
            for(int j=0;j<20;j++){
                float z=slab+j*.5f;
                for(int side:{-1,1}){
                    for(float x=0;x<65;){
                        float next=x==0?3.85f:x+(x<14?.35f:1.5f);
                        float l=side*x,h=side*next;
                        V a=point(l,z),b=point(h,z),c=point(h,z+.5f),d=point(l,z+.5f);
                        V n=simd_normalize(simd_cross(d-a,b-a)*float(side));
                        quad(a,b,c,d,n,1,x==0?Asphalt:Earth,{l,z},{h,z+.5f});
                        x=next;
                    }
                    if(z<780){
                        for(int k=0;k<83;k++){
                            float x=side*randf(3.9f,10.6f),s=randf(z,z+.5f);
                            V p=point(x,s)-up*.045f;
                            float h=randf(.1f,.46f)*(.87f+.29f*sin(s*2.03f+x))*smooth(3.72f,4.82f,abs(x)),tone=randf(.24f,1.35f);
                            for(int i=0;i<5;i++){
                                V d=dir(randf(0,tau)),w=simd_cross(up,d)*randf(.006f,.026f);
                                V a=p+d*.052f,b=a+(up+d*randf(.12f,1.27f))*h*randf(.51f,1.2f);
                                vertices.insert(vertices.end(),{{a-w,up,{0,0},tone,Grass},{a+w,up,{1,0},tone,Grass},{b,up,{.5f,1},tone,Grass}});
                            }
                        }
                    }
                    if(randf()<.72f)rock(side*randf(4.48f,9),z,randf(.07f,.54f));
                    if(side>0&&randf()<.25f)rock(randf(6,14),z,randf(.78f,2.4f));
                }
                if(j%2==0&&((z>=32&&z<101)||(z>=262&&z<366)||(z>=423&&z<508)||z>=552))rail(z);
            }
            for(int j=0;j<23;j++){
                float z=slab+pick(0,10);
                bool left=j<3;
                if(left&&((z>212&&z<247)||(z>454&&z<493)||z>576))continue;
                float x=left?-pick(5.6f,12.9f):pick(5.8f,59);
                bool gold=pick(0,1)<.226f;
                tree(x,z,gold?pick(7,18):pick(13,32),gold);
            }
            // Low growth, small fallen leaves, and the occasional sapling.
            for(int j=0;j<23;j++){
                float z=slab+randf(0,10),x=(j%3?-1:1)*randf(4.74f,9.4f);
                V root=point(x,z);
                float size=randf(.22f,1.04f),tone=randf(.11f,.87f);
                for(int k=0;k<12;k++){
                    V a=dir(randf(0,tau)),b=simd_cross(up,a);
                    V branch=a*randf(.28f,.73f)+up*randf(.22f,1.f);
                    spray(root,root+branch*size,b*size*.34f,tone*randf(.51f,1.16f),Leaf);
                }
            }
            for(int j=0;j<720;j++){
                float z=slab+randf(0,10),x=(j%2?-1:1)*(4.1f-3.9f*powf(randf(),9));
                V root=point(x,z)+up*.006f;
                V d=dir(randf(0,tau))*randf(.013f,.068f),w=simd_cross(up,d)*randf(.41f,.86f);
                quad(root-d,root+w,root+d,root-w,up,randf(.16f,1.02f),Litter);
            }
            ranges.push_back({first,int(vertices.size())-first,float(slab)});
        }
        quad({-1800,-3,-40},{60,-3,-40},{60,-3,2100},{-1800,-3,2100},up,1,Water);
    }
};
}
