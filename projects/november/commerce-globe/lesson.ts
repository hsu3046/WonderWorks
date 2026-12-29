// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Teaches one trick per jump, with optional slow motion.
import { caps, touched, typed, words, type Row, type Text, type Way } from './moves.ts';
import { airFor, dip, flips, grabs, type FlipKind, type Tricks } from './tricks.ts';

export interface Lesson {
  name: string;
  way: Way;
  /** What to do with the keys or the finger, unless a press is enough. */
  verb: string;
  /** Seconds of air it takes. Until then time runs slowly, so that a key pressed in slow motion always works. */
  needs: number;
}
const spin = '180 Spin',
  tilt = 'Board Tilt';
/** A hand needs this long to reach the board, and the hips a little longer to turn. */
const holdAir = 0.42,
  turnAir = 0.48;
const flipKinds = Object.keys(flips) as FlipKind[];
const grabNames: readonly string[] = Object.values(grabs).map((g) => g.name);

/** The tricks of a plain jump, from one key to two. The keys beside the arrows are the second column. */
export function course(t: Text, touch: boolean, arrows: boolean, lead: number): Lesson[] {
  const groups = touch ? touched(t) : typed(t);
  const rows = (title: string) => groups.find(([name]) => name === title)?.[2] ?? [];
  const lesson = ([name, ...ways]: Row, verb: string, needs = holdAir): Lesson => ({
    name,
    way: ways[arrows && !touch ? 1 : 0]!,
    verb,
    needs,
  });
  const flicks = rows(t.flips).map((r) =>
    lesson(r, touch ? t.swipe : '', airFor(flipKinds.find((k) => flips[k].name === r[0])!)),
  );
  const holds = rows(t.grabs).map((r) => lesson(r, touch ? t.swipeHold : t.hold));
  // A finger that steers has to be down before the jump, so touch leaves out what needs one.
  if (touch) return [...flicks.slice(0, 3), holds[0]!, ...flicks.slice(3)];
  if (lead < 0) {
    // Riding switch, the sides of the board trade places.
    const mute = holds.find((h) => h.name === grabs.mute.name)!,
      melon = holds.find((h) => h.name === grabs.melon.name)!;
    [mute.way, melon.way] = [melon.way, mute.way];
  }
  const turn = rows(t.spins).map(([, ...ways]) => lesson([spin, ...ways], t.hold, turnAir));
  const tips = lesson([tilt, 'S / W', '↓ / ↑'], t.hold);
  return [...flicks.slice(0, 3), holds[0]!, ...turn, tips, ...flicks.slice(3), ...holds.slice(1)];
}

/** Seconds a rider gets to read the card and find the keys. */
const reading = 1.6;
/** Slow enough to read on a low jump, and hardly slower than life on a high one. */
export const paceFor = (air: number, needs: number) => Math.min(0.7, Math.max(0.2, (air - needs) / reading));

export function coach() {
  const learned = new Set<string>();
  let last = '',
    asked: Lesson | undefined,
    needs: number | undefined,
    flick: Tricks['trick'] = '',
    slow = 1,
    pace = 1;
  return {
    /** A new trick for each jump with so much `air`. One that was missed comes round again, until all are learned. */
    ask(lessons: readonly Lesson[] | undefined, air: number) {
      asked = undefined;
      if (lessons) {
        const from = lessons.findIndex((l) => l.name === last) + 1;
        asked = [...lessons.slice(from), ...lessons.slice(0, from)].find((l) => !learned.has(l.name));
        if (asked) last = asked.name;
      }
      // Free practice keeps slow motion available without advancing the tutorial.
      needs = lessons ? asked?.needs : holdAir;
      if (needs !== undefined) slow = paceFor(air, needs);
      return asked;
    },
    dismiss() {
      asked = undefined;
    },
    /** Follow the flight. Returns how fast time runs, after so many real seconds. */
    watch(b: Tricks & { grounded: boolean; splash: number }, seconds: number, slowMotion = false) {
      const flying = !b.grounded && !b.splash && !b.bail,
        // Riders often turn by habit, or on the way to a grab. That is only a lesson when it was asked for.
        turned = flying && asked?.name === spin && b.aim !== b.spinFrom,
        tipped = flying && asked?.name === tilt && Math.abs(b.nose) > dip / 2;
      if (flying) {
        // A trick that nobody asked for counts as well.
        for (const name of b.done) if (!grabNames.includes(name)) learned.add(name);
        if (b.grab && b.reach === 1) learned.add(grabs[b.grab].name);
        if (turned) learned.add(spin);
        if (tipped) learned.add(tilt);
        flick = b.trick;
      } else {
        // The feet found the board just as it came down.
        if (flick && b.grounded && !b.bail) learned.add(flips[flick].name);
        flick = '';
        asked = undefined;
        needs = undefined;
      }
      // Keep the lesson card and progress even at normal speed.
      if (!slowMotion) {
        pace = 1;
        return pace;
      }
      const waiting =
        needs !== undefined && !b.trick && !b.grab && !turned && !tipped && !b.done.length && b.eta > needs;
      const target = waiting ? slow : 1;
      pace += (target - pace) * (1 - Math.exp(-(waiting ? 18 : 10) * seconds));
      if (Math.abs(target - pace) < 0.01) pace = target;
      return pace;
    },
    /** The trick of this jump, until the wheels are down. */
    asked: () => asked,
    learned: learned as ReadonlySet<string>,
  };
}

/** The card that names the trick and shows its keys. */
export function blackboard() {
  const find = (id: string) => {
    const e = document.getElementById(id);
    if (!e) throw new Error(`The page has no #${id}.`);
    return e;
  };
  const card = find('lesson'),
    title = find('lesson-title'),
    count = find('lesson-count'),
    name = find('lesson-name'),
    way = find('lesson-way');
  let left = 0,
    shown: Lesson | undefined;
  return {
    show(lesson: Lesson, total: number, learned: ReadonlySet<string>) {
      shown = lesson;
      name.textContent = lesson.name;
      way.replaceChildren(...caps(lesson.way), ...(lesson.verb ? [` ${lesson.verb}`] : []));
      count.textContent = `${learned.size + 1} / ${total}`;
      title.textContent = words().ask;
      card.classList.remove('done', 'asking');
      void card.offsetWidth;
      card.classList.add('asking');
    },
    /** `asking` holds the card up. After that it stays for a moment, so that it can still be read. */
    update(asking: boolean, learned: ReadonlySet<string>, away: boolean, seconds: number) {
      left = away ? 0 : asking ? 1.1 : Math.max(0, left - seconds);
      if (shown && learned.has(shown.name) && !card.classList.contains('done')) {
        card.classList.add('done');
        title.textContent = words().done;
      }
      card.hidden = !left;
    },
  };
}
