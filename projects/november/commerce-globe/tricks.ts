// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// What a trick is and when it counts: how far the board has turned, whether the
// feet have it again before the ground does, and what the landing is worth.
// Nothing here draws, and nothing here knows the park.
const half = Math.PI,
  full = 2 * Math.PI;
const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));
const smooth = (v: number) => {
  const t = clamp(v, 0, 1);
  return t * t * (3 - 2 * t);
};

export interface Flip {
  name: string;
  /** Radians about the long axis. Positive lifts the edge under the toes. */
  flip: number;
  /** Radians about the vertical. Positive sweeps the tail behind the heels. */
  shove: number;
  /** Seconds from the flick to the catch when nothing presses. */
  time: number;
  points: number;
}
export const flips = {
  kickflip: { name: 'Kickflip', flip: full, shove: 0, time: 0.44, points: 100 },
  shove: { name: 'Pop Shove-it', flip: 0, shove: half, time: 0.4, points: 80 },
  heelflip: { name: 'Heelflip', flip: -full, shove: 0, time: 0.44, points: 100 },
  tre: { name: '360 Flip', flip: full, shove: full, time: 0.66, points: 250 },
  varial: { name: 'Varial Heelflip', flip: -full, shove: -half, time: 0.62, points: 180 },
  hardflip: { name: 'Hardflip', flip: full, shove: -half, time: 0.62, points: 200 },
} satisfies Record<string, Flip>;
export type FlipKind = keyof typeof flips;

export const grabs = {
  indy: { name: 'Indy', points: 80 },
  mute: { name: 'Mute', points: 90 },
  melon: { name: 'Melon', points: 90 },
  nose: { name: 'Nosegrab', points: 100 },
  tail: { name: 'Tailgrab', points: 100 },
};
export type GrabKind = keyof typeof grabs;

export const grinds = {
  fifty: { name: '50-50', points: 100 },
  boardslide: { name: 'Boardslide', points: 140 },
  nosegrind: { name: 'Nosegrind', points: 150 },
  fiveO: { name: '5-0 Grind', points: 150 },
};
export type GrindKind = keyof typeof grinds;

/** One bit for each flip key, so that keys pressed together make one number. */
export const keys = { kick: 1, shove: 2, heel: 4 } as const;
const chords: readonly (FlipKind | undefined)[] = [
  undefined,
  'kickflip',
  'shove',
  'tre',
  'heelflip',
  'hardflip',
  'varial',
];

/** How long two keys may be apart and still make one trick. */
export const chordWindow = 0.07;
/** How long a key is remembered when the board cannot turn yet. */
const memory = 0.3;
/** The tail has to leave the ground before the front foot can flick. */
const popTime = 0.07;
const fastestSpin = 11.5;
// A small speed adjustment is possible, but the feet need time to settle after the catch.
const hurry = 1.04;
const minimumCatch = 0.055, cleanCatch = 0.095;
/** Seconds of air a flip needs from the press, with both keys down and the feet back on in time. */
export const airFor = (kind: FlipKind) => flips[kind].time / hurry + chordWindow + cleanCatch;
export const bailDuration = 1.6;
/** How far up and down tip the board in the air, in radians, and how much of that the whole rider leans. */
export const dip = 0.85,
  leaning = 0.42;
const graceTime = 2.2;

export interface Hands {
  steer: number;
  push: boolean;
  brake: boolean;
  /** Reach for the board while airborne. */
  grab?: boolean;
  /** Ride on the rear wheels. */
  manual?: boolean;
}

export interface Award {
  miss?: 'sequence' | 'height' | 'late' | 'balance';
  challenge?: boolean;
  id: number;
  name: string;
  points: number;
  combo: number;
  /** How the landing went. */
  mark: 'clean' | 'sketchy' | 'bail';
}

export const still = () => ({
  /** 1 with the right foot ahead, -1 while riding switch. */
  lead: 1,
  chord: 0,
  chordAge: 0,
  crossedKeys: false,
  flickAt: 0,
  secured: cleanCatch,

  trick: '' as FlipKind | '',
  /** 0 at the flick, 1 at the catch. */
  phase: 0,
  flip: 0,
  shove: 0,
  shoveFrom: 0,

  /** Yaw of the rider and the board together, away from the line of travel. */
  spin: 0,
  /** Where that yaw comes to rest. A multiple of half a turn, except on a slide. */
  aim: 0,
  twirl: 0,
  spinFrom: 0,
  /** Seconds the steering has been held in the air, signed by direction. */
  hold: 0,

  /** How far the nose is held up in the air, in radians. Below 0 it points down. */
  nose: 0,
  /** Seconds that up or down has been held. Positive lifts the nose. */
  lever: 0,
  /** The way of a key that was already down at the pop, to push or to brake. */
  stale: 0,

  grab: '' as GrabKind | '',
  /** 0 with the hands free, 1 with a hand on the board. */
  reach: 0,
  held: 0,

  grind: '' as GrindKind | '',
  manual: false,
  /** Balance of a manual: 1 drags the tail, -1 drops the nose. */
  tilt: 0,
  sway: 0,
  /** Seconds on this rail or in this manual. */
  ridden: 0,

  bail: 0,
  wobble: 0,
  /** Seconds until the wheels meet something. */
  eta: 0,

  /** What this flight holds so far. */
  done: [] as readonly string[],
  worth: 0,

  score: 0,
  combo: 0,
  grace: 0,
  recent: [] as readonly string[],
  award: undefined as Award | undefined,
  pops: 0,
  catches: 0,
  landedFlips: 0,
  lastTricks: [] as readonly string[],
});
export type Tricks = ReturnType<typeof still>;

const nearest = (angle: number) => Math.round(angle / half) * half;
const eased = (p: number) => 0.7 * p + 0.3 * smooth(p);

/** Take one flip key. Keys that arrive together are read as one trick. */
export function press(b: Tricks, key: number) {
  if (b.bail > 0) return;
  // Once the board is turning, another flick must wait until the feet catch it.
  if (b.trick || b.reach > 0.2) {
    b.crossedKeys = true;
    return;
  }
  if (!b.chord) b.chordAge = 0;
  b.chord |= key;
  if (!chords[b.chord]) b.crossedKeys = true;
}

function award(b: Tricks, name: string, worth: number, mark: Award['mark'], links = true) {
  if (links) b.combo = b.grace > 0 ? b.combo + 1 : 1;
  const stale = b.grace > 0 && b.recent.includes(name) ? 0.5 : 1;
  const points =
    10 * Math.round((worth * stale * (links ? Math.min(b.combo, 8) : 1) * (mark === 'sketchy' ? 0.5 : 1)) / 10);
  if (links) {
    b.recent = b.grace > 0 ? [...b.recent, name] : [name];
    b.grace = graceTime;
  }
  b.score += points;
  b.award = { id: (b.award?.id ?? 0) + 1, name, points, combo: links ? b.combo : 0, mark };
}

/** Timers that run on the ground and in the air alike. */
export function settle(b: Tricks, grounded: boolean, step: number) {
  if (b.chord) {
    b.chordAge += step;
    if (grounded && b.chordAge > memory) {
      b.chord = 0;
      b.crossedKeys = false;
    }
  }
  b.wobble = Math.max(0, b.wobble - step * 1.5);
  b.bail = Math.max(0, b.bail - step);
  if (grounded && !b.grind && !b.manual) {
    b.grace = Math.max(0, b.grace - step);
    if (!b.grace) b.combo = 0;
  }
  if (grounded) {
    // The hips finish a landing that was a little short.
    b.spin += (b.aim - b.spin) * (1 - Math.exp(-13 * step));
    b.twirl = 0;
  }
}

/** The wheels have left the ground, with a pop or over a crest. */
export function leave(b: Tricks, popped: boolean) {
  if (b.grind) stepOff(b);
  if (b.manual) endManual(b, true);
  b.spinFrom = b.aim;
  b.hold = 0;
  b.stale = Math.abs(b.lever) > 0.15 ? Math.sign(b.lever) : 0;
  b.done = [];
  b.worth = 0;
  if (popped) b.pops++;
}

function flickAndCatch(b: Tricks, air: number, step: number) {
  b.secured = Math.min(cleanCatch, b.secured + step);
  if (!b.trick) {
    const kind = chords[b.chord];
    if (!kind || b.chordAge < chordWindow || air < popTime || b.reach > 0.2) return;
    b.flickAt = air;
    b.trick = kind;
    b.phase = 0;
    b.shoveFrom = b.shove;
    b.chord = 0;
  }
  const { flip, shove, time, name, points } = flips[b.trick];
  // A skater feels how much air is left and flicks harder or softer for it.
  const needed = (1 - b.phase) / Math.max(0.01, b.eta - 0.13);
  b.phase = Math.min(1, b.phase + (clamp(needed * time, 0.8, hurry) / time) * step);
  const share = eased(b.phase);
  b.flip = flip * share;
  b.shove = b.shoveFrom + shove * b.lead * share;
  if (b.phase < 1) return;
  b.trick = '';
  b.secured = 0;
  b.phase = b.flip = 0;
  b.done = [...b.done, name];
  b.worth += points;
  b.catches++;
}

function rotate(b: Tricks, steer: number, grabbing: boolean, air: number, step: number) {
  const way = Math.abs(steer) > 0.35 && !grabbing ? Math.sign(steer) : 0;
  b.hold = way ? (Math.sign(b.hold) === way ? b.hold : 0) + way * step : 0;
  const rest = b.aim - b.spin;
  const time = Math.max(0.05, b.eta - 0.07);
  const held = Math.abs(b.hold);
  if (held > 0.12 && air > 0.1) {
    // Another half turn only starts when there is air for it.
    const next = Math.abs(rest) < 0.02 ? held : Math.sign(rest) === way && Math.abs(rest) < 0.62 * half ? held - 0.2 : 0;
    if (next > 0.12 && (Math.abs(rest) + half) / time < fastestSpin) b.aim += way * half;
  }
  const left = b.aim - b.spin;
  if (Math.abs(left) < 1e-4) {
    b.twirl = 0;
    return;
  }
  // Turn hard while the direction is held, and just in time after that.
  const rate = Math.min(
    clamp((Math.abs(left) / time) * 1.12, way ? 8 : 3.4, fastestSpin),
    0.6 + Math.abs(left) * 11,
  );
  b.twirl += (Math.sign(left) * rate - b.twirl) * (1 - Math.exp(-18 * step));
  const move = b.twirl * step;
  b.spin = Math.abs(move) >= Math.abs(left) && Math.sign(move) === Math.sign(left) ? b.aim : b.spin + move;
}

/**
 * Up and down tip the board in the air. Most jumps are made with a hand still on
 * the key that pushes, so such a key does nothing until it is pressed again.
 */
export function tip(b: Tricks, input: Hands, grounded: boolean, step: number) {
  const way = Number(input.brake) - Number(input.push);
  b.lever = Math.sign(b.lever) === way ? b.lever + way * step : way * step;
  if (way !== b.stale) b.stale = 0;
  // The feet level the board in time for the ground, however long the key is held.
  const free = !grounded && !b.bail && !b.grab && !b.stale;
  const aim = free ? way * dip * smooth((b.eta - 0.1) / 0.3) : 0;
  b.nose += (aim - b.nose) * (1 - Math.exp(-(grounded ? 22 : 11) * step));
}

/** Grab the edge on the side that is being steered to, or the end that is pressed. */
function chooseGrab(b: Tricks, input: Hands): GrabKind {
  if (Math.abs(input.steer) > 0.35) return Math.sign(input.steer) === b.lead ? 'mute' : 'melon';
  return input.push ? 'nose' : input.brake ? 'tail' : 'indy';
}
export const gripTime = 0.12;
function hold(b: Tricks, input: Hands, air: number, step: number) {
  // A committed grip needs a moment before the hand can release the board.
  const gripping = b.reach === 1 && b.held < gripTime;
  const wants = !!input.grab && !b.trick && !b.chord && air > 0.1 && (b.eta > 0.17 || gripping);
  if (wants && !b.grab) {
    b.grab = chooseGrab(b, input);
    b.held = 0;
  }
  b.reach = clamp(b.reach + (wants ? step / 0.17 : -step / 0.13), 0, 1);
  if (b.reach === 1) b.held += step;
  if (b.reach || !b.grab) return;
  dropGrab(b);
}
function dropGrab(b: Tricks) {
  if (b.grab && b.held >= gripTime) {
    b.done = [...b.done, grabs[b.grab].name];
    b.worth += grabs[b.grab].points + 160 * b.held;
  }
  b.grab = '';
}

/** One step in the air. */
export function fly(b: Tricks, input: Hands, air: number, step: number) {
  if (b.bail > 0) return;
  flickAndCatch(b, air, step);
  hold(b, input, air, step);
  rotate(b, input.steer, !!b.grab, air, step);
}

/** Rail contact cannot finish an incomplete flip for the player. */
function missedTrick(b: Tricks): Award['miss'] {
  if (b.crossedKeys) return 'sequence';
  if (b.chord || b.reach > 0.25) return 'late';
  if (b.trick || b.secured < minimumCatch) return b.flickAt < 0.3 ? 'height' : 'late';
}
export const ready = (b: Tricks) => !b.bail && !missedTrick(b);

const flipNames = new Set<string>(Object.values(flips).map(flip => flip.name));
/** Name and count what the flight held. */
function finish(b: Tricks, popped: boolean, mark: Award['mark']) {
  b.secured = cleanCatch;
  dropGrab(b);
  b.reach = 0;
  const turns = Math.round((b.aim - b.spinFrom) / half);
  // A caught flip is banked only on a successful landing, including a rail entry.
  b.lastTricks = b.done;
  for (const name of b.done) if (flipNames.has(name)) b.landedFlips++;
  const parts = [...b.done];
  let worth = b.worth;
  if (turns) {
    // Backside turns the rider's back to the way ahead first.
    parts.unshift(`${Math.sign(turns) === b.lead ? 'BS' : 'FS'} ${Math.abs(turns) * 180}`);
    worth += [0, 100, 250, 450][Math.min(3, Math.abs(turns))]!;
  }
  b.done = [];
  b.worth = 0;
  if (parts.length)
    award(b, (b.lead < 0 ? 'Switch ' : '') + parts.join(' '), worth * (b.lead < 0 ? 1.2 : 1) + 50 * (parts.length - 1), mark);
  else if (popped) award(b, 'Ollie', 20, mark, false);
}

/** The wheels are on the ground again. */
export function land(b: Tricks, popped: boolean): Award['mark'] {
  const rest = nearest(b.spin),
    off = Math.abs(b.spin - rest);
  const miss = missedTrick(b) ?? (off > 0.88 ? 'balance' : undefined);
  const mark = miss ? 'bail' : b.secured < cleanCatch || off > 0.42 ? 'sketchy' : 'clean';
  b.aim = rest;
  if (miss) fall(b, miss);
  else {
    finish(b, popped, mark);
    if (mark === 'sketchy') b.wobble = 1;
  }
  square(b);
  return mark;
}
/** Keep the angles small, and remember which foot leads now. */
function square(b: Tricks) {
  const laps = full * Math.round(b.aim / full);
  b.aim -= laps;
  b.spin -= laps;
  b.shove -= full * Math.floor(nearest(b.shove) / full);
  b.lead = Math.cos(b.aim) > 0 ? 1 : -1;
}
export function fall(b: Tricks, miss: Award['miss'] = 'balance') {
  b.trick = b.grab = b.grind = '';
  b.crossedKeys = false;
  b.secured = cleanCatch;
  b.manual = false;
  b.phase = b.flip = b.reach = b.chord = b.combo = b.grace = b.worth = 0;
  b.shove = nearest(b.shove);
  b.done = [];
  b.bail = bailDuration;
  b.award = { id: (b.award?.id ?? 0) + 1, name: 'Bail', points: 0, combo: 0, mark: 'bail', miss };
}

/** `across` is the angle between the line of travel and the rail. */
export function stepOn(b: Tricks, input: Hands, across: number, slideAim?: number) {
  const base = slideAim === undefined ? nearest(b.spin) : b.aim;
  const sideways = Math.abs(b.spin - base) > 0.62;
  // A rolling entry has no airborne trick to bank a second time.
  if (slideAim === undefined) finish(b, false, 'clean');
  const way = Math.abs(input.steer) > 0.35 ? Math.sign(input.steer) : 0;
  b.ridden = 0;
  b.spinFrom = b.aim = base;
  if (slideAim !== undefined || sideways || way || across > 0.55) {
    b.grind = 'boardslide';
    // Without a key the chest opens towards the end of the rail.
    b.aim = slideAim ?? base + (half / 2) * (way || (sideways ? Math.sign(b.spin - base) : -b.lead));
  } else b.grind = input.push ? 'nosegrind' : input.brake ? 'fiveO' : 'fifty';
}
function stepOff(b: Tricks) {
  if (!b.grind) return;
  const { name, points } = grinds[b.grind];
  award(b, (b.lead < 0 ? 'Switch ' : '') + name, points + 160 * b.ridden, 'clean');
  // Come off a slide with the wheels forward again.
  if (b.grind === 'boardslide') b.aim = b.spinFrom;
  b.grind = '';
}

/** One step with the wheels, the trucks or the deck on something. */
export function ride(b: Tricks, input: Hands, level: boolean, step: number) {
  if (b.grind || b.manual) b.ridden += step;
  if (b.grind || b.bail > 0) return;
  if (!input.manual || !level) {
    endManual(b, true);
    return;
  }
  if (!b.manual) {
    b.manual = true;
    b.ridden = 0;
    b.tilt = 0.06;
    b.sway = 0.1;
  }
  // An upright pole tips faster the further it leans. The arrows push back.
  const push = Number(input.brake) - Number(input.push);
  b.sway += (b.tilt * 2.6 + 0.5 * Math.sin(b.ridden * 2.1) + push * 5.2 - b.sway * 0.9) * step;
  b.tilt += b.sway * step;
  if (Math.abs(b.tilt) < 1) return;
  if (b.tilt > 0) b.wobble = 1;
  endManual(b, b.tilt < 0);
}
/** A manual that ends with the tail on the ground is worth nothing. */
function endManual(b: Tricks, clean: boolean) {
  if (!b.manual) return;
  b.manual = false;
  if (clean && b.ridden > 0.35)
    award(b, (b.lead < 0 ? 'Switch ' : '') + 'Manual', 60 + 120 * b.ridden, 'clean');
  b.tilt = b.sway = 0;
}

/** The trick that is happening now, for the display. */
export const doing = (b: Tricks) =>
  b.grind ? grinds[b.grind].name : b.manual && b.ridden > 0.2 ? 'Manual' : b.reach > 0.9 && b.grab ? grabs[b.grab].name : '';
