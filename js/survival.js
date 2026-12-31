// Modo sobrevivência: dia e noite, vida, fome, missões, itens, monstrinhos e Sombras.
import * as THREE from "three";
import { Kit } from "./kit.js";
import { MONSTERS, makeShadow, petSizeOf, resize, girth } from "./monsters.js";
import { LOTS, PIER, LAKES, ZONES } from "./world.js";
import { ITEMS } from "./items.js";
import { Quests } from "./quests.js";
import { Effects } from "./skills.js";
import { Squad, BAG_LIMIT, newPet, bonus, maxHp } from "./squad.js";
import { CapsuleShow } from "./capsule.js";
import { Team } from "./team.js";
import { Gear, SLOTS } from "./gear.js";
import { Shortcuts } from "./shortcuts.js";
import { Bag, BAG_SPACES } from "./bag.js";
import { Store } from "./store.js";
import { Fishing } from "./fishing.js";
import { Wilds, TOP_LEVEL, playerMaxHp, playerMaxMp, playerBonus, playerXp } from "./wild.js";

const DAY_SECONDS = 330, NIGHT_AT = .7, FIRE_RADIUS = 6.5;
const LIGHTHOUSE = new THREE.Vector3(52, 0, -52);
const MAX_WILD = 28, KING_HP = 100; // sem contar os gigantes
const MAX_NIGHT = 9; // bichos da noite soltos ao mesmo tempo
const GIANT_BACK = 100, POCKET = 1; // segundos até outro gigante aparecer; maior tamanho do companheiro dentro de casa

const RECIPES = [
  { item: "sword", amount: 1, once: true, cost: { wood: 5, stone: 4 }, info: "Dobro de dano" },
  { item: "capsule", amount: 2, cost: { wood: 1, stone: 1 }, info: "Captura bichos tontos" },
  { item: "juice", amount: 1, cost: { apple: 3 }, info: "Recupera 50 de vida" }
];
const costText = cost => Object.entries(cost).map(([k, n]) => `${n} ${k === "wood" ? "🪵" : ITEMS[k].icon}`).join("  ");

// Cada missão devolve [feito, total]. "target" mostra a seta até o lugar.
const MISSIONS = [
  { text: "Corte árvores e junte madeira", hint: "Segure 🪓 perto de uma árvore", progress: s => [s.stats.wood, 8] },
  { text: "Quebre pedras cinzas", hint: "Há várias no campo, fora da cidade", progress: s => [s.stats.stone, 4], target: g => g.nearestRock() },
  { text: "Fabrique uma espada", hint: "Abra a Mochila 🎒", progress: (s, i, g) => [i.sword || g.gear.has("weapon") ? 1 : 0, 1] },
  { text: "Construa uma fogueira", hint: "Construir 🧱 → Fogueira. As Sombras têm medo dela", progress: s => [s.stats.fires, 1], gear: "head" },
  { text: "Coma alguma coisa", hint: "Maçãs caem das árvores. Dá para pescar no píer e no lago", progress: s => [s.stats.ate, 1] },
  { text: "Construa uma casa com porta e telhado", hint: "Construir 🧱 → Cabana. Há lotes livres no bairro novo", progress: (s, i, g) => [g.building.houseProgress(), 5], target: g => g.nearestLot(), gear: "neck" },
  { text: "Sobreviva a uma noite", hint: "Durma na cama 🛏️ ou lute perto da fogueira ⚔️", progress: s => [s.stats.nights, 1], gear: "feet" },
  { text: "Vença e capture bichos", hint: "Desafie ⚔️, deixe tonto 💫 e jogue a cápsula 🔮", progress: s => [s.monsters.length, 3], target: g => g.nearestWild() },
  { text: "Comande as habilidades do seu bicho", hint: "Barra de batalha embaixo, ou teclas Z e X", progress: s => [s.stats.skills, 3], gear: "ring" },
  { text: "Encontre os cristais do farol", hint: "Siga a seta até o brilho azul", progress: s => [s.crystals.length, 5], target: g => g.nearestCrystal() },
  { text: "Acenda o farol", hint: "Leve os cristais até a porta do farol", progress: s => [s.lit ? 1 : 0, 1], target: () => LIGHTHOUSE },
  { text: "Derrote o Rei das Sombras!", hint: "A fogueira não assusta o rei. Lute!", progress: s => [s.won ? 1 : 0, 1], target: g => g.king?.root.position }
];

const newState = () => ({ version: 5, level: 1, xp: 0, hp: 100, hunger: 100, time: .06, day: 1, mission: 0, lit: false, won: false, crystals: [], monsters: [], active: -1,
  stats: { wood: 0, stone: 0, fires: 0, ate: 0, nights: 0, kills: 0, skills: 0 } });

export class Survival {
  constructor(game) {
    Object.assign(this, game); // scene, world, controller, vehicles, building, life, woodcutting, saveData, lights, toast, getWood, addWood, persist
    this.items = this.saveData.items ??= { stone: 0, apple: 2, fish: 0, juice: 0, capsule: 3, sword: 0 };
    this.state = this.saveData.survival ??= newState();
    if (!(this.state.version >= 2)) { // a missão da casa entrou na posição 6
      if (this.state.mission >= 5) this.state.mission++;
      this.state.version = 2;
    }
    if (this.state.version === 2) { // bichos ganharam vida e nível; a missão das habilidades entrou na posição 9
      if (this.state.mission >= 8) this.state.mission++;
      this.state.monsters = this.state.monsters.map(type => newPet(type));
      this.state.stats.skills = 0;
      this.state.version = 3;
    }
    if (this.state.version === 3) { // o jogador ganhou nível: quem já avançou nas missões não começa do zero
      this.state.level = Math.min(7, 1 + Math.floor(this.state.mission / 2));
      this.state.xp = 0;
      this.state.version = 4;
    }
    if (this.state.version === 4) { // a bolsa ganhou limite: quem passa dele fica guardado no hospital
      const { monsters, active } = this.state;
      const order = monsters.map((_, i) => i).sort((a, b) => (b === active) - (a === active)); // o que está em campo não sai
      for (const i of order.slice(BAG_LIMIT)) monsters[i].stored = true;
      this.state.version = 5;
    }
    this.enabled = false;
    this.enemies = [];
    this.king = null;
    this.wild = [];
    this.shots = [];
    this.pickups = [];
    this.spawnClock = 0;
    this.wildClock = 0;
    this.giantClock = 0;
    this.hudClock = 0;
    this.nightClock = 0;
    this.howled = false; // o gigante da noite já apareceu nesta noite
    this.hurt = 0;
    this.safe = 0;
    this.darkness = 0;
    this.wasNight = false;
    this.throwing = false;
    this.shield = 0;
    this.effects = new Effects(this.scene);
    this.show = new CapsuleShow(this);
    this.fishing = new Fishing(this);
    this.squad = new Squad(this);
    this.team = new Team(this);
    this.gear = new Gear(this);
    this.bag = new Bag(this);
    this.store = new Store(this);
    this.bag.renderCoins();
    this.state.mp ??= this.maxMp;
    this.shortcuts = new Shortcuts(this);
    this.quests = new Quests(this);
    this.wilds = new Wilds(this);
    this.$ = id => document.getElementById(id);

    this.lantern = new THREE.PointLight("#ffd9a0", 0, 16, 1.4);
    this.fireLight = new THREE.PointLight("#ff9a45", 0, 20, 1.2);
    this.scene.add(this.lantern, this.fireLight);

    const beam = new THREE.Mesh(new THREE.CylinderGeometry(5, .5, 70, 20, 1, true).rotateX(Math.PI / 2).translate(0, 0, 35),
      new THREE.MeshBasicMaterial({ color: "#fff0b0", transparent: true, opacity: .2, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    this.beam = beam;
    beam.position.set(LIGHTHOUSE.x, this.world.groundAt(LIGHTHOUSE.x, LIGHTHOUSE.z) + 11.6, LIGHTHOUSE.z);
    beam.visible = false;
    this.scene.add(beam);

    this.createPickups();
    for (let i = 0; i < MAX_WILD - 2; i++) this.spawnWild();
    for (const type of this.missingGiants()) this.spawnWild(type);
    this.summon();
    this.bindPanels();
  }

  start(enabled) {
    this.enabled = enabled;
    document.body.classList.toggle("survival", enabled);
    this.crystalMeshes.forEach(p => p.mesh.visible = enabled && !this.state.crystals.includes(p.id));
    this.wasNight = this.isNight();
    this.renderHud();
  }

  // ---------- Itens no chão ----------
  createPickups() {
    const draw = {
      apple: k => k.blob(.2, 0, .2, 0, "#e23b36", { detail: 2 }).box(.03, .12, .03, 0, .42, 0, "#6b472f").round(.14, .03, .08, .07, .44, 0, "#4fa851", .012),
      capsule: k => k.blob(.19, 0, .22, 0, "#7a5cf0", { detail: 2 }).cylinder(.2, .2, .05, 0, .22, 0, "#ffffff", 18).blob(.07, 0, .22, .18, "#ffe04f", { layer: "glow" }),
      chest: k => k.round(.8, .42, .54, 0, .22, 0, "#a5652f", .05).round(.84, .26, .58, 0, .5, 0, "#c07c3c", .09).box(.1, .74, .6, -.26, .33, 0, "#e6b84a").box(.1, .74, .6, .26, .33, 0, "#e6b84a").round(.16, .18, .08, 0, .42, .3, "#ffd23f", .03)
    };
    const make = type => { const kit = new Kit(); draw[type](kit); return kit.build(); };
    const spots = [["chest", 20, 14.2], ["chest", -14, -14.2], ["chest", -44, 46], ["chest", 70, 9], ["chest", 14.1, -36], ["chest", -72, 8], ["chest", 114, 8.5], ["chest", -84, 44], ["chest", 12, -98], ["chest", 22, 104],
      ["chest", -98, -66], ["chest", 124, 106], ["chest", 126, -84], ["chest", -120, 104], ["chest", 38, -138], ["chest", 152, 14],
      ["chest", 40.2, -12.6], ["chest", -40.2, 23.6], ["chest", 12.4, 40.2]]; // os três últimos ficam dentro de casas
    for (let i = 0; i < 22; i++) spots.push(["apple", Math.cos(i * 2.4) * (30 + i * 6), Math.sin(i * 2.4) * (30 + i * 6)]);
    for (let i = 0; i < 11; i++) spots.push(["capsule", Math.cos(i * 1.7 + 1) * (24 + i * 13), Math.sin(i * 1.7 + 1) * (24 + i * 13)]);
    for (const [type, x, z] of spots) {
      const mesh = make(type), p = this.world.freeSpot(x, z);
      mesh.position.copy(p);
      this.scene.add(mesh);
      this.pickups.push({ type, mesh, y: p.y, back: 0 });
    }

    this.crystalMeshes = [[-1.6, PIER + 26], [-54, -50], [-52, 53], [53, 52], [-80, -60]].map(([x, z], id) => {
      const kit = new Kit(), glow = { layer: "glow" };
      kit.add(new THREE.OctahedronGeometry(.42), "#58d8ff", 0, .75, 0, glow).add(new THREE.OctahedronGeometry(.2), "#c8f6ff", .4, .5, 0, glow).add(new THREE.OctahedronGeometry(.17), "#c8f6ff", -.36, .45, .12, glow);
      const mesh = kit.build();
      const ray = new THREE.Mesh(new THREE.CylinderGeometry(.35, .5, 26, 12, 1, true), new THREE.MeshBasicMaterial({ color: "#6fe3ff", transparent: true, opacity: .22, depthWrite: false, side: THREE.DoubleSide }));
      ray.position.y = 13;
      mesh.add(ray);
      const spot = this.world.freeSpot(x, z);
      mesh.position.copy(spot);
      mesh.visible = false;
      this.scene.add(mesh);
      return { id, mesh, y: spot.y };
    });
  }

  discard(pickup) {
    this.scene.remove(pickup.mesh);
    pickup.mesh.traverse(o => o.geometry?.dispose());
    this.pickups.splice(this.pickups.indexOf(pickup), 1);
  }
  collect(pickup) {
    // Sem espaço, o item continua no chão.
    if (pickup.type === "gear" ? !this.gear.fits(pickup.item) : pickup.type === "chest" ? !this.bag.free : !this.bag.room(pickup.type)) return this.bag.full();
    if (pickup.type === "gear") {
      this.discard(pickup);
      const { title, text } = this.gear.add(pickup.item);
      this.banner(title, text);
      return this.changed();
    }
    pickup.back = 90 + Math.random() * 60; // segundos até reaparecer
    pickup.mesh.visible = false;
    if (pickup.type === "chest") {
      const loot = { capsule: 1 + Math.floor(Math.random() * 3), apple: 1 + Math.floor(Math.random() * 2), stone: 1 + Math.floor(Math.random() * 3) };
      const coins = 5 + Math.floor(Math.random() * 11);
      this.bag.pay(coins);
      const found = this.gear.fromChest();
      if (found) this.banner(found.title, found.text);
      this.toast(`Baú aberto! ${Object.entries(loot).map(([k, n]) => `+${n} ${ITEMS[k].icon}`).join("  ")}  +${coins} 🪙`);
      for (const [k, n] of Object.entries(loot)) this.bag.reward(k, n);
    } else {
      this.bag.give(pickup.type, 1);
      this.toast(`+1 ${ITEMS[pickup.type].icon} ${ITEMS[pickup.type].name}`);
    }
    this.changed();
  }

  /** Chamado pelo corte de árvores e pedras. */
  gathered(kind, amount, planted) {
    if (kind === "rock") {
      const got = this.bag.give("stone", amount);
      if (this.enabled) this.state.stats.stone += amount;
      if (got) this.toast(`+${got} 🪨 Pedra`);
      if (got < amount) this.bag.full();
    } else {
      const got = this.bag.give("wood", amount);
      if (this.enabled) this.state.stats.wood += amount;
      const apple = !planted && Math.random() < .5 && this.bag.give("apple", 1);
      if (got) this.toast(`🪵 +${got} de madeira!${apple ? "  +1 🍎" : ""}`);
      if (got < amount) this.bag.full();
    }
    this.changed();
  }
  built(piece) {
    if (piece === "campfire" && this.enabled) this.state.stats.fires++;
    this.changed();
  }

  // ---------- Uso e fabricação ----------
  use(key) {
    const item = ITEMS[key], s = this.state;
    if (!this.items[key] || !item.use) return;
    if (!this.enabled) return this.toast("No modo livre você não sente fome 😄");
    if (item.heal ? s.hp >= this.maxHp && s.hunger >= 100 : s.hunger >= 99) return this.toast("Você está satisfeito!");
    this.items[key]--;
    s.hunger = Math.min(100, s.hunger + (item.food ?? 0));
    s.hp = Math.min(this.maxHp, s.hp + (item.heal ?? 3));
    s.stats.ate++;
    this.toast(`${item.icon} Hmm, que delícia!`);
    this.changed();
  }
  eatQuick() {
    const key = ["apple", "fish", "juice"].find(k => this.items[k] > 0);
    if (key) this.use(key);
    else this.toast("Sem comida! Corte árvores ou pesque no lago 🎣");
  }
  has(cost) { return Object.entries(cost).every(([k, n]) => (k === "wood" ? this.getWood() : this.items[k]) >= n); }
  craft(recipe) {
    if (recipe.once && this.gear.has("weapon")) return;
    if (!this.has(recipe.cost)) return this.toast(`Falta material: ${costText(recipe.cost)}`);
    for (const [k, n] of Object.entries(recipe.cost)) k === "wood" ? this.addWood(-n) : this.items[k] -= n;
    if (recipe.item !== "sword" && this.bag.room(recipe.item) < recipe.amount) { // devolve o material
      for (const [k, n] of Object.entries(recipe.cost)) this.bag.change(k, n);
      return this.toast("🎒 Mochila cheia! Guarde algo no banco 🏦");
    }
    this.items[recipe.item] += recipe.amount;
    if (recipe.item === "sword") this.gear.add({ slot: "weapon", level: 1 });
    this.toast(`${ITEMS[recipe.item].icon} ${ITEMS[recipe.item].name} pronta!`.replace("Suco mágico pronta", "Suco mágico pronto"));
    this.changed();
  }
  changed() { this.checkMission(); this.renderHud(); this.renderBag(); this.team.render(); this.gear.render(); this.store.render(); this.persist(); }

  // ---------- Missões ----------
  get maxHp() { return playerMaxHp(this.state.level) + this.gear.stats.hp; }
  get maxMp() { return playerMaxMp(this.state.level); }
  /** Vida por segundo: bem alimentado recupera mais, com fome nada. Cresce um pouco com o nível. */
  get hpRate() { const { hunger, level } = this.state; return (hunger > 70 ? .8 : hunger > 35 ? .4 : 0) * (1 + .04 * (level - 1)); }
  get mpRate() { const { hunger, level } = this.state; return (hunger > 35 ? 1.5 : .8) * (1 + .04 * (level - 1)); }
  /** Quanto o anel aumenta os golpes e habilidades do bicho. */
  get petBonus() { return 1 + this.gear.stats.pet / 100; }
  /** Uma tela cheia está aberta: o jogo espera. */
  get screenOpen() { return this.team.open || this.gear.open || this.store.open; }
  /** Força de um golpe do jogador. */
  strike() { return (1 + this.gear.stats.attack / 100) * playerBonus(this.state.level); }
  gainXp(amount) {
    const s = this.state, before = s.level;
    if (s.level >= TOP_LEVEL) return;
    s.xp += amount;
    while (s.level < TOP_LEVEL && s.xp >= playerXp(s.level)) { s.xp -= playerXp(s.level); s.level++; }
    if (s.level === TOP_LEVEL) s.xp = 0;
    if (s.level === before) return;
    s.hp = this.maxHp;
    s.mp = this.maxMp;
    this.bag.reward("capsule", 1);
    this.effects.ring(this.player, "#ffe27a", 4);
    this.effects.burst(this.player, "#ffe27a", 26, 2.2);
    this.banner(`⭐ Você chegou ao nível ${s.level}!`, "Mais vida e MP, golpes mais fortes e +1 🔮. Os bichos também cresceram");
    this.wilds.reroll();
  }
  checkMission() {
    const s = this.state;
    if (!this.enabled) return;
    while (s.mission < MISSIONS.length) {
      const [done, total] = MISSIONS[s.mission].progress(s, this.items, this);
      if (done < total) break;
      const { gear } = MISSIONS[s.mission++];
      this.gainXp(12);
      if (s.mission === MISSIONS.length) return this.victory();
      this.bag.reward("capsule", 1);
      this.bag.reward("apple", 1);
      this.bag.pay(20);
      if (gear) this.gear.add(this.gear.make(s.level, { slot: gear }));
      this.banner(`Missão cumprida! +1 🔮 +1 🍎 +20 🪙${gear ? ` +${SLOTS[gear].icon} ${SLOTS[gear].name}` : ""}`, MISSIONS[s.mission].text);
    }
  }
  victory() {
    this.persist();
    this.$("end-text").textContent = `O farol voltou a brilhar e as Sombras foram embora. Você venceu em ${this.state.day} ${this.state.day === 1 ? "dia" : "dias"}, com ${this.state.monsters.length} monstrinho${this.state.monsters.length === 1 ? "" : "s"} e ${this.state.stats.kills} Sombras derrotadas!`;
    this.$("end-overlay").classList.remove("hidden");
  }
  banner(title, text) {
    const el = this.$("banner");
    el.children[0].textContent = title;
    el.children[1].textContent = text;
    el.classList.remove("show");
    void el.offsetWidth; // reinicia a animação
    el.classList.add("show");
  }
  get player() { return this.controller.avatar.position; }
  distance(p) { return Math.hypot(p.x - this.player.x, p.z - this.player.z); }
  nearest(list, position = o => o.root.position) {
    return list.reduce((best, o) => !best || this.distance(position(o)) < this.distance(position(best)) ? o : best, null);
  }
  nearestRock() { return this.nearest(this.world.trees.filter(t => t.kind === "rock" && !t.cut), t => t); }
  nearestLot() { return this.nearest(LOTS.map(([x, z]) => ({ x, z })), l => l); }
  nearestWild() { return (this.nearest(this.wild.filter(m => !this.wilds.tooStrong(m))) ?? this.nearest(this.wild))?.root.position; }
  /** Todos com quem se está lutando: Sombras e bichos selvagens. */
  get foes() { return [...this.enemies, ...this.wilds.fighting]; }
  nearestCrystal() { return this.nearest(this.crystalMeshes.filter(c => !this.state.crystals.includes(c.id)), c => c.mesh.position)?.mesh.position; }

  // ---------- Monstrinhos ----------
  missingGiants() { return Object.keys(MONSTERS).filter(t => MONSTERS[t].giant && !MONSTERS[t].night && !this.wild.some(m => m.type === t)); }
  /** Solta um bicho; sem "chosen", sorteia um dos comuns. */
  spawnWild(chosen) {
    // Escolhe entre as espécies com menos bichos soltos, para sempre haver variedade.
    const count = type => this.wild.filter(m => m.type === type).length;
    const types = Object.keys(MONSTERS).filter(t => !MONSTERS[t].giant && !MONSTERS[t].night), fewest = Math.min(...types.map(count));
    const rare = types.filter(t => count(t) === fewest);
    const type = chosen ?? rare[Math.floor(Math.random() * rare.length)];
    const { zone, swims, giant, night } = MONSTERS[type];
    for (let tries = 0; tries < 20; tries++) {
      const a = Math.random() * Math.PI * 2;
      let x = 0, z = 0, r = 14 + Math.random() * 140;
      if (night) { ({ x, z } = this.player); r = giant ? 38 + Math.random() * 60 : 20 + Math.random() * 32; } // surge por perto
      else if (swims) ({ x, z, r } = LAKES[!giant && Math.random() < .3 ? 0 : 1]);
      else if (zone && (giant || Math.random() < .7)) { ({ x, z } = ZONES[zone]); r = ZONES[zone].r * (.4 + Math.random() * .6); }
      x += Math.cos(a) * (swims ? r - 3 : r);
      z += Math.sin(a) * (swims ? r - 3 : r);
      if (this.world.roomAt({ x, z }) || this.distance({ x, z }) < 14 || !swims && this.world.shoreDistance(x, z) < (giant ? 8 : 4) || giant && Math.hypot(x, z) < 75) continue; // gigante não entra na cidade
      const monster = this.life.createAnimal(type, 0, x, z, 7);
      monster.home.copy(monster.root.position);
      this.wilds.prepare(monster);
      this.life.animals.push(monster);
      this.wild.push(monster);
      return monster;
    }
  }
  /** Ao escurecer surgem os bichos da noite; ao amanhecer eles somem em fumaça. */
  updateNight(dt) {
    const out = this.wild.filter(m => MONSTERS[m.type].night);
    if (!this.enabled || !this.isNight()) {
      this.howled = false;
      for (const m of out) if (!m.angry && !m.down && !m.held) { this.smoke(m); this.removeMonster(m); }
      return;
    }
    this.nightClock += dt;
    if (this.nightClock < 1.6 || this.kingFight() || this.building.room) return;
    this.nightClock = 0;
    const kinds = Object.keys(MONSTERS).filter(t => MONSTERS[t].night), giant = kinds.find(t => MONSTERS[t].giant);
    let born;
    if (!this.howled) { born = this.spawnWild(giant); this.howled = !!born; }
    if (!born && out.length < MAX_NIGHT) {
      const small = kinds.filter(t => t !== giant), count = t => out.filter(m => m.type === t).length, fewest = Math.min(...small.map(count));
      const rare = small.filter(t => count(t) === fewest);
      born = this.spawnWild(rare[Math.floor(Math.random() * rare.length)]);
    }
    if (born) this.smoke(born);
  }
  smoke(m) { if (this.distance(m.root.position) < 60) this.effects.burst(m.root.position, "#8a6fd0", 10, 1.6 * m.size); }
  removeMonster(monster) {
    this.wilds?.dropHalo(monster);
    this.scene.remove(monster.root);
    monster.root.traverse(o => o.geometry?.dispose());
    this.life.animals.splice(this.life.animals.indexOf(monster), 1);
    const i = this.wild.indexOf(monster);
    if (i >= 0) this.wild.splice(i, 1);
  }
  /** Coloca o monstrinho escolhido andando com o jogador; "animate" mostra a cápsula. */
  summon(animate = false) {
    this.show.finish();
    const old = this.companion;
    this.companion = null;
    if (old && animate) this.show.recall(old, MONSTERS[old.type].color);
    else if (old) this.removeMonster(old);
    const type = this.squad.pet?.type;
    if (!type) return;
    const p = this.player;
    this.companion = this.life.createAnimal(type, 0, p.x - 1.5, p.z + 1, 0);
    Object.assign(this.companion, { follows: true, side: -1, cooldown: 1 });
    resize(this.companion, this.companionSize());
    this.life.animals.push(this.companion);
    if (!animate) return;
    // A cápsula cai à frente da câmera; com uma parede no caminho, cai ao lado do jogador.
    const { yaw } = this.controller, at = (r, turn) => {
      const spot = this.world.freeSpot(p.x - Math.sin(yaw + turn) * r, p.z - Math.cos(yaw + turn) * r);
      return spot.setY(this.world.floorAt(spot.x, spot.z, p.y));
    };
    const far = at(3.1, .5), near = at(2.2, .65), clear = !this.world.wallBetween(p, far) && !this.world.wallBetween(p, near) && Math.abs(far.y - p.y) < 1.5 && this.distance(far) < 5;
    this.show.release(this.companion, MONSTERS[type].color, clear ? near : at(.9, .65), clear ? far : at(1.3, .5));
  }

  /** O companheiro cresce com o nível; dentro de casa, encolhe para caber. */
  companionSize() {
    const { type, level } = this.squad.pet, size = petSizeOf(type, level);
    return this.building.indoor ? Math.min(size, POCKET) : size;
  }

  shoot(color, size, from, getTarget, duration, arc, done) {
    const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(size, 1), new THREE.MeshBasicMaterial({ color }));
    mesh.position.copy(from);
    this.scene.add(mesh);
    this.shots.push({ mesh, from: from.clone(), getTarget, duration, arc, done, t: 0 });
  }
  throwCapsule(monster) {
    if (this.throwing || this.show.busy) return;
    if (this.items.capsule < 1) return this.toast("Sem cápsulas! Fabrique na Mochila: 1 🪵 + 1 🪨");
    this.items.capsule--;
    this.throwing = true;
    this.controller.avatar.rotation.y = Math.atan2(monster.root.position.x - this.player.x, monster.root.position.z - this.player.z);
    const from = this.player.clone().setY(this.player.y + 1.4);
    this.shoot("#8f6cff", .17, from, () => monster.root.position.clone().setY(monster.root.position.y + .5 * monster.size), .55, 1.3, () => {
      monster.held = true; // fica preso enquanto a cápsula balança
      monster.root.scale.setScalar(.35);
      setTimeout(() => {
        this.throwing = false;
        monster.held = false;
        monster.root.scale.setScalar(monster.size);
        const data = MONSTERS[monster.type];
        if (Math.random() < Math.min(.95, data.chance + .3)) { // vencido na luta, resiste menos
          const pet = newPet(monster.type, monster.level);
          pet.hp = maxHp(pet) * .6;
          this.state.monsters.push(pet);
          this.gainXp(6);
          this.removeMonster(monster);
          if (this.squad.bag.length > BAG_LIMIT) {
            pet.stored = true;
            this.banner(`${data.icon} ${data.name} capturado!`, `Sua bolsa já tem ${BAG_LIMIT} bichos: ele foi para o hospital`);
          } else {
            this.state.active = this.state.monsters.length - 1;
            this.summon(true);
            this.banner(`${data.icon} ${data.name} capturado!`, "Comande as habilidades na barra de batalha");
          }
        } else {
          monster.down = Math.max(monster.down, 8); // ainda dá tempo de tentar de novo
          this.toast(`${data.name} escapou! Tente de novo`);
        }
        this.changed();
      }, 1300);
    });
    this.renderHud();
  }

  // ---------- Sombras ----------
  isNight() { return this.state.time >= NIGHT_AT || this.kingFight(); }
  kingFight() { return this.enabled && this.state.lit && !this.state.won; }
  fires() { return this.building.placed.filter(i => i.type === "campfire"); }

  /** As Sombras acompanham o nível do jogador. */
  toughness(hp) { return hp * (1 + .1 * (this.state.level - 1)); }
  spawnEnemy(king = false) {
    const a = Math.random() * Math.PI * 2, r = king ? 13 : 17 + Math.random() * 6;
    const spot = this.world.freeSpot(this.player.x + Math.cos(a) * r, this.player.z + Math.sin(a) * r);
    if (!king && this.world.roomAt(spot)) return; // nunca dentro das casas
    const root = makeShadow(king);
    root.position.copy(spot);
    this.scene.add(root);
    const enemy = { root, king, hp: this.toughness(king ? KING_HP : 3), maxHp: this.toughness(KING_HP), radius: king ? .9 : .4, stuck: 0, cooldown: 1, dodge: 0, stun: 0, hitTime: 0, phase: Math.random() * 6,
      collider: { r: king ? .8 : .35 }, hit: () => this.damage(enemy, this.strike()),
      get x() { return root.position.x; }, get y() { return root.position.y; }, get z() { return root.position.z; } };
    this.enemies.push(enemy);
    if (king) this.king = enemy;
  }
  damage(enemy, amount, { push = .9, stun = 0, from = this.player } = {}) {
    if (enemy.hp <= 0) return;
    const heavy = enemy.wild && MONSTERS[enemy.type].giant; // gigante quase não sai do lugar
    if (heavy) push *= .3;
    enemy.stun = Math.max(enemy.stun, enemy.king || heavy ? stun * .35 : stun);
    enemy.hp -= amount;
    enemy.hitTime = .25;
    if (!enemy.king) { // empurrão
      const p = enemy.root.position, d = Math.hypot(p.x - from.x, p.z - from.z) || 1, step = Math.max(push, 1 - d); // push negativo puxa
      p.x += (p.x - from.x) / d * step;
      p.z += (p.z - from.z) / d * step;
      if (enemy.wild) this.life.settle(enemy, 0);
      else { this.world.resolve(p, enemy.radius, p.y); this.world.keepOnIsland(p, 3); }
    }
    if (enemy.hp > 0) return;
    if (enemy.wild) return this.wilds.knock(enemy);
    if (enemy.king) {
      this.king = null;
      this.state.won = true;
      this.state.time = .02;
      this.state.day++;
      this.enemies.forEach(e => e.hp = Math.min(e.hp, 0));
    } else if (Math.random() < .35) {
      const key = Math.random() < .5 ? "apple" : "capsule";
      if (this.bag.give(key, 1)) this.toast(`A Sombra deixou cair +1 ${ITEMS[key].icon}`);
    }
    this.bag.pay(enemy.king ? 100 : 3);
    this.state.stats.kills++;
    this.quests.count("kill");
    this.gainXp(enemy.king ? 60 : 4);
    this.effects.burst(enemy.root.position, "#8a5be0", 10, 2);
    if (this.squad.pet) this.squad.train(this.squad.pet, enemy.king ? 20 : 2);
    this.changed();
  }
  hurtPlayer(amount) {
    if (!this.enabled || this.safe > 0 || this.shield > 0) return; // um respiro entre um golpe e outro
    this.safe = 1.1;
    this.state.hp -= amount * (1 - this.gear.stats.defense / 100);
    this.hurt = 1;
    this.fishing.stop(); // levou um golpe: solta a vara
    if (this.state.hp <= 0) this.faint();
  }
  /** Cura o jogador e o bicho que está com ele. */
  healTeam(amount) {
    this.state.hp = Math.min(this.maxHp, this.state.hp + amount);
    if (this.squad.pet) this.squad.heal(this.squad.pet, amount);
  }
  /** Quem a Sombra persegue: o jogador ou o bicho dele, o que estiver mais perto. */
  prey(from) {
    const pet = this.companion?.held ? null : this.companion?.root.position, near = p => Math.hypot(p.x - from.x, p.z - from.z);
    if (pet && !this.vehicles.driving && near(pet) < near(this.player) - .5) return { position: pet, hurt: n => this.squad.hurt(n) };
    return { position: this.player, hurt: n => this.hurtPlayer(n) };
  }
  /** Fala com a enfermeira: a Axolina cura o jogador e o time inteiro, até quem desmaiou. */
  nurse(person) {
    this.state.hp = this.maxHp;
    this.state.mp = this.maxMp;
    for (const pet of this.state.monsters) this.squad.revive(pet);
    const { healer } = this.life;
    healer.joy = 2.2;
    healer.root.rotation.y = Math.atan2(this.player.x - healer.root.position.x, this.player.z - healer.root.position.z);
    this.effects.ring(healer.root.position, "#ff9fb8", 3);
    this.effects.burst(healer.root.position, "#ff7fa5", 14, 1.5);
    this.effects.burst(this.player, "#8ff0c4", 18, 1.6);
    if (this.companion) this.effects.burst(this.companion.root.position, "#8ff0c4", 12, 1.2);
    this.changed();
  }
  /** Desmaiar custa um nível; no nível 1, só a experiência. A barra continua na mesma altura. */
  loseLevel() {
    const s = this.state, before = s.level;
    if (before === 1) { const had = s.xp > 0; s.xp = 0; return had ? "Perdeu a experiência" : ""; }
    const filled = before >= TOP_LEVEL ? 0 : s.xp / playerXp(before);
    s.level--;
    s.xp = Math.floor(filled * playerXp(s.level));
    s.mp = Math.min(this.maxMp, s.mp);
    this.wilds.reroll(); // os bichos longe daqui acompanham o nível novo
    return `Voltou para o nível ${s.level}`;
  }
  faint() {
    const s = this.state, lost = Math.floor(this.getWood() * .3), penalty = this.loseLevel();
    // Escurece, o resto do dia passa e ele acorda no hospital na manhã seguinte.
    const night = this.$("sleep");
    night.style.transition = "none"; // escuro na hora, para não mostrar a mudança de lugar
    night.classList.add("show");
    setTimeout(() => { night.style.transition = ""; night.classList.remove("show"); }, 900);
    s.day++;
    s.time = .03;
    this.wasNight = this.isNight();
    this.safe = 3;
    s.hp = 70;
    s.hunger = Math.max(50, s.hunger);
    this.addWood(-lost);
    for (const e of [...this.enemies]) if (!e.king) this.removeEnemy(e);
    for (const m of this.wilds.fighting) this.wilds.calmDown(m);
    if (this.vehicles.driving) this.$("vehicle-button").click();
    const { wake, facing } = this.world.hospital;
    this.player.copy(this.world.freeSpot(wake.x, wake.z));
    this.controller.yaw = facing;
    this.controller.velocity.set(0, 0, 0);
    this.spawnClock = -8;
    this.banner(`☀️ Dia ${s.day}: você acordou no hospital`, ["Você desmaiou", penalty, lost && `Perdeu ${lost} de madeira`].filter(Boolean).join(" · "));
    this.changed();
  }
  removeEnemy(enemy) {
    this.scene.remove(enemy.root);
    enemy.root.traverse(o => o.geometry?.dispose());
    this.enemies.splice(this.enemies.indexOf(enemy), 1);
    if (this.king === enemy) this.king = null;
  }

  updateEnemy(e, dt) {
    const p = e.root.position, prey = this.prey(p), target = prey.position;
    e.cooldown -= dt;
    e.hitTime = Math.max(0, e.hitTime - dt);
    e.phase += dt * 7;
    const base = e.king ? 2.5 : 1;
    if (e.hp <= 0 || (!this.isNight() && !e.king)) { // some em fumaça
      e.root.scale.multiplyScalar(Math.exp(-7 * dt));
      if (e.root.scale.x < .06) this.removeEnemy(e);
      return;
    }
    const squash = e.hitTime * 1.4;
    e.root.scale.set(base * (1 + squash), base * (1 - squash + Math.sin(e.phase) * .04), base * (1 + squash));

    const d = this.distance(p);
    if (e.king && d > 45) p.copy(this.world.freeSpot(this.player.x + 14, this.player.z + 8));
    else if (d > 50) return this.removeEnemy(e);
    if (this.vehicles.driving && d < 2.4 && Math.abs(this.vehicles.speed) > 5 && e.hitTime <= 0) this.damage(e, 3);

    if (e.stun > 0) { // paralisada: treme no lugar
      e.stun -= dt;
      e.root.rotation.z = e.stun > 0 ? Math.sin(e.phase * 3) * .12 : 0;
      return;
    }
    if (!e.king) {
      const near = f => Math.hypot(f.x - p.x, f.z - p.z);
      const fire = this.fires().sort((a, b) => near(a) - near(b))[0];
      if (fire && near(fire) < FIRE_RADIUS) return void this.life.flee(e, new THREE.Vector3(fire.x, p.y, fire.z), 3, dt);
      if (fire && near(fire) < FIRE_RADIUS + 1 && Math.hypot(fire.x - target.x, fire.z - target.z) < FIRE_RADIUS) return;
    }
    const reach = e.king ? 2.5 : 1.25, gap = Math.hypot(target.x - p.x, target.z - p.z);
    if (gap > reach * .8) {
      const goal = target.clone();
      if (e.stuck > 1.2) { e.dodge = 1.2; e.stuck = 0; e.side = Math.random() < .5 ? 1 : -1; }
      if (e.dodge > 0) { // contorna o obstáculo
        e.dodge -= dt;
        goal.set(p.x - (target.z - p.z) * e.side, 0, p.z + (target.x - p.x) * e.side);
      }
      this.life.move(e, goal, e.king ? 3.1 : 2.5 + Math.min(1.2, this.state.day * .15), dt);
    }
    if (gap < reach && e.cooldown <= 0 && !this.vehicles.driving && Math.abs(p.y - target.y) < 1.6 && !this.world.wallBetween(p, target)) {
      e.cooldown = e.king ? 1.8 : 2;
      prey.hurt(e.king ? 15 : 5 + Math.min(6, this.state.day));
    }
  }

  // ---------- Botão de ação ----------
  /** O que o botão laranja faz agora; null deixa para o corte de árvores. */
  action(tree) {
    if (this.vehicles.driving) return null;
    if (this.fishing.busy) return { icon: "🎣", label: "Pescando…", run() {} };
    const enemy = this.nearest(this.foes.filter(e => e.hp > 0 && this.distance(e.root.position) < 4 + girth(e) && !this.world.wallBetween(this.player, e.root.position)));
    if (enemy && this.distance(enemy.root.position) < (enemy.king ? 3.6 : 2.3 + girth(enemy))) return { icon: "⚔️", label: "Atacar", target: enemy };
    if (this.enabled && this.state.crystals.length === 5 && !this.state.lit && this.distance(LIGHTHOUSE) < 5.5) return { icon: "💡", label: "Acender farol", run: () => this.lightUp() };
    const talk = this.quests.action();
    if (talk) return talk;
    const bed = this.enabled && [...this.building.placed, ...this.world.beds].find(i => i.type === "bed" && Math.hypot(i.x - this.player.x, i.z - this.player.z) < 1.8 && Math.abs(i.y - this.player.y) < 1);
    if (bed) return { icon: "🛏️", label: "Dormir", run: () => this.sleep() };
    const battle = this.wilds.action();
    if (battle && battle.icon !== "⚔️") return battle; // a cápsula vem antes da árvore
    if (tree) return null;
    if (battle) return battle;
    if (this.fishing.spot()) return { icon: "🎣", label: "Pescar", run: () => this.bag.room("fish") ? this.fishing.start() : this.bag.full() };
    return null;
  }
  sleep() {
    if (this.kingFight()) return this.toast("Impossível dormir com o Rei por perto!");
    if (!this.isNight()) return this.toast("Você só consegue dormir à noite 🌙");
    if (!this.building.sheltered) return this.toast("Precisa de um telhado sobre a cama");
    this.$("sleep").classList.add("show");
    this.controller.busy = true;
    setTimeout(() => {
      for (const e of [...this.enemies]) this.removeEnemy(e);
      this.state.time = .9999;
      this.state.hp = this.maxHp;
      this.state.mp = this.maxMp;
      for (const pet of this.state.monsters) this.squad.heal(pet, 1000);
      this.state.hunger = Math.max(10, this.state.hunger - 15);
    }, 700);
    setTimeout(() => this.$("sleep").classList.remove("show"), 1500);
  }
  lightUp() {
    this.state.lit = true;
    this.toast("💡 O farol acendeu… mas algo enorme acordou!");
    this.changed();
  }

  // ---------- Atualização ----------
  update(dt) {
    const s = this.state, player = this.player, time = performance.now() / 1000;
    const paused = !this.$("inventory-panel").classList.contains("hidden") || !this.$("end-overlay").classList.contains("hidden") || this.screenOpen;
    this.paused = paused;
    if (paused) dt = 0;

    if (this.enabled && !paused) {
      if (!this.kingFight()) s.time += dt / DAY_SECONDS;
      if (s.time >= 1) {
        s.time -= 1;
        s.day++;
        s.stats.nights++;
        this.banner(`☀️ Dia ${s.day}`, "Você sobreviveu à noite!");
        this.changed();
      }
      const night = this.isNight();
      if (night && !this.wasNight) this.kingFight() ? this.banner("👑 O Rei das Sombras acordou!", "Ataque, desvie e coma para recuperar a vida")
        : this.banner("🌙 A noite chegou", "As Sombras estão vindo, e os bichos da noite acordaram!");
      this.wasNight = night;

      s.hunger = Math.max(0, s.hunger - dt * 100 / 420);
      if (s.hunger <= 0) { s.hp -= dt * 1.6; if (s.hp <= 0) this.faint(); }
      const warm = this.fires().some(f => Math.hypot(f.x - player.x, f.z - player.z) < FIRE_RADIUS);
      s.hp = Math.min(this.maxHp, s.hp + dt * this.hpRate * (warm ? 3 : 1)); // a fogueira ajuda
      s.mp = Math.min(this.maxMp, s.mp + dt * this.mpRate);

      if (this.kingFight() && !this.king) this.spawnEnemy(true);
      this.spawnClock += dt;
      const limit = this.kingFight() ? 2 : Math.min(7, 2 + s.day);
      if (night && this.spawnClock > 5 && this.enemies.length < limit + (this.king ? 1 : 0)) { this.spawnClock = 0; this.spawnEnemy(); }
    }
    this.safe -= dt;
    this.shield = Math.max(0, this.shield - dt);
    this.squad.update(dt);
    this.quests.update(dt, time);
    this.store.update(dt);
    this.show.update(dt);
    this.effects.update(dt, player, this.shield);
    if (dt > 0) for (const e of [...this.enemies]) this.updateEnemy(e, dt);

    // Companheiro ataca a Sombra mais próxima.
    const pet = this.companion;
    if (pet && !pet.held && dt > 0) {
      const size = this.companionSize();
      if (Math.abs(size - pet.size) > .005) resize(pet, THREE.MathUtils.damp(pet.size, size, 6, dt));
      pet.cooldown -= dt;
      const from = pet.root.position, enemy = this.foes.filter(e => e.hp > 0 && e.root.position.distanceTo(from) < 10)
        .sort((a, b) => a.root.position.distanceTo(from) - b.root.position.distanceTo(from))[0];
      if (enemy && pet.cooldown <= 0) {
        const data = MONSTERS[pet.type], strength = bonus(this.squad.pet) * this.petBonus;
        pet.cooldown = this.squad.pet.food < 20 ? 4 : 2.4; // com fome ataca mais devagar
        this.shoot(data.color, .16, from.clone().setY(from.y + .7 * pet.size), () => enemy.root.position.clone().setY(enemy.root.position.y + (enemy.king ? 1.8 : .7 * (enemy.size ?? 1))), .35, .3, () => this.damage(enemy, data.power * strength));
      }
    }
    this.shots = this.shots.filter(shot => {
      shot.t += dt / shot.duration;
      const t = Math.min(1, shot.t);
      shot.mesh.position.lerpVectors(shot.from, shot.getTarget(), t);
      shot.mesh.position.y += Math.sin(t * Math.PI) * shot.arc;
      if (t < 1) return true;
      this.scene.remove(shot.mesh);
      shot.mesh.geometry.dispose();
      shot.done();
      return false;
    });

    this.wildClock += dt;
    if (this.wildClock > 14 && this.wild.filter(m => !MONSTERS[m.type].giant && !MONSTERS[m.type].night).length < MAX_WILD) { this.wildClock = 0; this.spawnWild(); }
    const [missing] = this.missingGiants();
    this.giantClock = missing ? this.giantClock + dt : 0;
    if (this.giantClock > GIANT_BACK) { this.giantClock = 0; this.spawnWild(missing); }

    if (dt > 0) this.updateNight(dt);
    this.fishing.update(dt);
    this.controller.busy ||= this.fishing.busy || this.screenOpen;

    for (const p of [...this.pickups]) {
      if (p.ttl && (p.ttl -= dt) <= 0) { this.discard(p); continue; } // peça deixada no chão some depois de um tempo
      if (p.back > 0) { p.back -= dt; if (p.back <= 0) p.mesh.visible = true; continue; }
      if (p.type !== "chest") { p.mesh.rotation.y = time * 1.5; p.mesh.position.y = p.y + .15 + Math.sin(time * 2.5) * .08; }
      if (!this.vehicles.driving && this.distance(p.mesh.position) < 1.1 && Math.abs(player.y - p.y) < 1.5) this.collect(p);
    }
    for (const c of this.crystalMeshes) if (c.mesh.visible) {
      c.mesh.rotation.y = time;
      if (!this.vehicles.driving && this.distance(c.mesh.position) < 1.4) {
        c.mesh.visible = false;
        s.crystals.push(c.id);
        this.banner(`💎 Cristal ${s.crystals.length} de 5`, s.crystals.length < 5 ? "Siga a seta até o próximo" : "Leve todos ao farol!");
        this.changed();
      }
    }
    this.updateLight(dt, time);
    this.hurt = Math.max(0, this.hurt - dt * 2.2);
    this.$("hurt").style.opacity = this.hurt * .8;
    if (this.enabled && s.hp < this.maxHp * .25) this.$("hurt").style.opacity = Math.max(this.hurt * .8, .25 + Math.sin(time * 5) * .15);
    this.hudClock += dt;
    if (this.hudClock > .15) { this.hudClock = 0; this.renderHud(); this.squad.render(); this.shortcuts.render(); this.quests.render(); this.greetZone(); }
  }

  /** Avisa o nome da região quando o jogador chega nela. */
  greetZone() {
    const zone = this.building.room ?? Object.values(ZONES).find(z => Math.hypot(z.x - this.player.x, z.z - this.player.z) < z.r);
    if (zone && zone !== this.zone && !this.quests.person) this.toast(`📍 ${zone.name}`);
    this.zone = zone;
    const giant = !this.building.room && this.wild.find(m => MONSTERS[m.type].giant && !m.met && !m.held && this.distance(m.root.position) < 26);
    if (!giant) return;
    giant.met = true;
    this.banner(`👑 ${giant.name} · Nv ${giant.level}`, this.wilds.tooStrong(giant) ? `Um gigante! Para capturar, chegue ao nível ${giant.level - 1}` : "Um gigante! Prepare seu time antes de desafiar");
  }

  updateLight(dt, time) {
    const { smoothstep, damp } = THREE.MathUtils, t = this.state.time;
    const goal = !this.enabled ? 0 : this.kingFight() ? 1 : smoothstep(t, NIGHT_AT - .05, NIGHT_AT + .03) * (1 - smoothstep(t, .96, 1));
    this.darkness = damp(this.darkness, goal, 2, dt);
    const k = this.darkness, { sun, sky } = this.lights;
    const { level } = this.graphics;
    this.graphics.setNight(k);
    sun.intensity = (2.9 - 2.25 * k) * level.sun;
    sun.color.set("#ffedc9").lerp(new THREE.Color("#8fa8ff"), k);
    sky.intensity = (2.2 - 1.5 * k) * THREE.MathUtils.lerp(level.sky, 1, k); // à noite não há reflexo para ajudar
    sky.color.set("#d6efff").lerp(new THREE.Color("#5870c8"), k);
    this.scene.fog.color.set("#cdeaf6").lerp(new THREE.Color("#141d3f"), k);
    this.world.setNight(k);
    this.lantern.intensity = damp(this.lantern.intensity, Math.max(k * 9, this.building.indoor ? 8 : 0), 5, dt);
    this.lantern.position.set(this.player.x, this.player.y + 2.6, this.player.z);
    const fire = this.nearest(this.fires(), f => f);
    this.fireLight.visible = this.lantern.visible = true;
    this.fireLight.intensity = fire && this.distance(fire) < 40 ? (3 + k * 22) * (1 + Math.sin(time * 11) * .08 + Math.sin(time * 17) * .06) : 0;
    if (fire) this.fireLight.position.set(fire.x, fire.y + 1.2, fire.z);
    // Luz apagada também pesa: as duas saem juntas quando nenhuma está acesa.
    this.fireLight.visible = this.lantern.visible = this.lantern.intensity > .04 || this.fireLight.intensity > 0;
    this.beam.visible = this.enabled && this.state.lit;
    this.beam.rotation.y = time * .5;
    this.beam.material.opacity = .08 + k * .16;
  }

  // ---------- Telas ----------
  renderHud() {
    const s = this.state, food = this.items.apple + this.items.fish + this.items.juice;
    if (!this.enabled) return;
    this.$("hp-bar").style.width = `${Math.max(0, s.hp / this.maxHp * 100)}%`;
    this.$("hunger-bar").style.width = `${s.hunger}%`;
    this.$("mp-bar").style.width = `${s.mp / this.maxMp * 100}%`;
    this.$("mp").textContent = Math.floor(s.mp);
    this.$("hp").textContent = Math.max(0, Math.ceil(s.hp));
    this.$("level").textContent = `Nv ${s.level}`;
    this.$("xp-bar").style.width = `${s.level >= TOP_LEVEL ? 100 : s.xp / playerXp(s.level) * 100}%`;
    this.$("hunger-bar").classList.toggle("low", s.hunger < 25);
    this.$("clock").textContent = `${this.isNight() ? "🌙 Noite" : s.time > .58 ? "🌇 Entardecer" : "☀️ Dia"} ${s.day}`;
    this.$("eat-button").textContent = `🍎 ${food}`;
    const card = this.$("mission"), m = MISSIONS[s.mission];
    const [eyebrow, title, hint] = card.children;
    this.$("king-bar").classList.toggle("hidden", !this.king);
    if (!m) {
      this.$("arrow").classList.add("hidden");
      eyebrow.textContent = "CAMPEÃO DA ILHA";
      title.textContent = "Sobreviva e complete a coleção!";
      hint.textContent = `${new Set(s.monsters.map(m => m.type)).size} de ${Object.keys(MONSTERS).length} tipos de monstrinho`;
      return;
    }
    const [done, total] = m.progress(s, this.items, this), target = m.target?.(this);
    eyebrow.textContent = `MISSÃO ${s.mission + 1} DE ${MISSIONS.length}`;
    title.textContent = total > 1 ? `${m.text} (${Math.min(done, total)}/${total})` : m.text;
    hint.textContent = m.hint;
    const arrow = this.$("arrow");
    arrow.classList.toggle("hidden", !target);
    if (target) {
      const angle = Math.atan2(target.x - this.player.x, target.z - this.player.z) - this.controller.yaw - Math.PI;
      arrow.firstElementChild.style.transform = `rotate(${-angle}rad)`;
      arrow.lastElementChild.textContent = `${Math.round(this.distance(target))} m`;
    }
    if (this.king) this.$("king-bar").querySelector("i").style.width = `${Math.max(0, this.king.hp / this.king.maxHp * 100)}%`;
  }

  bindPanels() {
    this.$("eat-button").addEventListener("click", () => this.eatQuick());
    window.addEventListener("keydown", e => { if (e.code === "KeyQ" && this.enabled && !e.repeat) this.eatQuick(); });
    this.$("end-button").addEventListener("click", () => this.$("end-overlay").classList.add("hidden"));
    this.$("bag").addEventListener("click", e => {
      const button = e.target.closest("button");
      if (!button) return;
      const { use, craft, team, quest, gear } = button.dataset;
      if (quest) { this.quests.save.tracked = quest; this.changed(); }
      if (use) this.use(use);
      if (craft) this.craft(RECIPES[craft]);
      if (team) this.team.show();
      if (gear) this.gear.show();
    });
    this.renderBag();
  }
  renderBag() {
    const row = (left, right) => `<div class="inventory-row"><span>${left}</span>${right}</div>`;
    const s = this.state;
    let html = this.gear.html() + row(`⭐ Seu nível: ${s.level}<small>${s.level >= TOP_LEVEL ? "Nível máximo!" : `Experiência ${s.xp}/${playerXp(s.level)}`} <br>❤️ ${Math.ceil(s.hp)}/${this.maxHp} (+${this.hpRate.toFixed(1)} por segundo)<br>🔷 ${Math.floor(s.mp)}/${this.maxMp} (+${this.mpRate.toFixed(1)} por segundo)</small>`, "") + row(`🎒 Espaço: ${this.bag.used} de ${BAG_SPACES}<small>Guarde no banco 🏦 o que não couber</small>`, "") + row("🪙 Moedas", `<strong>${this.bag.coins}</strong>`) + row("🪵 Madeira", `<strong>${this.getWood()}</strong>`);
    for (const [key, item] of Object.entries(ITEMS)) if (key !== "sword" && (this.items[key] || !item.use)) {
      html += row(`${item.icon} ${item.name}`, `<span><strong>${this.items[key]}</strong>${item.use ? ` <button data-use="${key}">${item.use}</button>` : ""}</span>`);
    }
    html += this.quests.html();
    html += "<h3>Fabricar</h3>";
    RECIPES.forEach((r, i) => {
      const item = ITEMS[r.item], owned = r.once && this.gear.has("weapon");
      html += row(`${item.icon} ${item.name}${r.amount > 1 ? ` ×${r.amount}` : ""}<small>${r.info} · ${costText(r.cost)}</small>`,
        `<button data-craft="${i}" ${owned || !this.has(r.cost) ? "class=\"off\"" : ""}>${owned ? "✓" : "Fazer"}</button>`);
    });
    html += this.squad.html();
    this.$("bag").innerHTML = html;
  }
}
