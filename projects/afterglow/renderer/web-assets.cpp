// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Reuse the native renderer's procedural leaf masks and placement sequence.
// Only compact instance data and masks are shipped. No view is baked here.
#include "world.hpp"
#include <fstream>
using namespace valley;
int main() {
    std::ofstream out("public/valley.bin",std::ios::binary);
    Sprays sprays;
    out.write(reinterpret_cast<const char*>(sprays.pixels.data()), sprays.pixels.size());
    std::mt19937 placement(105);
    auto pick=[&](float a,float b){return a+(b-a)*(placement()>>8)/16777216.f;};
    for(int slab=-120;slab<910;slab+=10){
        if(slab==0) placement.seed(105);
        for(int j=0;j<23;j++){
            float z=slab+pick(0,10);
            bool left=j<3;
            if(left&&((z>212&&z<247)||(z>454&&z<493)||z>576))continue;
            float x=left?-pick(5.6f,12.9f):pick(5.8f,59);
            bool gold=pick(0,1)<.226f;
            float height=gold?pick(7,18):pick(13,32);
            V root=point(x,z)-up*.4f;
            if(root.y < -3.1f)continue;
            float data[]={root.x,root.y,z,gold?-height:height};
            out.write(reinterpret_cast<const char*>(data),sizeof(data));
        }
    }
    out.close();
    return !out.good();
}
