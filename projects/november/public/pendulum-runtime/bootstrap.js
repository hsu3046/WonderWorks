import { loadLight } from './light-cache.js';

// Download the default indirect light alongside the renderer modules.
const initialLight = loadLight(new URLSearchParams(location.search));
import('./main.js').then(({ startExperiment }) => startExperiment(initialLight)).catch(error => {
  if(parent!==window)parent.postMessage('ww-renderer-failed',location.origin);
  else console.error(error);
  const status = document.querySelector('#status');
  status.hidden = false;
  status.querySelector('.text').textContent = `Unable to start: ${error.message}`;
});
