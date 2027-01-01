// SPDX-License-Identifier: GPL-3.0-only
// Clip projected triangles to a small square around every navigation sample.
// The height interval of the clipped polygon catches even a vertical sliver
// between two probes, including an overhanging rim above the water.
#include <math.h>
#include <stddef.h>

typedef struct { float q[3]; } Point;

static int clip(const Point *in, int n, Point *out, int axis, float edge, float sign) {
    if (!n) return 0;
    Point a = in[n-1];
    float da = (a.q[axis] - edge) * sign;
    int written = 0;
    for (int i=0; i<n; ++i) {
        Point b = in[i];
        float db = (b.q[axis] - edge) * sign;
        if ((da < 0 && db > 0) || (da > 0 && db < 0)) {
            float t = da / (da-db);
            for (int k=0; k<3; ++k)
                out[written].q[k] = a.q[k] + t*(b.q[k] - a.q[k]);
            ++written;
        }
        if (db >= 0) out[written++] = b;
        a = b;
        da = db;
    }
    return written;
}

static int clamp_index(int i, int n) { return i<0 ? 0 : i<n ? i : n-1; }

void corridor(const Point *vertices, const int *indices, size_t faces,
              const float *datum, float *limits, int w, int h,
              float x0, float s0, float step, float reach) {
    for (size_t f=0; f<faces; ++f) {
        Point tri[3];
        for (int i=0; i<3; ++i) tri[i]=vertices[indices[3*f+i]];
        float lo[3], hi[3];
        for (int k=0; k<3; ++k) {
            float a=tri[0].q[k], b=tri[1].q[k], c=tri[2].q[k];
            lo[k]=fminf(a,fminf(b,c));
            hi[k]=fmaxf(a,fmaxf(b,c));
        }
        int left=clamp_index((int)ceilf((lo[0]-reach-x0)/step),w);
        int right=clamp_index((int)floorf((hi[0]+reach-x0)/step),w);
        int first=clamp_index((int)ceilf((lo[1]-reach-s0)/step),h);
        int last=clamp_index((int)floorf((hi[1]+reach-s0)/step),h);
        if (left>right) continue;
        for (int j=first; j<=last; ++j) {
            // A convex polygon clipped by four planes has at most seven sides.
            Point a[8], b[8], row[8];
            float s=s0+j*step;
            int n=clip(tri,3,a,1,s-reach,1);
            n=clip(a,n,row,1,s+reach,-1);
            if (n<1) continue;
            for (int i=left; i<=right; ++i) {
                int index=j*w+i;
                float *pair=&limits[index*2];
                if (pair[0]>=pair[1] || hi[2]<=pair[0] || lo[2]>=pair[1]) continue;
                float x=x0+i*step;
                int m=clip(row,n,a,0,x-reach,1);
                m=clip(a,m,b,0,x+reach,-1);
                if (!m) continue;
                float low=b[0].q[2], high=low;
                for (int k=1;k<m;++k) {
                    float y=b[k].q[2];
                    low = y<low ? y : low;
                    high = y>high ? y : high;
                }
                float ref=datum[index];
                if (high < ref) {
                    if (high>pair[0]) pair[0]=high;
                } else if (low > ref) {
                    if (low<pair[1]) pair[1]=low;
                } else {
                    pair[0]=44;
                    pair[1]=-44;
                }
            }
        }
    }
}
