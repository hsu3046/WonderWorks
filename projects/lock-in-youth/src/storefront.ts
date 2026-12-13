// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { bays, entry, reflectThroughGlass } from './glazing';
import { day, solid, surface, led } from './materials';
import { box, boxes, bevel, group, half, mesh, panel, rods } from './model';

// Keep all six panes on the same reflection plane. Updating the view only on
// translation or a lighting change makes panning and zooming free of extra passes.
function glazing(root: T.Scene, facade: T.Group, context: T.Group, sky: T.Mesh) {
  const camera = new T.PerspectiveCamera();
  const layer = 1;
  camera.layers.set(layer);
  sky.layers.enable(layer);
  context.traverse((o) => o.layers.enable(layer));
  for (const o of root.children) if (o instanceof T.Light) o.layers.enable(layer);
  const mobile = matchMedia('(pointer:coarse)').matches;
  const target = new T.WebGLRenderTarget(1, 1, {
    colorSpace: T.SRGBColorSpace,
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
  });
  const last = new T.Vector3();
  let light = -1;
  function capture(renderer: T.WebGLRenderer, eye: T.Vector3) {
    if (last.equals(eye) && light === day.value) return;
    if (!reflectThroughGlass(camera, eye)) return;
    const width = Math.min(mobile ? 1664 : 3200, renderer.capabilities.maxTextureSize);
    target.setSize(width, Math.round((width * entry.height) / (entry.right - entry.left)));
    const prev = renderer.getRenderTarget();
    // A download can be requested indoors while the street is culled.
    const street = context.parent!;
    const visible = street.visible;
    try {
      street.visible = true;
      renderer.setRenderTarget(target);
      renderer.render(root, camera);
      last.copy(eye);
      light = day.value;
    } finally {
      street.visible = visible;
      renderer.setRenderTarget(prev);
    }
  }
  const glass = surface(
    'Entrance · smoke glass',
    `
    vec2 q=p.xy;
    if(bake) V=normalize(vec3(-5.125,1.62,10.)-p);
    float middle=step(abs(q.x+5.125),1.46);
    float center=mix(q.x<-5.125?-8.24:-1.775,-5.125,middle);
    float halfW=mix(q.x<-5.125?1.16:1.175,1.445,middle);
    float s=q.x-center;
    float edge=max(.0,min(min(abs(s),halfW-abs(s)),min(p.y,1.92-p.y)));
    float panel=hash(vec2(center,sign(s)));
    vec2 dirt=texture2D(grain,q*vec2(.137,.228)).rg-.5;
    float wash=field(q*vec2(13.,.93));
    // Subtle bowing at the edge of each sealed unit. Stay below the scale
    // of one window mullion even at an oblique angle.
    vec2 bend=vec2(sin(4.5*s+panel)*.00043, (panel-.5)*.0028+.0011*sin(q.y*2.75));
    bend+=dirt*vec2(.0001,.0005);
    vec2 st=vec2(1.-uv.x,uv.y)+bend;
    vec3 refl=pow(max(vec3(0.),texture2D(artwork,st).rgb),vec3(.45455));
    float angle=pow(1.-sat(abs(V.z)),4.);
    // The rear curtain and the warm ceiling reveal are behind the glass.
    // Their parallax runs opposite to the reflected street.
    vec2 back=q-.63*V.xy/max(.16,V.z);
    float folds=field(back*vec2(7.7,.31));
    float bar=smoothstep(.017,.028,abs(mod(back.x+.35,.9)-.45));
    float warm=.49*pool(back-vec2(center,1.72),vec2(.8,.51));
    warm+=.21*soft(abs(back.x-center)-.88,.088)*soft(back.y-.95,1.1);
    vec3 inner=(vec3(.045,.041,.043)+vec3(.51,.344,.197)*warm)*(.63+.46*folds)*(.65+.35*bar);
    inner+=vec3(.15,.107,.076)*soft(back.y-1.79,.013)*soft(back.x-center,.97);
    inner*=smoothstep(-.14,.45,back.y);
    float grazing=.074*soft(abs(s)-halfW+.09,.092)*soft(q.y-1.,.9);
    vec3 c=inner*(1.-angle)+vec3(1.,.81,.645)*grazing;
    c+=refl*vec3(.92,.977,1.)*mix(.652-.115*day+.042*panel,.954,angle);
    c+=.018*vec3(.52,.86,.925)+.036*(wash-.54)+.034*dirt.x;
    float soil=(1.-smoothstep(.0,.127,edge))+.64*soft(q.y-.148,.128);
    c+=soil*(.067*rough(q*246.)+.078*smoothstep(.13,.37,dirt.y)+.051*wash);
    c*=.54+.46*smoothstep(.027,.108,edge);
    c*=1.-.31*soft(q.y-1.88,.127);
    return c;
  `,
    0x3b454a,
    target.texture,
  );
  const pane = panel(
    facade,
    glass,
    (entry.left + entry.right) * 0.5,
    entry.height * 0.5,
    entry.z,
    entry.right - entry.left,
    entry.height,
  );
  pane.onBeforeRender = (renderer, _scene, view) => capture(renderer, view.position);
  // Use a reproducible front view for the non-interactive GLB.
  return (renderer: T.WebGLRenderer) => capture(renderer, new T.Vector3(entry.centre, 1.62, 10));
}

const bronze = surface(
  'Entrance · satin bronze',
  `
  vec2 q=vec2(p.x+p.z,p.y);
  float side=abs(N.x);
  float line=rough(q*vec2(1050.,5.))*.078+rough(q*vec2(309.,.72))*.059;
  vec3 R=reflect(-V,N);
  float sweep=.37+.19*R.y+.059*sin(9.*R.x+2.*p.x)+.046*sin(q.y*3.7);
  sweep+=.28*soft(R.x+.46,.138)+.26*soft(R.x-.23,.164)+.21*soft(R.y,.105);
  sweep+=.16*day+.175*soft(p.y-.4,.26);
  float shadow=(.66+.34*smoothstep(0.,.23,p.y))*(1.-.46*soft(p.y-1.94,.21));
  float edge=.27*soft(min(uv.x,1.-uv.x),.032);
  return (vec3(.81,.74,.66)*(sweep+edge)+vec3(.0,.024,.052)*R.y+line)*shadow*(1.-.34*side);
`,
  0x8d7a69,
);

const reveal = surface(
  'Entrance · mosaic reveal',
  `
  vec2 q=vec2(p.x+p.z,p.y);
  vec2 st=q/.047;
  vec2 f=fract(st)-.5;
  vec2 d=.5-abs(f);
  vec2 fw=max(vec2(.001),fwidth(st));
  vec2 seam=1.-smoothstep(vec2(.012)-fw*.5,vec2(.028)+fw*.5,d);
  seam*=1.-smoothstep(vec2(.28),vec2(.95),fw);
  float b=hash(floor(st));
  float glint=.048*cos(4.1*V.x+1.6*V.y+2.*b);
  float fall=.26*exp(-abs(p.y-1.887)*5.)+.18*exp(-p.y*6.);
  float rim=.083*(soft(d.y-.047,.033)*sign(f.y)-soft(d.x-.054,.041)*sign(f.x));
  float l=mix(.64,.77,day)-fall+.079*(b-.5)+glint+rim+.047*rough(q*335.);
  l*=1.-.26*max(seam.x,seam.y);
  return l*vec3(1.,.94,.865)*(.76+.24*abs(N.z));
`,
  0xbcafa4,
);

const metal = surface(
  'Entrance · brushed canopy',
  `
  vec2 q=vec2(p.x+p.z,p.y);
  float x=p.x+5.125;
  float side=abs(N.x);
  float light=field(q*vec2(.94,2.7))-.5;
  vec3 R=reflect(-V,N);
  float angle=R.x+light*.048+.008*sin(q.x*5.);
  float edge=abs(p.y-2.111);
  float strip=R.y+.096*sq(edge/.183)+.014*light;
  float fine=.094*rough(q*vec2(3.,780.))+.056*rough(q*vec2(6.,241.));
  float streak=.014*rough(q*vec2(78.,.86))+.051*light;
  vec3 c=vec3(.245,.206,.18)+.062*day;
  c+=vec3(.128,.128,.151)*soft(strip-.02,.14);
  c+=vec3(.194,.171,.153)*soft(angle+.64,.163);
  c+=vec3(.112,.127,.158)*soft(strip-.063,.046);
  c+=vec3(.092,.079,.059)*soft(x-.63,.3)*soft(edge,.138);
  c+=vec3(.124,.15,.19)*soft(angle-.43,.24);
  c+=vec3(.309,.261,.214)*soft(abs(x)-1.693,.298);
  c+=vec3(.101,.078,.057)*soft(x+.22,1.28);
  c+=fine+streak+.063*soft(angle+.36,.039);
  c-=.13*soft(edge-.169,.018)+.051*soft(x+.823,.151);
  c+=.22*soft(edge-.182,.006)+.019*rough(q*400.);
  return c*(1.-.26*side);
`,
  0x786859,
);

const rubber = solid(0x141315, 0.78);
const dark = solid(0x382e29, 0.32, 0.71);
const polished = solid(0xd3c1a9, 0.22, 0.81);
const nickel = solid(0xbeb4a7, 0.34, 0.63);

function canopy(g: T.Group) {
  const x = entry.centre;
  // A folded fascia with a narrow shadow joint, rolled lips and recessed soffit.
  bevel(g, dark, x, 2.111, 0.279, 3.597, 0.368, 0.703, 0.006);
  panel(g, metal, x, 2.111, 0.632, 3.594, 0.363);
  for (const s of [-1, 1]) {
    panel(g, metal, x + s * 1.7995, 2.111, 0.28, 0.702, 0.363, s * half);
    box(g, nickel, x, 2.111 + s * 0.182, 0.632, 3.593, 0.003, 0.003);
    box(g, polished, x + s * 1.795, 2.111, 0.633, 0.004, 0.359, 0.004);
    box(g, dark, x + s * 1.688, 2.111, 0.6328, 0.003, 0.36, 0.002);
    box(g, nickel, x + s * 1.691, 2.111, 0.6328, 0.002, 0.36, 0.002);
    for (const y of [1.958, 2.264]) {
      const fixing = mesh(g, new T.CylinderGeometry(0.006, 0.006, 0.002, 14), nickel, x + s * 1.739, y, 0.634);
      fixing.rotation.x = half;
    }
  }
  box(g, rubber, x, 1.925, 0.267, 3.551, 0.012, 0.65);
  box(g, bronze, x, 1.917, 0.273, 3.485, 0.006, 0.592);
  box(g, nickel, x, 1.916, 0.574, 3.505, 0.008, 0.008);
  for (const dx of [-1.1, 1.1]) {
    mesh(g, new T.CylinderGeometry(0.044, 0.044, 0.006, 36), dark, x + dx, 1.913, 0.25);
    mesh(g, new T.CylinderGeometry(0.029, 0.029, 0.003, 36), led, x + dx, 1.909, 0.25);
  }
}

function pulls(g: T.Group) {
  const posts = rods(polished, 24),
    washers = rods(rubber, 32),
    mounts = rods(nickel, 32);
  const x = entry.centre;
  // Two split arcs, each anchored to its own door stile with a pair of standoffs.
  const arc = new T.TorusGeometry(0.158, 0.015, 18, 64, Math.PI - 0.214);
  for (const s of [-1, 1]) {
    const handle = mesh(g, arc, polished, x + s * 0.004, 0.967, -0.009);
    handle.rotation.z = (s === 1 ? -half : half) + 0.107;
    for (const dy of [-1, 1]) {
      const xx = x + s * 0.032,
        y = 0.967 + dy * 0.156;
      washers.put(xx, y, -0.111, 0.023, 0.005, 0.023, half);
      mounts.put(xx, y, -0.105, 0.021, 0.01, 0.021, half);
      posts.put(xx, y, -0.055, 0.0108, 0.094, 0.0108, half);
      mounts.put(xx, y, -0.093, 0.014, 0.009, 0.014, half);
      mounts.put(xx, y, -0.019, 0.013, 0.009, 0.013, half);
    }
  }
  for (const batch of [posts, washers, mounts]) batch.finish(g);
}

export function storefront(root: T.Scene, building: T.Group, context: T.Group, sky: T.Mesh, pearl: T.Material) {
  const g = group(building, 'Entrance · glazed bays');
  const prepare = glazing(root, g, context, sky);
  const seal = boxes(rubber),
    satin = boxes(bronze),
    edge = boxes(nickel),
    rails = boxes(dark),
    stud = rods(polished, 12);
  for (const [index, [a, b]] of bays.entries()) {
    const center = (a + b) / 2,
      w = b - a,
      door = index === 1;
    // Lined reveals, with a real return to the glazing depth on every jamb.
    for (const [x, s] of [
      [a, 1],
      [b, -1],
    ]) {
      panel(g, door ? reveal : pearl, x, 1, -0.101, 0.204, 2, s * half);
      const jamb = x + s * 0.039;
      seal.put(jamb, 0.96, -0.164, 0.091, 1.92, 0.041);
      satin.put(jamb, 0.96, -0.113, 0.067, 1.92, 0.083);
      edge.put(jamb + s * 0.031, 0.96, -0.069, 0.005, 1.92, 0.006);
      rails.put(jamb - s * 0.026, 0.96, -0.068, 0.005, 1.92, 0.007);
      for (const y of [0.115, 0.938, 1.796]) stud.put(jamb, y, -0.069, 0.0045, 0.003, 0.0045, half);
    }
    for (const [y, h] of [
      [0.063, 0.114],
      [1.871, 0.091],
    ]) {
      seal.put(center, y, -0.17, w - 0.094, h + 0.023, 0.038);
      (door ? rails : satin).put(center, y, -0.13, w - 0.138, h, 0.076);
      edge.put(center, y + (y < 1 ? 1 : -1) * (h / 2 - 0.004), -0.091, w - 0.144, 0.005, 0.006);
      rails.put(center, y - 0.019, -0.091, w - 0.145, 0.003, 0.004);
    }
    for (const s of [-1, 1]) {
      const x = center + s * 0.0345;
      seal.put(x, 0.97, -0.166, 0.078, 1.714, 0.04);
      (door ? rails : satin).put(x, 0.97, -0.133, 0.063, 1.706, 0.058);
      edge.put(x + s * 0.029, 0.97, -0.103, door ? 0.0025 : 0.004, 1.704, 0.004);
      for (const y of [0.234, 1.568]) {
        const length = w * 0.5 - 0.134;
        if (!door) {
          const xc = center + s * w * 0.249;
          seal.put(xc, y, -0.172, length, 0.029, 0.021);
          satin.put(xc, y, -0.152, length, 0.02, 0.023);
          edge.put(xc, y + 0.009, -0.139, length, 0.002, 0.004);
        }
        // Flush hinge plates on the outside jambs.
        const hinge = center + s * (w / 2 - 0.086);
        rails.put(hinge, y, -0.117, 0.05, 0.091, 0.035);
        edge.put(hinge, y, -0.099, 0.043, 0.081, 0.002);
        for (const dy of [-0.025, 0.025]) stud.put(hinge, y + dy, -0.097, 0.0038, 0.004, 0.0038, half);
      }
      if (!door) {
        for (const dy of [-0.205, 0.205]) rails.put(x, 0.932 + dy, -0.049, 0.019, 0.018, 0.117);
        bevel(g, nickel, x, 0.932, 0.008, 0.021, 0.49, 0.028, 0.005);
      }
    }
    seal.put(center, 0.012, -0.035, w, 0.023, 0.301);
    satin.put(center, 0.026, -0.034, w, 0.01, 0.293);
    for (const z of [-0.043, -0.02, 0.003, 0.026, 0.049, 0.072])
      rails.put(center, 0.031, z, w - 0.023, 0.002, 0.006);
    rails.put(center, 1.958, -0.107, w, 0.084, 0.199);
    satin.put(center, 1.94, -0.004, w, 0.058, 0.01);
    edge.put(center, 1.916, 0.002, w, 0.004, 0.002);
  }
  // Give the jambs their exact widths. The two piers are not the same size.
  for (const [left, right] of [
    [bays[0][1], bays[1][0]],
    [bays[1][1], bays[2][0]],
  ]) {
    const side = left < entry.centre ? 1 : -1;
    const width = right - left;
    panel(g, pearl, (left + right) * 0.5 - side * 0.05, 1, 0, width - 0.1, 2);
    panel(g, reveal, (left + right) * 0.5 + (side * (width - 0.1)) / 2, 1, 0, 0.1, 2);
    edge.put((left + right) * 0.5 + side * (width / 2 - 0.1), 1, 0.001, 0.006, 2, 0.004);
  }
  for (const b of [seal, satin, edge, rails, stud]) b.finish(g);
  canopy(g);
  pulls(g);
  return prepare;
}
