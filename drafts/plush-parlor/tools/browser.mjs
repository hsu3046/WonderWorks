// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Drive an installed Chrome or Chromium over its debugging port. Node 22+, no packages.
import {spawn} from 'node:child_process';
import {createServer} from 'node:http';
import {existsSync, mkdtempSync, readFileSync, rmSync, statSync} from 'node:fs';
import {homedir, tmpdir} from 'node:os';
import {extname, join, normalize, resolve, sep} from 'node:path';

export function findChrome() {
  const names = [process.env.CHROME, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', join(homedir(), 'Applications/Google Chrome.app/Contents/MacOS/Google Chrome'), '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/usr/bin/google-chrome-stable', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/snap/bin/chromium',
    ...[process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA].filter(Boolean).map(d => join(d, 'Google/Chrome/Application/chrome.exe'))];
  const found = names.find(p => p && existsSync(p));
  if (!found) throw new Error('Chrome was not found. Install it, or set CHROME to the full path of the program.');
  return found;
}
export const sleep = ms => new Promise(done => setTimeout(done, ms));

const TYPES = {'.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.wasm': 'application/wasm', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.mp4': 'video/mp4', '.woff2': 'font/woff2'};
/** Serve a folder on this computer only, for pages that are not on a server yet. */
export async function serve(folder) {
  const root = resolve(folder);
  const server = createServer((request, response) => {
    let path = normalize(join(root, decodeURIComponent(new URL(request.url, 'http://x').pathname)));
    if (path !== root && !path.startsWith(root + sep)) { response.writeHead(403).end(); return; }
    if (existsSync(path) && statSync(path).isDirectory()) path = join(path, 'index.html');
    if (!existsSync(path)) { response.writeHead(404).end(); return; }
    response.writeHead(200, {'content-type': TYPES[extname(path)] ?? 'application/octet-stream', 'cache-control': 'no-store'}).end(readFileSync(path));
  });
  await new Promise((done, fail) => { server.once('error', fail); server.listen(0, '127.0.0.1', done); });
  return {url: `http://127.0.0.1:${server.address().port}/`, close: () => { server.closeAllConnections(); server.close(); }};
}

/**
 * Open one page. `limit` is the longest the whole run may take, in seconds: headless Chrome can
 * hang while it closes, so it is always ended by force, and nothing is left running.
 */
export async function openPage(url, {width = 1280, height = 720, scale = 1, touch = false, limit = 120, loadLimit = 15, args = [], reducedMotion = false, userGesture = true, before} = {}) {
  const profile = mkdtempSync(join(tmpdir(), 'page-'));
  const chrome = spawn(findChrome(), ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--mute-audio', '--hide-scrollbars', '--enable-gpu', '--ignore-gpu-blocklist', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : []), `--window-size=${width},${height}`, ...args, 'about:blank'], {stdio: 'ignore'});
  let socket, closed = false;
  const close = () => { if (closed) return; closed = true; clearTimeout(timer); process.removeListener('exit', close); try { socket?.close(); } catch {} chrome.kill('SIGKILL'); for (let i = 0; i < 5; i++) try { rmSync(profile, {recursive: true, force: true, maxRetries: 3, retryDelay: 60}); break; } catch {} };
  const timer = setTimeout(() => { console.error(`Stopped after ${limit} seconds.`); close(); process.exit(2); }, limit * 1000);
  process.once('exit', close); for (const s of ['SIGINT', 'SIGTERM']) process.once(s, () => { close(); process.exit(130); });
  try {
    const port = join(profile, 'DevToolsActivePort'); for (let i = 0; !existsSync(port) || !readFileSync(port, 'utf8').includes('\n'); i++) { if (i > 200 || chrome.exitCode !== null) throw new Error('Chrome did not start.'); await sleep(50); }
    const [number, path] = readFileSync(port, 'utf8').split('\n');
    socket = new WebSocket(`ws://127.0.0.1:${number}${path}`); await new Promise((done, fail) => { socket.onopen = done; socket.onerror = () => fail(new Error('Chrome refused the connection.')); });
    let last = 0; const waiting = new Map(), hearers = new Map();
    const raw = (method, params = {}, sessionId) => new Promise((done, fail) => { const id = ++last; waiting.set(id, {done, fail, method}); socket.send(JSON.stringify({id, method, params, sessionId})); });
    socket.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { const w = waiting.get(m.id); waiting.delete(m.id); if (m.error) w?.fail(new Error(`${w.method}: ${m.error.message}`)); else w?.done(m.result); } else for (const f of hearers.get(m.method) ?? []) f(m.params); };
    socket.onclose = () => { for (const w of waiting.values()) w.fail(new Error('Chrome closed.')); waiting.clear(); };
    const {targetId} = (await raw('Target.getTargets')).targetInfos.find(i => i.type === 'page') ?? await raw('Target.createTarget', {url: 'about:blank'}), {sessionId} = await raw('Target.attachToTarget', {targetId, flatten: true});
    const send = (method, params) => raw(method, params, sessionId), on = (event, f) => hearers.set(event, [...hearers.get(event) ?? [], f]);
    const problems = [], note = text => { if (problems.length < 60 && !problems.includes(text)) problems.push(text); };
    on('Runtime.exceptionThrown', p => note('error: ' + (p.exceptionDetails.exception?.description ?? p.exceptionDetails.text).split('\n')[0]));
    on('Runtime.consoleAPICalled', p => { if (p.type === 'error' || p.type === 'warning') note(`${p.type}: ` + p.args.map(a => a.value ?? a.description ?? '').join(' ').slice(0, 300)); });
    on('Network.responseReceived', p => { if (p.response.status >= 400 && !p.response.url.endsWith('/favicon.ico')) note(`${p.response.status}: ${p.response.url.slice(0, 160)}`); });
    on('Network.loadingFailed', p => { if (!p.canceled) note(`failed: ${p.errorText}`); });
    let bytes = 0; on('Network.loadingFinished', p => { bytes += p.encodedDataLength; });
    await Promise.all([send('Page.enable'), send('Runtime.enable'), send('Network.enable'), send('Emulation.setDeviceMetricsOverride', {width, height, deviceScaleFactor: scale, mobile: touch}), send('Emulation.setFocusEmulationEnabled', {enabled: true}), ...(touch ? [send('Emulation.setTouchEmulationEnabled', {enabled: true, maxTouchPoints: 5})] : []), ...(reducedMotion ? [send('Emulation.setEmulatedMedia', {features: [{name: 'prefers-reduced-motion', value: 'reduce'}]})] : [])]);
    if (before) await send('Page.addScriptToEvaluateOnNewDocument', {source: before});
    async function evaluate(code, ...values) {
      const expression = typeof code === 'function' ? `(${code})(${values.map(v => JSON.stringify(v) ?? 'undefined').join(',')})` : code;
      const r = await send('Runtime.evaluate', {expression, awaitPromise: true, returnByValue: true, userGesture});
      if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception?.description ?? r.exceptionDetails.text).split('\n')[0]);
      return r.result.value;
    }
    async function waitFor(code, seconds = 30) { const end = Date.now() + seconds * 1000; for (;;) { try { if (await evaluate(code)) return; } catch (e) { if (Date.now() > end) throw e; } if (Date.now() > end) throw new Error(`Waited ${seconds} s for: ${code}`); await sleep(100); } }
    const page = {
      send, on, evaluate, waitFor, problems, close, width, height, get bytes() { return bytes; },
      async screenshot() { return Buffer.from((await send('Page.captureScreenshot', {format: 'png', captureBeyondViewport: false})).data, 'base64'); },
      async pointer(type, x, y) { await send('Input.dispatchMouseEvent', {type: {down: 'mousePressed', up: 'mouseReleased', move: 'mouseMoved'}[type], x, y, button: type === 'move' ? 'none' : 'left', clickCount: type === 'move' ? 0 : 1}); },
      async click(target) { const p = typeof target === 'string' ? await evaluate(s => { const e = document.querySelector(s); if (!e) return null; e.scrollIntoView({block: 'nearest'}); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, target) : target; if (!p) throw new Error(`Nothing matches ${target}.`); await page.pointer('move', ...p); await page.pointer('down', ...p); await sleep(40); await page.pointer('up', ...p); },
      async key(name, seconds = .05) { const code = {' ': 'Space', Space: 'Space', Shift: 'ShiftLeft'}[name] ?? (/^[a-z]$/i.test(name) ? 'Key' + name.toUpperCase() : /^\d$/.test(name) ? 'Digit' + name : name), key = name === 'Space' ? ' ' : name, number = {' ': 32, Enter: 13, Escape: 27, Tab: 9, Shift: 16, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40}[key] ?? key.toUpperCase().charCodeAt(0); await send('Input.dispatchKeyEvent', {type: 'keyDown', key, code, windowsVirtualKeyCode: number, ...(key.length === 1 ? {text: key} : key === 'Enter' ? {text: '\r'} : {})}); await sleep(seconds * 1000); await send('Input.dispatchKeyEvent', {type: 'keyUp', key, code, windowsVirtualKeyCode: number}); },
      /** Hold a finger or the mouse and move through points: [[x, y, milliseconds], ...]. */
      async drag(points) { await page.pointer('move', points[0][0], points[0][1]); await page.pointer('down', points[0][0], points[0][1]); let [px, py] = points[0]; for (const [x, y, ms = 300] of points.slice(1)) { const n = Math.max(1, Math.round(ms / 16)); for (let i = 1; i <= n; i++) { await page.pointer('move', px + (x - px) * i / n, py + (y - py) * i / n); await sleep(16); } [px, py] = [x, y]; } await page.pointer('up', px, py); },
    };
    const loaded = new Promise(done => on('Page.loadEventFired', done)), r = await send('Page.navigate', {url});
    if (r.errorText) throw new Error(`${url} did not open: ${r.errorText}. Is the server running?`);
    // Media that is still loading can hold back the load event for good, so do not insist on it.
    let patience; await Promise.race([loaded, new Promise(done => { patience = setTimeout(done, loadLimit * 1000); })]); clearTimeout(patience);
    return page;
  } catch (e) { close(); throw e; }
}
/** "1280x720" to numbers. */
export const size = text => { const m = /^(\d+)x(\d+)$/.exec(text ?? ''); if (!m) throw new Error(`"${text}" is not a size such as 1280x720.`); return {width: +m[1], height: +m[2]}; };
/** Accept a web address, a folder or an HTML file. */
export async function address(target) {
  if (/^(https?|about|data):/.test(target)) return {url: target, close() {}};
  if (!existsSync(target)) throw new Error(`${target} is neither a web address nor a file.`);
  const folder = statSync(target).isDirectory(), s = await serve(folder ? target : join(target, '..'));
  return {url: s.url + (folder ? '' : encodeURIComponent(resolve(target).split(sep).at(-1))), close: s.close};
}

export const ACTIONS = `Actions, separated by ";":
  click:#start          click an element (CSS selector) or a point: click:640,360
  wait:2                wait seconds
  until:window.ready    wait until this JavaScript is true
  key:w:1.5             hold a key for seconds (w, Space, Enter, Shift, ArrowLeft ...)
  drag:200,300>500,300:800   hold and move, in milliseconds
  run:scene.time = 12   run JavaScript in the page`;
/** Carry out a line of actions. */
export async function perform(page, text) {
  for (const step of (text ?? '').split(/;(?=\s*(?:click|wait|until|key|drag|run):|\s*$)/).map(s => s.trim()).filter(Boolean)) {
    const at = step.indexOf(':'), kind = step.slice(0, at), rest = step.slice(at + 1).trim();
    if (kind === 'wait') await sleep(Number(rest) * 1000);
    else if (kind === 'until') await page.waitFor(rest);
    else if (kind === 'click') await page.click(/^[\d.]+,[\d.]+$/.test(rest) ? rest.split(',').map(Number) : rest);
    else if (kind === 'key') { const m = /^(.+?)(?::([\d.]+))?$/.exec(rest); await page.key(m[1], Number(m[2] ?? .05)); }
    else if (kind === 'drag') { const m = /^(.*?)(?::(\d+))?$/.exec(rest), points = m[1].split('>').map(p => p.split(',').map(Number)); await page.drag(points.map((p, i) => i ? [...p, Number(m[2] ?? 500) / (points.length - 1)] : p)); }
    else if (kind === 'run') await page.evaluate(`(() => { ${rest} })()`);
    else throw new Error(`Unknown action "${step}".`);
  }
}
/** Read "--name value" and "--flag" from the command line. */
export function options(flags = []) {
  const argv = process.argv.slice(2), values = {}, plain = [];
  for (let i = 0; i < argv.length; i++) { const a = argv[i]; if (!a.startsWith('--')) plain.push(a); else if (flags.includes(a.slice(2)) || a === '--help') values[a.slice(2)] = true; else if (argv[i + 1] === undefined) { console.error(`${a} needs a value. See --help.`); process.exit(1); } else values[a.slice(2)] = argv[++i]; }
  return {plain, ...values};
}
