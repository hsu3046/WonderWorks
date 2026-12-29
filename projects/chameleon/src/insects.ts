// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Living insect swarm (canopy flies, amber moths, desert beetles, glowing fireflies)
// that orbit the diorama and periodically drift near the chameleon to trigger hunts.
import {
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Shape,
  ShapeGeometry,
  type Object3D,
  SphereGeometry,
  Vector3,
} from 'three';
import type {BiomeConfig} from './biomes.ts';

interface InsectAgent {
  readonly group: Group;
  readonly leftWing: Mesh;
  readonly rightWing: Mesh;
  readonly position: Vector3;
  readonly velocity: Vector3;
  readonly home: Vector3;
  phase: number;
  speed: number;
  lureTarget: Vector3 | null;
  lureTimer: number;
  caught: boolean;
  carried: boolean;
  respawnTimer: number;
}

export class InsectSystem {
  public readonly root = new Group();
  private readonly agents: InsectAgent[] = [];
  private readonly disposables: Array<{dispose: () => void}> = [];
  private bodyMat: MeshStandardMaterial;
  private wingMat: MeshBasicMaterial;
  private biome: BiomeConfig;

  constructor(biome: BiomeConfig, count = 7) {
    this.biome = biome;
    this.bodyMat = new MeshStandardMaterial({
      color: biome.insectColor,
      emissive: biome.insectGlow ? biome.insectColor : 0x101410,
      emissiveIntensity: biome.insectGlow ? 2.4 : 0.15,
      roughness: 0.35,
    });
    this.wingMat = new MeshBasicMaterial({
      color: biome.insectGlow ? 0xfff5c0 : 0xeef5eb,
      transparent: true,
      opacity: 0.73,
      depthWrite: false,
      side: DoubleSide,
    });

    const bodyGeo = new SphereGeometry(0.0066, 12, 9);
    bodyGeo.scale(0.9, 0.93, 2.85);
    const thorax = new SphereGeometry(0.0078, 12, 9);
    const shell = new MeshStandardMaterial({color: 0x40301e, roughness: 0.46});
    const wing = new Shape();
    wing.moveTo(0, 0);
    wing.bezierCurveTo(0.006, 0.014, 0.038, 0.027, 0.041, 0.016);
    wing.bezierCurveTo(0.043, 0.009, 0.034, 0.002, 0.026, -0.001);
    wing.bezierCurveTo(0.032, -0.017, 0.01, -0.023, 0, 0);
    const wingGeo = new ShapeGeometry(wing, 8);
    wingGeo.rotateX(Math.PI / 2);
    this.wingMat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
        varying vec2 veinUv;`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
        veinUv=position.xz;`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
        varying vec2 veinUv;`,
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
        float ray=sin(atan(veinUv.y,veinUv.x)*27.+400.*veinUv.y*veinUv.x);
        float border=smoothstep(.83,.985,abs(ray));
        float eye=length((veinUv-vec2(.03,.011))*vec2(.85,1.));
        diffuseColor.rgb*=mix(vec3(.98,.79,.50),vec3(.22,.12,.062),
          max(.65*border,1.-smoothstep(.0022,.003,eye)));
        `,
        );
    };
    this.disposables.push(this.bodyMat, this.wingMat, bodyGeo, thorax, shell, wingGeo);

    for (let i = 0; i < count; i++) {
      const group = new Group();
      const body = new Mesh(bodyGeo, this.bodyMat);
      const leftWing = new Mesh(wingGeo, this.wingMat);
      const rightWing = new Mesh(wingGeo, this.wingMat);
      rightWing.scale.x = -1;
      leftWing.position.set(0.002, 0.004, 0.005);
      rightWing.position.set(-0.002, 0.004, 0.005);
      const chest = new Mesh(thorax, shell);
      chest.position.z = 0.008;
      const head = new Mesh(thorax, shell);
      head.scale.setScalar(0.66);
      head.position.z = 0.016;
      group.add(body, chest, head, leftWing, rightWing);
      this.root.add(group);

      const angle = (i / count) * Math.PI * 2;
      const rad = 1.4 + (i % 3) * 0.65;
      const home = new Vector3(Math.cos(angle) * rad, 0.25 + ((i * 0.47) % 1.4), Math.sin(angle) * rad);
      this.agents.push({
        group,
        leftWing,
        rightWing,
        position: home.clone(),
        velocity: new Vector3(),
        home,
        phase: i * 1.93,
        speed: 0.8 + (i % 4) * 0.18,
        lureTarget: null,
        lureTimer: 0,
        caught: false,
        carried: false,
        respawnTimer: 0,
      });
    }
  }

  public applyBiome(biome: BiomeConfig): void {
    this.biome = biome;
    this.clearLures();
    this.bodyMat.color.setHex(biome.insectColor);
    this.bodyMat.emissive.setHex(biome.insectGlow ? biome.insectColor : 0x101410);
    this.bodyMat.emissiveIntensity = biome.insectGlow ? 2.4 : 0.15;
    this.wingMat.color.setHex(biome.insectGlow ? 0xfff5c0 : 0xeef5eb);
  }

  public clearLures(): void {
    for (const agent of this.agents) agent.lureTarget = null;
  }

  /** Direct an available insect to hover near a specific world point (used for hints or Observe feeding). */
  public lureTo(targetWorld: Vector3, duration = 6.5): boolean {
    const candidate = this.agents.find((a) => !a.caught && !a.lureTarget) ?? this.agents.find((a) => !a.caught);
    if (!candidate) return false;
    candidate.lureTarget = targetWorld.clone();
    candidate.lureTimer = duration;
    // Bring it within gliding range if it's far away so the player sees it fly in cleanly
    if (candidate.position.distanceTo(targetWorld) > 2.6) {
      const dir = new Vector3().subVectors(candidate.position, targetWorld).normalize();
      candidate.position.copy(targetWorld).addScaledVector(dir, 2.2);
    }
    return true;
  }

  /**
   * Step insect flight and return the closest live insect to the chameleon's head
   * (plus a callback to mark it caught when a ballistic tongue strike lands).
   */
  public update(
    time: number,
    dt: number,
    chameleonHeadPos: Vector3,
    reducedMotion: boolean,
    forward: Vector3,
  ): {nearest: Vector3 | null; distance: number; lured: boolean; catchNearest: ((tip: Object3D) => () => void) | null} {
    let bestAgent: InsectAgent | null = null;
    let bestDist = Infinity;

    for (const a of this.agents) {
      if (a.carried) continue;
      if (a.caught) {
        a.respawnTimer -= dt;
        a.group.visible = false;
        if (a.respawnTimer <= 0) {
          a.caught = false;
          a.lureTarget = null;
          a.position.copy(a.home).add(new Vector3(0, 1.2, 0));
          a.group.position.copy(a.position);
          a.group.visible = true;
        }
        continue;
      }

      a.group.visible = true;
      const hover = new Vector3(
        Math.sin(time * a.speed * 1.1 + a.phase) * 0.55,
        Math.sin(time * a.speed * 1.7 + a.phase * 1.4) * 0.28,
        Math.cos(time * a.speed * 0.95 + a.phase * 0.7) * 0.55,
      );

      let goal: Vector3;
      if (a.lureTarget) {
        a.lureTimer -= dt;
        goal = a.lureTarget.clone().addScaledVector(hover, 0.085);
        if (a.lureTimer <= 0) a.lureTarget = null;
      } else {
        goal = a.home.clone().add(hover);
      }

      const steer = goal.sub(a.position);
      const maxAccel = a.lureTarget ? 3.8 : 1.7;
      a.velocity.lerp(steer.multiplyScalar(a.lureTarget ? 1.85 : 1.1), Math.min(1, dt * maxAccel));
      const speedScale = reducedMotion ? 0.45 : 1;
      a.position.addScaledVector(a.velocity, dt * speedScale);
      a.group.position.copy(a.position);

      if (a.velocity.lengthSq() > 1e-4) {
        a.group.lookAt(a.position.clone().add(a.velocity));
      }

      // Rapid insect wing flutter
      const flap = Math.sin(time * (this.biome.insectGlow ? 28 : 54) + a.phase * 5) * 0.88;
      a.leftWing.rotation.z = flap;
      a.rightWing.rotation.z = -flap;

      const d = a.position.distanceTo(chameleonHeadPos);
      // Only insects in front can enter the binocular hunting cone.
      const alignment = hover.subVectors(a.position, chameleonHeadPos).dot(forward) / Math.max(0.001, d);
      if (alignment < 0.86 || d < 0.26) continue;
      if ((!bestAgent?.lureTarget && a.lureTarget) || (!!a.lureTarget === !!bestAgent?.lureTarget && d < bestDist)) {
        bestDist = d;
        bestAgent = a;
      }
    }

    if (!bestAgent) {
      return {nearest: null, distance: Infinity, lured: false, catchNearest: null};
    }

    const chosen = bestAgent;
    return {
      nearest: chosen.position,
      distance: bestDist,
      lured: !!chosen.lureTarget,
      catchNearest: (tip) => {
        chosen.caught = true;
        chosen.lureTarget = null;
        chosen.respawnTimer = 4.5 + Math.random() * 3.5;
        chosen.carried = true;
        tip.attach(chosen.group);
        chosen.group.position.set(0, 0, 0);
        return () => {
          this.root.add(chosen.group);
          chosen.group.scale.setScalar(1);
          chosen.group.visible = false;
          chosen.carried = false;
        };
      },
    };
  }

  public dispose(): void {
    for (const d of this.disposables) d.dispose();
  }
}
