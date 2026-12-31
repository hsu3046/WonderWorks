// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Use the scene's sound switch for both its original audio and the score.
export function bindMusic(work, button) {
  const scene = work === 'pendulum' ? document.querySelector('iframe').contentDocument : document;
  const loader = scene.querySelector('[data-ww-loading]');
  let ready = false;
  const volume = document.getElementById('ww-volume');
  const tracks = (work === 'aquarium' ? [work, 'bubbles'] : [work]).map(name => {
    const audio = new Audio(new URL('./music/' + name + '.mp3', import.meta.url).href);
    audio.loop = true;
    const mix = name === 'bubbles' ? .5 : .7;
    const setVolume = () => { audio.volume = mix * (volume ? volume.valueAsNumber / 100 : 1); };
    setVolume();
    volume?.addEventListener('input',setVolume);
    return audio;
  });
  function sync() {
    const audible = ready && !scene.getElementById('ww-game-start') && button.ariaPressed === 'true' && !document.hidden;
    for (const audio of tracks) {
      if (!audible) audio.pause();
      else if (audio.paused) audio.play().catch(error => {
        if (!['NotAllowedError','AbortError'].includes(error.name)) console.warn('Music unavailable',error);
      });
    }
  }
  // Autoplay may be blocked until a gesture, including inside the cathedral.
  function unlock(target) {
    for (const type of ['pointerup','keydown']) target.addEventListener(type,sync,{capture:true});
  }
  unlock(window);
  document.addEventListener('ww-start',sync);
  if (work === 'pendulum') unlock(document.querySelector('iframe').contentWindow);
  new MutationObserver(sync).observe(button,{attributes:true,attributeFilter:['aria-pressed']});
  document.addEventListener('visibilitychange',sync);
  window.addEventListener('pageshow',sync);
  window.addEventListener('pagehide',()=>tracks.forEach(track=>track.pause()));
  // The loader can fade out several frames after the document has loaded.
  const observer = new MutationObserver(checkReady);
  function checkReady() {
    if (scene.readyState !== 'complete' || scene.body.classList.contains('loading')) return;
    if (loader && loader.isConnected && !loader.hidden && !loader.classList.contains('hidden')) return;
    observer.disconnect();
    ready = true;
    sync();
  }
  observer.observe(scene.body,{attributes:true,attributeFilter:['class']});
  if (loader) observer.observe(loader,{attributes:true,attributeFilter:['hidden','class']});
  // The shared overlay is removed, not hidden. Its first frame can arrive
  // after window.load, when neither of the attribute observers will run.
  document.addEventListener('ww-first-frame',checkReady,{once:true});
  scene.defaultView.addEventListener('load',checkReady,{once:true});
  checkReady();
}
