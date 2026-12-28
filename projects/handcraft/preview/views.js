export const keyframes = {
  Rest: 51,
  Stretch: 60,
  Fatigue: 110,
  Chill: 90,
  Flinch: 39,
  Hesitate: 48,
  Fidget: 55,
  Resolve: 135,
  Point: 94,
  Halt: 56,
  Beckon: 58,
  Wave: 44,
  Two: 59,
  Circle: 73,
  Approve: 59,
  Easy: 55,
  Oppose: 106,
  Ripple: 57,
  Gather: 61,
  Countdown: 103,
  Quotation: 71,
  Articulate: 54,
  Fan: 59,
  Flick: 64,
  Tap: 43,
  DoubleTap: 59,
  Press: 77,
  Swipe: 77,
  ZoomIn: 88,
  ZoomOut: 52,
  Drum: 38,
  ThumbSlide: 73,
  Rail: 94,
  Handle: 76,
  Loop: 102,
  Line: 73,
  Cup: 101,
  Pinch: 83,
  Card: 68,
  Case: 114,
  Dial: 69,
  Token: 101,
  Stylus: 96,
  Feed: 72,
  Catch: 17,
  Toss: 26,
  Cover: 80,
  RollGrip: 65,
  CatchAndRecover: 274,
  TakeHold: 68,
  BearWeight: 66,
  Slip: 41,
  Recover: 41,
  LeaveHold: 29,
  Crimp: 73,
  Sloper: 109,
  Nub: 94,
  OfferRing: 105,
  ReceiveRing: 117,
  CarryBar: 135,
  HelpLift: 135,
  AdvanceLine: 33,
  FollowLine: 119,
  SteadyTube: 70,
  TwistCap: 179
}
const open = new Set('Stretch Wave Two Halt Approve Fan Quotation Countdown'.split(' '))
const palm = new Set('Articulate Circle Fidget Beckon Oppose Ripple Flick Gather'.split(' '))
export function view(m, side, pair, custom = false) {
  const id = m.id
  let yaw = 0.45,
    pitch = -0.38,
    roll = 0.32,
    span = 0.339
  if (m.group === 'Touch') {
    yaw = 1.34
    pitch = 0.43
    roll = 0.06
    span = 0.364
  }
  if (open.has(id)) {
    yaw = 0.13
    pitch = 0.11
    roll = 1.15
    span = 0.422
  }
  if (palm.has(id)) {
    yaw = 2.33
    pitch = 0.93
    roll = -0.28
    span = 0.318
  }
  if (m.group === 'Grips' || m.group === 'Manipulation') {
    yaw = 2.04
    pitch = 0.46
    roll = -0.41
    span = 0.35
  }
  if (m.group === 'Climbing') {
    yaw = 1.75
    pitch = -0.51
    roll = 0.71
    span = 0.372
  }
  const angles = {
    Loop: [2.28, 0.55, 0.36, 0.381],
    Handle: [2.28, 0.37, -0.4, 0.369],
    Line: [2.47, 0.42, -0.11, 0.356],
    Feed: [2.16, 0.61, -0.18, 0.361],
    Pinch: [2.34, 0.262, -0.454, 0.275],
    Card: [2.32, 0.23, 0.25, 0.319],
    Token: [2.34, -0.33, 0.13, 0.322],
    Dial: [2.76, 0.48, -0.53, 0.336],
    Cover: [0.524, 0.374, 0.68, 0.377],
    Catch: [2.17, 0.34, 0.33, 0.372],
    Crimp: [1.21, -0.45, 0.12, 0.347],
    Nub: [2.25, 0.46, 0.22, 0.321],
    Sloper: [0.86, -0.61, 0.56, 0.438],
    Tap: [1.32, 0.49, 0.22, 0.354],
    DoubleTap: [0.37, 0.96, 0.42, 0.369],
    Press: [1.34, 0.39, 0.01, 0.356],
    Swipe: [0.49, 0.83, 0.28, 0.37],
    ThumbSlide: [0.82, 0.78, 0.45, 0.375],
    Drum: [0.963, -0.471, 1.43, 0.346],
    ZoomIn: [0.63, 0.23, 0.63, 0.381],
    ZoomOut: [1.27, 0.52, 1.51, 0.382],
    Point: [0.16, 0.27, 0.29, 0.368],
    Beckon: [2.46, -0.54, -1.05, 0.38],
    Oppose: [2.9, -0.72, -1.36, 0.369],
    Quotation: [2.58, -0.39, -1.37, 0.383],
    Hesitate: [0.56, -0.42, 0.02, 0.365],
    Fidget: [2.66, -0.59, -1.17, 0.341],
    Flick: [2.73, -0.63, -1.24, 0.357],
    Resolve: [1.87, 0.55, 0.1, 0.308],
    Circle: [2.91, -0.7, -1.19, 0.389],
    Approve: [0.42, 0.26, 0.26, 0.343],
    Stylus: [2.22, 0.47, -0.59, 0.337],
    Toss: [2.5, 0.44, 0.25, 0.405]
  }
  if (angles[id]) [yaw, pitch, roll, span] = angles[id]
  if (m.partner) {
    const layout = m.synchronization.layout
    if (pair && !custom) {
      if (layout === 'opposed') [yaw, pitch, roll, span] = [0.83, 0.59, 0.14, 0.531]
      else if (layout === 'cap') [yaw, pitch, roll, span] = [1.36, 0.49, 1.33, 0.552]
      else [yaw, pitch, roll, span] = [1.12, -0.21, 1.27, layout === 'bar' ? 0.539 : 0.595]
    } else [yaw, pitch, roll, span] = [2.32, 0.51, -0.25, 0.382]
  }
  if (!custom && (id === 'Cup' || id === 'Case')) {
    const az = id === 'Cup' ? 2.36 : 1.04
    return {
      azimuth: side === 'l' ? Math.PI - az : az,
      pitch: id === 'Cup' ? 0.014 : 0.14,
      roll: 0,
      span: id === 'Cup' ? 0.375 : 0.493
    }
  }
  if (!custom && id === 'Loop')
    return { azimuth: side === 'l' ? 1.07 : 2.071, pitch: 0.125, roll: 0, span: 0.455 }
  if (!custom && m.synchronization?.layout === 'bar')
    return { azimuth: 1.22, pitch: 0.174, roll: 0, span: 0.59 }
  if (!custom && id === 'Stylus')
    return {
      azimuth: side === 'r' ? -0.164 : 0.164,
      pitch: 0.54,
      roll: 0,
      span: 0.27
    }
  if (!custom && (id === 'Toss' || id === 'Catch'))
    return { azimuth: 0, pitch: 0.255, roll: 0, span: pair ? 0.56 : 0.521 }
  if (!custom && m.synchronization?.layout === 'line') {
    const sign = (side === 'r' ? 1 : -1) * (m.synchronization.role ? -1 : 1)
    return { azimuth: 0.88, pitch: -0.42 * sign, roll: 1.601 * sign, span: pair ? 0.49 : 0.376 }
  }
  if (custom) span = 0.338
  const sign = side === 'r' ? 1 : -1
  return { azimuth: yaw, pitch: pitch * sign, roll: roll * sign, span }
}
