// Seeded separately so adding flowers never moves the rocks or lotus beds.
import * as THREE from 'three';
import specimens from '../wildflowers.json' with {type:'json'};

function nearFocus(x, z, {cam, at}) {
  const dx = at[0] - cam[0], dz = at[2] - cam[2];
  const t = THREE.MathUtils.clamp(((x-cam[0])*dx + (z-cam[2])*dz) / (dx*dx + dz*dz || 1), 0, 1);
  return Math.hypot(x-cam[0]-dx*t, z-cam[2]-dz*t) < .8;
}

export function shoreFlowers(ctx, site, lines, grad, nearLens) {
  const r = ctx.rng('shore-flowers');
  const centers = [], patches = specimens.map(() => []);
  const bridgeX = site.L.bridge?.north[0] ?? 10;
  const allowed = (x,z) => {
    if (site.wallZone?.(x,z) || (Math.abs(x-bridgeX)<4 && z>3 && z<30)) return false;
    const y = site.floorY(x,z) - site.waterY;
    if (y < .09 || y > .95 || site.sd(x,z) >= 0 || nearLens(x,z,1.2)) return false;
    return !site.camPaths.some(path => path.hero && nearFocus(x,z,path.hero));
  };
  for (const line of lines) {
    for (let i=0; i<line.length && centers.length<24; i+=8) {
      const [x0,z0] = line[i], [gx,gz] = grad(x0,z0);
      const dist = r.range(.72,1.5), x = x0-gx*dist, z = z0-gz*dist;
      if (!allowed(x,z) || centers.some(([a,b])=>Math.hypot(a-x,b-z)<4)) continue;
      centers.push([x,z]);
      const main = r.chance(.55) ? 0 : 1;
      for (let j=0; j<7; j++) {
        const px = x+r.range(-.65,.65), pz = z+r.range(-.65,.65);
        if (!allowed(px,pz)) continue;
        const stem = new THREE.Object3D();
        stem.position.set(px,site.floorY(px,pz)-.025,pz);
        stem.rotation.y = r.range(0,Math.PI*2);
        stem.scale.setScalar(r.range(.85,1.25));
        stem.updateMatrix();
        patches[j<4 ? main : j===4 ? 1-main : j-3].push(stem.matrix);
      }
    }
  }
  return specimens.map((json,i) => {
    const geometry = new THREE.BufferGeometryLoader().parse(json);
    geometry.computeVertexNormals();
    const material = ctx.mat.phys({vertexColors:true,side:THREE.DoubleSide,roughness:.8}, {
      vertexWorld: `wPos4.xz += uWindDir * uWindStrength * .055 * position.y * position.y
        * sin(uTime * 1.4 + dot(wPos4.xz, vec2(.6,.4)));`
    });
    const mesh = new THREE.InstancedMesh(geometry,material,patches[i].length);
    mesh.name = json.name;
    mesh.receiveShadow = true;
    patches[i].forEach((matrix,j)=>mesh.setMatrixAt(j,matrix));
    mesh.computeBoundingSphere();
    mesh.boundingSphere.radius += .2;
    return mesh;
  });
}
