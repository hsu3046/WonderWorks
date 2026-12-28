// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
export function asset(name:string){
  const cached=cache.get(name);if(cached)return cached;
  const embedded=document.getElementById('data-'+name);
  if(!embedded)return new URL(name,document.baseURI).href;
  // Avoid allocating an intermediate JS array of tens of millions of numbers.
  const raw=atob(embedded.textContent!),bytes=new Uint8Array(raw.length);
  for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
  const blob=new Blob([bytes],{type:embedded.dataset.mime});
  embedded.remove();
  const url=URL.createObjectURL(blob);
  cache.set(name,url);return url;
}
const cache=new Map<string,string>();
export async function binary(name:string){
  const response=await fetch(asset(name));
  if(!response.ok)throw Error(name+' '+response.status);
  return response.arrayBuffer();
}
