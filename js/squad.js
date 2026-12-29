// Time do jogador: vida, fome, nível e habilidades dos bichos capturados.
import { MONSTERS } from "./monsters.js";
import { CHARACTERS } from "./character.js";
import { POWERS, cast } from "./skills.js";

export const MAX_LEVEL = 20;
export const BAG_LIMIT = 5; // bichos que o jogador carrega; os outros ficam no hospital
const PET_COOLDOWN = 25; // segundos entre um carinho e outro

export const newPet = (type, level = 1) => ({ type, hp: MONSTERS[type].hp + 8 * (level - 1), food: 80, level, xp: 0 });
export const maxHp = pet => MONSTERS[pet.type].hp + 8 * (pet.level - 1);
export const bonus = pet => 1 + .15 * (pet.level - 1);
export const xpNeeded = pet => 4 * pet.level;

export class Squad {
  constructor(game) {
    this.game = game; // a sobrevivência
    this.cooldowns = new Map();
    this.ui = Object.fromEntries(["squad", "pet-button"].map(id => [id, document.getElementById(id)]));
    this.buttons = [...this.ui.squad.querySelectorAll("[data-skill]")];
    this.buttons.forEach((button, i) => button.addEventListener("pointerdown", e => { e.preventDefault(); this.command(i); }));
    window.addEventListener("keydown", e => {
      const i = ["Digit1", "Digit2", "Digit3"].indexOf(e.code);
      if (i >= 0 && !e.repeat) this.command(i);
    });
  }
  get list() { return this.game.state.monsters; }
  get pet() { return this.list[this.game.state.active] ?? null; }
  get bag() { return this.list.filter(p => !p.stored); }
  get stored() { return this.list.filter(p => p.stored); }
  get power() { return POWERS[this.game.saveData.character]; }

  /** Botões 0 e 1: habilidades do bicho; 2: poder do personagem. */
  skill(i) {
    if (i === 2) return { data: this.power, key: `power:${this.game.saveData.character}` };
    const data = this.pet && MONSTERS[this.pet.type].skills[i];
    return data ? { data, key: `${this.game.state.active}:${i}` } : null;
  }
  command(i) {
    const { game } = this, found = this.skill(i);
    if (!game.playing() || !found) return;
    if (game.vehicles.driving) return game.toast("Saia do jipe para usar habilidades");
    if (game.team.open) return;
    if (i < 2 && game.companion.held) return; // ainda está saindo da cápsula
    const wait = this.cooldowns.get(found.key) ?? 0;
    if (wait > 0) return game.toast(`${found.data.icon} Pronto em ${Math.ceil(wait)} s`);
    this.cooldowns.set(found.key, found.data.cd);
    if (i === 2) {
      game.toast(`${found.data.icon} ${CHARACTERS[game.saveData.character].name}: ${found.data.name}!`);
      cast(game, found.data, game.player, found.data.color);
    } else {
      const pet = this.pet, species = MONSTERS[pet.type];
      game.toast(`${species.icon} ${species.name}: ${found.data.name}!`);
      cast(game, found.data, game.companion.root.position, species.color, bonus(pet));
      if (game.enabled) game.state.stats.skills++;
      game.quests.count("skill");
    }
    game.changed();
  }

  // ---------- Troca ----------
  /** Chama o bicho i, ou guarda se ele já está em campo. Devolve se deu certo. */
  swap(i) {
    const { game } = this, pet = this.list[i];
    if (!pet || pet.stored) return false;
    if (pet.down) { game.toast("Ele precisa descansar um pouco ou tomar um Suco mágico 🧃"); return false; }
    if (game.throwing || game.show.busy) { game.toast("Espere a cápsula voltar"); return false; }
    game.state.active = game.state.active === i ? -1 : i;
    game.summon(true);
    if (this.pet) game.toast(`🔮 Vai, ${MONSTERS[pet.type].name}!`);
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
  heal(pet, amount) {
    pet.hp = Math.min(maxHp(pet), pet.hp + amount);
    if (pet.down && pet.hp >= maxHp(pet) * .4) pet.down = false;
  }
  feed(pet) {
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
    const { game } = this, name = MONSTERS[pet.type].name;
    if (pet.hp >= maxHp(pet)) return game.toast(`${name} já está com a vida cheia`);
    if (!game.items.juice) return game.toast("Sem Suco mágico 🧃. Fabrique com 3 maçãs");
    game.items.juice--;
    this.heal(pet, maxHp(pet) * .7);
    game.toast(`🧃 ${name} recuperou as forças!`);
    game.changed();
  }
  cuddle(pet) {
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
      this.game.banner(`⭐ ${MONSTERS[pet.type].name} chegou ao nível ${pet.level}!`, "Ele cresceu! Mais vida e golpes mais fortes");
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
    game.banner(`${MONSTERS[pet.type].name} desmaiou`, ready ? "Ele descansa na cápsula. Chame outro bicho!" : "Ele descansa na cápsula. Um Suco mágico 🧃 ajuda");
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
    const { pet } = this, button = this.ui["pet-button"];
    button.classList.toggle("hidden", !this.list.length);
    if (!pet && this.list.length) { // todos nas cápsulas
      button.children[0].textContent = "🔮";
      button.children[1].textContent = "Chamar";
      button.children[2].firstElementChild.style.width = "0";
      button.setAttribute("aria-label", "Escolher um bicho");
    }
    if (pet) {
      const species = MONSTERS[pet.type], [icon, name, bar] = button.children;
      icon.textContent = species.icon;
      name.textContent = `${pet.food < 20 && this.game.enabled ? "🍽️" : `Nv ${pet.level}`}`;
      bar.firstElementChild.style.width = `${pet.hp / maxHp(pet) * 100}%`;
      button.setAttribute("aria-label", `Cuidar de ${species.name}, vida ${Math.ceil(pet.hp)} de ${maxHp(pet)}`);
    }
    this.buttons.forEach((b, i) => {
      const found = this.skill(i);
      b.classList.toggle("hidden", !found);
      if (!found) return;
      const left = this.cooldowns.get(found.key) ?? 0, [icon, time] = b.children;
      if (icon.textContent !== found.data.icon) icon.textContent = found.data.icon;
      b.title = `${found.data.name} (${i + 1})`;
      b.setAttribute("aria-label", found.data.name);
      time.textContent = left > 0 ? Math.ceil(left) : "";
      b.classList.toggle("waiting", left > 0);
      b.style.setProperty("--left", `${left / found.data.cd * 360}deg`);
    });
  }

  /** Resumo mostrado na mochila; os cuidados e a troca ficam na tela dos bichos. */
  html() {
    return `<h3>Seus bichos</h3><div class="inventory-row"><span>🔮 Na bolsa: ${this.bag.length} de ${BAG_LIMIT}${this.stored.length ? `<small>${this.stored.length} no hospital</small>` : ""}</span><button data-team="1">Ver e trocar</button></div>`;
  }
}
