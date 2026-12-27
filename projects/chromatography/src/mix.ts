// SPDX-License-Identifier: GPL-3.0-only · © 2026 AIB Inc.
import { bottles, type Mica, type Ink } from './catalog.ts';
import {nibDensity,response} from './writing.ts';

export type RGB = [number, number, number];
export type Four = [number, number, number, number];
export type Ingredient = {id: string; parts: number};
export type Recipe = Ingredient[];
export type Powder = 'auto' | 'original' | 'none' | Mica;
export const powders: Mica[] = ['gold','silver','blue','green'];
export const single = (id: string): Recipe => [{id,parts:1}];
export const trials: Recipe[] = [
  [{id:'yama',parts:3},{id:'shin',parts:1}],
  [{id:'yama',parts:2},{id:'shin',parts:1}],
  [{id:'yama',parts:6},{id:'shin',parts:2},{id:'fire',parts:1}],
];
export interface Formula {
  od: RGB;
  fast: RGB;
  penOD: RGB;
  penFast: RGB;
  /** Edge optical depth plus the actual dual-shader fraction. */
  fringe: Four;
  sheen: Four;
  mica: Four;
  traits: Four;
  paper:[feather:number,penetration:number,officePenetration:number];
  flow: number;
  seconds: number;
}
export function rgb(hex:string):RGB {
  const n = parseInt(hex,16);
  return [(n>>16)/255,((n>>8)&255)/255,(n&255)/255];
}
export const density = (hex:string) => rgb(hex).map(v=>-Math.log(Math.max(.005,v))) as RGB;
export const tint = (od: RGB, load=1) => '#' + od.map(v=>Math.round(Math.exp(-v*load)*255).toString(16).padStart(2,'0')).join('');
export const sum = (recipe: Recipe) => recipe.reduce((t,p)=>t+p.parts,0);
const flows = {dry:.69, light:.84, regular:1, estimate:1, slightlyWet:1.055, wet:1.14, veryWet:1.31};
const hold = {low:.07,medium:.53,high:.976};
const zero = (): Four => [0,0,0,0];
const reflectance = [0,.33,.53,.83,1.23,2.12];
// Approximate colour of concentrated dye at the contact line, before any
// metallic reflection. These are visual fits, not measured dye spectra.
// True dual shaders supply their own mobile colour in the catalogue.
const margins:Readonly<Record<string,string>>={
  chivor:'103453',rouge:'a71839',amethyste:'43224d',lightning:'25549e',
  sands:'b76823',lustre:'942345',warning:'b33364',frog:'1a6250',fairy:'ce7821',
  nitrogen:'282673',breakdown:'8e153c',lilac:'48133f',kon:'282583',
  yama:'64164d',tsutsuji:'a61c6d',momiji:'b60f54',shin:'372d6a',
  fire:'15417c',yomogi:'135263',ina:'80502d',alt:'595621',honey:'bd5626',
  caffe:'682a27',sunset:'df3119',copper:'8d2621',autumn:'bf371c',
  blood:'4e1a32',ox:'541a2c',grey:'655269',salix:'353959',scabiosa:'472c49',
};
/**
 * Three photographs of these particular premixes show a shift not described by
 * independent absorbers. Interpolate residuals close to the photographed ratios.
 * Pure endpoints, unrelated inks and wet overlaps never receive this fit.
 */
const fits = trials.map((trial,i)=>{
  const target=density(['a454a3','954f91','5b499d'][i]);
  const weights=trial.map(p=>p.parts/sum(trial));
  const error=target.map((d,c)=>d-trial.reduce((a,p,j)=>a+weights[j]*density(bottles.get(p.id)!.hex)[c],0));
  return {w:[weights[0],weights[1],weights[2]??0],error};
});
function lilacFit(recipe: Recipe, od: RGB) {
  const keys = ['yama','shin','fire'];
  if(recipe.some(p=>!keys.includes(p.id))) return;
  const f=keys.map(id=>recipe.reduce((n,p)=>n+(p.id===id?p.parts:0),0)/sum(recipe));
  if(!f[0]||!f[1]) return;
  let weight=0;
  const delta=[0,0,0];
  for(const {w,error} of fits){
    const d=(f[0]-w[0])**2+(f[1]-w[1])**2+2*(f[2]-w[2])**2;
    const k=Math.exp(-35*d)/(d+.000001);
    weight+=k;
    for(let c=0;c<3;c++)delta[c]+=error[c]*k;
  }
  for(let c=0;c<3;c++)od[c]=Math.max(.004,od[c]+delta[c]/(weight+7)*Math.min(1,f[0]*3,f[1]*6));
}
// Studio additions are separate from the catalogue's actual bottled mica.
// Read the final blend in display RGB so a ratio change can change the foil.
function matchingMica(od:RGB):Mica {
  const [r,g,b]=od.map(d=>Math.exp(-d));
  const high=Math.max(r,g,b);
  if(high-Math.min(r,g,b)<.108)return high<.32?'silver':'blue';
  if(g>=.89*r&&g>=.74*b)return 'green';
  if(r>b)return 'gold';
  return r>=.92*g?'blue':'silver';
}
export function formula(recipe: Recipe, powder: Powder='original', amount=1): Formula {
  const total=sum(recipe);
  if(!(total>0)||!Number.isFinite(total)) throw new Error('Empty ink well');
  const od: RGB=[0,0,0], fast: RGB=[0,0,0], sheen=zero(), split=zero(), mica=zero(), traits=zero();
  const penOD:RGB=[0,0,0],penFast:RGB=[0,0,0];
  let seconds=0, flow=0, feather=0, penetration=0, office=0;
  for(const {id,parts} of recipe) {
    const ink: Ink|undefined=bottles.get(id);
    if(!ink || parts<0)throw new Error('Unknown ink or invalid ratio');
    const w=parts/total;
    flow+=flows[ink.flow]*w;
    const [lateral,depth,onOffice]=response(ink);
    feather+=w*lateral;
    penetration+=w*depth;
    office+=w*onOffice;
    const nib=nibDensity[id];
    seconds+=ink.dry*w;
    // Amounts, including the ingredients of the finish, stay additive on paper.
    traits[0]+=w*hold[ink.resistance];
    traits[1]+=w*ink.shade/3;
    traits[2]+=w*Number(ink.kind==='gall');
    traits[3]+=w*Number(ink.kind==='pigment');
    const primary=density(ink.hex), fringe=density(ink.split??margins[id]??ink.hex);
    const glow=ink.sheen ? reflectance[ink.sheen[0]]*w : 0;
    const spec=ink.sheen ? rgb(ink.sheen[1]) : [0,0,0];
    for(let c=0;c<3;c++) {
      od[c]+=w*primary[c];
      // Two non-negative contributions reconstruct the bottled colour exactly.
      // A concentrated edge can have a different absorption balance without
      // being a multi-shading ink. Pigments keep the original proportions.
      const mobile=ink.split?fringe[c]*.5:.54*primary[c]+.31*(fringe[c]-primary[c]);
      const soluble=Math.min(primary[c]*.96,mobile);
      fast[c]+=w*soluble;
      // Combine each ink's pen response before mixing. Applying a single
      // tint to a finished blend would also colour the other ingredients.
      const writing=w*(nib?.[c]??1);
      penOD[c]+=writing*primary[c];
      penFast[c]+=writing*soluble;
      split[c]+=w*fringe[c];
      sheen[c]+=glow*spec[c];
    }
    split[3]+=w*Number(!!ink.split);
    sheen[3]+=glow;
    if(ink.mica)mica[powders.indexOf(ink.mica[0])]+=ink.mica[1]*w;
  }
  const initial=od.slice();
  lilacFit(recipe,od);
  for(let c=0;c<3;c++){
    const fit=initial[c]>0?od[c]/initial[c]:0;
    fast[c]*=fit;penOD[c]*=fit;penFast[c]*=fit;
  }
  if(powder==='auto'){
    if(recipe.length>1||!mica.some(Boolean)){
      mica.fill(0);
      mica[powders.indexOf(matchingMica(od))]=.88;
    }
  }else if(powder!=='original'){
    mica.fill(0);
    if(powder!=='none')mica[powders.indexOf(powder)]=1;
  }
  for(let c=0;c<4;c++)mica[c]*=amount;
  return {od,fast,penOD,penFast,fringe:split,sheen,mica,traits,paper:[feather,penetration,office],flow,seconds};
}
export function validRecipe(value: unknown): value is Recipe {
  return Array.isArray(value)&&value.length>0&&value.length<=3&&value.every((p:unknown)=>{
    if(!p||typeof p!=='object'||!('id' in p)||!('parts' in p))return false;
    return typeof p.id==='string'&&bottles.has(p.id)&&typeof p.parts==='number'&&Number.isInteger(p.parts)&&p.parts>=1&&p.parts<=12;
  }) && new Set(value.map(p=>p.id)).size===value.length;
}
