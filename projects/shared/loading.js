// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
(() => {
  const panel = document.getElementById('ww-loading');
  if (!panel) return;
  const work = document.body.dataset.wwWork;
  const title = document.getElementById('ww-title');
  const lang = document.getElementById('ww-signature')?.lang || document.documentElement.lang;
  const copy = {
    en: ['Loading…', 'Preparing the scene…', 'The first visit can take a little longer.', 'Try again', 'Downloading files', 'Could not load this work.', 'Check your connection and try again.'],
    ko: ['작품을 불러오는 중…', '화면을 준비하는 중…', '처음 열 때는 시간이 조금 더 걸릴 수 있어요.', '다시 시도', '파일을 불러오는 중', '작품을 불러오지 못했습니다.', '인터넷 연결을 확인한 뒤 다시 시도해 주세요.'],
    ja: ['作品を読み込んでいます…', '画面を準備しています…', '初回は読み込みに時間がかかることがあります。', '再試行', 'ファイルを読み込んでいます', '作品を読み込めませんでした。', '通信環境を確認して、もう一度お試しください。'],
  };
  const [loading, drawing, patience, retry, transfer, failure, advice] = copy[lang] || copy.en;
  panel.lang = lang;
  if (title) panel.querySelector('.ww-load-title').textContent = title.textContent;
  const line = panel.querySelector('[role=status]');
  const meter = panel.querySelector('[role=progressbar]');
  const number = panel.querySelector('#ww-percent');
  const help = panel.querySelector('#ww-wait');
  line.textContent = loading;
  meter.setAttribute('aria-label', loading);
  help.querySelector('span').textContent = patience;
  help.querySelector('a').textContent = retry;
  help.querySelector('a').href = location.href;
  help.querySelector('a').onclick = event => { event.preventDefault(); location.reload(); };
  const slow = setTimeout(() => { help.hidden = false; }, 20000);
  const total = Number(panel.dataset.wwBytes);
  // Decoded bytes are measured on cold starts. A transfer estimate never finishes
  // the loader. We still need the renderer to signal a successful first frame.
  let shown = -1;
  let preparing = false, failed = false;
  function stage(label) {
    if (line.textContent === label) return;
    line.textContent = label;
    meter.setAttribute('aria-label', label);
  }
  function paint(received, size = total) {
    if (failed || !Number.isFinite(received) || !(size > 0)) return;
    const percent = Math.min(99, Math.floor(received * 100 / size));
    if (!panel.isConnected || percent <= shown) return;
    shown = percent;
    panel.style.setProperty('--ww-loaded', percent + '%');
    number.textContent = percent + '%';
    meter.setAttribute('aria-valuenow', String(percent));
    stage(preparing || percent >= 96 ? drawing : transfer);
  }
  function measure() {
    const complete = new Set(), pending = new Map();
    let bytes = 0;
    const refresh = () => paint([...pending.values()].reduce((sum,n) => sum+n, bytes));
    const path = address => {
      const {origin, pathname} = new URL(address, location.href);
      return origin === location.origin && pathname.startsWith('/experiments/') && !pathname.startsWith('/experiments/shared/') ? pathname : null;
    };
    if (!window.PerformanceObserver || !PerformanceObserver.supportedEntryTypes?.includes('resource')) return;
    const observer = new PerformanceObserver(list => {
      for (const resource of list.getEntries()) {
        const file = path(resource.name);
        if (!file || complete.has(file) || !resource.decodedBodySize) continue;
        complete.add(file);
        bytes += resource.decodedBodySize;
        pending.delete(file);
      }
      refresh();
    });
    observer.observe({type:'resource', buffered:true});
    const request = window.fetch;
    // Count large model chunks between Resource Timing notifications. Avoid
    // replacing range responses, rejected requests and application streams.
    async function counted(...args) {
      const response = await request.apply(this, args);
      const file = response.status === 200 && response.body && path(response.url);
      if (!file || !panel.isConnected || pending.has(file) || complete.has(file)) return response;
      pending.set(file,0);
      const chunks = new TransformStream({transform(chunk, controller) {
        if (panel.isConnected && pending.has(file)) {
          pending.set(file, pending.get(file) + chunk.byteLength);
          refresh();
        }
        controller.enqueue(chunk);
      }});
      const copy = new Response(response.body.pipeThrough(chunks), response);
      Object.defineProperty(copy, 'url', {value: response.url});
      return copy;
    }
    if (window.TransformStream && window.ReadableStream?.prototype.pipeThrough) window.fetch = counted;
    refresh();
    return () => {
      observer.disconnect();
      if (window.fetch === counted) window.fetch = request;
      pending.clear();
    };
  }
  const stop = total ? measure() : null;
  const signal = panel.dataset.signal;
  let target, settled = false;
  const watch = new MutationObserver(check);
  function finish() {
    if (settled) return;
    settled = true;
    watch.disconnect();
    clearTimeout(slow);
    window.removeEventListener('error', showRetry, true);
    stop?.();
    panel.remove();
    document.dispatchEvent(new Event('ww-first-frame'));
  }
  // Watch the work's own signal, including its error/retry state. Never
  // replace its buttons, mutate its time line or dismiss later notifications.
  function check() {
    if (settled) return;
    if (!panel.isConnected || document.body.dataset.wwMode === 'recording') return finish();
    if (failed || signal === 'frame' || !signal) return;
    if (!target) {
      target = document.getElementById(signal);
      if (!target) return;
      watch.observe(target,{subtree:true,attributes:true,characterData:true,childList:true,attributeFilter:['hidden','class','style']});
      watch.observe(target.parentElement,{childList:true});
    }
    // Some long starts spend more time building geometry than downloading.
    // Count completed spreads, or relay the renderer’s own lighting progress.
    if (work === 'quarks-to-cosmos') {
      // Other worlds preload independently. The scene knows which textures it needs.
      const value = target.querySelector('#loadBar')?.style.width;
      if (value) paint(parseFloat(value), 100);
    }
    if (work === 'christmas') {
      const spread = target.textContent.match(/(\d+) *\/ *4/);
      if (spread) {
        preparing = true;
        paint(Number(spread[1]) - 1, 4);
      }
    }
    // It builds a whole room after a small download, and counts the parts.
    if (work === 'karst') {
      const percent = parseInt(target.querySelector('#percent')?.textContent, 10);
      if (percent > 0) {
        preparing = true;
        paint(percent, 100);
      }
    }
    if (work === 'small-hours') {
      const share = Number(target.style.getPropertyValue('--loaded'));
      if (share) {
        preparing = true;
        paint(share, 1);
      }
    }
    if (work === 'golden-temple' && /preparing sky|sky light|compiling|lighting|rendering/i.test(target.textContent)) {
      preparing = true;
      stage(drawing);
    }
    if (work === 'afterglow' && !target.hasAttribute('data-ww-loading') && !document.querySelector('[data-mode=live]')) return;
    if (!target.isConnected || target.hidden || target.matches('.hidden,.error,.done,.gone,.leaving,.failed') ||
      target.style.display === 'none' || target.querySelector('#recovery:not([hidden]),button:not([hidden]):not([hidden] *)') ||
      (work === 'golden-temple' && !target.textContent.trim()) ||
      /unable|cannot|could not|unavailable|failed|error|please open|taking longer|실패|오류|열 수 없|불러오지 못/i.test(target.textContent)) finish();
  }
  const begin = () => {
    if (settled || failed) return;
    if (signal === 'frame') {
      const frame = document.querySelector('iframe[data-scene]');
      if (!frame) return finish();
      const connect = () => {
        const body = frame.contentDocument?.body;
        if (!body || frame.contentWindow.location.href === 'about:blank') return;
        const progress = body.querySelector('#status .line');
        const ready = () => {
          const fraction = progress?.style.getPropertyValue('--progress');
          if (fraction) {
            preparing = true;
            paint(Number(fraction), 1);
          }
          if (!body.classList.contains('loading') || /could not|unable|lost/i.test(body.querySelector('#status')?.textContent || '')) finish();
        };
        watch.disconnect();
        const changes = new MutationObserver(ready);
        changes.observe(body,{attributes:true,attributeFilter:['class']});
        if (progress) changes.observe(progress.parentElement,{subtree:true,attributes:true,childList:true,attributeFilter:['style']});
        document.addEventListener('ww-first-frame', () => changes.disconnect(), {once:true});
        ready();
      };
      frame.addEventListener('load',connect,{once:true});
      connect();
    } else if (!signal || !document.getElementById(signal)) {
      // Lightweight DOM works have no native loading node.
      requestAnimationFrame(() => { if (!failed) finish(); });
    } else check();
  };
  // Module failures should leave a usable way out even before a scene is built.
  function showRetry(event) {
    if (settled || failed) return;
    // An unavailable entry module cannot supply its own loading or error state.
    // Keep the shared retry and exit controls even on DOM-only works.
    const entry = event.target instanceof HTMLScriptElement && event.target.type === 'module'
      && event.target.src && !event.target.src.includes('/experiments/shared/');
    if (!entry) {
      if (event.error) help.hidden = false;
      return;
    }
    failed = true;
    stop?.();
    clearTimeout(slow);
    stage(failure);
    number.hidden = meter.hidden = true;
    help.querySelector('span').textContent = advice;
    help.hidden = false;
  }
  window.addEventListener('error', showRetry, true);
  if (document.readyState === 'loading' || document.readyState === 'interactive') {
    document.addEventListener('DOMContentLoaded',begin,{once:true});
  } else begin();
})();
