// The installed DOM library includes the interfaces but omits the WebGPU namespaces.
declare const GPUBufferUsage: Readonly<Record<'INDEX'|'VERTEX'|'STORAGE'|'UNIFORM'|'COPY_DST',number>>
declare const GPUTextureUsage: Readonly<Record<'RENDER_ATTACHMENT'|'TEXTURE_BINDING'|'COPY_DST',number>>
interface HTMLCanvasElement {
  getContext(contextId:'webgpu'): GPUCanvasContext|null
}
