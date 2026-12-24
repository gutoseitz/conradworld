// Lutas com os bichos selvagens: nível, ataque, tontura e etiquetas com a vida.
import * as THREE from "three";
import { Kit } from "./kit.js";
import { MONSTERS } from "./monsters.js";

export const TOP_LEVEL = 20;
const DIZZY = 25;      // segundos tonto depois de perder: a hora de capturar
const SAFE_TOWN = 62;  // perto da cidade ninguém ataca primeiro
const FIERCE = ["draguim", "dragelo", "trovolt", "enguilux", "tubarim", "lunari"]; // atacam quem chega perto
const RARE = ["draguim", "dragelo", "draceu", "lunari", "trovolt"];                // um nível acima dos outros

/** Quanto cada nível do jogador vale. */
export const playerMaxHp = level => 100 + 8 * (level - 1);
export const playerBonus = level => 1 + .12 * (level - 1);
export const playerXp = level => 12 + 10 * (level - 1);

export class Wilds {
  constructor(game) {
    this.game = game; // a sobrevivência
    const stars = new Kit();
    for (let i = 0; i < 4; i++) stars.add(new THREE.OctahedronGeometry(.085), "#ffe04f", Math.cos(i * Math.PI / 2) * .42, 0, Math.sin(i * Math.PI / 2) * .42, { layer: "glow" });
    this.stars = stars.build();
    this.tags = [...document.querySelectorAll(".foe-tag")];
  }
  get level() { return this.game.state.level; }
  /** Só dá para capturar até um nível acima do seu. */
  tooStrong(m) { return m.level > this.level + 1; }

  /** Transforma um bicho recém-criado em adversário. */
  prepare(m) {
    const { game } = this, root = m.root;
    m.level = 1;
    Object.assign(m, { wild: true, hp: 1, down: 0, stun: 0, hitTime: 0, cooldown: 1, shotClock: 3, calm: 0, angry: false, paid: false,
      collider: { r: .35 }, hit: () => game.damage(m, game.strike()), mind: dt => this.mind(m, dt) });
    for (const axis of ["x", "y", "z"]) Object.defineProperty(m, axis, { get: () => root.position[axis] });
    this.roll(m);
  }
  /** Sorteia o nível em volta do nível do jogador. */
  roll(m) {
    const step = [-1, 0, 0, 1, 1, 2][Math.floor(Math.random() * 6)] + (RARE.includes(m.type) ? 1 : 0);
    m.level = THREE.MathUtils.clamp(this.level + step, 1, TOP_LEVEL);
    m.maxHp = m.hp = Math.round(8 + MONSTERS[m.type].hp / 7 + m.level * 4);
  }
  /** Quando o jogador sobe de nível, os bichos longe dele também ficam mais fortes. */
  reroll() { for (const m of this.game.wild) if (!m.angry && !m.down && !m.held && this.game.distance(m.root.position) > 30) this.roll(m); }

  get fighting() { return this.game.wild.filter(m => m.angry && !m.down && !m.held); }
  challenge(m) {
    m.angry = true;
    m.target = null;
    m.cooldown = .8;
    m.shotClock = 2.5;
    this.game.effects.burst(m.root.position, "#ff5b4d", 8, 1);
  }
  calmDown(m) { m.angry = false; m.calm = 8; m.home.copy(m.root.position); }

  /** Perdeu a luta: fica tonto, sem se mexer, esperando uma cápsula. */
  knock(m) {
    const { game } = this, data = MONSTERS[m.type];
    m.hp = 0;
    m.angry = false;
    m.down = DIZZY;
    m.stun = 0;
    m.halo = this.stars.clone();
    game.scene.add(m.halo);
    game.effects.burst(m.root.position, data.color, 14, 2);
    if (!m.paid) { // só a primeira vitória sobre cada bicho dá experiência
      m.paid = true;
      if (game.squad.pet) game.squad.train(game.squad.pet, 2 + Math.floor(m.level / 2));
      game.gainXp(5 + m.level);
    }
    game.toast(this.tooStrong(m) ? `${data.name} ficou tonto, mas é forte demais: chegue ao nível ${m.level - 1}` : `${data.name} ficou tonto! Jogue a cápsula 🔮`);
    game.changed();
  }
  wake(m) {
    this.dropHalo(m);
    m.down = 0;
    m.root.rotation.z = 0;
    m.hp = Math.ceil(m.maxHp * .6);
    m.calm = 10;
    m.scared = 2.5;
  }
  dropHalo(m) { if (m.halo) this.game.scene.remove(m.halo); m.halo = null; }

  /** Comportamento na luta. Devolve a velocidade, ou undefined para seguir o passeio normal. */
  mind(m, dt) {
    const { game } = this, p = m.root.position, home = game.distance(p);
    if (game.paused) return 0; // mochila aberta
    m.hitTime = Math.max(0, m.hitTime - dt);
    m.root.scale.setScalar(1 + m.hitTime * .9);
    if (m.down > 0) {
      m.down -= dt;
      m.root.rotation.z = THREE.MathUtils.damp(m.root.rotation.z, m.inWater ? .5 : 1.25, 7, dt);
      m.halo?.position.set(p.x, p.y + (m.inWater ? 1.35 : .95), p.z);
      if (m.halo) m.halo.rotation.y += dt * 3.5;
      if (m.down <= 0) this.wake(m);
      return 0;
    }
    m.calm -= dt;
    if (!m.angry) {
      m.hp = Math.min(m.maxHp, m.hp + dt * 2);
      const outside = Math.hypot(p.x, p.z) > SAFE_TOWN;
      if (game.enabled && dt > 0 && FIERCE.includes(m.type) && outside && m.calm <= 0 && home < 5 && !game.vehicles.driving
        && !game.building.room && !this.tooStrong(m) && this.fighting.length < 2) {
        this.challenge(m);
        game.toast(`❗ ${m.name} quer lutar!`);
      }
      return undefined;
    }
    if (game.vehicles.driving || game.building.room || home > (m.inWater ? 11 : 17)) { this.calmDown(m); return undefined; }
    if (m.stun > 0) { m.stun -= dt; m.root.rotation.z = m.stun > 0 ? Math.sin(m.stun * 30) * .1 : 0; return 0; }

    const prey = game.prey(p), target = prey.position, gap = Math.hypot(target.x - p.x, target.z - p.z), data = MONSTERS[m.type];
    const power = 3 + data.power + m.level * .9, blocked = game.world.wallBetween(p, target);
    m.cooldown -= dt;
    m.shotClock -= dt;
    m.root.rotation.y += Math.atan2(Math.sin(Math.atan2(target.x - p.x, target.z - p.z) - m.root.rotation.y), Math.cos(Math.atan2(target.x - p.x, target.z - p.z) - m.root.rotation.y)) * (1 - Math.exp(-9 * dt));
    if (gap < 1.7 && m.cooldown <= 0 && !blocked && Math.abs(p.y - target.y) < 1.7) {
      m.cooldown = 1.9;
      m.joy = .45; // bote
      prey.hurt(power);
    } else if (gap > 2 && gap < 9 && m.shotClock <= 0 && !blocked) { // golpe à distância: dá para desviar andando
      m.shotClock = 4.5;
      const at = target.clone().setY(target.y + .6);
      game.shoot(data.color, .2, p.clone().setY(p.y + .8), () => at, .65, .5, () => {
        game.effects.burst(at.clone().setY(at.y - .6), data.color, 6, 1);
        if (m.angry && Math.hypot(target.x - at.x, target.z - at.z) < 1.1) prey.hurt(power * .8);
      });
    }
    if (gap > 1.35) return game.life.move(m, target, 2.7 + Math.min(1.2, m.level * .08), dt, false);
    game.life.settle(m, dt);
    return 0;
  }

  /** O que o botão laranja oferece perto de um bicho selvagem. */
  action() {
    const { game } = this, reach = m => game.distance(m.root.position);
    const seen = game.wild.filter(m => !m.held && reach(m) < 6.5 && !game.world.wallBetween(game.player, m.root.position, 1.4));
    const dizzy = game.nearest(seen.filter(m => m.down > 0));
    if (dizzy) {
      if (this.tooStrong(dizzy)) return { icon: "🔒", label: `Só no nível ${dizzy.level - 1}`, run: () => game.toast(`${dizzy.name} é nível ${dizzy.level}. Suba para o nível ${dizzy.level - 1} para capturar`) };
      return { icon: "🔮", label: `Capturar ${dizzy.name} (${game.items.capsule})`, run: () => game.throwCapsule(dizzy) };
    }
    const calm = game.nearest(seen.filter(m => !m.angry));
    return calm && { icon: "⚔️", label: `Desafiar ${calm.name}`, run: () => this.challenge(calm) };
  }

  /** Etiquetas com nome, nível e vida em cima dos bichos mais próximos. */
  render(camera) {
    const { game } = this, v = new THREE.Vector3();
    const list = game.vehicles.driving || game.quests.person ? [] : game.wild.filter(m => !m.held && m.root.visible && game.distance(m.root.position) < (m.angry ? 16 : 8))
      .sort((a, b) => b.angry - a.angry || game.distance(a.root.position) - game.distance(b.root.position)).slice(0, this.tags.length);
    this.tags.forEach((tag, i) => {
      const m = list[i];
      if (m) {
        v.copy(m.root.position).y += m.down ? 1.35 : m.height + .3;
        v.project(camera);
      }
      const show = !!m && v.z < 1 && Math.abs(v.x) < .95 && Math.abs(v.y) < 1;
      tag.classList.toggle("hidden", !show);
      if (!show) return;
      const [name, bar] = tag.children;
      const text = `${m.down ? "💫 " : ""}${m.name} · Nv ${m.level}`;
      if (name.textContent !== text) name.textContent = text;
      bar.firstElementChild.style.width = `${m.hp / m.maxHp * 100}%`;
      tag.classList.toggle("strong", this.tooStrong(m));
      tag.style.transform = `translate(${(v.x + 1) / 2 * innerWidth}px,${(1 - v.y) / 2 * innerHeight}px) translate(-50%,-100%)`;
    });
  }
}
