// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// A normal build loads the relative path. The portable file carries the same
// bytes in inert script elements. Decode audio and the fallback only if needed.
export function media(url:string) {
  if(!url.startsWith('./')||typeof document==='undefined')return url;
  const element=document.getElementById('asset:'+url);
  if(!element)return url;
  if(element.dataset.url)return element.dataset.url;
  const text=atob(element.textContent??'');
  const data=new Uint8Array(text.length);
  for(let i=0;i<data.length;i++)data[i]=text.charCodeAt(i);
  const resource=URL.createObjectURL(new Blob([data],{type:element.dataset.type}));
  element.textContent='';
  element.dataset.url=resource;
  return resource;
}
