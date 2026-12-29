// Animação da cápsula: o bicho que estava fora volta e o escolhido sai de dentro dela.
import * as THREE from "three";
import { Kit } from "./kit.js";

const RECALL = .5, FLY = .55, WOBBLE = .4, OPEN = .3, OUT = .75, CLOSE = .45; // duração de cada parte, em segundos
const R = .33, SHELL = "#7a5cf0", TINY = .001;
const BALL = new THREE.SphereGeometry(1, 20, 14);
const { clamp, smoothstep, lerp } = THREE.MathUtils;
const overshoot = t => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2; // passa um pouco do tamanho e volta

/** Cápsula com tampa que abre. */
function makeCapsule() {
  const half = top => new THREE.SphereGeometry(R, 22, 10, 0, Math.PI * 2, top ? 0 : Math.PI / 2, Math.PI / 2);
  const glow = { layer: "glow" }, inside = r => new THREE.CircleGeometry(r, 22);
  const base = new Kit().add(half(false), "#f4f1ff", 0, 0, 0).cylinder(R * 1.04, R * 1.04, .04, 0, -.02, 0, "#ffffff", 22)
    .add(inside(R * .9), "#fff6c4", 0, .004, 0, { rx: -Math.PI / 2, ...glow }).blob(.08, 0, -.01, R, "#ffe04f", glow).build();
  // A tampa gira presa atrás, na borda.
  const lid = new Kit().add(half(true), SHELL, 0, 0, R).add(inside(R * .9), "#fff6c4", 0, .002, R, { rx: Math.PI / 2, ...glow }).build();
  lid.position.z = -R;
  const root = new THREE.Group();
  root.add(base, lid);
  root.visible = false;
  return { root, lid };
}

export class CapsuleShow {
  constructor(game) {
    this.game = game; // a sobrevivência
    this.capsule = makeCapsule();
    game.scene.add(this.capsule.root);
    this.leaving = null;
    this.coming = null;
  }
  get busy() { return !!(this.leaving || this.coming); }
  hand() { return this.game.player.clone().setY(this.game.player.y + 1.25); }

  /** O bicho encolhe e volta para a mão do jogador. */
  recall(animal, color) {
    animal.held = true;
    this.leaving = { animal, color, t: 0, from: animal.root.position.clone() };
    this.game.effects.burst(animal.root.position, color, 8, 1);
  }
  /** Joga a cápsula em "spot"; ela abre e o bicho pula para fora. */
  release(animal, color, spot, exit) {
    animal.held = true;
    animal.root.scale.setScalar(TINY);
    animal.root.position.copy(spot);
    this.coming = { animal, color, spot, exit, t: this.leaving ? -RECALL : 0, from: null, opened: false };
  }
  /** Termina na hora: tira quem saía e mostra quem chegava. */
  finish() {
    if (this.leaving) this.game.removeMonster(this.leaving.animal);
    if (this.coming) {
      this.coming.animal.held = false;
      this.coming.animal.root.scale.setScalar(this.coming.animal.size);
    }
    this.leaving = this.coming = null;
    this.capsule.root.visible = false;
    this.game.controller.character.toss = null;
  }

  update(dt) {
    if (this.leaving) this.updateLeaving(dt);
    if (this.coming) this.updateComing(dt);
  }
  updateLeaving(dt) {
    const s = this.leaving, k = clamp((s.t += dt) / RECALL, 0, 1), { root } = s.animal;
    root.position.lerpVectors(s.from, this.hand(), k * k);
    root.scale.setScalar(Math.max(TINY, s.animal.size * (1 - smoothstep(k, 0, 1))));
    root.rotation.y += dt * 14;
    if (k < 1) return;
    this.leaving = null;
    this.game.effects.burst(this.hand().setY(this.game.player.y + .7), s.color, 6, .8);
    this.game.removeMonster(s.animal);
  }
  updateComing(dt) {
    const s = this.coming, { root, lid } = this.capsule, { effects, controller } = this.game;
    s.t += dt;
    if (s.t < 0) return;
    const yaw = controller.yaw; // abre de frente para a câmera
    const land = FLY, open = land + WOBBLE, out = open + OPEN * .8, close = out + OUT, end = close + CLOSE;
    const rest = s.spot.y + R;

    if (s.t < FLY + .2) { // o boneco vira e arremessa
      controller.character.toss = clamp(s.t / (FLY * .8), 0, 1);
      if (Math.hypot(controller.velocity.x, controller.velocity.z) < 1) controller.avatar.rotation.y = Math.atan2(s.spot.x - this.game.player.x, s.spot.z - this.game.player.z);
    } else controller.character.toss = null;

    root.visible = s.t > .12;
    s.from ??= this.hand();
    if (s.t < land) {
      const k = s.t / FLY;
      root.position.lerpVectors(s.from, s.spot, k).y = lerp(s.from.y, rest, k) + Math.sin(k * Math.PI) * 1.1;
      root.rotation.set(k * Math.PI * 4, yaw, 0, "YXZ");
      lid.rotation.x = 0;
    } else if (s.t < open) { // quica e balança
      const k = (s.t - land) / WOBBLE;
      root.position.set(s.spot.x, rest + Math.abs(Math.sin(k * Math.PI * 2)) * .28 * (1 - k), s.spot.z);
      root.rotation.set(0, yaw, Math.sin(k * Math.PI * 4) * .35 * (1 - k), "YXZ");
    } else {
      root.position.set(s.spot.x, rest, s.spot.z);
      root.rotation.set(0, yaw, 0, "YXZ");
      lid.rotation.x = -1.9 * (smoothstep(s.t, open, open + OPEN) - smoothstep(s.t, close, close + .15));
    }

    if (s.t >= open && !s.opened) {
      s.opened = true;
      effects.pillar(s.spot, s.color, .7);
      effects.ring(s.spot, s.color, 2.6);
      effects.burst(s.spot, "#fff6c4", 14, 2);
      // Luz em volta do bicho, que some conforme ele aparece.
      effects.add(BALL, s.color, OUT + .1, (mesh, t) => {
        mesh.position.copy(s.animal.root.position).y += .5 * s.animal.size;
        mesh.scale.setScalar(.2 + Math.sin(Math.min(1, t * 1.3) * Math.PI) * .75 * s.animal.size);
        mesh.material.opacity = .75 * (1 - t);
      });
    }
    if (s.t >= out && s.animal.held) {
      const k = clamp((s.t - out) / OUT, 0, 1), p = s.animal.root.position;
      p.lerpVectors(s.spot, s.exit, smoothstep(k, 0, 1)).y += Math.sin(k * Math.PI) * .9 + R * (1 - k);
      s.animal.root.rotation.y = yaw;
      s.animal.root.scale.setScalar(Math.max(TINY, s.animal.size * overshoot(Math.min(1, k * 1.25))));
      if (k === 1) {
        s.animal.held = false;
        s.animal.joy = .9; // pulinhos de alegria
        effects.burst(s.exit, s.color, 10, 1.4);
      }
    }
    if (s.t >= close) { // a cápsula volta para o jogador
      const k = clamp((s.t - close - .1) / (CLOSE - .1), 0, 1);
      root.position.lerp(this.hand(), k * k);
      root.scale.setScalar(Math.max(TINY, 1 - k * .6));
    } else root.scale.setScalar(1);
    if (s.t < end) return;
    this.coming = null;
    root.visible = false;
  }
}
