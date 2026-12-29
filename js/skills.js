// Habilidades dos monstrinhos, poder de cada personagem e os efeitos visuais.
import * as THREE from "three";
import { girth } from "./monsters.js";

/** Poder do comandante. Funciona mesmo sem nenhum bicho por perto. */
export const POWERS = {
  carlo: { icon: "✨", name: "Luz do bem", kind: "shield", time: 6, heal: 15, cd: 40, color: "#fff0a8" },
  terezinha: { icon: "🌹", name: "Chuva de rosas", kind: "heal", heal: 50, cd: 40, color: "#ff5f7a" },
  bilu: { icon: "👆", name: "Toque luminoso", kind: "area", dmg: 1, r: 9, stun: 4, heal: 25, cd: 40, color: "#ffa04a" },
  miguel: { icon: "⚔️", name: "Espada celestial", kind: "area", dmg: 7, r: 7, push: 5, cd: 35, color: "#ffe27a" }
};

const RING = new THREE.RingGeometry(.86, 1, 40).rotateX(-Math.PI / 2);
const SPARK = new THREE.IcosahedronGeometry(.09, 0);
const PILLAR = new THREE.CylinderGeometry(.35, .5, 1, 10, 1, true).translate(0, .5, 0);

/** Formas que aparecem, crescem e somem sozinhas. */
export class Effects {
  constructor(scene) {
    this.scene = scene;
    this.list = [];
    this.bubble = new THREE.Mesh(new THREE.SphereGeometry(1.35, 24, 16), new THREE.MeshBasicMaterial({ color: "#fff0a8", transparent: true, opacity: .22, depthWrite: false }));
    this.bubble.visible = false;
    scene.add(this.bubble);
  }
  add(geometry, color, life, step, shared = true) {
    const material = new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geometry, material);
    this.scene.add(mesh);
    this.list.push({ mesh, life, age: 0, step, shared });
    return mesh;
  }
  ring(at, color, r) {
    this.add(RING, color, .55, (mesh, t) => { mesh.scale.setScalar(.3 + r * t); mesh.material.opacity = .85 * (1 - t); }).position.set(at.x, at.y + .15, at.z);
  }
  burst(at, color, count = 12, spread = 3) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2, v = new THREE.Vector3(Math.cos(a) * spread * Math.random(), 2 + Math.random() * 3, Math.sin(a) * spread * Math.random());
      const from = new THREE.Vector3(at.x, at.y + .6, at.z);
      this.add(SPARK, color, .8, (mesh, t) => {
        mesh.position.copy(from).addScaledVector(v, t);
        mesh.position.y -= 4 * t * t;
        mesh.material.opacity = 1 - t;
      });
    }
  }
  /** Raio em zigue-zague entre dois pontos. */
  lightning(from, to, color) {
    const points = Array.from({ length: 8 }, (_, i) => {
      const p = new THREE.Vector3().lerpVectors(from, to, i / 7);
      return i && i < 7 ? p.add(new THREE.Vector3(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(.9)) : p;
    });
    const path = new THREE.CurvePath();
    for (let i = 0; i < 7; i++) path.add(new THREE.LineCurve3(points[i], points[i + 1]));
    this.add(new THREE.TubeGeometry(path, 21, .055, 4), color, .32, (mesh, t) => mesh.material.opacity = t < .3 || t > .5 ? 1 - t : .3, false);
  }
  pillar(at, color, r) {
    this.add(PILLAR, color, .6, (mesh, t) => { mesh.scale.set(r * (1 - t * .7), 16, r * (1 - t * .7)); mesh.material.opacity = .7 * (1 - t); }).position.copy(at);
  }
  breath(from, to, color) {
    for (let i = 0; i < 22; i++) {
      const delay = i / 22 * .5, end = to.clone().add(new THREE.Vector3(Math.random() - .5, Math.random() * .8, Math.random() - .5).multiplyScalar(2.6));
      this.add(SPARK, i % 3 ? color : "#ffffff", .9, (mesh, t) => {
        const k = THREE.MathUtils.clamp((t - delay) / .5, 0, 1);
        mesh.visible = k > 0;
        mesh.position.lerpVectors(from, end, k);
        mesh.scale.setScalar(1 + k * 4);
        mesh.material.opacity = .8 * (1 - k);
      });
    }
  }
  update(dt, player, shield) {
    this.list = this.list.filter(e => {
      e.age += dt;
      const t = Math.min(1, e.age / e.life);
      e.step(e.mesh, t);
      if (t < 1) return true;
      this.scene.remove(e.mesh);
      e.mesh.material.dispose();
      if (!e.shared) e.mesh.geometry.dispose();
      return false;
    });
    this.bubble.visible = shield > 0;
    if (shield > 0) {
      this.bubble.position.set(player.x, player.y + 1, player.z);
      this.bubble.material.opacity = shield < 1.5 ? .1 + Math.abs(Math.sin(shield * 8)) * .15 : .22;
    }
  }
}

/**
 * Executa uma habilidade. source: de onde sai; bonus: multiplicador do nível.
 * Sem inimigos por perto ela sai do mesmo jeito, para a frente do jogador.
 */
export function cast(game, skill, source, color, bonus = 1) {
  const { effects } = game, tint = skill.color ?? color, from = source.clone().setY(source.y + .7);
  const foes = game.foes.filter(e => e.hp > 0 && e.root.position.distanceTo(source) < 14 && !game.world.wallBetween(source, e.root.position))
    .sort((a, b) => a.root.position.distanceTo(source) - b.root.position.distanceTo(source));
  const facing = game.controller.avatar.rotation.y;
  const ahead = new THREE.Vector3(game.player.x + Math.sin(facing) * 5, 0, game.player.z + Math.cos(facing) * 5);
  ahead.y = game.world.groundAt(ahead.x, ahead.z);
  const chest = e => e.root.position.clone().setY(e.root.position.y + (e.king ? 1.8 : .7 * (e.size ?? 1)));
  const hit = e => game.damage(e, (skill.dmg ?? 0) * bonus, { push: skill.push, stun: skill.stun, from: source });
  const around = (center, r) => foes.filter(e => Math.hypot(e.root.position.x - center.x, e.root.position.z - center.z) < r + (e.king ? 1 : girth(e)));

  if (skill.heal) game.healTeam(skill.heal * bonus);
  if (skill.kind === "bolt") {
    const targets = foes.slice(0, skill.targets ?? 1);
    if (!targets.length) game.shoot(tint, .24, from, () => ahead, .4, .5, () => effects.burst(ahead, tint));
    targets.forEach((e, i) => game.shoot(tint, .24, from, () => chest(e), .3 + i * .08, .4, () => { effects.burst(e.root.position, tint, 8); hit(e); }));
  } else if (skill.kind === "chain") {
    let last = from;
    for (const e of foes.slice(0, skill.targets)) { const to = chest(e); effects.lightning(last, to, tint); hit(e); last = to; }
    if (last === from) effects.lightning(from, ahead, tint);
  } else if (skill.kind === "strike") {
    const at = foes[0]?.root.position.clone() ?? ahead;
    effects.pillar(at, tint, 1 + skill.r * .3);
    effects.ring(at, tint, skill.r);
    effects.burst(at, tint, 16, skill.r);
    around(at, skill.r).forEach(hit);
  } else if (skill.kind === "breath") {
    const at = foes[0]?.root.position ?? ahead, aim = Math.atan2(at.x - source.x, at.z - source.z);
    effects.breath(from, at.clone().setY(at.y + .6), tint);
    foes.filter(e => {
      const p = e.root.position, turn = Math.atan2(p.x - source.x, p.z - source.z) - aim;
      return p.distanceTo(source) < skill.r + 1 + girth(e) && Math.cos(turn) > .75;
    }).forEach(hit);
  } else if (skill.kind === "area") {
    effects.ring(source, tint, skill.r);
    effects.burst(source, tint, 18, skill.r);
    around(source, skill.r).forEach(hit);
  } else if (skill.kind === "heal") {
    effects.ring(game.player, tint, 3);
    effects.burst(game.player, tint, 24, 2.5);
  } else if (skill.kind === "shield") {
    game.shield = skill.time;
    effects.bubble.material.color.set(tint);
  } else if (skill.kind === "speed") {
    game.controller.boost = skill.time;
    effects.burst(game.player, tint, 14, 1.5);
  }
}
