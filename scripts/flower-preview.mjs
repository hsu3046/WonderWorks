// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Offline builds of the actual studies. Open index.html directly or use the local launcher.
import {build} from '../projects/pond/node_modules/vite/dist/node/index.js';
import {resolve,extname} from 'node:path';
import {mkdirSync,readdirSync,readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('..',import.meta.url));
const out=resolve(root,'local-assets/flower-test');
mkdirSync(out,{recursive:true});
const read=p=>readFileSync(p,'utf8');
const scenes=[
 ['pond','Koi Pond','붓꽃과 일본 야생화 다섯 종','?flowers',['Blood Iris','Japanese Primrose','Japanese Gentian','Japanese Anemone','Japanese Wood Poppy','Japanese Trout Lily']],
 ['bloom','Bouquet in Code','새 꽃다발 다섯 가지 · 눌러서 QR로 전환','#template=4',['Barberton Daisy','Chinese Pink','Golden Peruvian Lily','Garden Cosmos']],
 ['foliage','Through the Seasons','나무 아래부터 언덕까지 이어지는 야생화 꽃밭','?flowers&auto=0&year=.54',['Common Snowdrop','Cornflower','Garden Cosmos','Common Poppy','Oxeye Daisy','Alpine Aster']],
 ['golden-temple','When the Maples Burn','연못가에 핀 붓꽃, 일본앵초, 용담과 일본아네모네','?mode=dev&q=preview&cam=2.06,1.05,31.37&look=.72,.34,33.85',['Blood Iris','Japanese Primrose','Japanese Gentian','Japanese Anemone']],
 ['shabon','A Bubble’s Journey','길가에 핀 봄꽃','?flowers&lite',['Japanese Wood Poppy','Japanese Trout Lily']]
];
const mime={'.jpg':'image/jpeg','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.glb':'model/gltf-binary','.bin':'application/octet-stream','.js':'text/javascript'};
function mount(files){
  const urls=new Map();
  function local(value){
    if(!value||/^(blob:|data:)/.test(value))return;
    const key=new URL(value,location.href).pathname.split('/').slice(-1)[0];
    if(!Object.hasOwn(files,key))return;
    if(!urls.has(key)){
      const [type,base64]=files[key];
      const data=Uint8Array.from(atob(base64),c=>c.charCodeAt(0));
      urls.set(key,URL.createObjectURL(new Blob([data],{type})));
      delete files[key][1];
    }
    return urls.get(key);
  }
  const fetch0=window.fetch.bind(window);
  window.fetch=(input,opts)=>fetch0(local(input.url||input)||input,opts);
  const proto=HTMLImageElement.prototype,src=Object.getOwnPropertyDescriptor(proto,'src');
  Object.defineProperty(proto,'src',{...src,set(v){src.set.call(this,local(v)||v)}});
  const Native=window.Worker;
  window.Worker=class extends Native{constructor(url,opts){super(local(url)||url,opts)}};
}
for(const [id] of scenes){
 if(process.argv.length>2&&!process.argv.slice(2).includes(id))continue;
 const dir=resolve(root,'projects',id),shabon=id==='shabon';
 const entry=resolve(dir,'src/main.'+(shabon||id==='golden-temple'?'js':'ts'));
 const {output}=await build({configFile:false,root:dir,base:'./',logLevel:'error',
   resolve:shabon?{alias:{three:resolve(root,'projects/pond/node_modules/three/build/three.module.js')}}:{},
   build:{target:'esnext',write:false,copyPublicDir:false,modulePreload:false,assetsInlineLimit:10000000,
     rolldownOptions:{input:entry,output:{codeSplitting:false}}}});
 const files={};
 function add(key,data){
   const name=key.split('/').pop(),type=mime[extname(name)];
   if(!type)return;
   if(files[name])throw Error('duplicate asset '+name);
   files[name]=[type,Buffer.from(data).toString('base64')];
 }
 const pub=resolve(dir,shabon?'assets':'public');
 for(const key of readdirSync(pub,{recursive:true})){
  if(id==='bloom'&&key.startsWith('flowers/')&&!/^flowers\/(gerbera|dianthus|alstroemeria|cosmos|florist)\.jpg$/.test(key))continue;
  if(!mime[extname(key)]||key.endsWith('.glb')&&!key.startsWith('fish/')&&!/(-packed-v1|-(near|far)-v2)\.glb$/.test(key))continue;
  add(key,readFileSync(resolve(pub,key)));
 }
 let js='',css=id==='pond'?read(resolve(dir,'src/style.css')).replace("@import '../../shared/ranges.css';",read(resolve(dir,'../shared/ranges.css'))):'';
 for(const asset of output){
   if(asset.type==='chunk'&&asset.isEntry)js=asset.code;
   else if(asset.fileName.endsWith('.css'))css+=asset.source;
   else add(asset.fileName,asset.source||asset.code);
 }
 if(!js)throw Error('missing entry '+id);
 if(id==='foliage')js=js.replaceAll('./mark.svg','data:image/svg+xml;base64,'+files['mark.svg'][1]);
 const license=read(resolve(pub,'TreeGen-LICENSE.txt'));
 const html=read(resolve(dir,'index.html'))
   .replace(/<script type="importmap">.*?<\/script>/g,'')
   .replace(/<link [^>]*href="(?:https:|\.\/src\/style|\.\/mark\.svg)[^>]*>/g,'')
   .replace(/<script type="module" src=[^>]*><\/script>/,()=>'<script type="module">'+js.replaceAll('</script','<\\/script')+'</script>')
   .replace('</head>',()=>'<style>'+css.replace(/@import\s*(?:url\()?["'][^"']+["']\)?;/g,'')+'</style></head>')
   .replace(/href="(?:\.\.\/\.\.\/#collection|\/)"/g,'href="./index.html"')
   .replace(/<head>/i,()=>'<head><meta charset="utf-8"><link rel="icon" href="data:,"><!--'+license+'--><script>('+mount.toString()+')('+JSON.stringify(files)+')</script>');
 writeFileSync(resolve(out,id+'.html'),html);
 console.log(id,Math.round(html.length/1024)+' KiB',Object.keys(files).length,'assets');
}
const cards=scenes.map(([id,title,note,url,names],i)=>{
 const data=readFileSync(resolve(root,'docs/pond',id+'-card.jpg'));
 const pictures='<img alt="'+names.join(', ')+'" src="data:image/jpeg;base64,'+data.toString('base64')+'">';
 const pondViews='<nav><a href="pond.html?flowers">연못가 꽃</a><a href="pond.html">연못 전경</a></nav>';
 const seasons=['봄','여름','가을','겨울'].map((label,j)=>'<a href="foliage.html?flowers&auto=0&year='+[.29,.54,.79,.06][j]+'">'+label+'</a>').join('');
 return '<article><a href="'+id+'.html'+url+'"><figure>'+pictures+'</figure><div><small>0'+(i+1)+' / 05</small><h2>'+title+' ↗</h2><p>'+note+'</p></div></a>'+(id==='pond'?pondViews:id==='foliage'?'<nav>'+seasons+'</nav>':'')+'</article>';
}).join('');
writeFileSync(resolve(out,'index.html'),`<!doctype html><html lang="ko"><meta charset="utf-8"><link rel="icon" href="data:,"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Wonderworks · Flower Studies</title>
<style>
*{box-sizing:border-box}body{margin:5vh auto;width:min(1140px,92%);color:#273d32;background:#faf9f4;font:16px system-ui}
header{border-bottom:1px solid #dadad2;margin-bottom:26px;padding-bottom:25px}small{font-size:11px;letter-spacing:.14em;font-weight:650;color:#677564}
h1,h2{font:normal 56px Georgia,serif;letter-spacing:-.045em;margin:10px 0}h2{font-size:28px}
main{display:grid;gap:20px;grid-template-columns:repeat(6,1fr)}article{grid-column:span 2;background:#fff;border:1px solid #dfdfd5;border-radius:16px;overflow:hidden}
article:nth-child(-n+2){grid-column:span 3}a{display:block;color:inherit;text-decoration:none}figure{display:flex;align-items:center;justify-content:center;overflow:hidden;margin:0;background:#edede4;height:clamp(130px,17vw,212px)}
img{min-width:0;max-width:100%;object-fit:contain;height:100%;transition:transform .25s}article:nth-child(-n+3) img{width:100%;object-fit:cover}a:hover img{transform:scale(1.06)}
div{padding:18px 22px}p{color:#647063;font-size:14px;margin:4px 0}nav{display:flex;gap:5px;padding:0 20px 20px}nav a{font-size:13px;padding:7px 13px;background:#f0f1e9;border-radius:16px}nav a:hover{background:#ceddc6}
@media(max-width:820px){main{display:block}article{margin-bottom:18px}figure{height:210px}h1{font-size:42px}}</style>
<header><small>WONDERWORKS　 /　 LOCAL PREVIEW</small><h1>Flower Studies</h1><p>꽃을 선택하면 해당 작품이 열립니다. 브라우저 뒤로 가기로 돌아오세요.</p></header><main>${cards}</main></html>`);
