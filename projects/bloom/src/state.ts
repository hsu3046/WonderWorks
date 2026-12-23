// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import QRCode from 'qrcode';
export const templates = [
  {id:'gerbera',name:'Gerberas',detail:'Barberton daisies in a loose dome.',heads:[0],tones:[3,1,0],count:27,radius:1.38,height:1.48,rays:[14]},
  {id:'dianthus',name:'Dianthus',detail:'Chinese pinks with delicately cut edges.',heads:[1],tones:[5,0,2],count:23,radius:1.30,height:1.39,rays:[5]},
  {id:'alstroemeria',name:'Alstroemeria',detail:'Golden Peruvian lilies on branching stems.',heads:[2],tones:[6,0,7],count:16,radius:1.25,height:1.42,rays:[6]},
  {id:'cosmos',name:'Cosmos',detail:'Garden cosmos with fine, airy foliage.',heads:[3],tones:[3,6,4],count:30,radius:1.39,height:1.55,rays:[8]},
  {id:'florist',name:'Florist’s mix',detail:'Gerberas, dianthus, alstroemeria and cosmos.',heads:[0,1,2,3,0,1,3],tones:[5,1,4],count:26,radius:1.42,height:1.46,rays:[14,5,6,8]},
] as const;
export const palettes = [
  {name:'Petal',colours:['#f3a9bd','#e56379','#fff0ce','#b94366','#f3b16c','#d999bd','#ed7657','#fffaf0']},
  {name:'Apricot',colours:['#ffc28d','#f19462','#fff1c3','#d96846','#f3ce63','#e78e9c','#bc5d57','#fff4e3']},
  {name:'Lilac',colours:['#c6b1e9','#9880c4','#f3e6ff','#7555a0','#e89fb9','#f4c6a2','#fff3d7','#bd688a']},
  {name:'Ivory',colours:['#fff5db','#ecd8a8','#ffffff','#d6b976','#e8bfbb','#f4d5a7','#c6ce9f','#fff1e9']},
  {name:'Cherry',colours:['#c44356','#a62c46','#fff0db','#df6a70','#e99593','#d65564','#842d44','#f4b6aa']},
] as const;
export interface StudioState {url:string;template:number;palette:number;wind:boolean;}
export const defaults = ():StudioState => ({url:'https://www.aib.vote/',template:0,palette:0,wind:true});
export function normalizeUrl(value:string):string {
  const text=value.trim();
  if (!text) throw new Error('Add a link for your flowers to carry.');
  let url:URL;
  try { url=new URL(/^https?:\/\//i.test(text)?text:`https://${text}`); } catch {throw new Error('Enter a complete website address.');}
  if (!['http:','https:'].includes(url.protocol)||!url.hostname.includes('.')||url.username||url.password) throw new Error('Use a public http or https link without login details.');
  if (new TextEncoder().encode(url.href).length>180) throw new Error('Keep your link under 180 bytes for a clearer floral QR.');
  return url.href;
}
export function matrixFor(url:string):{size:number;data:Uint8Array} {
  const code=QRCode.create(normalizeUrl(url),{errorCorrectionLevel:'H'});
  return {size:code.modules.size,data:new Uint8Array(code.modules.data)};
}
export function restore(fragment:string):StudioState {
  const p=new URLSearchParams(fragment.replace(/^#/,''));
  const state=defaults();
  if(p.has('url')) state.url=normalizeUrl(p.get('url')!);
  for(const key of ['template','palette'] as const){const n=Number(p.get(key)??0);if(!Number.isInteger(n)||n<0||n>=(key==='template'?templates.length:palettes.length))throw new Error('This garden link has invalid settings.');state[key]=n;}
  state.wind=p.get('wind')!=='0';return state;
}
export function fragment(state:StudioState):string {return new URLSearchParams({url:normalizeUrl(state.url),template:String(state.template),palette:String(state.palette),wind:state.wind?'1':'0'}).toString();}

// The same three pigments drive the bouquet, palette swatches and both QR outputs.
export function bouquetColours(template:number,palette:number){
  const colours=palettes[palette]!.colours;
  return templates[template]!.tones.map(i=>colours[i]!);
}

export function qrColour(palette:number,x:number,y:number,size:number,template=0):number[]{
  const stops=bouquetColours(template,palette);
  const t=(x+y)/Math.max(1,size-1),i=t<1?0:1,f=t-i;
  // Turn pale petal shades into coloured ink, keeping the hue and a smooth
  // luminance ramp. Leave headroom for the embossed petals in exported PNGs.
  const ink=(hex:string,light:number)=>{
    const rgb=[1,3,5].map(j=>parseInt(hex.slice(j,j+2),16));
    const min=Math.min(...rgb),range=Math.max(...rgb)-min;
    const pigment=rgb.map(c=>c-min*.87+Math.max(0,20-range));
    const luma=(77*pigment[0]!+150*pigment[1]!+29*pigment[2]!)/256;
    return pigment.map(c=>Math.min(248,c*light/luma));
  };
  const start=ink(stops[i]!,42+i*32),end=ink(stops[i+1]!,74+i*32);
  return start.map((c,j)=>Math.round(c*(1-f)+end[j]!*f));
}
