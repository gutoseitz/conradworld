// Conversas e missões dos moradores. Funcionam na sobrevivência e no modo livre.
import * as THREE from "three";
import { Kit } from "./kit.js";
import { ITEMS } from "./items.js";
import { SLOTS } from "./gear.js";
import { SERVICES } from "./store.js";
import { MONSTERS } from "./monsters.js";
import { PIER, ZONES } from "./world.js";

const TALK = 2.6, COINS = 25; // moedas de cada missão
const ofElement = (...list) => pet => list.includes(MONSTERS[pet.type].element);
const DRAGONS = ["draguim", "dragelo", "draceu", "vulcanor"];
const place = key => ({ x: ZONES[key].x, z: ZONES[key].z, r: ZONES[key].r, name: ZONES[key].name });

/**
 * Cada morador pede uma missão por vez, na ordem.
 *   bring: itens que ele recebe na entrega   visit: lugar para conhecer
 *   count: ação para repetir n vezes         own: bicho que precisa estar no time
 *   gear: peça de equipamento que ele dá, no nível do jogador
 *   talk: recado para outro morador          survival: só aparece na sobrevivência
 */
export const QUESTS = {
  "Dona Lurdes": [
    { id: "torta", title: "Torta de maçã", ask: "Quero fazer uma torta, mas acabaram as maçãs. Você me traz 4? Elas caem quando corta árvore.", done: "Que maçãs lindas! Leva um suco que eu fiz.", bring: { apple: 4 }, reward: { juice: 2, capsule: 1 } },
    { id: "recado", title: "Recado para o padeiro", ask: "Avisa o Padeiro Zé que a torta ficou pronta? Ele fica na porta da padaria.", done: "Oba, já vou buscar a minha fatia! Toma um lanche.", talk: "Padeiro Zé", reward: { apple: 3, capsule: 1 } }],
  "Seu Antônio": [
    { id: "banco", title: "Banco da praça", ask: "O banco da praça quebrou. Com 12 madeiras eu conserto num instante.", done: "Ficou novinho! Você é gente boa.", bring: { wood: 12 }, reward: { capsule: 3, stone: 2 } },
    { id: "vulcao", gear: "body", title: "O vulcão dos dragões", ask: "Dizem que nasceram dragõezinhos no vulcão. Vai lá ver se é verdade?", done: "Então é verdade! Eu sabia!", visit: place("volcano"), reward: { capsule: 4, juice: 1 } }],
  "Bia": [
    { id: "disco", title: "Luzes no campo", ask: "Eu vi uma luz estranha caindo no campo! Descobre o que era?", done: "Um disco voador?! Eu sabia que não era sonho!", visit: place("saucer"), reward: { capsule: 2, apple: 2 } },
    { id: "agua", gear: "neck", title: "Amigo da água", ask: "Meu sonho é ver de perto um bicho da água. Captura um no lago?", done: "Que fofura! Cuida bem dele, tá?", own: ofElement("water"), hint: "Capture um bicho da água", target: "lake", reward: { capsule: 3, fish: 2 } }],
  "Rafa": [
    { id: "treino", gear: "weapon", title: "Treino de campeão", ask: "Quero ver seu bicho em ação! Usa 5 habilidades dele.", done: "Uau, vocês são uma dupla incrível!", count: ["skill", 5, "habilidades"], reward: { capsule: 2, juice: 1 }, xp: 4 },
    { id: "choque", gear: "ring", title: "Bicho de choque", ask: "Lá no Campo dos Raios tem uns bichos que soltam faísca. Pega um?", done: "Bzzt! Cuidado para não levar choque!", own: ofElement("electric"), hint: "Capture um bicho elétrico", target: "storm", reward: { capsule: 4 } }],
  "Camila": [
    { id: "capela", gear: "neck", title: "Flores da capela", ask: "Queria saber se as flores da capela já abriram. Passa lá para mim?", done: "Abriram? Que notícia boa! Obrigada.", visit: place("chapel"), reward: { juice: 1, capsule: 2 } },
    { id: "peixada", title: "Jantar de amigos", ask: "Vou fazer um jantar. Você pesca 3 peixes? Dá para pescar no píer e nos lagos.", done: "Vai ficar uma delícia! Leva isto.", bring: { fish: 3 }, reward: { juice: 2, wood: 10 } }],
  "Davi": [
    { id: "corrida", gear: "feet", title: "Corrida até o píer", ask: "Aposto que você não vai até a ponta do píer! Pode ir de jipe até a praia.", done: "Foi mesmo?! Você tem fôlego!", visit: { x: 0, z: PIER + 24, r: 9, name: "Ponta do píer" }, reward: { apple: 4, capsule: 1 } },
    { id: "sombras", gear: "weapon", title: "Caça às Sombras", ask: "As Sombras me assustam quando corro à noite. Derrota 4 delas?", done: "Agora corro tranquilo. Valeu!", count: ["kill", 4, "Sombras"], survival: true, reward: { capsule: 3, juice: 2 }, xp: 6 }],
  "Lia": [
    { id: "cuidado", title: "Carinho faz bem", ask: "Bicho feliz é bicho cuidado! Alimenta ou faz carinho nos seus 3 vezes.", done: "Dá para ver que eles te adoram!", count: ["care", 3, "cuidados"], hint: "Na Mochila 🎒, toque em Ver e trocar", reward: { apple: 3, juice: 1 }, xp: 3 },
    { id: "dragao", gear: "ring", title: "Um dragão de verdade", ask: "Você conseguiria um dragãozinho? Eu só queria ver um!", done: "Ele é lindo! Posso fazer carinho?", own: pet => DRAGONS.includes(pet.type), hint: "Capture um dragãozinho", target: "volcano", reward: { capsule: 5, juice: 2 }, xp: 5 }],
  "Padeiro Zé": [
    { id: "forno", title: "Forno a lenha", ask: "Sem lenha não tem pão! Me arruma 10 madeiras?", done: "O forno está tinindo! Leva umas maçãs.", bring: { wood: 10 }, reward: { apple: 4, capsule: 1 } },
    { id: "pedras", gear: "head", title: "Conserto do forno", ask: "O forno rachou. Preciso de 6 pedras. Quebre as cinzas, fora da cidade.", done: "Agora sim! Pão quentinho todo dia.", bring: { stone: 6 }, reward: { juice: 2, capsule: 2 } }],
  "Clara": [
    { id: "enfermeira", title: "Visita ao hospital", ask: "Minha amiga Aurora é enfermeira. Manda um abraço meu? O hospital fica na rua leste.", done: "A Clara é um amor! Volte sempre que precisar.", talk: "Enfermeira Aurora", reward: { juice: 2 } },
    { id: "coruja", title: "Sementes novas", ask: "Quero ver a ilha mais verde. Traz 5 maçãs? Vou plantar as sementes.", done: "Daqui a pouco isto vira um pomar!", bring: { apple: 5 }, reward: { wood: 12, capsule: 2 } }],
  "Pescador Tião": [
    { id: "isca", title: "Dia de pescaria", ask: "Hoje os peixes fogem de mim. Pesca 2 para eu ver como se faz?", done: "Você leva jeito! Aprendi uma nova.", bring: { fish: 2 }, reward: { capsule: 2, apple: 2 } },
    { id: "lago", gear: "feet", title: "O Lago das Marés", ask: "Tem um lago enorme cheio de bicho nadando. Já foi lá conhecer?", done: "Bonito, né? É meu lugar secreto.", visit: place("lake"), reward: { fish: 3, capsule: 2 } }],
  "Enfermeira Aurora": [
    { id: "remedio", gear: "legs", title: "Estoque de remédios", ask: "Meu estoque está no fim. Me traz 6 maçãs? Faço suco para os pacientes.", done: "Perfeito! Separei alguns sucos para vocês.", bring: { apple: 6 }, reward: { juice: 4 } }]
};
const LIST = Object.entries(QUESTS).flatMap(([giver, list]) => list.map(q => ({ ...q, giver })));
const icon = key => key === "wood" ? "🪵" : ITEMS[key].icon;
const itemName = key => (key === "wood" ? "madeira" : ITEMS[key].name.toLowerCase());
const rewardText = q => [...Object.entries(q.reward).map(([k, n]) => `+${n} ${icon(k)}`), `+${COINS} 🪙`, q.gear && `+${SLOTS[q.gear].icon} ${SLOTS[q.gear].name}`, q.xp && `+${q.xp} ⭐`].filter(Boolean).join("  ");

export class Quests {
  constructor(game) {
    this.game = game;
    this.save = game.saveData.quests ??= { active: {}, done: [], tracked: null };
    this.box = document.getElementById("dialog");
    this.chip = document.getElementById("quest-chip");
    this.person = null;
    this.markers = new Map();
    this.signs = {};
    for (const [name, color] of [["offer", "#ffd23f"], ["ready", "#5ce1b6"]]) {
      const kit = new Kit(), glow = { layer: "glow" };
      if (name === "offer") kit.round(.13, .34, .13, 0, .32, 0, color, .05, glow).blob(.085, 0, .04, 0, color, { detail: 1, ...glow });
      else kit.box(.09, .22, .09, -.1, .13, 0, color, { rz: .8, ...glow }).box(.09, .42, .09, .08, .2, 0, color, { rz: -.6, ...glow });
      this.signs[name] = kit.build();
    }
    this.box.addEventListener("click", e => {
      const { act } = e.target.dataset;
      if (act) this.press(act);
    });
    this.chip.addEventListener("click", () => this.next());
  }
  get active() { return LIST.filter(q => this.save.active[q.id]); }
  get tracked() { return this.active.find(q => q.id === this.save.tracked) ?? this.active[0] ?? null; }
  find(name) { return this.game.life.people.find(p => p.name === name); }

  /** Missão que este morador tem para oferecer agora. */
  offerOf(name) {
    if (this.active.some(q => q.giver === name)) return null;
    return LIST.find(q => q.giver === name && !this.save.done.includes(q.id) && (!q.survival || this.game.enabled)) ?? null;
  }
  /** Missão que termina ao falar com este morador. */
  endingAt(name) { return this.active.find(q => (q.talk ?? q.giver) === name && this.ready(q)) ?? null; }

  amount(key) { return key === "wood" ? this.game.getWood() : this.game.items[key]; }
  /** [feito, total] */
  progress(q) {
    const entry = this.save.active[q.id];
    if (q.bring) {
      const [key, n] = Object.entries(q.bring)[0];
      return [Math.min(n, this.amount(key)), n];
    }
    if (q.count) return [Math.min(q.count[1], entry?.n ?? 0), q.count[1]];
    if (q.own) return [this.game.state.monsters.some(q.own) ? 1 : 0, 1];
    if (q.visit) return [entry?.seen ? 1 : 0, 1];
    return [1, 1]; // recado: basta falar com a pessoa
  }
  ready(q) { const [done, total] = this.progress(q); return done >= total; }
  /** Texto curto do que falta fazer. */
  task(q) {
    if (q.talk) return `Fale com ${q.talk}`;
    if (this.ready(q)) return `Volte e fale com ${q.giver}`;
    const [done, total] = this.progress(q);
    if (q.bring) return `Junte ${itemName(Object.keys(q.bring)[0])} (${done}/${total})`;
    if (q.count) return `${q.hint ?? `Faça: ${q.count[2]}`} (${done}/${total})`;
    return q.visit ? `Vá até: ${q.visit.name}` : q.hint;
  }
  target(q) {
    if (q.talk || this.ready(q)) return this.find(q.talk ?? q.giver)?.root.position;
    return q.visit ?? (q.target ? ZONES[q.target] : null);
  }
  /** Uma ação do jogador que pode contar para alguma missão. */
  count(kind, n = 1) {
    for (const q of this.active) if (q.count?.[0] === kind) {
      const entry = this.save.active[q.id], before = this.ready(q);
      entry.n = (entry.n ?? 0) + n;
      if (!before && this.ready(q)) this.game.banner(`📜 ${q.title}: pronto!`, this.task(q));
    }
  }

  // ---------- Conversa ----------
  nearby() {
    const { game } = this, person = game.nearest(game.life.people.filter(p => p.root.visible));
    return person && game.distance(person.root.position) < (person.nurse || person.service ? 4 : TALK) && Math.abs(person.root.position.y - game.player.y) < 1.5
      && !game.world.wallBetween(game.player, person.root.position, 1.6) ? person : null;
  }
  talk(person) {
    this.person = person;
    if (person.nurse) this.game.nurse(person);
    const ending = this.endingAt(person.name);
    if (ending) return this.show(this.finish(ending), [["next", "Continuar"]], `Recompensa: ${rewardText(ending)}`);
    this.greet(person.nurse ? "Prontinho! Eu e a Axolina cuidamos de você e de todos os seus bichos. 💖" : null);
  }
  greet(text) {
    const { person } = this, offer = this.offerOf(person.name), doing = this.active.find(q => q.giver === person.name);
    if (offer && !text) return this.show(offer.ask, [["accept", "Aceitar"], ["close", "Agora não"]], `📜 ${offer.title} · ${rewardText(offer)}`);
    if (offer) return this.show(text, [["next", "Posso ajudar?"], ["close", "Obrigado!"]]);
    if (doing && !text) return this.show(`E aí, como vai a missão? ${this.task(doing)}.`, [["close", "Já volto!"]], `📜 ${doing.title}`);
    this.show(text ?? person.says[person.line++ % person.says.length], [["close", "Tchau!"]]);
  }
  press(act) {
    if (act === "next") return this.greet();
    if (act === "accept") {
      const q = this.offerOf(this.person.name);
      this.save.active[q.id] = {};
      this.save.tracked = q.id;
      this.game.toast(`📜 Nova missão: ${q.title}`);
      this.game.changed();
    }
    this.close();
  }
  finish(q) {
    const { game } = this;
    for (const [k, n] of Object.entries(q.bring ?? {})) k === "wood" ? game.addWood(-n) : game.items[k] -= n;
    for (const [k, n] of Object.entries(q.reward)) game.bag.reward(k, n);
    game.bag.pay(COINS);
    if (q.gear) game.gear.add(game.gear.make(game.state.level, { slot: q.gear }));
    if (q.xp && game.squad.pet) game.squad.train(game.squad.pet, q.xp);
    game.gainXp(12);
    delete this.save.active[q.id];
    this.save.done.push(q.id);
    this.save.tracked = null;
    game.effects.burst(this.person.root.position, "#ffd23f", 16, 1.6);
    const total = this.save.done.length;
    game.banner(`📜 ${q.title}: concluída!`, total === LIST.length ? "Você ajudou a ilha inteira! 🏆" : rewardText(q));
    game.changed();
    return q.done;
  }
  show(text, buttons, note = "") {
    const [head, body, small, row] = this.box.children;
    head.textContent = this.person.name;
    body.textContent = text;
    small.textContent = note;
    this.primary = buttons[0];
    row.replaceChildren(...buttons.map(([act, label], i) => {
      const button = document.createElement("button");
      button.dataset.act = act;
      button.textContent = label;
      if (!i) button.className = "main";
      return button;
    }));
    this.box.classList.remove("hidden");
    this.person.chatting = true;
    this.game.life.quiet = true;
  }
  close() {
    if (this.person) this.person.chatting = false;
    this.person = null;
    this.game.life.quiet = false;
    this.box.classList.add("hidden");
  }
  /** O que o botão laranja faz perto de um morador. */
  action() {
    if (this.person) return { icon: "💬", label: this.primary[1], run: () => this.press(this.primary[0]) };
    const person = this.nearby();
    if (person?.service) return { ...SERVICES[person.service], label: `${SERVICES[person.service].title}: ${person.name}`, run: () => this.game.store.show(person.service) };
    return person && { icon: "💬", label: `Falar com ${person.name}`, run: () => this.talk(person) };
  }

  // ---------- Atualização ----------
  update(dt, time) {
    const { game } = this;
    if (this.person && (game.vehicles.driving || game.distance(this.person.root.position) > 5)) this.close();
    for (const q of this.active) if (q.visit && !this.save.active[q.id].seen && Math.hypot(game.player.x - q.visit.x, game.player.z - q.visit.z) < q.visit.r) {
      this.save.active[q.id].seen = true;
      game.banner(`📜 Você chegou: ${q.visit.name}`, `Volte e conte para ${q.giver}`);
      game.changed();
    }
    for (const mark of this.markers.values()) {
      mark.position.y = 2.35 + Math.sin(time * 3) * .07;
      mark.rotation.y = time * 1.6;
    }
  }
  /** Sinais em cima dos moradores e aviso da missão na tela. */
  render() {
    const { game } = this;
    for (const person of game.life.people) {
      const want = this.endingAt(person.name) ? "ready" : this.offerOf(person.name) ? "offer" : null, mark = this.markers.get(person);
      if (mark?.name === want || !mark && !want) continue;
      if (mark) person.root.remove(mark);
      this.markers.delete(person);
      if (!want) continue;
      const fresh = this.signs[want].clone();
      fresh.name = want;
      person.root.add(fresh);
      this.markers.set(person, fresh);
    }
    const q = this.tracked;
    this.chip.classList.toggle("hidden", !q);
    if (!q) return;
    const at = this.target(q), [arrow, text, far] = this.chip.children;
    arrow.classList.toggle("hidden", !at);
    if (at) arrow.style.transform = `rotate(${-(Math.atan2(at.x - game.player.x, at.z - game.player.z) - game.controller.yaw - Math.PI)}rad)`;
    text.textContent = `📜 ${this.task(q)}`;
    far.textContent = at ? `${Math.round(game.distance(at))} m` : "";
  }
  /** Toque no aviso: passa a seguir a próxima missão aceita. */
  next() {
    const list = this.active;
    if (list.length < 2) return this.game.toast(this.tracked ? `📜 ${this.tracked.title}` : "Fale com os moradores que têm ❗");
    this.save.tracked = list[(list.indexOf(this.tracked) + 1) % list.length].id;
    this.game.toast(`📜 Seguindo: ${this.tracked.title}`);
    this.render();
  }
  html() {
    const rows = this.active.map(q => `<div class="inventory-row"><span>📜 ${q.title}<small>${q.giver} · ${this.task(q)}</small></span><button data-quest="${q.id}" class="${q === this.tracked ? "on" : ""}">${q === this.tracked ? "Seguindo" : "Seguir"}</button></div>`).join("");
    return `<h3>Missões dos moradores · ${this.save.done.length} de ${LIST.length}</h3>${rows || "<p class=\"muted\">Fale com quem tem um ❗ em cima da cabeça.</p>"}`;
  }
}
