// Animação da cápsula: o bicho que estava fora volta e o escolhido sai de dentro dela.
import * as THREE from "three";
import { Kit } from "./kit.js";
import { girth } from "./monsters.js";

const FLY = .55, WOBBLE = .4, OPEN = .3, OUT = .75, CLOSE = .45; // duração de cada parte, em segundos
const LIFT = .25, IN = .6, SHAKE = .4, SHUT = FLY + LIFT + IN + .14; // na volta: abrir, entrar, balançar e o momento em que a tampa fecha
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
    this.capsule = makeCapsule(); // de onde sai o bicho escolhido
    this.catcher = makeCapsule(); // a que guarda o bicho que estava fora
    game.scene.add(this.capsule.root, this.catcher.root);
    this.leaving = null;
    this.coming = null;
  }
  get busy() { return !!(this.leaving || this.coming); }
  hand() { return this.game.player.clone().setY(this.game.player.y + 1.25); }

  /** Joga uma cápsula ao lado do bicho; ele pula para dentro e ela volta para a mão. */
  recall(animal, color) {
    animal.held = true;
    const { player, world } = this.game, from = animal.root.position.clone();
    const gap = Math.hypot(player.x - from.x, player.z - from.z) || 1, step = Math.min(girth(animal) + .8, gap * .6) / gap; // entre o bicho e o jogador
    const spot = new THREE.Vector3(from.x + (player.x - from.x) * step, 0, from.z + (player.z - from.z) * step);
    spot.y = world.floorAt(spot.x, spot.z, from.y);
    this.leaving = { animal, color, spot, from, t: 0, start: null, opened: false };
  }
  /** Joga a cápsula em "spot"; ela abre e o bicho pula para fora. */
  release(animal, color, spot, exit) {
    animal.held = true;
    animal.root.scale.setScalar(TINY);
    animal.root.position.copy(spot);
    this.coming = { animal, color, spot, exit, t: this.leaving ? -SHUT : 0, start: null, opened: false };
  }
  /** Termina na hora: tira quem saía e mostra quem chegava. */
  finish() {
    if (this.leaving?.animal) this.game.removeMonster(this.leaving.animal);
    if (this.coming) {
      this.coming.animal.held = false;
      this.coming.animal.root.scale.setScalar(this.coming.animal.size);
    }
    this.leaving = this.coming = null;
    this.capsule.root.visible = this.catcher.root.visible = false;
    this.game.controller.character.toss = null;
  }

  update(dt) {
    if (this.leaving) this.updateLeaving(dt);
    if (this.coming) this.updateComing(dt);
  }
  /** Arremesso: o boneco vira, joga e a cápsula voa girando até "spot". */
  fly({ root, lid }, s) {
    const { controller, player } = this.game, k = clamp(s.t / FLY, 0, 1), rest = s.spot.y + R;
    if (s.t < FLY + .2) {
      controller.character.toss = clamp(s.t / (FLY * .8), 0, 1);
      if (Math.hypot(controller.velocity.x, controller.velocity.z) < 1) controller.avatar.rotation.y = Math.atan2(s.spot.x - player.x, s.spot.z - player.z);
    } else controller.character.toss = null;
    root.visible = s.t > .12;
    root.scale.setScalar(1);
    s.start ??= this.hand();
    if (k === 1) return;
    root.position.lerpVectors(s.start, s.spot, k).y = lerp(s.start.y, rest, k) + Math.sin(k * Math.PI) * 1.1;
    root.rotation.set(k * Math.PI * 4, controller.yaw, 0, "YXZ");
    lid.rotation.x = 0;
  }
  updateLeaving(dt) {
    const s = this.leaving, { root, lid } = this.catcher, { effects, controller } = this.game;
    s.t += dt;
    const open = FLY, enter = open + LIFT, back = SHUT + SHAKE, end = back + CLOSE, rest = s.spot.y + R;
    this.fly(this.catcher, s);
    if (s.t < open) return;

    root.position.set(s.spot.x, rest, s.spot.z);
    root.rotation.set(0, controller.yaw, 0, "YXZ");
    lid.rotation.x = -1.9 * (smoothstep(s.t, open, enter) - smoothstep(s.t, SHUT - .14, SHUT));

    if (!s.opened) {
      s.opened = true;
      effects.ring(s.spot, s.color, 1.8);
      // Luz em volta do bicho, que diminui junto com ele até entrar.
      const body = s.animal.root, { size } = s.animal;
      effects.add(BALL, s.color, LIFT + IN, (mesh, t) => {
        const small = body.scale.x / size;
        mesh.position.copy(body.position).y += .5 * size * small;
        mesh.scale.setScalar(.1 + .62 * size * small);
        mesh.material.opacity = .42 * smoothstep(t, 0, .5);
      });
    }
    if (s.animal) { // pula para dentro, encolhendo
      const body = s.animal.root, k = clamp((s.t - enter) / IN, 0, 1), go = smoothstep(k, 0, 1);
      body.position.lerpVectors(s.from, s.spot, go).y = lerp(s.from.y, rest, go) + Math.sin(go * Math.PI) * (.7 + .3 * s.animal.size);
      body.rotation.y = Math.atan2(s.spot.x - s.from.x, s.spot.z - s.from.z);
      body.scale.setScalar(Math.max(TINY, s.animal.size * (1 - smoothstep(k, .25, 1))));
      if (s.t >= SHUT) { // a tampa fechou com ele dentro
        this.game.removeMonster(s.animal);
        s.animal = null;
        effects.burst(s.spot, s.color, 12, 1.4);
        effects.ring(s.spot, "#fff6c4", 1.3);
      }
    }
    if (s.t >= SHUT && s.t < back) { // balança
      const k = (s.t - SHUT) / SHAKE;
      root.position.y = rest + Math.abs(Math.sin(k * Math.PI * 2)) * .16 * (1 - k);
      root.rotation.z = Math.sin(k * Math.PI * 4) * .35 * (1 - k);
    } else if (s.t >= back) { // volta para a mão
      const k = clamp((s.t - back) / CLOSE, 0, 1), hand = this.hand();
      root.position.lerpVectors(root.position, hand, k * k).y += Math.sin(k * Math.PI) * .5;
      root.scale.setScalar(1 - k * .6);
    }
    if (s.t < end) return;
    root.visible = false;
    this.leaving = null;
  }
  updateComing(dt) {
    const s = this.coming, { root, lid } = this.capsule, { effects, controller } = this.game;
    s.t += dt;
    if (s.t < 0) return;
    const yaw = controller.yaw; // abre de frente para a câmera
    const land = FLY, open = land + WOBBLE, out = open + OPEN * .8, close = out + OUT, end = close + CLOSE;
    const rest = s.spot.y + R;

    this.fly(this.capsule, s);
    if (s.t < land) return;
    if (s.t < open) { // quica e balança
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
      root.scale.setScalar(1 - k * .6);
    }
    if (s.t < end) return;
    this.coming = null;
    root.visible = false;
  }
}
