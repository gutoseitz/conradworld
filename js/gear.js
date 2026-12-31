// Equipamentos do personagem: peças com nível e benefícios, e a tela para vestir.
import * as THREE from "three";
import { Kit } from "./kit.js";
import { Doll, dress } from "./doll.js";
import { BAG_SPACES } from "./bag.js";

const TOP = 20; // nível máximo de uma peça
const EXTRA_CHANCE = .4, MAX_DEFENSE = 60;

/** Benefícios. main e extra: [valor no nível 1, quanto cresce por nível]. */
const STATS = {
  attack: { icon: "⚔️", name: "Ataque", unit: "%", extra: [4, .8] },
  defense: { icon: "🛡️", name: "Defesa", unit: "%", extra: [2, .3] },
  hp: { icon: "❤️", name: "Vida", unit: "", extra: [5, 2] },
  speed: { icon: "💨", name: "Velocidade", unit: "%", extra: [2, .2] },
  pet: { icon: "🐶", name: "Força do bicho", unit: "%", extra: [4, .6] }
};
/** Lugares do corpo; cada um tem um benefício principal. */
export const SLOTS = {
  weapon: { icon: "🗡️", name: "Espada", place: "Mão · Arma", stat: "attack", main: [100, 10] },
  head: { icon: "🪖", name: "Capacete", place: "Cabeça", stat: "defense", main: [3, .6] },
  body: { icon: "🦺", name: "Armadura", place: "Corpo", stat: "defense", main: [5, .9] },
  legs: { icon: "👖", name: "Calça", place: "Calça", stat: "defense", main: [4, .7] },
  feet: { icon: "👢", name: "Botas", place: "Sapatos", stat: "speed", main: [5, .5] },
  neck: { icon: "📿", name: "Amuleto", place: "Pescoço", stat: "hp", main: [10, 4] },
  ring: { icon: "💍", name: "Anel", place: "Mão · Anel", stat: "pet", main: [8, 1.5] }
};
const COLUMNS = [["head", "weapon", "legs"], ["neck", "body", "ring", "feet"]]; // esquerda e direita do boneco
/** O material muda com o nível: nome, cor da peça e cor do detalhe. */
const TIERS = [[15, "lendário", "#ffd23f", "#c2402f"], [10, "de cristal", "#8fdcff", "#2f86b8"], [5, "de ferro", "#d5dee6", "#6f7c89"], [1, "simples", "#d9a877", "#7a4f2b"]];
const tier = item => TIERS.find(([from]) => item.level >= from);
const PLURAL = { feet: { "simples": "simples", "lendário": "lendárias" } }, FEMALE = ["weapon", "body", "legs"];

const grow = ([base, step], level) => Math.round(base + step * (level - 1));
export const gearName = item => {
  const [, kind] = tier(item);
  return `${SLOTS[item.slot].name} ${PLURAL[item.slot]?.[kind] ?? (FEMALE.includes(item.slot) ? kind.replace("lendário", "lendária") : kind)}`;
};
const benefits = item => {
  const slot = SLOTS[item.slot], list = [[slot.stat, grow(slot.main, item.level)]];
  if (item.extra) list.push([item.extra, grow(STATS[item.extra].extra, item.level)]);
  return list;
};
const statText = ([key, value]) => `${STATS[key].icon} ${STATS[key].name} +${value}${STATS[key].unit}`;
export const gearText = item => benefits(item).map(statText).join(" · ");
export const gearColor = item => tier(item)[2];
const scrap = item => 1 + Math.floor(item.level / 4); // pedras ao desmontar
const pick = list => list[Math.floor(Math.random() * list.length)];

export class Gear {
  constructor(game) {
    this.game = game; // a sobrevivência
    // Quem já tinha fabricado a espada começa com ela na mão.
    this.save = game.saveData.gear ??= { worn: game.items.sword ? { weapon: { slot: "weapon", level: 1 } } : {}, bag: [] };
    this.screen = document.getElementById("gear-overlay");
    this.frame = document.getElementById("doll");
    this.side = document.getElementById("gear-side");
    this.doll = null; // o boneco é criado na primeira vez que a tela abre
    this.picked = null;
    this.total();
    this.screen.addEventListener("click", e => {
      const { act, slot, index } = e.target.closest("button")?.dataset ?? {};
      if (act === "close") return this.close();
      if (act === "pick") this.picked = slot ? this.worn[slot] : this.bag[+index];
      else if (act && this.picked) this[act]?.(this.picked);
      this.render();
    });
    window.addEventListener("keydown", e => {
      if (e.repeat || !game.playing() || game.team.open || game.store.open) return;
      if (e.code === "Escape" && this.open || e.code === "KeyG") this.open ? this.close() : this.show();
    });
  }
  get worn() { return this.save.worn; }
  get bag() { return this.save.bag; }
  get open() { return !this.screen.classList.contains("hidden"); }
  has(slot) { return !!this.worn[slot] || this.bag.some(i => i.slot === slot); }

  /** Soma os benefícios de tudo o que está vestido. */
  total() {
    this.stats = Object.fromEntries(Object.keys(STATS).map(key => [key, 0]));
    for (const item of Object.values(this.worn)) for (const [key, value] of benefits(item)) this.stats[key] += value;
    this.stats.defense = Math.min(MAX_DEFENSE, this.stats.defense);
    this.game.controller.pace = 1 + this.stats.speed / 100;
    dress(this.game.controller.character, this.colors());
  }
  colors() { return Object.fromEntries(Object.values(this.worn).map(item => [item.slot, tier(item).slice(2)])); }

  // ---------- Achar ----------
  /** Cria uma peça perto do nível pedido. */
  make(level = this.game.state.level, { slot = pick(Object.keys(SLOTS)), extra = Math.random() < EXTRA_CHANCE } = {}) {
    const item = { slot, level: THREE.MathUtils.clamp(level + pick([-1, 0, 0, 1]), 1, TOP) };
    if (extra) item.extra = pick(Object.keys(STATS).filter(key => key !== SLOTS[slot].stat));
    return item;
  }
  /** Dá para pegar: o lugar do corpo está vazio ou há espaço na mochila. */
  fits(item) { return !this.worn[item.slot] || this.game.bag.free > 0; }
  /** Entrega a peça: veste se o lugar está vazio, senão guarda. Devolve o que aconteceu, para mostrar na tela. */
  add(item) {
    const { game } = this;
    const title = `${SLOTS[item.slot].icon} ${gearName(item)} · Nv ${item.level}`;
    if (!this.worn[item.slot]) {
      this.worn[item.slot] = item;
      this.total();
      return { title, text: `${benefits(item).map(statText).join("  ")} · Já está vestindo!` };
    }
    if (!game.bag.free) {
      game.bag.bank.gear.push(item);
      return { title, text: "Mochila cheia: foi para o banco 🏦" };
    }
    this.bag.push(item);
    const better = item.level > this.worn[item.slot].level;
    if (better) document.getElementById("gear-button").classList.add("fresh");
    return { title, text: `${benefits(item).map(statText).join("  ")} · ${better ? "Melhor que a sua! Toque em Equipar" : "Guardada na Mochila"}` };
  }
  /** Peça de um baú. A primeira é garantida, para o jogador conhecer os equipamentos. */
  fromChest() {
    const first = !this.bag.length && !Object.keys(this.worn).some(slot => slot !== "weapon");
    if (!first && Math.random() > .35) return null;
    return this.add(this.make(undefined, first ? { slot: "body" } : {}));
  }
  /** Um bicho derrotado pode deixar uma peça no chão; o gigante sempre deixa, e com benefício extra. */
  drop(m, giant, reach) {
    if (!giant && Math.random() > .25) return;
    const { game } = this, from = m.root.position, to = game.player, gap = Math.hypot(to.x - from.x, to.z - from.z) || 1;
    const k = m.inWater ? 1 : Math.min(1, reach / gap); // ao alcance do jogador: fora do corpo do bicho ou do lago
    const at = new THREE.Vector3(from.x + (to.x - from.x) * k, 0, from.z + (to.z - from.z) * k);
    at.y = game.world.floorAt(at.x, at.z, to.y);
    const kit = new Kit(), glow = { layer: "glow" };
    kit.round(.44, .3, .34, 0, .2, 0, "#7a4a24", .06).round(.48, .12, .38, 0, .4, 0, "#ffd23f", .04).add(new THREE.OctahedronGeometry(.13), "#fff0a0", 0, .66, 0, glow);
    const mesh = kit.build();
    const ray = new THREE.Mesh(new THREE.CylinderGeometry(.18, .28, 7, 10, 1, true), new THREE.MeshBasicMaterial({ color: "#ffd23f", transparent: true, opacity: .28, depthWrite: false, side: THREE.DoubleSide }));
    ray.position.y = 3.5;
    mesh.add(ray);
    mesh.position.copy(at);
    game.scene.add(mesh);
    game.pickups.push({ type: "gear", mesh, y: at.y, back: 0, ttl: 120, item: this.make(m.level, giant ? { extra: true } : {}) });
  }

  // ---------- Vestir ----------
  wear(item) {
    const i = this.bag.indexOf(item), old = this.worn[item.slot];
    if (i < 0) return;
    old ? this.bag.splice(i, 1, old) : this.bag.splice(i, 1);
    this.worn[item.slot] = item;
    this.game.toast(`${SLOTS[item.slot].icon} Você vestiu: ${gearName(item)}`);
    this.update();
  }
  remove(item) {
    if (this.worn[item.slot] !== item) return;
    if (!this.game.bag.free) return this.game.toast("🎒 Mochila cheia! Guarde algo no banco 🏦");
    delete this.worn[item.slot];
    this.bag.push(item);
    this.update();
  }
  scrap(item) {
    const i = this.bag.indexOf(item);
    if (i < 0) return;
    this.bag.splice(i, 1);
    this.picked = null;
    this.game.toast(`🔨 ${gearName(item)} virou +${scrap(item)} 🪨`);
    this.game.bag.reward("stone", scrap(item));
    this.update();
  }
  update() {
    const { game } = this;
    this.total();
    game.state.hp = Math.min(game.maxHp, game.state.hp); // sem o amuleto, a vida máxima diminui
    game.changed();
  }

  // ---------- Tela ----------
  show() {
    document.querySelectorAll(".panel").forEach(panel => panel.classList.add("hidden"));
    document.getElementById("gear-button").classList.remove("fresh");
    this.game.woodcutting.held = false;
    this.picked = Object.values(this.worn)[0] ?? this.bag[0] ?? null;
    this.doll ??= new Doll(this.frame);
    this.doll.turn = 0;
    this.screen.classList.remove("hidden");
    document.getElementById("game").classList.add("dressing"); // esconde os botões do jogo
    this.render();
    this.side.scrollTop = 0;
  }
  close() {
    this.screen.classList.add("hidden");
    document.getElementById("game").classList.remove("dressing");
  }

  render() {
    if (!this.open) return;
    const state = item => `aria-pressed="${item === this.picked}"`, chosen = item => item === this.picked ? "selected" : "";
    // Lugares em volta do boneco: a coluna da esquerda e a da direita seguem a altura do corpo.
    const place = slot => {
      const item = this.worn[slot], { icon, place } = SLOTS[slot];
      return item ? `<button data-act="pick" data-slot="${slot}" ${state(item)} class="doll-slot ${chosen(item)}" style="--tier:${tier(item)[2]}" aria-label="${place}: ${gearName(item)}, nível ${item.level}"><span>${icon}</span><b>Nv ${item.level}</b><small>${place}</small></button>`
        : `<div data-slot="${slot}" class="doll-slot empty"><span>${icon}</span><small>${place}</small></div>`;
    };
    this.frame.innerHTML = `<svg aria-hidden="true">${Object.keys(SLOTS).map(slot => `<line data-slot="${slot}" class="${this.worn[slot] ? "on" : ""}" marker-end="url(#doll-dot)"/>`).join("")}
      <defs><marker id="doll-dot" viewBox="0 0 8 8" refX="4" refY="4" markerWidth="7" markerHeight="7" markerUnits="userSpaceOnUse"><circle cx="4" cy="4" r="3.5" fill="#fff"/></marker></defs></svg>
      ${COLUMNS.map(list => `<div>${list.map(place).join("")}</div>`).join("")}`;
    // As melhores primeiro, sem mudar a ordem salva.
    const bag = this.bag.map((item, i) => [item, i]).sort((a, b) => b[0].level - a[0].level).map(([item, i]) => {
      const up = item.level > (this.worn[item.slot]?.level ?? 0);
      return `<button data-act="pick" data-index="${i}" ${state(item)} class="team-slot ${chosen(item)}" style="--tier:${tier(item)[2]}">
        <span>${SLOTS[item.slot].icon}</span><b>${gearName(item)}</b><small>Nv ${item.level}${item.extra ? ` · ${STATS[item.extra].icon}` : ""}${up ? " · <em>▲</em>" : ""}</small></button>`;
    }).join("");
    const { scrollTop } = this.side;
    this.side.innerHTML = `<div class="gear-stats">${Object.entries(STATS).map(([key, s]) => `<span>${s.icon} ${s.name} <b>+${this.stats[key]}${s.unit}</b></span>`).join("")}</div>
      ${this.details()}<h3>Guardados · ${this.bag.length} <small>(mochila: ${this.game.bag.used} de ${BAG_SPACES} espaços)</small></h3>${bag ? `<div class="team-slots gear-slots">${bag}</div>` : "<p class=\"muted\">Procure em baús, ajude os moradores e vença bichos. Os gigantes sempre deixam uma peça!</p>"}`;
    this.side.scrollTop = scrollTop;
    this.doll.wear(this.game.saveData.character, this.colors());
  }
  /** Desenha o boneco no lugar do mundo; chamado a cada quadro com a tela aberta. */
  draw(dt, width, height, renderer) {
    this.doll.update(dt, width, height);
    this.doll.scene.environment = this.game.scene.environment;
    this.doll.scene.environmentIntensity = .6;
    renderer.render(this.doll.scene, this.doll.camera);
  }
  details() {
    const item = this.picked, mine = item && this.worn[item.slot];
    if (!item) return "";
    const button = (act, text, style = "") => `<button data-act="${act}" class="${style}">${text}</button>`;
    const actions = mine === item ? button("remove", "🎒 Tirar") : button("wear", mine ? "🔁 Trocar por esta" : "✅ Vestir", "main") + button("scrap", `🔨 Desmontar (+${scrap(item)} 🪨)`);
    return `<section class="team-details"><strong>${SLOTS[item.slot].icon} ${gearName(item)} · Nv ${item.level}</strong><small>${benefits(item).map(statText).join(" · ")}</small>
      ${mine && mine !== item ? `<p class="muted">Você está usando: ${gearName(mine)} · Nv ${mine.level} · ${benefits(mine).map(statText).join(" · ")}</p>` : ""}<div class="team-actions">${actions}</div></section>`;
  }
  /** Resumo mostrado na mochila. */
  html() {
    return `<h3>Equipamentos</h3><div class="inventory-row"><span>🦺 Vestindo: ${Object.keys(this.worn).length} de ${Object.keys(SLOTS).length}<small>${this.bag.length} guardados</small></span><button data-gear="1">Ver e vestir</button></div>`;
  }
}
