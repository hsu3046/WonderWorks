// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { btn } from '../shared/studio';

export interface Pose {
  x: number;
  z: number;
  angle: number;
}
export interface Sight extends Pose {
  height: number;
  pitch: number;
}
export interface Target {
  id: number;
  x: number;
  z: number;
  hp: number;
}
export type Wire =
  | { type: 'pose'; pose: Pose }
  | { type: 'fire'; angle: number; pitch: number; height: number }
  | { type: 'surface'; view: Sight }
  | { type: 'impact'; id: number; player: string; down: boolean }
  | {
      type: 'world';
      targets: Target[];
      players: [string, Pose][];
      wave: number;
      health: number;
      score: number;
      running: boolean;
    };
const finite = (n: unknown): n is number =>
  typeof n === 'number' && Number.isFinite(n) && Math.abs(n) < 1000000;
function pose(value: unknown): value is Pose {
  if (!value || typeof value !== 'object') return false;
  return (
    'x' in value &&
    finite(value.x) &&
    'z' in value &&
    finite(value.z) &&
    'angle' in value &&
    finite(value.angle)
  );
}
function target(value: unknown): value is Target {
  return (
    !!value &&
    typeof value === 'object' &&
    'id' in value &&
    finite(value.id) &&
    'x' in value &&
    finite(value.x) &&
    'z' in value &&
    finite(value.z) &&
    'hp' in value &&
    finite(value.hp)
  );
}
function parse(input: unknown): Wire | undefined {
  if (typeof input !== 'string' || input.length > 36000) return;
  let data;
  try {
    data = JSON.parse(input) as Record<string, unknown>;
  } catch {
    return;
  }
  if (!data || typeof data !== 'object') return;
  if (data.type === 'fire' && finite(data.angle))
    return {
      type: 'fire',
      angle: data.angle,
      pitch: finite(data.pitch) ? data.pitch : 0,
      height: finite(data.height) ? data.height : 1.51,
    };
  if (
    data.type === 'surface' &&
    pose(data.view) &&
    'pitch' in data.view &&
    finite(data.view.pitch) &&
    'height' in data.view &&
    finite(data.view.height)
  )
    return { type: 'surface', view: { ...data.view, pitch: data.view.pitch, height: data.view.height } };
  if (
    data.type === 'impact' &&
    finite(data.id) &&
    typeof data.player === 'string' &&
    data.player.length <= 48 &&
    typeof data.down === 'boolean'
  )
    return { type: 'impact', id: data.id, player: data.player, down: data.down };
  if (data.type === 'pose' && pose(data.pose)) return { type: 'pose', pose: data.pose };
  if (
    data.type === 'world' &&
    Array.isArray(data.targets) &&
    data.targets.length <= 80 &&
    data.targets.every(target) &&
    Array.isArray(data.players) &&
    data.players.length <= 4 &&
    data.players.every(
      (p) => Array.isArray(p) && typeof p[0] === 'string' && p[0].length <= 48 && pose(p[1]),
    ) &&
    finite(data.wave) &&
    finite(data.health) &&
    finite(data.score) &&
    typeof data.running === 'boolean'
  ) {
    return {
      type: 'world',
      targets: data.targets,
      players: data.players,
      wave: data.wave,
      health: data.health,
      score: data.score,
      running: data.running,
    };
  }
}
export function rooms(onMessage: (id: string, msg: Wire) => void, onChange: () => void) {
  let role: 'solo' | 'host' | 'guest' = 'solo',
    mine = 'host',
    pending: RTCPeerConnection | undefined;
  const peers = new Map<string, { pc: RTCPeerConnection; data?: RTCDataChannel }>();
  const dialog = document.createElement('dialog');
  dialog.className = 'room';
  dialog.innerHTML =
    '<form method="dialog"><button aria-label="Close room">Close</button></form><h2>Co-op room</h2><p>One host and up to three guests. Exchange an invitation and a reply for each guest.</p><div class="room-actions"></div><label>Room code<textarea rows="3" spellcheck="false" aria-label="Room code"></textarea></label><p role="status"></p>';
  document.body.append(dialog);
  const actions = dialog.querySelector<HTMLElement>('.room-actions')!,
    field = dialog.querySelector('textarea')!,
    status = dialog.querySelector<HTMLElement>('[role=status]')!;
  const note = (msg: string) => {
    status.textContent = msg;
  };
  function clear() {
    pending = undefined;
    const connections = [...peers.values()];
    peers.clear();
    for (const { pc, data } of connections) {
      data?.close();
      pc.close();
    }
    role = 'solo';
    mine = 'host';
    field.value = '';
    onChange();
  }
  function connect(id: string, host: boolean) {
    if (!window.RTCPeerConnection) throw new Error('This browser does not support peer rooms.');
    const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
    const entry: { pc: RTCPeerConnection; data?: RTCDataChannel } = { pc };
    peers.set(id, entry);
    function disconnect(message: string) {
      if (peers.get(id) !== entry) return;
      peers.delete(id);
      if (pending === pc) pending = undefined;
      pc.close();
      if (!host || !peers.size) {
        role = 'solo';
        mine = 'host';
      }
      onChange();
      note(message);
    }
    function attach(data: RTCDataChannel) {
      entry.data = data;
      data.onopen = () => {
        if (peers.get(id) !== entry) return;
        if (pending === pc) pending = undefined;
        note('Connected. Close this panel to play.');
        onChange();
      };
      data.onmessage = (e) => {
        const msg = parse(e.data);
        if (msg) onMessage(id, msg);
      };
      data.onclose = () => disconnect('A player disconnected.');
    }
    if (host) attach(pc.createDataChannel('quarantine'));
    else pc.ondatachannel = (e) => attach(e.channel);
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed')
        disconnect('The direct connection failed. Create a new invitation or use the Patch room.');
    };
    return pc;
  }
  async function local(pc: RTCPeerConnection, id: string, description: RTCSessionDescriptionInit) {
    await pc.setLocalDescription(description);
    if (pc.iceGatheringState !== 'complete')
      await new Promise<void>((resolve) => {
        const finish = () => {
          clearTimeout(timer);
          pc.removeEventListener('icegatheringstatechange', check);
          resolve();
        };
        const check = () => {
          if (pc.iceGatheringState === 'complete') finish();
        };
        const timer = window.setTimeout(finish, 4200);
        pc.addEventListener('icegatheringstatechange', check);
        check();
      });
    if (pending !== pc) return false;
    field.value = JSON.stringify({ room: 'wonderworks-1', id, description: pc.localDescription });
    field.select();
    return true;
  }
  function decode(type: 'offer' | 'answer') {
    const code = field.value.trim();
    if (code.length > 33000) throw Error('The room code is too long.');
    let packet: unknown;
    try {
      packet = JSON.parse(code);
    } catch {
      throw Error('Paste a complete invitation or reply in the room code field.');
    }
    if (
      !packet ||
      typeof packet !== 'object' ||
      !('room' in packet) ||
      packet.room !== 'wonderworks-1' ||
      !('id' in packet) ||
      typeof packet.id !== 'string' ||
      packet.id.length > 48 ||
      !('description' in packet)
    ) {
      throw Error('That code is not a room invitation or reply.');
    }
    const desc = packet.description;
    if (
      !desc ||
      typeof desc !== 'object' ||
      !('type' in desc) ||
      desc.type !== type ||
      !('sdp' in desc) ||
      typeof desc.sdp !== 'string' ||
      desc.sdp.length > 30000
    ) {
      throw Error('That code is not a matching ' + type + '.');
    }
    return { id: packet.id, description: { type, sdp: desc.sdp } };
  }
  const action = (text: string, fn: () => Promise<void>) => {
    const b = btn(
      text,
      async () => {
        b.disabled = true;
        try {
          await fn();
        } catch (e) {
          note(e instanceof Error ? e.message : 'Could not connect the room.');
        } finally {
          b.disabled = false;
        }
      },
      actions,
    );
    return b;
  };
  action('Create invite', async () => {
    if (role === 'guest' || pending) throw Error('Finish the current invitation or leave this room first.');
    if (peers.size >= 3) throw Error('This room already has three guest slots.');
    const id = crypto.randomUUID().slice(0, 12);
    const pc = connect(id, true);
    role = 'host';
    pending = pc;
    try {
      if (!(await local(pc, id, await pc.createOffer()))) return;
      note('Send this invitation to one guest, then paste their reply and choose Accept reply.');
      onChange();
    } catch (e) {
      if (pending !== pc) return;
      pc.close();
      peers.delete(id);
      pending = undefined;
      if (!peers.size) role = 'solo';
      throw e;
    }
  });
  action('Join invite', async () => {
    if (role !== 'solo') throw Error('Leave your current room before joining another.');
    const offer = decode('offer'),
      pc = connect('host', false);
    role = 'guest';
    mine = offer.id;
    pending = pc;
    try {
      await pc.setRemoteDescription(offer.description);
      if (!(await local(pc, mine, await pc.createAnswer()))) return;
      note('Send this reply back to the host.');
      onChange();
    } catch (e) {
      if (pending !== pc) return;
      clear();
      throw e;
    }
  });
  action('Accept reply', async () => {
    const answer = decode('answer'),
      p = peers.get(answer.id);
    if (!p || role !== 'host' || p.pc !== pending)
      throw Error('This reply does not belong to the current invitation.');
    await p.pc.setRemoteDescription(answer.description);
    note('Connecting to guest…');
  });
  action('Copy code', async () => {
    await navigator.clipboard.writeText(field.value);
    note('Code copied.');
  });
  btn(
    'Leave room',
    () => {
      clear();
      note('Room closed.');
    },
    actions,
  );
  return {
    get role() {
      return role;
    },
    get id() {
      return mine;
    },
    get ids() {
      return [...peers].filter(([, p]) => p.data?.readyState === 'open').map(([id]) => id);
    },
    show() {
      dialog.showModal();
    },
    send(msg: Wire) {
      const raw = JSON.stringify(msg);
      for (const p of peers.values())
        if (p.data?.readyState === 'open' && p.data.bufferedAmount < 100000) p.data.send(raw);
    },
  };
}
