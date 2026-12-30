// Pesca animada: arremesso, boia na água, fisgada e o peixe saltando até a mão.
import * as THREE from "three";
import { Kit } from "./kit.js";
import { SEA, PIER } from "./world.js";

const CAST = .9, BITE = .6, PULL = .8, SHOW = 1.6; // segundos de cada parte; a espera varia
const LUCK = .75, POINTS = 14;
const { clamp, lerp, smoothstep } = THREE.MathUtils;

function makeFish() {
  const k = new Kit();
  k.round(.17, .26, .46, 0, 0, 0, "#4fa8e0", .08).round(.13, .1, .36, 0, -.09, .02, "#e6f6ff", .04);
  k.add(new THREE.ConeGeometry(.15, .22, 4), "#ffb13d", 0, 0, -.32, { rx: Math.PI / 2 }).round(.03, .13, .18, 0, .16, -.02, "#ffb13d", .012);
  for (const s of [-1, 1]) k.round(.03, .07, .07, s * .085, .04, .14, "#ffffff", .012).round(.03, .04, .04, s * .092, .04, .148, "#20242c", .01).round(.03, .06, .12, s * .1, -.04, -.02, "#ffb13d", .012);
  return k.build();
}

export class Fishing {
  constructor(game) {
    this.game = game; // a sobrevivência
    this.t = -1; // parado
    this.bobber = new Kit().blob(.11, 0, 0, 0, "#e8483c", { detail: 2 }).cylinder(.112, .112, .04, 0, 0, 0, "#ffffff", 14).cylinder(.018, .018, .2, 0, .15, 0, "#ffffff", 6).build();
    this.fish = makeFish();
    this.line = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: "#ffffff", transparent: true, opacity: .85 }));
    this.line.geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(POINTS * 3), 3));
    this.line.frustumCulled = false;
    for (const part of [this.bobber, this.fish, this.line]) { part.visible = false; game.scene.add(part); }
  }
  get busy() { return this.t >= 0; }

  /** Há água ao alcance da vara? Devolve onde a boia cai. */
  spot() {
    const { player: p, world, controller } = this.game;
    if (Math.abs(p.x) < 3 && p.z > PIER + 16) return new THREE.Vector3(Math.sin(controller.avatar.rotation.y) < 0 ? -6.3 : 6.3, SEA, p.z);
    if (world.lakeDistance(p.x, p.z) >= 3) return null;
    const lake = world.nearestLake(p.x, p.z), dx = p.x - lake.x, dz = p.z - lake.z, d = Math.hypot(dx, dz) || 1;
    return new THREE.Vector3(lake.x + dx / d * (lake.r - 3), SEA, lake.z + dz / d * (lake.r - 3));
  }
  start() {
    this.goal = this.spot();
    if (!this.goal || this.busy) return;
    this.t = 0;
    this.wait = 1.6 + Math.random() * 1.2;
    this.lucky = Math.random() < LUCK;
    this.done = {}; // efeitos que acontecem uma vez só
  }
  stop() {
    this.t = -1;
    this.bobber.visible = this.fish.visible = this.line.visible = false;
    this.game.controller.character.angling = null;
  }
  once(name, run) { if (!this.done[name]) { this.done[name] = true; run(); } }

  update(dt) {
    if (!this.busy || dt <= 0) return;
    const { game, goal, bobber, fish } = this, { effects, controller, player } = game, { character, avatar } = controller;
    if (game.vehicles.driving) return this.stop();
    const t = this.t += dt, bite = CAST + this.wait, pull = bite + BITE, show = pull + PULL, end = show + (this.lucky ? SHOW : .35);
    if (t >= end) return this.stop();

    // Olha para a água; com o peixe na mão, vira para a câmera.
    const turn = (this.lucky && t > show ? controller.yaw : Math.atan2(goal.x - player.x, goal.z - player.z)) - avatar.rotation.y;
    avatar.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-12 * dt));
    // raise: quanto o braço levanta a vara; bend: força na ponta; show: mão esquerda exibindo o peixe.
    const pose = character.angling = { raise: .62, bend: 0, show: 0, reel: 0 };
    avatar.updateMatrixWorld(true);
    const tip = character.rodTip();

    if (t < CAST) { // vara atrás, depois à frente
      pose.raise = lerp(lerp(.62, 2.5, smoothstep(t, 0, CAST * .45)), .62, smoothstep(t, CAST * .45, CAST * .65));
      const k = clamp((t - CAST * .55) / (CAST * .45), 0, 1);
      this.from = k > 0 ? this.from ?? tip.clone() : null;
      if (k > 0) bobber.position.lerpVectors(this.from, goal, k).y += Math.sin(k * Math.PI) * 1.2;
      else bobber.position.copy(tip).y -= .3;
    } else if (t < bite) { // boiando; de vez em quando uma beliscada
      this.once("splash", () => this.splash(1.1));
      const w = t - CAST, nibble = Math.max(0, Math.sin(w * 3.4 - 1)) ** 12;
      bobber.position.copy(goal).y += .04 + Math.sin(w * 4) * .035 - nibble * .13;
      bobber.rotation.z = Math.sin(w * 2.3) * .16 + nibble * .4;
      pose.bend = nibble * .12;
      if (nibble > .9) this.once(`nibble${Math.floor(w * 3.4 / 6)}`, () => effects.ring(goal, "#d6f3ff", .7));
    } else if (t < pull) { // fisgou!
      this.once("bite", () => { this.splash(1.6); game.toast("❗ Fisgou! Puxa!"); });
      const w = t - bite;
      bobber.position.copy(goal);
      bobber.position.x += Math.sin(w * 31) * .1;
      bobber.position.y -= .16;
      Object.assign(pose, { raise: .8 + Math.sin(w * 38) * .06, bend: .5, reel: w * 16 });
    } else if (t < show) { // o peixe (ou só a boia) sai da água em arco
      this.once("pull", () => this.splash(2));
      const k = (t - pull) / PULL, to = this.lucky ? character.leftHand() : tip;
      Object.assign(pose, { raise: lerp(.8, 1.6, smoothstep(k, 0, .4)), bend: .5 * (1 - k), reel: k * 14, show: this.lucky ? smoothstep(k, .35, .95) : 0 });
      const p = this.lucky ? fish.position : bobber.position;
      p.lerpVectors(goal, to, k).y += Math.sin(k * Math.PI) * 1.5;
      if (this.lucky) {
        fish.rotation.set(Math.sin(t * 24) * .5, avatar.rotation.y + Math.PI + k * Math.PI * 1.5, Math.sin(t * 30) * .4);
        bobber.position.copy(p).y += .3;
      }
    } else { // mostra o peixe, ou a boia volta vazia
      this.once("catch", () => {
        if (this.lucky) {
          game.bag.reward("fish", 1);
          effects.burst(fish.position, "#8fe0ff", 14, 1.4);
        }
        game.toast(this.lucky ? "🐟 Você pescou um peixe!" : "O peixe escapou… tente de novo");
        game.changed();
      });
      const left = end - t;
      Object.assign(pose, { raise: 1, show: this.lucky ? 1 : 0 });
      fish.position.copy(character.leftHand());
      fish.rotation.set(-Math.PI / 2 + Math.sin(t * 20) * .12, avatar.rotation.y, Math.sin(t * 26) * .25);
      fish.scale.setScalar(clamp(left / .25, .001, 1));
      bobber.position.copy(tip).y -= .3;
    }
    if (t < show) fish.scale.setScalar(1);
    fish.visible = this.lucky && t >= pull;
    bobber.visible = true;
    this.drawLine(tip, bobber.position, t < CAST || t >= bite ? .05 : .45);
  }
  splash(size) {
    const { effects } = this.game, at = this.goal;
    effects.ring(at, "#e4f8ff", size);
    effects.burst(at.clone().setY(at.y - .5), "#c9efff", Math.round(size * 7), size * .7);
  }
  /** Linha da ponta da vara até a boia, com uma barriga no meio. */
  drawLine(a, b, sag) {
    const { position } = this.line.geometry.attributes;
    for (let i = 0; i < POINTS; i++) {
      const k = i / (POINTS - 1);
      position.setXYZ(i, lerp(a.x, b.x, k), lerp(a.y, b.y + .2, k) - Math.sin(k * Math.PI) * sag, lerp(a.z, b.z, k));
    }
    position.needsUpdate = true;
    this.line.visible = true;
  }
}
