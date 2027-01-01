// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// A walk in heels, solved from the floor up: shoe, ankle, hips, knee, then everything above.
// The whole walk is worked out once, so that any moment can be shown again exactly.
import {Matrix4, Quaternion, Vector3} from 'three';
import {makePlan, out, stand, type Place, type Plan, type PlanOptions, type Side} from './plan.ts';
import {build, rest} from './rest.ts';
import {shoe} from './shoe.ts';
import {balance, beneath, blur, clamp, delay, follow, keyed, mix, quintic, ramp, smooth, type Curve} from './signal.ts';

export const RATE = 240;
/** One beat of the music, at 126 beats a minute. She takes a step on every beat. */
export const BEAT = 60 / 126;
const rad = Math.PI / 180;

export const JOINTS = ['pelvis', 'waist', 'chest', 'neck', 'head',
  'upperArmL', 'forearmL', 'handL', 'thighL', 'shinL', 'footL',
  'upperArmR', 'forearmR', 'handR', 'thighR', 'shinR', 'footR'] as const;
export type Joint = typeof JOINTS[number];
const at = Object.fromEntries(JOINTS.map((name, i) => [name, i])) as Record<Joint, number>;
/** Scalars kept beside the joints. `load` is the share of the weight on the right foot. */
const EXTRAS = ['toeL', 'toeR', 'curlL', 'curlR', 'thumbL', 'thumbR', 'cupL', 'cupR', 'load', 'supportX', 'supportZ', 'followX', 'followZ', 'turned'] as const;
export type Extra = typeof EXTRAS[number];

export interface Style {
  plan: PlanOptions;
  /** Degrees between sole and floor at the first touch, and when the toe leaves. */
  strike: number; push: number;
  /** Seconds from the heel touching to the whole sole being down, and from the heel leaving to the other foot's landing. */
  roll: number; rise: number;
  /** Share of the push that the foot behind has done when the other one lands. */
  ready: number;
  /** How far the heel still rises once the toe has left, as a share of the push. The foot must not halt as it leaves the floor. */
  after: number;
  /** Degrees by which the toes themselves tip up at the very end, so that she leaves the floor over the tip of the shoe. */
  tip: number;
  lift: number; around: number;
  /** Degrees by which the knees point in towards each other. Pointing out, the two legs make an O. */
  knees: number;
  /** 0 lifts the foot most in the middle of its way, so the knee goes first. More lifts it sooner. */
  soon: number;
  /** How hard the foot still brakes as it lands, in m/s². With little of it the leg is straight too early and has bent again by the time it lands. */
  arrive: number;
  /** 1 follows the inverted pendulum, 0 moves the body at an even pace. */
  pendulum: number;
  /** Metres by which the hips lead while she walks. Without it the weight stays on the foot behind. */
  ahead: number;
  /** How straight a leg may become, as a share of its length. */
  extension: number;
  /** The same for a leg in the air. On a runway it comes down all but straight, which is what makes the step long. */
  swing: number;
  /** 1 throws the shin forward so that the leg is straight well before its heel comes down, 0 lets it swing. */
  kick: number;
  /** The same as the toe leaves. The knee has given way by then, or the leg behind would trail like a stick. */
  leave: number;
  /** Share of that which has happened by the time the other foot lands. */
  yield: number;
  /** How hard a leg catches the hips and sends them up again, in m/s² of a slow walk. Low values keep the knees bent through the whole landing. */
  catch: number;
  /** 0 lets the hips flow from side to side like a wave, 1 makes them answer each landing with a beat: there at once, a touch too far, then held. */
  beat: number;
  /** How long the body takes to answer, against a slow walk. A quick step needs quicker muscles. */
  pace: number;
  /** Share of the weight on the right foot when she has stopped. */
  settle: number;
  sway: number; hipYaw: number; hipDrop: number; chestYaw: number; chestDrop: number; lean: number;
  /** Degrees. `beside` is the room the arm makes as it passes the hip, and `yield` what it adds when the hip comes out towards it. `plumb` brings the forearm back under the elbow. */
  arm: {forward: number; back: number; bias: number; away: number; beside: number; yield: number; elbow: number; bend: number; plumb: number;
    /** The forearm hangs from the elbow like a weight on a spring: how fast it would swing alone and how soon it stops, the angle at which a stretched elbow throws it back, and how far a landing shakes it open. */
    loose: {hz: number; damping: number; stop: number; sink: number}};
  /** Bearing. Degrees by which the chin points down and the neck leans, share of the shoulders' tilt the head keeps, metres the shoulders are drawn back and down. */
  poise: {chin: number; neck: number; tip: number; back: number; down: number};
  /** How far the fingers are closed: 1 is a hand at rest. */
  curl: number;
  give: Give;
  /** Seconds by which the ribs and the head are ahead of the hips when she turns round. */
  lead: {chest: number; head: number};
  /** How she leans into a corner: metres by which the hips go to its inside, and degrees by which the ribs tip that way. */
  bank: {in: number; tip: number};
  /** How she stands when the walk is over, one pose after the other. */
  poses: readonly Pose[];
}
type Triple = readonly [number, number, number];
/** Where one hand goes. Metres; places and directions are those of the modelled body, for its left side. */
export interface Reach {
  /** What carries the place: it moves half with the first part and half with the second. */
  on: readonly ['pelvis' | 'waist', 'waist' | 'chest'];
  /** Where the wrist rests, where the fingers point, what the palm lies against and where the elbow goes. */
  wrist: Triple; fingers: Triple; palm: Triple; elbow: Triple;
  /** The hand goes from the easy shape into the cupped one. How far it closes there: 1 is round a ball, and a thumb at 0 stands away from the palm. */
  curl: number; thumb: number;
}
/** One way to stand at the end of the runway. Degrees and metres. What has a side is positive towards her left. */
export interface Pose {
  /** Beats after the last landing at which her hips set out and at which they are there. The hands are quicker, the head comes last. */
  from: number; to: number;
  /** Share of the weight on the right foot, if it changes. */
  right?: number;
  /** How much further the hips go to that side, and how much higher the left one stands. */
  hip: number; drop: number;
  /** Which shoulder sinks, and which way the hips and the chest turn. */
  tilt: number; round: number; turn: number;
  /** How far each knee falls in towards the other one. */
  knee: readonly [number, number];
  /** The head turns, tips and lifts its chin. It comes a beat after the hips, or in the beats that `when` names. */
  head: {turn: number; tip: number; chin: number; when?: readonly [number, number]};
  /** What the hands do. Without a place an arm hangs. */
  arms: readonly [Reach | null, Reach | null];
}
/** How much everything above the hips gives way to the steps. At nothing the upper body is carried along like luggage. */
export interface Give {
  /** Degrees by which the chest nods when a step takes the weight. The head answers a little later. */
  nod: number;
  /** Degrees by which the eyes wander from straight ahead. */
  look: number;
  /** Metres by which the shoulder joint goes forward and back with its arm. */
  shoulder: number;
  /** Degrees by which the forearm turns the palm backwards as it swings forward. */
  twist: number;
  /** Degrees by which the wrist and share by which the fingers give way when the arm turns back. */
  wrist: number; fingers: number;
  /** Metres by which a breath lifts the shoulders. */
  breath: number;
  /** How far the arms hang back for each radian a second that she turns by, as a share of a whole swing. */
  trail: number;
  /** Share by which one swing of the arms differs from the next. */
  uneven: number;
}

/** Seconds from one landing to the next. Models on a runway take about 0.5, a slow walk 0.95. */
const step = BEAT;
/** Beats on which a foot lands, from the first to the last. */
const beats = (first: number, last: number): number[] => Array.from({length: last - first + 1}, (_, i) => BEAT * (first + i));
/** On the hip, just below the belt: the elbow is open and lies a little behind her, so that the hand goes on where the forearm points. */
const onHip: Reach = {on: ['pelvis', 'waist'], wrist: [.1955, .912, -.022], fingers: [-.182, -.642, .744], palm: [-.982, .098, -.155], elbow: [.6, 0, -.8], curl: .395, thumb: .095};
/** The right hand, laid on in the same way: her hips are turned another way then, and it goes a little higher. */
const onHipToo: Reach = {...onHip, wrist: [.1962, .9148, -.022], fingers: [-.17, -.618, .767], palm: [-.984, .066, -.165], curl: .4, thumb: .09};
/** Hanging arms, level shoulders: what is between the poses. */
const plain = {hip: 0, drop: 0, tilt: 0, round: 0, turn: 0, knee: [0, 0], head: {turn: 0, tip: 0, chin: 0}, arms: [null, null]} as const;
/**
 * Each pose stays for about a bar: a hand on the hip that carries her, then the weight on the leg in front and the other hand on the other hip, then both
 * hands on the hips. No hand goes higher than the belt. She turns round by way of the guests with one hand still on her hip: arms that fly out make a dance of it.
 * Her head stops half way and stays with the guests, so that she looks at them over her shoulder as she walks off. On the other side there is only a wall.
 */
const poses: readonly Pose[] = [
  {from: -.2, to: 1.6, right: .06, hip: .03, drop: 3, tilt: -1.2, round: 0, turn: -8, knee: [0, 16], head: {turn: -9, tip: 2.5, chin: 2.5}, arms: [onHip, null]},
  {from: 4, to: 5.8, right: .74, hip: -.022, drop: -3, tilt: 4, round: 11, turn: 25, knee: [20, 0], head: {turn: 5, tip: -4, chin: 3}, arms: [null, onHipToo]},
  {from: 8.4, to: 10, right: .46, hip: 0, drop: 0, tilt: 0, round: 0, turn: -2, knee: [3, 6], head: {turn: 0, tip: 0, chin: 1}, arms: [onHip, onHipToo]},
  {from: 13.1, to: 14.9, ...plain, arms: [null, onHipToo]},
  {from: 17, to: 18.6, ...plain, head: {turn: 74, tip: -3, chin: 2, when: [14.2, 17.6]}},
  {from: 20, to: 21.6, ...plain, head: {...plain.head, when: [19, 20.8]}},
];
/**
 * She sets out backstage, comes round the corner and through the gate, stops at the end of the runway on beat 32, turns on beat 47 and walks out of the turn on beat 50, and is
 * through the gate again when the round ends on beat 70. Backstage is seen only once: the next round begins on beat 10, just inside the gate. That leaves
 * fifteen bars, so the song goes on without a jump.
 */
const show = {out: [2, 32], step: 47, front: [47.1, 48.9], behind: [46.9, 49.3], hips: [46.2, 49.5], back: [50, 72], end: 70, again: 10, start: -12.45, corner: {at: -5.5, long: 2.5}} as const;
const pair = ([a, b]: readonly [number, number]): readonly [number, number] => [a * BEAT, b * BEAT];
const route: Pick<PlanOptions, 'landings' | 'duration' | 'again' | 'start' | 'corner' | 'back'> = {
  landings: beats(...show.out), duration: show.end * BEAT, again: show.again * BEAT, start: show.start, corner: show.corner,
  back: {step: show.step * BEAT, ahead: .27, points: 40 * rad, front: pair(show.front), behind: pair(show.behind), hips: pair(show.hips), landings: beats(...show.back)},
};
/** The whole show, or a study of two steps, short enough for the tests to work out twice. */
export type Length = 'two' | 'full';
/** Two steps leave time for one pose. */
const held = (walk: Length): readonly Pose[] => walk === 'two' ? poses.slice(0, 1) : poses;
export const tuned = (walk: Length): Style => ({
  plan: {
    ...(walk === 'two' ? {landings: beats(2, 4), duration: 12 * BEAT} : route), length: .79, overlap: .05, stand: held(walk).slice(1).flatMap(({from, to, right}) => right === undefined ? [] : [{from: from * BEAT, to: to * BEAT, right}]), line: .004, turnout: 3 * rad, first: 1,
    finish: {ahead: .19, apart: .05, turnout: 20 * rad},
  },
  strike: 12, push: 49, roll: .075, rise: .13, ready: .48, after: 1.38, tip: 17, lift: .09, around: .044, knees: 4, soon: .37, arrive: 30, kick: .87,
  pendulum: .2, ahead: .024, extension: .9992, swing: .9995, leave: .977, yield: .1, catch: 8, beat: .7, pace: step / .957, settle: .06,
  sway: .026, hipYaw: 12.3, hipDrop: 9, chestYaw: 8, chestDrop: 1.8, lean: .6,
  arm: {forward: 22, back: 19, bias: 0, away: 14, beside: 2, yield: 2, elbow: 9, bend: 21, plumb: 5, loose: {hz: 1.6, damping: .25, stop: 5, sink: 1}},
  poise: {chin: 1, neck: 1, tip: .15, back: .006, down: .006},
  curl: 1, give: {nod: .9, look: .7, shoulder: .012, twist: 20, wrist: 18, fingers: .35, breath: .0035, trail: .16, uneven: .06}, lead: {chest: .06, head: .13}, bank: {in: .05, tip: 3},
  poses: held(walk),
});

const X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);
const turn = (axis: Vector3, angle: number): Quaternion => new Quaternion().setFromAxisAngle(axis, angle);
/** Turn left, then nod down, then tip the head of the part towards −x. Radians. */
const pose = (yaw: number, pitch: number, roll: number): Quaternion => turn(Y, yaw).multiply(turn(X, pitch)).multiply(turn(Z, roll));

/** `longest` is how far the leg above may reach now, as a share of its length. `kick` straightens it in the air: at first downwards, then `ahead`. */
export interface FootPose {ankle: Vector3; pitch: number; yaw: number; toe: number; down: boolean; longest: number; kick: number; ahead: number}

/** Degrees by which the heels are off the floor while she turns on the balls of her feet. */
const TURN = 11;
/** The foot that steps into the turn lands on its ball, so its heel never touches the floor there. */
const pivots = (plant: Plan['plants'][0][number]): boolean => !!plant.spin && plant.spin.from - plant.from < .3;
/** One foot over the whole walk. `pitch` is positive while the toe is up. */
function footMotion(plan: Plan, side: Side, style: Style, inRoom: boolean): (t: number) => FootPose {
  const plants = (inRoom ? plan.plants : plan.flat)[side], {bend} = plan;
  const pitchKeys: [number, number][] = [[-1, 0]], longKeys: [number, number][] = [[-1, style.extension]], toeLength = shoe.toe - shoe.ball;
  /** How far the toes are tipped off the floor while the heel is raised by `up`. Radians. The rest of the angle is the bend at the ball. */
  const tipped = (up: number): number => style.tip * rad * clamp((up / rad / style.push - .5) / .5, 0, 1.2) ** 2;
  for (let i = 1; i < plants.length; i++) {
    const {to: off, spin} = plants[i - 1]!, on = plants[i]!.from, air = on - off, ball = pivots(plants[i]!);
    const push = style.push * clamp(plants[i]!.reach * 1.25, .55, 1), strike = style.strike * clamp(plants[i]!.reach, .4, 1);
    const {overlap} = style.plan, rising = off - overlap - style.rise;
    if (spin) { // She turns on the balls of her feet. The heel comes down again if there is time for it.
      if (!pivots(plants[i - 1]!)) pitchKeys.push([spin.from - .16, 0], [spin.from + .14, -TURN]);
      if (spin.to + .3 < rising) pitchKeys.push([spin.to - .12, -TURN], [spin.to + .18, 0]);
    }
    // Out of the turn she goes on from the ball at once.
    pitchKeys.push([rising, spin && spin.to + .3 >= rising ? -TURN : 0]);
    pitchKeys.push([off - overlap, -style.ready * push], [off, -push], [off + air * .16, -style.after * push],
      ...(ball ? [[on - air * .3, -TURN * 1.1], [on, -TURN]] : [[on - air * .3, -.12 * push], [on - air * .09, strike * 1.12], [on, strike], [on + style.roll, 0]]) as [number, number][]);
    // The knee behind starts to give before the other foot lands, so that it folds and does not snap.
    longKeys.push([off - overlap - style.rise * .6, style.extension], [off - overlap, mix(style.extension, style.leave, style.yield)], [off, style.leave], [off + air * .5, style.swing], [on, style.swing], [on + style.roll, style.extension]);
  }
  const pitchAt = keyed(pitchKeys), longAt = keyed(longKeys);

  function planted(plant: Plant, t: number): {ankle: Vector3; pitch: number; yaw: number; toe: number} {
    const pitch = pitchAt(t) * rad, pivot = pitch >= 0 ? shoe.heelBack : shoe.ball;
    const ankle = new Vector3(0, shoe.ankle, -pivot).applyAxisAngle(X, -pitch);
    ankle.z += pivot;
    const tip = tipped(Math.max(0, -pitch));
    if (tip > 0) { // Once the tip is on the floor the foot turns about it and lifts the ball too. The sole is round there, so this sets in gently.
      const soft = .008, up = toeLength * Math.sin(tip) - shoe.spring * Math.cos(tip);
      ankle.y += up < -soft ? 0 : up > soft ? up : (up + soft) ** 2 / (4 * soft);
      ankle.z += toeLength * (1 - Math.cos(tip));
    }
    const {x, z, yaw} = stand(plant, t, shoe.ball);
    return {ankle: ankle.applyAxisAngle(Y, yaw).add(new Vector3(x, 0, z)), pitch, yaw, toe: Math.max(0, -pitch) - tip};
  }
  type Plant = Plan['plants'][0][number];

  const swings = plants.slice(1).map((next, i) => {
    const last = plants[i]!, off = last.to, on = next.from, span = on - off, h = 1e-3;
    const between = (last: Plant, next: Plant): ((t: number) => number)[] => {
      const a = planted(last, off).ankle, b = planted(next, on).ankle;
      const va = planted(last, off).ankle.sub(planted(last, off - h).ankle).divideScalar(h);
      const vb = planted(next, on + h).ankle.sub(planted(next, on).ankle).divideScalar(h);
      const brake = new Vector3(Math.sin(next.yaw), 0, Math.cos(next.yaw)).multiplyScalar(-style.arrive * clamp(next.reach, 0, 1)); return (['x', 'y', 'z'] as const).map(k => quintic(a[k], va[k], b[k], vb[k], span, brake[k]));
    };
    return {off, on, next, path: between(last, next), flat: inRoom && bend ? between(plan.flat[side][i]!, plan.flat[side][i + 1]!) : undefined, back: next.from > (plan.turn?.step ?? Infinity), from: planted(last, off).yaw, high: style.lift, wide: style.around * clamp(next.reach, .5, 1) + .054 * (bend?.near((plan.flat[side][i]!.z + plan.flat[side][i + 1]!.z) / 2) ?? 0), toe: keyed([[off, planted(last, off).toe], [off + span * .2, .8 * planted(last, off).toe], [off + span * .62, .06 * planted(last, off).toe], [on, planted(next, on).toe]])};
  });

  return t => {
    const longest = longAt(t);
    const swing = swings.find(s => t > s.off && t < s.on);
    if (!swing) {
      const plant = plants.findLast(p => t >= p.from)!;
      return {...planted(plant, t), down: true, longest, kick: 0, ahead: 0};
    }
    const u = (t - swing.off) / (swing.on - swing.off), arch = (4 * u * (1 - u)) ** 2;
    // The shoe has to clear the floor soon after it leaves, so the lift peaks before the middle.
    const e = u + style.soon * u * (1 - u), rise = (4 * e * (1 - e)) ** 2;
    let [x, y, z] = swing.path.map(p => p(t - swing.off)) as [number, number, number];
    if (swing.flat) { // Round a corner the foot follows the bend. Straight on it would go through the other leg.
      const [aside, , along] = swing.flat.map(p => p(t - swing.off)) as [number, number, number], bent = bend!.place(along, aside, 0, swing.back), k = ramp(u, 0, .35) * (1 - ramp(u, .65, 1)); x = mix(x, bent.x, k); z = mix(z, bent.z, k);
    }
    return {
      ankle: new Vector3(x + out(side) * swing.wide * arch * Math.cos(swing.next.yaw), y + swing.high * rise, z - out(side) * swing.wide * arch * Math.sin(swing.next.yaw)),
      pitch: pitchAt(t) * rad, yaw: mix(swing.from, swing.next.yaw, ramp(u, 0, .6)), toe: swing.toe(t), down: false, longest, kick: style.kick * ramp(swing.next.reach, .6, .95) * ramp(u, .34, .87) * (1 - ramp(u, .87, 1)), ahead: ramp(u, .55, .85),
    };
  };
}

export interface Walk {
  style: Style; plan: Plan; frames: number;
  /** For every frame and joint: x y z, then the quaternion. */
  joints: Float64Array;
  extras: Record<Extra, Curve>;
  down: [Uint8Array, Uint8Array];
}

/** Two bones from hip to ankle. `aim` is where the knee should point. */
function solveLeg(hip: Vector3, ankle: Vector3, aim: Vector3, a: number, b: number): {knee: Vector3; reach: number} {
  const along = ankle.clone().sub(hip), far = along.length(), reach = far / (a + b);
  const d = Math.min(far, (a + b) * .99995);
  along.divideScalar(far);
  const near = (a * a - b * b + d * d) / (2 * d), side = Math.sqrt(Math.max(0, a * a - near * near));
  const bend = aim.clone().addScaledVector(along, -aim.dot(along)).normalize();
  return {knee: hip.clone().addScaledVector(along, near).addScaledVector(bend, side), reach};
}
/** Orientation of a bone that hangs along −y and faces `front`. */
function hanging(from: Vector3, to: Vector3, front: Vector3): Quaternion {
  const up = from.clone().sub(to).normalize();
  const x = up.clone().cross(front).normalize(), z = x.clone().cross(up);
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, up, z));
}

/** An arm with its hand at a place on the body: the upper arm in the room, the forearm and the hand against the part above them. */
export function reached({on, wrist, fingers, palm, elbow, curl, thumb}: Reach, side: Side, shoulder: Vector3, parts: Record<'pelvis' | 'waist' | 'chest', readonly [Vector3, Quaternion]>): {upper: Quaternion; fore: Quaternion; hand: Quaternion; curl: number; thumb: number; cup: number} {
  const of = ([x, y, z]: Triple): Vector3 => new Vector3(out(side) * x, y, z), bone = {pelvis: 'hips', waist: 'spine', chest: 'chest'} as const;
  const carried = (part: keyof typeof bone): Vector3 => { const [p, q] = parts[part]; return of(wrist).sub(rest(bone[part])).applyQuaternion(q).add(p); };
  const goal = carried(on[0]).lerp(carried(on[1]), .5), body = parts[on[0]][1].clone().slerp(parts[on[1]][1], .5);
  const {knee: bent} = solveLeg(shoulder, goal, of(elbow).applyQuaternion(body), build.upperArm, build.forearm);
  const upper = hanging(shoulder, bent, goal.clone().sub(bent)), fore = hanging(bent, goal, shoulder.clone().sub(bent));
  const along = of(fingers).normalize().applyQuaternion(body), hand = hanging(new Vector3(), along, of(palm).applyQuaternion(body).cross(along).multiplyScalar(out(side)));
  return {upper, fore: upper.clone().invert().multiply(fore), hand: fore.clone().invert().multiply(hand), curl, thumb, cup: 1};
}

export function solve(style: Style): Walk {
  const plan = makePlan(style.plan, shoe.ball), {duration, stretches, turn: about, bend} = plan, {give, poise} = style;
  // A round may end in the middle of a step. The walk goes on behind it until she stands, or she would slow down too soon.
  const whole = Math.max(duration, stretches.at(-1)!.last + 1.2), frames = Math.round(whole * RATE) + 1;
  const curve = (f: (t: number, i: number) => number): Curve => Float64Array.from({length: frames}, (_, i) => f(i / RATE, i));
  const sec = (s: number): number => s * RATE * style.pace;
  const stepped = (inRoom: boolean): [FootPose[], FootPose[]] => ([0, 1] as const).map(side => { const motion = footMotion(plan, side, style, inRoom); return Array.from({length: frames}, (_, i) => motion(i / RATE)); }) as [FootPose[], FootPose[]];
  // Her weight is worked out on a way without corners. Then the whole way is bent, and she with it.
  const feet = stepped(true), flat = bend ? stepped(false) : feet;

  // At the end of the runway she turns round. Chest and head go ahead of the hips.
  const about180 = (t: number): number => about ? about.by * ramp(t, about.from, about.to) : 0, back = (t: number): boolean => !!about && t > about.step;
  /** How fast she turns, in radians a second. */
  const wheel = (t: number): number => (about180(t + .01) - about180(t - .01)) / .02;
  /** 1 in the middle of the turn, when she is quickest. */
  const whirl = (t: number): number => { const k = about ? about180(t) / about.by : 0; return 4 * k * (1 - k); };

  // 1. Weight. It passes to a foot between that foot's landing and the other one's departure.
  const load = curve(t => plan.shifts.reduce((right, shift) => mix(right, shift.right ?? style.settle, ramp(t, shift.from, shift.to)), .5));
  /** The point under one foot that carries it: from the heel forward to the ball. */
  const under = (side: Side): {x: Curve; z: Curve} => {
    const middle = (shoe.heelBack + shoe.ball) / 2, off = (plant: Plan['plants'][0][number]): number => plant.to - style.plan.overlap;
    const pressed = (plant: Plan['plants'][0][number], t: number): number => {
      if (plant.reach === 0 || plant.to === Infinity) return middle;
      if (pivots(plant)) return shoe.ball;
      if (plant.to - plant.from < 2) return mix(shoe.heelBack, shoe.ball, ramp(t, plant.from, off(plant)));
      // While she stands on it the weight rests on the whole foot, and it goes on to the ball when she turns or leaves.
      const goes = plant.spin?.from ?? off(plant); return mix(mix(shoe.heelBack, middle, ramp(t, plant.from, plant.from + .45)), shoe.ball, ramp(t, goes - .4, goes));
    };
    const point = (t: number, i: number): readonly [number, number] => {
      const foot = flat[side][i]!; if (!foot.down) return [foot.ankle.x, foot.ankle.z];
      const plant = plan.flat[side].findLast(p => t >= p.from)!, at = stand(plant, t, shoe.ball), k = pressed(plant, t); return [at.x + k * Math.sin(at.yaw), at.z + k * Math.cos(at.yaw)];
    };
    return {x: curve((t, i) => point(t, i)[0]), z: blur(curve((t, i) => point(t, i)[1]), sec(.03))};
  };
  const underL = under(0), underR = under(1);
  const supportZ = curve((_, i) => mix(underL.z[i]!, underR.z[i]!, load[i]!));
  const supportX = curve((_, i) => mix(underL.x[i]!, underR.x[i]!, load[i]!));

  // 2. The body balances over that point.
  const height = build.thigh + build.shin + shoe.ankle + .1;
  const even = (c: Curve): Curve => blur(c, sec(.42));
  const swung = (c: Curve): Curve => balance(c, 1 / RATE, height);
  const [evenX, evenZ, swungX, swungZ] = [even(supportX), even(supportZ), swung(supportX), swung(supportZ)];
  // Both reach past the end of a stretch, so after its last landing the body is led to rest over its two feet, until she goes on.
  const landed = stretches[0]!.last, never = 2 * whole, rests = about ? [[landed, about.leaves - .3], [stretches[1]!.last, never]] as const : [[landed, never]] as const;
  const stops = rests.map(([last, until]) => ({at: Math.min(frames - 1, Math.round((until + .6) * RATE)), still: (t: number): number => ramp(t, last + .15, last + 1.13) * (1 - ramp(t, until, until + .6))}));
  const settled = (t: number): number => Math.max(...stops.map(({still}) => still(t)));
  const carry = (smoothed: Curve, swinging: Curve, support: Curve): Curve =>
    { const eased = blur(support, sec(.12)); return curve((t, i) => stops.reduce((now, {at, still}) => mix(now, eased[Math.min(i, at)]!, still(t)), mix(smoothed[i]!, swinging[i]!, style.pendulum))); };
  // The hips stop leading while the last foot is still on its way, or she would have to step back from her own pose.
  const walking = (t: number): number => stretches.reduce((sum, {first, slow, last}) => sum + ramp(t, first - .5, first + .2) * (1 - ramp(t, slow, last + .1)), 0);
  const lean = curve(t => style.ahead * walking(t) - .012);
  const along = carry(evenZ, swungZ, supportZ).map((z, i) => z + lean[i]! * Math.cos(about180(i / RATE)));
  /** How far she leans into a corner, from 0 to 1. */
  const bank = along.map(z => bend?.tight(z) ?? 0), aside = carry(evenX, swungX, supportX).map((x, i) => x + lean[i]! * Math.sin(about180(i / RATE)) - (back(i / RATE) ? -1 : 1) * style.bank.in * bank[i]!);
  const inRoom = (x: number, z: number, t: number): Place => bend?.place(z, x, 0, back(t)) ?? {x, z, yaw: 0};
  const body = Array.from(along, (z, i) => inRoom(aside[i]!, z, i / RATE)), bodyX = Float64Array.from(body, p => p.x), bodyZ = Float64Array.from(body, p => p.z);
  /** Which way she faces. With `lead` it is the way she will face so many seconds later. */
  const facingAt = (t: number, lead = 0): number => about180(t + lead) + (back(t) ? -1 : 1) * (bend?.turned(along[clamp(Math.round((t + lead) * RATE), 0, frames - 1)]!) ?? 0), facing = curve(t => facingAt(t));
  /** From here on everything is worked out as she sees it: ahead of her is +z, and the floor under her body is the origin. */
  const seen = (p: Vector3, i: number): Vector3 => { const c = Math.cos(facing[i]!), s = Math.sin(facing[i]!), x = p.x - bodyX[i]!, z = p.z - bodyZ[i]!; return new Vector3(x * c - z * s, p.y, x * s + z * c); };
  const ankles = feet.map(foot => foot.map((pose, i) => seen(pose.ankle, i))) as [Vector3[], Vector3[]];

  // 3. Signals that the hips, chest and arms share. Each part reads them a little later than the one below.
  const apart = blur(curve((_, i) => (ankles[0][i]!.z - ankles[1][i]!.z) / Math.max(.5, style.plan.length)), sec(.045));
  const carried = curve((_, i) => load[i]! * 2 - 1), weight = blur(carried, sec(.11));
  const later = (c: Curve, s: number): Curve => delay(c, sec(s));
  const hit = follow(blur(carried, sec(.03)), 1 / RATE, 2.3 / style.pace, .58);
  const hipWeight = later(weight, .04).map((v, i) => mix(v, hit[i]!, style.beat)), swayed = later(blur(carried, sec(.17)), .03), hipApart = later(apart, .01);
  /** Muscles are springs, not rods. */
  const spring = (c: Curve, hz: number, damping: number): Curve => follow(c, 1 / RATE, hz / style.pace, damping);
  const chestApart = spring(later(apart, .03), 2.1, .55), chestWeight = spring(later(weight, .06), 1.9, .55);
  const headApart = spring(chestApart, 1.8, .6), headWeight = spring(chestWeight, 1.8, .6);

  // The poses grow out of the last step and out of each other. The hips set out first, the head comes last.
  const {poses} = style;
  /** How far she is in each pose, from 0 to 1. `early` and `late` move its beginning and its end, in beats. */
  const into = (t: number, early = 0, late = 0): number[] => poses.map(({from, to}) => ramp(t, landed + (from + early) * BEAT, landed + (to + late) * BEAT));
  /** Something of the poses now: each one takes over from the one before. */
  const posed = (t: number, what: (pose: Pose) => number, early = 0, late = 0): number => into(t, early, late).reduce((sum, k, i) => mix(sum, what(poses[i]!), k), 0);
  /** The hand comes off the hip sideways before it sinks, or it would take the coat along. `since` are the beats since it set out. */
  const clear = (since: number): number => ramp(since, .3, 1.2) * (1 - ramp(since, 1.5, 2.3));
  const pelvisTurn = (i: number): Quaternion => pose((posed(i / RATE, p => p.round) - style.hipYaw * hipApart[i]!) * rad, 3 * rad, (-style.hipDrop * hipWeight[i]! + posed(i / RATE, p => p.drop)) * rad);
  const pelvisX = curve((t, i) => -style.sway * swayed[i]! + posed(t, p => p.hip));
  const hipOf = (side: Side, turned: Quaternion): Vector3 => new Vector3(out(side) * build.hip, 0, 0).applyQuaternion(turned);

  // 4. Height: as high as both legs allow without straightening, then smoothed without ever going above that.
  const limit = curve((_, i) => {
    const turned = pelvisTurn(i);
    return Math.min(...([0, 1] as const).map(side => {
      const ankle = ankles[side][i]!, longest = (build.thigh + build.shin) * feet[side][i]!.longest, hip = hipOf(side, turned);
      const dx = pelvisX[i]! + hip.x - ankle.x, dz = hip.z - ankle.z;
      return ankle.y + Math.sqrt(Math.max(.01, longest ** 2 - dx * dx - dz * dz)) - hip.y;
    }));
  });
  const soft = sec(.025), caught = style.catch / (RATE * style.pace) ** 2, pelvisY = blur(beneath(limit, caught), soft).map(y => y - caught * soft ** 2 / 2);

  // 5. What the steps do to the upper body. `jolt` is 1 while the hips are low, as a leg takes the weight.
  const mean = blur(pelvisY, sec(.3)), jolt = spring(blur(curve((_, i) => (mean[i]! - pelvisY[i]!) / .012), sec(.03)), 2.6, .45), nodded = spring(jolt, 2.4, .5);
  const awake = (t: number): number => ramp(t, .1, 1), asleep = (t: number): number => 1 - ramp(t, whole - .6, whole);
  const breath = curve(t => Math.sin(2 * Math.PI * .29 * (t - .1)) * awake(t) * asleep(t));
  const wander = (a: number, b: number, c: number): Curve => curve(t => (.62 * Math.sin(2 * Math.PI * a * t + c) + .38 * Math.sin(2 * Math.PI * b * t + 2 * c)) * awake(t) * asleep(t));
  const [glance, tilt, chin] = [wander(.17, .31, .6), wander(.13, .27, 2.1), wander(.19, .37, 4)];

  // 6. Arms swing against the legs. Positive is forward. No two swings are quite alike.
  const swingOf = (side: Side): Curve => {
    const pace = blur(curve(t => { const n = plan.landings.filter(l => l.t <= t).length; return 1 + give.uneven * Math.sin(n * 2.4 + side * 1.7); }), sec(.16));
    // While she turns the arms hang back a little, and swing on when she is round.
    return spring(blur(apart.map((v, i) => -out(side) * (v * pace[i]! * (1 - settled(i / RATE)) - give.trail * wheel(i / RATE))), sec(.04)), 1.75, .42);
  };
  const swings = [swingOf(0), swingOf(1)] as const;
  // Down the arm every part hangs from the one above it and arrives later.
  const elbows = swings.map(s => spring(s, 2.2, .42)) as [Curve, Curve], wrists = elbows.map(s => spring(s, 2.5, .36)) as [Curve, Curve], tips = wrists.map(s => spring(s, 2.9, .4)) as [Curve, Curve];

  /** The angle in the elbow. The forearm is late, swings on when the upper arm turns back, and springs off the stretched joint behind the body. */
  const bends = elbows.map(e => {
    const {elbow, bend, loose: {hz, damping, stop, sink}} = style.arm, w = 2 * Math.PI * hz / style.pace, dt = 1 / RATE, wish = (i: number): number => elbow + bend * clamp(e[i]! * .5 + .5, 0, 1.3) ** 1.6 - sink * nodded[i]!;
    let x = wish(0), v = 0;
    return curve((_, i) => { const hard = Math.max(0, stop - x); v += (w * w * (wish(i) - x + 5 * hard) - 2 * damping * w * v) * dt; x += v * dt; return x; });
  }) as [Curve, Curve];

  const joints = new Float64Array(frames * JOINTS.length * 7);
  const extras = Object.fromEntries(EXTRAS.map(name => [name, new Float64Array(frames)])) as Record<Extra, Curve>;
  const down: [Uint8Array, Uint8Array] = [new Uint8Array(frames), new Uint8Array(frames)];
  const followX = blur(bodyX, sec(.5)), followZ = blur(bodyZ, sec(.3));

  for (let i = 0; i < frames; i++) {
    const round = turn(Y, facing[i]!), origin = new Vector3(bodyX[i], 0, bodyZ[i]);
    const put = (name: Joint, p: Vector3, q: Quaternion): void => { joints.set([...p.clone().applyQuaternion(round).add(origin), ...round.clone().multiply(q)], (i * JOINTS.length + at[name]) * 7); };
    const pelvis = new Vector3(pelvisX[i], pelvisY[i], 0), pelvisQ = pelvisTurn(i);
    put('pelvis', pelvis, pelvisQ);

    for (const side of [0, 1] as const) {
      const foot = feet[side][i]!, ankle = ankles[side][i]!, yaw = foot.yaw - facing[i]!, tag = side === 0 ? 'L' : 'R';
      const footQ = pose(yaw, -foot.pitch, 0), hip = hipOf(side, pelvisQ).add(pelvis);
      if (foot.kick > 0) {
        ankle.sub(hip); const far = ankle.length(), longer = far + foot.kick * Math.max(0, style.swing * (build.thigh + build.shin) - far), [x, y] = [ankle.x, ankle.y].map(v => v * mix(longer / far, 1, foot.ahead)) as [number, number];
        ankle.set(x, y, Math.sign(ankle.z) * Math.sqrt(Math.max(0, longer ** 2 - x * x - y * y))).add(hip);
      }
      // Round a corner the knee stays between the foot, which is still on its old way, and the hips.
      const wide = 10 * rad, eased = Math.abs(yaw) > wide ? Math.sign(yaw) * (wide + (Math.abs(yaw) - wide) * .4) : yaw, aim = Z.clone().applyAxisAngle(Y, mix(eased, -style.hipYaw * rad * hipApart[i]!, .35) - out(side) * (style.knees + posed(i / RATE, p => p.knee[side])) * rad);
      const {knee} = solveLeg(hip, ankle, aim, build.thigh, build.shin);
      put(`thigh${tag}`, hip, hanging(hip, knee, aim));
      put(`shin${tag}`, knee, hanging(knee, ankle, aim));
      put(`foot${tag}`, ankle, footQ);
      extras[`toe${tag}`][i] = foot.toe; down[side][i] = foot.down ? 1 : 0;
    }

    // The hips go out to the side and the waist brings the body back, so that the neck stays over the line she walks on.
    const now = i / RATE, ahead = facingAt(now, style.lead.chest) - facing[i]!, swift = whirl(now);
    const chestDrop = (style.chestDrop * chestWeight[i]! + style.bank.tip * bank[i]! + posed(now, p => p.tilt)) * rad, chestYaw = (style.chestYaw * chestApart[i]! + posed(now, p => p.turn)) * rad + ahead;
    const chestQ = pose(chestYaw, (style.lean + give.nod * jolt[i]! - 90 * give.breath * breath[i]!) * rad, chestDrop);
    const waist = new Vector3(0, build.waist, 0).applyQuaternion(pelvisQ).add(pelvis);
    const over = -style.sway * .2 * chestWeight[i]! + build.neck * Math.sin(chestDrop);
    const back = .9 * (over - waist.x) / build.ribs;
    const waistQ = pose(mix((posed(now, p => p.round) - style.hipYaw * hipApart[i]!) * rad, chestYaw, .5), (style.lean * .5 + .5) * rad, -clamp(back, -.3, .3));
    const chest = new Vector3(0, build.ribs, 0).applyQuaternion(waistQ).add(waist);
    put('waist', waist, waistQ); put('chest', chest, chestQ);

    // The head decides for itself where it looks. The neck takes what is left over.
    const {look} = give, held = (what: 'turn' | 'tip' | 'chin'): number => poses.reduce((sum, {from, to, head}) => { const [starts, ends] = head.when ?? [from + 1.2, to + .4]; return mix(sum, head[what], ramp(now, landed + starts * BEAT, landed + ends * BEAT)); }, 0);
    const headQ = pose((.26 * style.chestYaw * headApart[i]! + look * glance[i]! + held('turn')) * rad + facingAt(now, style.lead.head) - facing[i]!, (poise.chin - held('chin') + .75 * give.nod * nodded[i]! + .4 * look * chin[i]!) * rad, (poise.tip * style.chestDrop * headWeight[i]! + .6 * look * tilt[i]! + held('tip')) * rad);
    const neck = new Vector3(0, build.neck, build.nape).applyQuaternion(chestQ).add(chest);
    const neckQ = chestQ.clone().slerp(headQ, .5).multiply(turn(X, poise.neck * rad));
    put('neck', neck, neckQ);
    put('head', new Vector3(0, build.head, 0).applyQuaternion(neckQ).add(neck), headQ);

    for (const side of [0, 1] as const) {
      const tag = side === 0 ? 'L' : 'R', o = out(side), s = swings[side][i]!, e = elbows[side][i]!, w = wrists[side][i]!, {arm} = style;
      const flex = (arm.bias + mix(arm.back, arm.forward, smooth(s * .8 + .5)) * s) * rad;
      // Beside the hips the arm makes room. In front it may come in, behind it stays out a little.
      const beside = Math.exp(-((flex / (11 * rad)) ** 2));
      const away = (arm.away + (arm.beside * (1 - .6 * settled(i / RATE)) + arm.yield * Math.max(0, -o * swayed[i]!)) * beside - 3 * smooth(s) + 2 * swift) * rad;
      const hang = turn(Y, style.chestYaw * rad * chestApart[i]! * .7 + ahead);
      // The whole shoulder goes with the arm, sinks a little with each step and rises with each breath.
      const loose = new Vector3(-o * .3 * give.shoulder * s, .35 * give.shoulder * s * s - .2 * give.shoulder * nodded[i]! + give.breath * breath[i]! - poise.down, give.shoulder * s - poise.back);
      const shoulder = new Vector3(o * build.shoulder.x, build.shoulder.y, build.shoulder.z).add(loose).applyQuaternion(chestQ).add(chest);
      const inward = -o * (3 + 9 * smooth(e * .8 + .2)) * rad;
      const upperQ = hang.clone().multiply(turn(Z, o * away)).multiply(turn(X, -flex)).multiply(turn(Y, inward));
      const bend = bends[side][i]! * rad;
      // The palm looks at the thigh behind the body and turns back in front of it: half of that in the sleeve, half in the wrist.
      const palm = -o * give.twist * smooth(w * .55 + .45) * rad;
      const foreQ = upperQ.clone().multiply(turn(Z, -o * arm.plumb * rad)).multiply(turn(X, -bend)).multiply(turn(Y, palm * .45));
      const drag = e - w, trail = w - tips[side][i]!;
      const handQ = foreQ.clone().multiply(turn(Y, o * 2 * rad + palm * .55)).multiply(pose(0, (1 + give.wrist * drag) * rad, o * (1 + .3 * give.wrist * trail) * rad));
      let held = style.curl * (1 + give.fingers * (trail - .25 * w)), thumb = held, cup = 0;
      if (now > landed - BEAT && (poses.at(-1)!.arms.some(Boolean) || now < landed + (poses.at(-1)!.to + 1) * BEAT)) {
        // Every part goes to its place against the one above it: the elbow leads, the hand arrives last.
        const against = (a: Quaternion, above: Quaternion): Quaternion => above.clone().invert().multiply(a), free = {upper: upperQ.clone(), fore: against(foreQ, upperQ), hand: against(handQ, foreQ), curl: held, thumb: held, cup: 0};
        const arm = {upper: upperQ.clone(), fore: free.fore.clone(), hand: free.hand.clone(), curl: held, thumb: held, cup: 0}, go = (to: typeof arm, lead: number, k: number): void => { arm.upper.slerp(to.upper, lead); arm.fore.slerp(to.fore, k); arm.hand.slerp(to.hand, k); arm.curl = mix(arm.curl, to.curl, k); arm.thumb = mix(arm.thumb, to.thumb, k); arm.cup = mix(arm.cup, to.cup, k); };
        const lead = into(now, -.2, -.8), follow = into(now, -.2, -.6); let apart = 0;
        poses.forEach(({arms, from}, n) => {
          const reach = arms[side], before = n ? poses[n - 1]!.arms[side] : null, k = follow[n]!; if (k === 0) return;
          go(reach ? reached(reach, side, shoulder, {pelvis: [pelvis, pelvisQ], waist: [waist, waistQ], chest: [chest, chestQ]}) : free, lead[n]!, k);
          // Between two places the arm makes a small way round the body. A hand that stays where it is stays there.
          if (n && reach !== before) apart += 4 * k * (1 - k) * 10;
          if (before && !reach) apart += 5 * clear((now - landed) / BEAT - from);
        });
        held = arm.curl; thumb = arm.thumb; cup = arm.cup;
        upperQ.copy(arm.upper).premultiply(chestQ.clone().multiply(turn(Z, o * apart * rad)).multiply(chestQ.clone().invert())); foreQ.copy(upperQ).multiply(arm.fore); handQ.copy(foreQ).multiply(arm.hand);
      }
      const elbow = new Vector3(0, -build.upperArm, 0).applyQuaternion(upperQ).add(shoulder), wrist = new Vector3(0, -build.forearm, 0).applyQuaternion(foreQ).add(elbow);
      put(`upperArm${tag}`, shoulder, upperQ); put(`forearm${tag}`, elbow, foreQ); put(`hand${tag}`, wrist, handQ);
      extras[`curl${tag}`][i] = held; extras[`thumb${tag}`][i] = thumb; extras[`cup${tag}`][i] = cup;
    }
    const pressed = inRoom(supportX[i]!, supportZ[i]!, now); extras.load[i] = load[i]!; extras.supportX[i] = pressed.x; extras.supportZ[i] = pressed.z;
    extras.followX[i] = followX[i]!; extras.followZ[i] = followZ[i]!; extras.turned[i] = facing[i]!;
  }
  // Two frames more than the round needs: the cloth keeps every third one, and its last one must not wait for a walk that is over already.
  return {style, plan, frames: Math.min(frames, Math.round(duration * RATE) + 3), joints, extras, down};
}

/** Read one joint at any time, between frames too. */
export function read(walk: Walk, name: Joint, t: number, p: Vector3, q: Quaternion): void {
  const f = clamp(t * RATE, 0, walk.frames - 1), low = Math.min(walk.frames - 2, Math.floor(f)), k = f - low;
  const a = (low * JOINTS.length + at[name]) * 7, b = a + JOINTS.length * 7, v = walk.joints;
  p.set(mix(v[a]!, v[b]!, k), mix(v[a + 1]!, v[b + 1]!, k), mix(v[a + 2]!, v[b + 2]!, k));
  const sign = v[a + 3]! * v[b + 3]! + v[a + 4]! * v[b + 4]! + v[a + 5]! * v[b + 5]! + v[a + 6]! * v[b + 6]! < 0 ? -1 : 1;
  q.set(mix(v[a + 3]!, sign * v[b + 3]!, k), mix(v[a + 4]!, sign * v[b + 4]!, k), mix(v[a + 5]!, sign * v[b + 5]!, k), mix(v[a + 6]!, sign * v[b + 6]!, k)).normalize();
}
export function readExtra(walk: Walk, name: Extra, t: number): number {
  const f = clamp(t * RATE, 0, walk.frames - 1), low = Math.min(walk.frames - 2, Math.floor(f));
  return mix(walk.extras[name][low]!, walk.extras[name][low + 1]!, f - low);
}
