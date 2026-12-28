// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import './controls.css';
import type { Version } from './vendor/versions';

const paths = {
  dawn:'M3 18h18M6 21h12M7 15a5 5 0 0 1 10 0M12 3v4M4 7l2.4 2.4M20 7l-2.4 2.4M2 14h2M20 14h2',
  golden:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5',
  moonlit:'M20.5 14A9 9 0 0 1 10 3.5 9 9 0 1 0 20.5 14ZM17 3v5M14.5 5.5h5',
  storm:'M7 14H6a4 4 0 0 1-.6-8 6 6 0 0 1 11.4 1 3.5 3.5 0 0 1 .7 7H17M13 10l-4 6h5l-4 6',
  sound:'M3 9h4l5-4v14l-5-4H3zM16 8a6 6 0 0 1 0 8M19 5a10 10 0 0 1 0 14',
  muted:'M3 9h4l5-4v14l-5-4H3zM16 10l5 5M21 10l-5 5',
  expand:'M4 9V4h5M15 4h5v5M4 15v5h5M15 20h5v-5',
  shrink:'M9 4v5H4M20 9h-5V4M4 15h5v5M15 20v-5h5',
};

function icon(name:keyof typeof paths) {
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 24 24');
  svg.setAttribute('aria-hidden','true');
  const path=document.createElementNS(svg.namespaceURI,'path');
  path.setAttribute('d',paths[name]);
  svg.append(path);
  return svg;
}

export function weatherButton(button:HTMLButtonElement,scene:Version) {
  button.classList.add('weather');
  button.prepend(icon(scene));
  return button;
}

export function toolbar(speaker:HTMLButtonElement) {
  // The gallery supplies localized controls and delegates to the same speaker.
  if(document.body.dataset.wwWork)return;
  const sync=()=>{
    const on=speaker.ariaPressed==='true';
    speaker.ariaLabel=speaker.title=on?'Mute sound':'Enable sound';
    speaker.replaceChildren(icon(on?'sound':'muted'));
  };
  sync();
  new MutationObserver(sync).observe(speaker,{attributes:true,attributeFilter:['aria-pressed']});
  if(!document.fullscreenEnabled)return;
  const full=document.createElement('button');
  full.type='button';
  full.id='expand';
  const update=()=>{
    const active=!!document.fullscreenElement;
    full.ariaLabel=full.title=active?'Exit fullscreen':'Fullscreen';
    full.replaceChildren(icon(active?'shrink':'expand'));
  };
  full.onclick=async()=>{
    try {
      if(document.fullscreenElement)await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    }catch(error){
      full.title='Fullscreen unavailable';
      console.warn(full.title,error);
    }
  };
  document.addEventListener('fullscreenchange',update);
  update();
  speaker.after(full);
}
