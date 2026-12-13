// SPDX-License-Identifier: GPL-3.0-only
// © 2026 AIB Inc. https://www.aib.vote
#import <Metal/Metal.h>
#include "world.hpp"
#include <chrono>
using namespace valley;
using Texture=id<MTLTexture>;
using Pipeline=id<MTLRenderPipelineState>;
using Pass=id<MTLRenderCommandEncoder>;
using Cmd=id<MTLCommandBuffer>;
using Compute=id<MTLComputePipelineState>;
constexpr auto hdr=MTLPixelFormatRGBA16Float, depth=MTLPixelFormatDepth32Float;
void check(bool ok,NSString* message){
    if(!ok){fprintf(stderr,"%s\n",message.UTF8String);exit(1);}
}
struct Camera { V eye,right,up,forward; F lens,shutter; };
float halton(int i,int base) {
    float f=1,r=0;
    while(i){f/=base;r+=f*(i%base);i/=base;}
    return r;
}
Camera shot(int frame,int sample,int samples,int width,int height){
    float t=(frame+.55f*((sample+.5f)/samples-.5f))/24.f, z=15.6f*t;
    V eye=point(1.22f,z)+up*(1.38f+.009f*sin(6*t)+.0035f*sin(17*t)+.002f*cos(28*t));
    float yaw=(center(z+9)-center(z-3))/12+.0024f*sin(2.36f*t);
    float pitch=(grade(z+9)-grade(z-4))/13-.018f+.0017f*sin(4.12f*t);
    V forward=simd_normalize(V{yaw,pitch,1});
    float roll=.004f*sin(.65f*t)+.001f*sin(5*t);
    V right=simd_normalize(simd_cross(V{roll,1,0},forward)), vertical=simd_cross(forward,right);
    float lens=.843f;
    return {eye,right,vertical,forward,{lens,lens*height/width,(halton(sample+1,2)-.5f)*2*lens/width,
        (halton(sample+1,3)-.5f)*2*lens/width},{t,float(sample),1.f/samples,0}};
}
struct Renderer {
    id<MTLDevice> device=MTLCreateSystemDefaultDevice();
    id<MTLCommandQueue> queue=[device newCommandQueue];
    id<MTLLibrary> lib;
    id<MTLBuffer> vb;
    id<MTLDepthStencilState> ztest;
    Pipeline shadow,scene,sky,air,lens;
    Compute finish;
    Texture mask,atlas,env,raw,zbuf,hazy,accum,result,rear,rearDepth;
    int w,h;
    std::vector<Range> ranges;
    int count;
    Texture texture(MTLPixelFormat fmt,int width,int height,bool levels=false,bool shared=false){
        auto desc=[MTLTextureDescriptor texture2DDescriptorWithPixelFormat:fmt width:width height:height mipmapped:levels];
        desc.usage=MTLTextureUsageShaderRead|MTLTextureUsageRenderTarget;
        if(fmt!=depth)desc.usage|=MTLTextureUsageShaderWrite;
        desc.storageMode=shared?MTLStorageModeShared:MTLStorageModePrivate;
        auto tex=[device newTextureWithDescriptor:desc];
        check(tex!=nil,@"Unable to allocate GPU texture");
        return tex;
    }
    Pipeline pipeline(NSString* vs,NSString* fs,bool color,bool depthTest,bool additive=false){
        auto d=[MTLRenderPipelineDescriptor new];
        d.vertexFunction=[lib newFunctionWithName:vs];d.fragmentFunction=[lib newFunctionWithName:fs];
        if(depthTest)d.depthAttachmentPixelFormat=depth;
        if(color)d.colorAttachments[0].pixelFormat=hdr;
        if(additive){
            d.colorAttachments[0].blendingEnabled=YES;
            d.colorAttachments[0].destinationRGBBlendFactor=MTLBlendFactorOne;
            d.colorAttachments[0].destinationAlphaBlendFactor=MTLBlendFactorOne;
        }
        NSError *error=nil;
        auto state=[device newRenderPipelineStateWithDescriptor:d error:&error];
        check(state!=nil,error.localizedDescription);
        return state;
    }
    Compute compute(NSString *name){
        NSError* error=nil;
        auto state=[device newComputePipelineStateWithFunction:[lib newFunctionWithName:name] error:&error];
        check(state!=nil,error.localizedDescription);
        return state;
    }
    Pass pass(Cmd cmd,Texture color,Texture z,bool load=false){
        auto d=[MTLRenderPassDescriptor renderPassDescriptor];
        if(color){
            d.colorAttachments[0].texture=color;
            d.colorAttachments[0].loadAction=load?MTLLoadActionLoad:MTLLoadActionClear;
            d.colorAttachments[0].storeAction=MTLStoreActionStore;
        }
        if(z){
            d.depthAttachment.texture=z;
            d.depthAttachment.loadAction=MTLLoadActionClear;
            d.depthAttachment.storeAction=z==atlas?MTLStoreActionStore:MTLStoreActionDontCare;
            d.depthAttachment.clearDepth=1;
        }
        auto encoder=[cmd renderCommandEncoderWithDescriptor:d];
        if(z)[encoder setDepthStencilState:ztest];
        return encoder;
    }
    void submit(Cmd cmd){
        [cmd commit];[cmd waitUntilCompleted];
        check(cmd.status==MTLCommandBufferStatusCompleted,cmd.error.localizedDescription);
    }
    void mip(Cmd cmd,Texture tex){
        auto blit=[cmd blitCommandEncoder];[blit generateMipmapsForTexture:tex];[blit endEncoding];
    }
    Renderer(int width,int height):w(width),h(height){
        check(device!=nil,@"Metal GPU required");
        fprintf(stderr,"Device: %s\n",device.name.UTF8String);
        NSError* error=nil;
        NSString* source=[NSString stringWithContentsOfFile:@"renderer/light.metal" encoding:NSUTF8StringEncoding error:&error];
        check(source!=nil,error.localizedDescription);
        lib=[device newLibraryWithSource:source options:nil error:&error];
        check(lib!=nil,error.localizedDescription);
        shadow=pipeline(@"shadow",@"cast",false,true);
        sky=pipeline(@"screen",@"horizon",true,true);
        scene=pipeline(@"scene",@"surface",true,true);
        air=pipeline(@"screen",@"air",true,false);
        lens=pipeline(@"screen",@"lens",true,false,true);
        finish=compute(@"finish");
        auto ds=[MTLDepthStencilDescriptor new];ds.depthCompareFunction=MTLCompareFunctionLess;ds.depthWriteEnabled=YES;
        ztest=[device newDepthStencilStateWithDescriptor:ds];
        Sprays sprays;
        auto d=[MTLTextureDescriptor texture2DDescriptorWithPixelFormat:MTLPixelFormatR8Unorm width:512 height:512 mipmapped:YES];
        d.textureType=MTLTextureType2DArray;d.arrayLength=2;
        mask=[device newTextureWithDescriptor:d];
        for(int i=0;i<2;i++)[mask replaceRegion:MTLRegionMake2D(0,0,512,512) mipmapLevel:0 slice:i
            withBytes:sprays.pixels.data()+i*512*512 bytesPerRow:512 bytesPerImage:512*512];
        atlas=texture(depth,16384,4096);
        env=texture(hdr,4096,1536);
        rear=texture(hdr,384,192,true);rearDepth=texture(depth,384,192);
        raw=texture(hdr,w,h);zbuf=texture(depth,w,h);
        hazy=texture(hdr,w,h,true);accum=texture(hdr,w,h);
        result=texture(MTLPixelFormatRGBA8Unorm,w,h,false,true);
        {
            World world;
            count=world.vertices.size();ranges=world.ranges;
            fprintf(stderr,"%d triangles\n",count/3);
            vb=[device newBufferWithBytes:world.vertices.data() length:count*sizeof(Vertex) options:MTLResourceStorageModeShared];
            check(vb!=nil,@"Scene exceeds GPU buffer size");
        }
        Cmd cmd=[queue commandBuffer];
        mip(cmd,mask);
        auto bg=[cmd computeCommandEncoder];[bg setComputePipelineState:compute(@"backdrop")];[bg setTexture:env atIndex:0];
        [bg dispatchThreads:MTLSizeMake(4096,1536,1) threadsPerThreadgroup:MTLSizeMake(8,8,1)];[bg endEncoding];
        Pass sun=pass(cmd,nil,atlas);
        [sun setRenderPipelineState:shadow];[sun setVertexBuffer:vb offset:0 atIndex:0];[sun setFragmentTexture:mask atIndex:1];
        [sun drawPrimitives:MTLPrimitiveTypeTriangle vertexStart:0 vertexCount:count-6];[sun endEncoding];
        submit(cmd);
    }
    void draw(int frame,int samples,unsigned char* bytes){
        Cmd cmd=[queue commandBuffer];
        auto renderView=[&](const Camera& cam,bool back){
            Pass world=pass(cmd,back?rear:raw,back?rearDepth:zbuf);
            [world setVertexBuffer:vb offset:0 atIndex:0];[world setVertexBytes:&cam length:sizeof(cam) atIndex:1];
            [world setFragmentBytes:&cam length:sizeof(cam) atIndex:0];[world setFragmentTexture:env atIndex:0];
            [world setFragmentTexture:mask atIndex:1];[world setFragmentTexture:atlas atIndex:2];
            [world setRenderPipelineState:scene];
            for(auto& r:ranges)if(back?(r.z>cam.eye.z-108 && r.z<cam.eye.z+9):(r.z>cam.eye.z-22 && r.z<cam.eye.z+248))
                [world drawPrimitives:MTLPrimitiveTypeTriangle vertexStart:r.first vertexCount:r.count];
            [world drawPrimitives:MTLPrimitiveTypeTriangle vertexStart:count-6 vertexCount:6];
            [world setRenderPipelineState:sky];[world drawPrimitives:MTLPrimitiveTypeTriangle vertexStart:0 vertexCount:3];
            [world endEncoding];
        };
        Camera mirror=shot(frame,0,1,w,h);
        mirror.eye+=mirror.forward*.61f-mirror.right*.56f-up*.22f;
        mirror.forward=simd_normalize(-mirror.forward-.19f*mirror.right-.047f*up);
        mirror.right=simd_normalize(simd_cross(mirror.forward,up));
        mirror.up=simd_cross(mirror.right,mirror.forward);
        mirror.lens={.55f,.275f,0,0};
        renderView(mirror,true);
        mip(cmd,rear);
        for(int i=0;i<samples;i++){
            Camera cam=shot(frame,i,samples,w,h);
            renderView(cam,false);
            auto fullscreen=[&](Pipeline pipeline,Texture source,Texture dest,bool load){
                Pass p=pass(cmd,dest,nil,load);
                [p setRenderPipelineState:pipeline];[p setFragmentBytes:&cam length:sizeof(cam) atIndex:0];
                [p setFragmentTexture:source atIndex:0];[p setFragmentTexture:atlas atIndex:2];
                if(pipeline==air)[p setFragmentTexture:env atIndex:1];
                if(pipeline==lens){
                    [p setFragmentTexture:rear atIndex:1];
                    [p setFragmentTexture:raw atIndex:3];
                }
                [p drawPrimitives:MTLPrimitiveTypeTriangle vertexStart:0 vertexCount:3];[p endEncoding];
            };
            fullscreen(air,raw,hazy,false);mip(cmd,hazy);
            fullscreen(lens,hazy,accum,i>0);
        }
        auto final=[cmd computeCommandEncoder];
        [final setComputePipelineState:finish];[final setTexture:accum atIndex:0];[final setTexture:result atIndex:1];
        [final setBytes:&frame length:sizeof(frame) atIndex:0];
        [final dispatchThreads:MTLSizeMake(w,h,1) threadsPerThreadgroup:MTLSizeMake(8,8,1)];[final endEncoding];
        submit(cmd);
        [result getBytes:bytes bytesPerRow:w*4 fromRegion:MTLRegionMake2D(0,0,w,h) mipmapLevel:0];
    }
};
int main(int argc,char** argv){@autoreleasepool{
    check(argc==7,@"Usage: render width height samples firstFrame count stride > frames.rgba");
    int w=atoi(argv[1]),h=atoi(argv[2]),samples=atoi(argv[3]),start=atoi(argv[4]),n=atoi(argv[5]),stride=atoi(argv[6]);
    check(w>=320&&w<=7680&&h>=134&&h<=4320&&samples>=1&&samples<=64&&start>=0&&n>0&&stride>0&&
        start+(n-1LL)*stride<960,@"Invalid size, sampling or frame range");
    Renderer renderer(w,h);
    std::vector<unsigned char> buffer(w*h*4);
    auto a=std::chrono::steady_clock::now();
    for(int i=0;i<n;i++){@autoreleasepool{
        renderer.draw(start+i*stride,samples,buffer.data());
        if(fwrite(buffer.data(),1,buffer.size(),stdout)!=buffer.size())return 2;
        if(i%24==0||i+1==n)fprintf(stderr,"%d/%d frames, %.2fs\n",i+1,n,std::chrono::duration<double>(std::chrono::steady_clock::now()-a).count());
    }}
}}
