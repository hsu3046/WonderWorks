// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The portable edition supplies the same resources from an embedded archive.
const cache=new Map<string,string>();
export function file(path:string) {
  const saved=cache.get(path);
  if(saved)return saved;
  const el=typeof document==='undefined'?null:document.getElementById('pack-'+path);
  if(!el)return (import.meta.env?.BASE_URL ?? './')+path;
  const data=atob(el.textContent || '');
  const buffer=new Uint8Array(data.length);
  for(let i=0;i<data.length;i++)buffer[i]=data.charCodeAt(i);
  const url=URL.createObjectURL(new Blob([buffer],{type:el.dataset.type}));
  el.remove();
  cache.set(path,url);
  return url;
}
