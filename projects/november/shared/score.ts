// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Keep the music on the film clock, including scrubs and loop boundaries.
export function createScore(url: string) {
  let buffer: AudioBuffer | undefined;
  let source: AudioBufferSourceNode | undefined;
  let loading = false;
  let origin = 0;
  return (ctx: AudioContext, time: number, playing: boolean) => {
    if (source && (!playing || Math.abs(ctx.currentTime - origin - time) > 0.2)) {
      source.stop();
      source.disconnect();
      source = undefined;
    }
    if (!playing || source || ctx.state !== 'running') return;
    if (!buffer) {
      if (!loading) {
        loading = true;
        fetch(url).then(response => {
          if (!response.ok) throw new Error(response.statusText);
          return response.arrayBuffer();
        }).then(bytes => ctx.decodeAudioData(bytes))
          .then(decoded => { buffer = decoded; })
          .catch(error => console.warn('Score unavailable, keeping ambient sound', error));
      }
      return;
    }
    if (time >= buffer.duration) return;
    source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    origin = ctx.currentTime - time;
    source.start(0, time);
  };
}
