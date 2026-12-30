// Time do jogador: vida, fome, nível e habilidades dos bichos capturados.
import { MONSTERS } from "./monsters.js";
import { CHARACTERS } from "./character.js";
import { POWERS, cast } from "./skills.js";
import { skillsOf, mpCost } from "./advanced.js";

export const MAX_LEVEL = 20;
export const BAG_LIMIT = 5; // bichos que o jogador carrega; os outros ficam no hospital
const POWER = 4; // na barra de batalha: 0 a 3 são do bicho e 4 é o poder do personagem
const PET_COOLDOWN = 25; // segundos entre um carinho e outro

export const newPet = (type, level = 1) => ({ type, hp: MONSTERS[type].hp + 8 * (level - 1), food: 80, level, xp: 0 });
export const maxHp = pet => MONSTERS[pet.type].hp + 8 * (pet.level - 1);
export const bonus = pet => 1 + .15 * (pet.level - 1);
export const xpNeeded = pet => 4 * pet.level;

export class Squad {
  constructor(game) {
    this.game = game; // a sobrevivência
    this.cooldowns = new Map();
    this.buttons = [...document.querySelectorAll("#battle-bar [data-skill]")];
    this.buttons.forEach((button, i) => button.addEventListener("pointerdown", e => { e.preventDefault(); this.command(i); }));
    const slots = document.getElementById("pet-slots");
    slots.innerHTML = Array.from({ length: BAG_LIMIT }, (_, n) => `<button><kbd>${n + 1}</kbd><span></span><b></b><div><i></i></div></button>`).join("");
    this.slots = [...slots.children];
    this.slots.forEach((button, n) => {
      // Chamar responde já no toque, mesmo com outro dedo no joystick. A tela dos bichos só abre
      // ao soltar, para o mesmo toque não apertar um botão dela.
      let opens = false;
      button.addEventListener("pointerdown", e => {
        e.preventDefault();
        opens = this.opensTeam(n);
        if (!opens) this.call(n);
      });
      button.addEventListener("click", () => { if (opens) this.call(n); opens = false; });
    });
    window.addEventListener("keydown", e => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const skill = ["KeyZ", "KeyX", "KeyC", "KeyV", "KeyB"].indexOf(e.code), slot = /^Digit([1-9])$/.exec(e.code)?.[1] - 1;
      if (skill >= 0) this.command(skill);
      else if (slot < BAG_LIMIT) this.call(slot);
    });
    this.render();
  }
  get list() { return this.game.state.monsters; }
  get pet() { return this.list[this.game.state.active] ?? null; }
  get bag() { return this.list.filter(p => !p.stored); }
  get stored() { return this.list.filter(p => p.stored); }
  get power() { return POWERS[this.game.saveData.character]; }

  /** O que está no botão i; "locked" quando o bicho ainda não tem nível para usar. */
  skill(i) {
    if (i === POWER) return { data: this.power, key: `power:${this.game.saveData.character}` };
    const { pet } = this, data = pet && skillsOf(pet.type)[i];
    return data ? { data, key: `${this.game.state.active}:${i}`, locked: pet.level < (data.from ?? 1) } : null;
  }
  /** Só as habilidades dos bichos gastam MP; no modo livre, nada gasta. */
  cost(i, found) { return i === POWER || !found || !this.game.enabled ? 0 : mpCost(found.data); }
  command(i) {
    const { game } = this, found = this.skill(i);
    if (!game.playing() || game.screenOpen) return;
    if (!found) return game.toast("Chame um bicho nos atalhos para usar habilidades");
    if (found.locked) return game.toast(`🔒 ${found.data.name}: seu bicho aprende no nível ${found.data.from}`);
    if (game.vehicles.driving) return game.toast("Saia do jipe para usar habilidades");
    if (i !== POWER && game.companion.held) return; // ainda está saindo da cápsula
    const wait = this.cooldowns.get(found.key) ?? 0;
    if (wait > 0) return game.toast(`${found.data.icon} Pronto em ${Math.ceil(wait)} s`);
    const cost = this.cost(i, found);
    if (cost > game.state.mp) return game.toast(`🔷 MP insuficiente: precisa de ${cost}`);
    game.state.mp -= cost;
    this.cooldowns.set(found.key, found.data.cd);
    if (i === POWER) {
      game.toast(`${found.data.icon} ${CHARACTERS[game.saveData.character].name}: ${found.data.name}!`);
      cast(game, found.data, game.player, found.data.color);
    } else {
      const pet = this.pet, species = MONSTERS[pet.type];
      game.toast(`${species.icon} ${species.name}: ${found.data.name}!`);
      cast(game, found.data, game.companion.root.position, species.color, bonus(pet) * game.petBonus);
      if (game.enabled) game.state.stats.skills++;
      game.quests.count("skill");
    }
    game.changed();
  }

  // ---------- Troca ----------
  /** O atalho vazio abre a tela de troca e cuidados. */
  opensTeam(n) { return !this.bag[n]; }
  /** Atalho n: chama o bicho desse lugar da bolsa ou, se ele já está em campo, guarda na cápsula. */
  call(n) {
    const { game } = this;
    if (!game.playing() || game.screenOpen) return;
    if (game.vehicles.driving) return game.toast("Saia do jipe para trocar de bicho");
    if (this.opensTeam(n)) return game.team.show();
    this.swap(this.list.indexOf(this.bag[n]));
    this.render();
  }
  /** Chama o bicho i, ou guarda se ele já está em campo. Devolve se deu certo. */
  swap(i) {
    const { game } = this, pet = this.list[i];
    if (!pet || pet.stored) return false;
    if (pet.down) { this.needsNurse(pet); return false; }
    if (game.throwing || game.show.busy) { game.toast("Espere a cápsula voltar"); return false; }
    game.state.active = game.state.active === i ? -1 : i;
    game.summon(true);
    game.toast(this.pet ? `🔮 Vai, ${MONSTERS[pet.type].name}!` : `🔮 ${MONSTERS[pet.type].name} voltou para a cápsula`);
    game.changed();
    return true;
  }
  /** Deixa o bicho no hospital. */
  store(i) {
    const { game } = this, pet = this.list[i];
    if (i === game.state.active) { game.state.active = -1; game.summon(); }
    pet.stored = true;
    game.toast(`🏥 ${MONSTERS[pet.type].name} ficou com a Aurora`);
    game.changed();
  }
  /** Leva para a bolsa um bicho que estava no hospital. */
  take(i) {
    const { game } = this, pet = this.list[i];
    if (this.bag.length >= BAG_LIMIT) return game.toast(`A bolsa está cheia (${BAG_LIMIT}). Deixe um bicho aqui primeiro`);
    delete pet.stored;
    game.toast(`🎒 ${MONSTERS[pet.type].name} entrou na bolsa`);
    game.changed();
  }

  // ---------- Cuidados ----------
  /** Quem desmaiou não se recupera assim: só a enfermeira reanima. */
  heal(pet, amount) {
    if (!pet.down) pet.hp = Math.min(maxHp(pet), pet.hp + amount);
  }
  revive(pet) {
    pet.down = false;
    pet.hp = maxHp(pet);
    pet.food = Math.max(60, pet.food);
  }
  needsNurse(pet) { this.game.toast(`🏥 ${MONSTERS[pet.type].name} desmaiou. Fale com a Enfermeira Aurora no hospital`); }
  feed(pet) {
    if (pet.down) return this.needsNurse(pet);
    const { game } = this, name = MONSTERS[pet.type].name;
    if (pet.food >= 98 && pet.hp >= maxHp(pet)) return game.toast(`${name} está satisfeito!`);
    const key = ["fish", "apple"].find(k => game.items[k] > 0);
    if (!key) return game.toast("Sem comida! Junte maçãs ou pesque um peixe");
    game.items[key]--;
    pet.food = Math.min(100, pet.food + (key === "fish" ? 55 : 30));
    this.heal(pet, key === "fish" ? 16 : 8);
    game.toast(`${name} comeu ${key === "fish" ? "um peixe 🐟" : "uma maçã 🍎"}`);
    game.quests.count("care");
    game.changed();
  }
  cure(pet) {
    if (pet.down) return this.needsNurse(pet);
    const { game } = this, name = MONSTERS[pet.type].name;
    if (pet.hp >= maxHp(pet)) return game.toast(`${name} já está com a vida cheia`);
    if (!game.items.juice) return game.toast("Sem Suco mágico 🧃. Fabrique com 3 maçãs");
    game.items.juice--;
    this.heal(pet, maxHp(pet) * .7);
    game.toast(`🧃 ${name} recuperou as forças!`);
    game.changed();
  }
  cuddle(pet) {
    if (pet.down) return this.needsNurse(pet);
    const { game } = this, name = MONSTERS[pet.type].name, key = `love:${this.list.indexOf(pet)}`;
    if ((this.cooldowns.get(key) ?? 0) > 0) return game.toast(`${name} acabou de ganhar carinho 😊`);
    this.cooldowns.set(key, PET_COOLDOWN);
    this.heal(pet, 5);
    if (pet === this.pet) game.effects.burst(game.companion.root.position, "#ff7fa5", 10, 1.2);
    game.toast(`💖 ${name} adorou o carinho!`);
    this.train(pet, 1);
    game.quests.count("care");
    game.changed();
  }
  train(pet, xp) {
    if (pet.level >= MAX_LEVEL) return;
    pet.xp += xp;
    while (pet.level < MAX_LEVEL && pet.xp >= xpNeeded(pet)) {
      pet.xp -= xpNeeded(pet);
      pet.level++;
      this.heal(pet, maxHp(pet));
      const learned = skillsOf(pet.type).find(s => s.from === pet.level);
      this.game.banner(`⭐ ${MONSTERS[pet.type].name} chegou ao nível ${pet.level}!`, learned ? `Habilidade nova: ${learned.icon} ${learned.name}!` : "Ele cresceu! Mais vida e golpes mais fortes");
    }
  }
  /** Golpe recebido pelo bicho que está em campo. */
  hurt(amount) {
    const { game, pet } = this;
    if (!pet || !game.enabled || game.shield > 0 || pet.safe > 0) return;
    pet.safe = 1.1;
    pet.hp = Math.max(0, pet.hp - amount);
    game.effects.burst(game.companion.root.position, "#ff5b6b", 5, 1);
    if (pet.hp > 0) return;
    pet.down = true;
    game.state.active = -1;
    game.summon(true);
    const ready = this.bag.some(p => !p.down);
    game.banner(`${MONSTERS[pet.type].name} desmaiou`, ready ? "Leve ao hospital para reanimar. Chame outro bicho!" : "Leve ao hospital, na rua leste, para a Aurora reanimar");
    game.changed();
  }

  update(dt) {
    for (const [key, left] of this.cooldowns) left > dt ? this.cooldowns.set(key, left - dt) : this.cooldowns.delete(key);
    const { game } = this, fighting = game.foes.length > 0;
    this.list.forEach(pet => {
      if (pet !== this.pet) { // descansando na mochila
        this.heal(pet, dt * .6);
        pet.food = Math.min(100, Math.max(pet.food, Math.min(50, pet.food + dt * .2)));
        return;
      }
      pet.safe = Math.max(0, (pet.safe ?? 0) - dt);
      if (!game.enabled) return void this.heal(pet, dt);
      pet.food = Math.max(0, pet.food - dt * 100 / 540);
      if (pet.food > 20 && !fighting) this.heal(pet, dt * .5);
    });
  }

  render() {
    const { bag, pet: active } = this;
    this.slots.forEach((button, n) => {
      const pet = bag[n], [, icon, label, bar] = button.children, out = !!pet && pet === active;
      button.classList.toggle("empty", !pet);
      button.classList.toggle("out", out);
      button.classList.toggle("down", !!pet?.down);
      const species = pet && MONSTERS[pet.type], face = species?.icon ?? "🔮";
      if (icon.textContent !== face) icon.textContent = face;
      label.textContent = !pet ? "" : out && pet.food < 20 && this.game.enabled ? "🍽️" : `Nv ${pet.level}`;
      bar.firstElementChild.style.width = pet ? `${pet.hp / maxHp(pet) * 100}%` : "0";
      const hint = !pet ? "Lugar vazio na bolsa" : `${out ? "Guardar" : "Chamar"} ${species.name}, vida ${Math.ceil(pet.hp)} de ${maxHp(pet)}${pet.down ? ", desmaiado" : ""}`;
      button.title = hint;
      button.setAttribute("aria-label", hint);
    });
    this.buttons.forEach((b, i) => {
      const found = this.skill(i), [icon, name, key, time, price] = b.children;
      const cost = found?.locked ? 0 : this.cost(i, found);
      price.textContent = cost || "";
      b.classList.toggle("dry", cost > this.game.state.mp);
      b.classList.toggle("empty", !found);
      b.classList.toggle("locked", !!found?.locked);
      const face = found?.locked ? "🔒" : found?.data.icon ?? "🔮", title = found?.locked ? `Nv ${found.data.from}` : found?.data.name ?? "–";
      if (icon.textContent !== face) icon.textContent = face;
      if (name.textContent !== title) name.textContent = title;
      const left = found ? this.cooldowns.get(found.key) ?? 0 : 0;
      const hint = found?.locked ? `${found.data.name}: aprende no nível ${found.data.from}` : found ? `${found.data.name}${cost ? `, gasta ${cost} de MP` : ""}` : "Chame um bicho";
      b.title = `${hint} (${key.textContent})`;
      b.setAttribute("aria-label", hint);
      time.textContent = left > 0 ? Math.ceil(left) : "";
      b.classList.toggle("waiting", left > 0);
      b.style.setProperty("--left", found ? `${left / found.data.cd * 360}deg` : "0deg");
    });
  }

  /** Resumo mostrado na mochila; os cuidados e a troca ficam na tela dos bichos. */
  html() {
    return `<h3>Seus bichos</h3><div class="inventory-row"><span>🔮 Na bolsa: ${this.bag.length} de ${BAG_LIMIT}${this.stored.length ? `<small>${this.stored.length} no hospital</small>` : ""}</span><button data-team="1">Ver e trocar</button></div>`;
  }
}
