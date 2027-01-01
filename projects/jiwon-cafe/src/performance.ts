// SPDX-License-Identifier: GPL-3.0-only
type Posture = {
  sway: number, lean: number, torso: number, breath: number,
  advance: number, neckShift: number
}
type View = { x: number, y: number, zoom: number }
type Gaze = Posture & { gx: number, gz: number, yaw: number, pitch: number, lagX: number }

// Degrees about the neck and chest pivots. Use absolute cue time, including
// for single-line playback, so returning to any word restores the same pose.
function posture(p: Posture, t: number, starts: number[], turn: number, tilt: number, nod: number) {
  const pulse = (line: number, peak: number, width: number) => {
    const d = (t - starts[line] - peak) / width
    return Math.exp(-d * d)
  }
  const leanIn = 1.35 * pulse(0, 1.45, 1.04) + 1.6 * pulse(2, 1.83, 1.22)
    + 1.05 * pulse(3, 2.6, 1.55) + 1.55 * pulse(4, .85, 1.13)
    - .96 * pulse(5, 7.4, 1.74) + 1.25 * pulse(7, 5.24, 1.5)
    + 1.55 * pulse(9, 6.3, 1.96)
  const shift = .77 * pulse(1, 4.4, 1.85) - .8 * pulse(3, 5.8, 2.1)
    + .68 * pulse(4, 7.27, 1.6) - 1.1 * turn + .62 * pulse(8, 1.52, 1.8)
  // The chest settles a little after the head. Keep the tilt independent
  // of the face's aim, and retain the original speech-driven inhalations.
  p.advance = leanIn + .24 * nod
  p.neckShift = .54 * p.lean + .26 * tilt + .65 * shift
  p.sway = 1.65 * p.sway + 1.54 * shift + .34 * tilt
  p.lean = 1.38 * p.lean + .58 * shift
  p.torso = 1.45 * p.torso + .68 * shift
  p.breath = .5 + 1.33 * (p.breath - .5)
}

function pointerGaze() {
  let x = 0, z = 0, targetX = 0, targetZ = 0, last = 0, holdUntil = 0
  let yaw = 0, pitch = 0, neck = 0
  const clear = () => { holdUntil = 0 }
  const reset = () => { clear(); x = z = yaw = pitch = neck = 0 }
  const active = () => !!(holdUntil || x || z || yaw || pitch || neck)
  return {
    active, clear,
    move(e: PointerEvent, view: View) {
      const canvas = e.currentTarget as HTMLCanvasElement
      const now = performance.now()
      if (!active()) last = now
      holdUntil = now + 1150
      const dx = 2 * e.offsetX / canvas.clientWidth - 1 - view.x
      const dz = 1 - 2 * e.offsetY / canvas.clientHeight - view.y - .21 * view.zoom
      targetX = 10.8 * Math.tanh(1.8 * dx)
      targetZ = 5.8 * Math.tanh(1.85 * dz)
    },
    apply(p: Gaze, reduced: boolean) {
      if (!active()) return
      if (reduced) { reset(); return }
      const now = performance.now()
      if (now >= holdUntil) clear()
      const dt = Math.min(now - last, 100)
      last = now
      // The eyes acquire a target first. Two slower responses pass that
      // motion down the neck without adding rotation to the gaze itself.
      const follow = (ms: number) => -Math.expm1(-dt / ms)
      // Blend attention before the response filters. A scripted glance can
      // change in two frames, while the neck needs time to follow the eyes.
      const weight = holdUntil ? Math.max(0, Math.min(1, (6 - Math.hypot(p.gx,p.gz)) / 3)) : 0
      const eyes = follow(holdUntil ? 92 : 205)
      const head = follow(holdUntil ? 205 : 275)
      x += (weight * targetX - x) * eyes
      z += (weight * targetZ - z) * eyes
      yaw += (.49 * x - yaw) * head
      pitch += (-.46 * z - pitch) * head
      neck += (.25 * yaw - neck) * follow(185)
      if (!holdUntil && Math.hypot(x,z,yaw,pitch,neck) < .035) { reset(); return }
      p.gx += x
      p.gz += z
      p.yaw += yaw
      p.pitch += pitch
      p.neckShift += neck
      p.torso += neck * .62
      p.lagX += .036 * (4 * neck - yaw)
    }
  }
}

// Idle gestures run on a separate clock. Never move the playhead or
// sample a different phoneme to animate a silent portrait.
const headKeys = ['yaw','pitch','roll','gx','gz','neckShift','neckLean',
  'advance','torso','lean','sway','breath','lagX','lagY'] as const
type RestPose = Record<typeof headKeys[number] |
  `${'eyeBlink'|'cheekSquint'|'mouthSmile'|'browInnerUp'}_${'L'|'R'}`, number>

function ease(v: number) {
  const x = Math.max(0, Math.min(1, v))
  return x * x * (3 - 2 * x)
}

// The rig already seals the lids above 0.858. Peak once at contact,
// then release more slowly than the downstroke, without a closed hold.
function blinkAtContact(seconds: number) {
  return ease(1 - Math.abs(seconds) / (seconds < 0 ? .085 : .135))
}

function listening() {
  const bell = (v: number) => Math.exp(-v * v)
  let elapsed = 0, last = 0, blinkAt = 2.35, glanceAt = 1.5
  let dx = 1.85, dz = -.72, hold = .42
  let saved: RestPose | undefined
  return (p: RestPose, idle: boolean, playTime: number) => {
    if (!idle) {
      // A long conversation must not resume a blink left halfway through.
      if (last && playTime >= 0) {
        elapsed = 0
        blinkAt = 1.8 + 1.6 * Math.random()
        glanceAt = 1.25 + Math.random()
      }
      last = 0
      // Carry head orientation into play/replay. Speech owns the lips
      // immediately, and the eyelids finish any blink on a shorter arc.
      if (!saved || playTime < 0 || playTime >= .48) {
        saved = undefined
        return
      }
      for (const key of headKeys) p[key] += (saved[key] - p[key]) * (1 - ease(playTime / .48))
      for (const side of ['L','R'] as const) {
        const key = `eyeBlink_${side}` as const
        p[key] = Math.max(p[key], saved[key] * blinkAtContact(playTime))
      }
      return
    }

    const now = performance.now()
    if (last) elapsed += Math.min(.1, (now - last) / 1000)
    last = now
    const t = elapsed
    if (t > blinkAt + .28) blinkAt = t + 2.55 + 2.65 * Math.random()
    if (t > glanceAt + 2.3) {
      glanceAt = t + 1.1 + Math.random() * 2.6
      dx = (Math.random() < .5 ? -1 : 1) * (1.35 + Math.random() * 1.7)
      dz = .55 - Math.random() * 2.15
      hold = .32 + Math.random() * .6
    }
    const d = t - glanceAt
    const look = ease(d / .16) * (1 - ease((d - hold) / .24))
    const turn = ease((d - .11) / .44) * (1 - ease((d - hold - .19) / .78))
    const breath = Math.sin(1.49 * t + .26 * Math.sin(.78 * t))
    const smile = bell((d - hold - .6) / .86)
    p.gx += dx * look + .22 * Math.sin(3.1 * t) + .12 * Math.sin(5.8 * t)
    p.gz += dz * look + .15 * Math.sin(2.43 * t)
    p.yaw += .37 * dx * turn + .68 * Math.sin(.86 * t) + .33 * Math.sin(1.52 * t)
    p.pitch += .34 * breath - .23 * dz * turn + .26 * Math.sin(.64 * t)
    p.roll += .62 * Math.sin(.69 * t) - .33 * Math.sin(1.17 * t)
    p.breath += .12 * breath
    p.neckShift += .19 * Math.sin(.86 * t) + .09 * dx * turn
    p.sway += .18 * Math.sin(.81 * t)
    for (const side of ['L','R'] as const) {
      const b = t - blinkAt - (side === 'R' ? .007 : 0)
      const blink = blinkAtContact(b)
      p[`eyeBlink_${side}`] = Math.max(p[`eyeBlink_${side}`], blink)
      p[`cheekSquint_${side}`] += .064 * smile
      p[`mouthSmile_${side}`] += .044 * smile + .012 * breath
      p[`browInnerUp_${side}`] += .028 * bell((d - .24) / .54)
    }
    // Save before pointer tracking, which is already continuous across play.
    saved ??= { ...p }
    for (const key of headKeys) saved[key] = p[key]
    saved.eyeBlink_L = p.eyeBlink_L
    saved.eyeBlink_R = p.eyeBlink_R
  }
}

declare global {
  interface Window {
    cafeBlink: typeof blinkAtContact
    cafeIdle: ReturnType<typeof listening>
    cafePosture: typeof posture
    cafeEyes: ReturnType<typeof pointerGaze>
  }
}
window.cafeBlink = blinkAtContact
window.cafeIdle = listening()
window.cafePosture = posture
window.cafeEyes = pointerGaze()
export {}
