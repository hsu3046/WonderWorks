export function renderOffline(
  events: object[],
  duration: number,
  options: { sampleRate: number; volume: number },
): Promise<AudioBuffer>
export function encodeWav16(buffer: AudioBuffer): Uint8Array
