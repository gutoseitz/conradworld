// Telas do mercado (comprar e vender) e do banco (guardar e retirar).
import { BAG_SPACES, BANK_SPACES, GOODS } from "./bag.js";
import { SLOTS, gearName, gearText, gearColor } from "./gear.js";

/** Preço de compra e de venda de cada pacote. Fabricar para revender não dá lucro. */
const PRICES = {
  apple: { n: 1, buy: 4, sell: 1 }, fish: { n: 1, buy: 9, sell: 4 }, juice: { n: 1, buy: 14, sell: 5 },
  capsule: { n: 1, buy: 12, sell: 2 }, wood: { n: 10, buy: 20, sell: 6 }, stone: { n: 5, buy: 15, sell: 5 }
};
const gearBuy = item => 20 + item.level * 12 + (item.extra ? 20 : 0);
const gearSell = item => 5 + item.level * 3 + (item.extra ? 5 : 0);
const RENEW = 300, OFFERS = 3; // segundos até chegarem peças novas; quantas ficam à venda
const AMOUNTS = [["1", 1], ["10", 10], ["Tudo", Infinity]];
export const SERVICES = { market: { icon: "🛒", title: "Mercado" }, bank: { icon: "🏦", title: "Banco" } };

export class Store {
  constructor(game) {
    this.game = game; // a sobrevivência
    this.stock = game.saveData.stock ??= { left: 0, gear: [] };
    this.screen = document.getElementById("store-overlay");
    this.body = document.getElementById("store-body");
    this.kind = "market";
    this.tab = "buy";
    this.amount = 1; // posição em AMOUNTS
    this.armed = null; // peça que espera o segundo toque
    this.screen.addEventListener("click", e => {
      const button = e.target.closest("button");
      if (!button) return;
      const { act, key, index } = button.dataset;
      if (act === "close") return this.close();
      if (act === "tab") { this.tab = key; this.armed = null; }
      else if (act === "amount") this.amount = +index;
      else this[act]?.(key ?? +index);
      this.render();
    });
    window.addEventListener("keydown", e => { if (e.code === "Escape" && this.open) this.close(); });
  }
  get open() { return !this.screen.classList.contains("hidden"); }
  get bag() { return this.game.bag; }

  show(kind) {
    document.querySelectorAll(".panel").forEach(panel => panel.classList.add("hidden"));
    this.game.woodcutting.held = false;
    Object.assign(this, { kind, tab: "buy", armed: null });
    if (!this.stock.gear.length && this.stock.left <= 0) this.restock();
    this.screen.classList.remove("hidden");
    this.render();
    this.body.scrollTop = 0;
  }
  close() { this.screen.classList.add("hidden"); }

  /** As peças à venda mudam de tempos em tempos, no nível do jogador. */
  restock() { this.stock.left = RENEW; this.stock.gear = Array.from({ length: OFFERS }, () => this.game.gear.make()); }
  update(dt) { if ((this.stock.left -= dt) <= 0) this.restock(); }

  // ---------- Mercado ----------
  buy(key) {
    const { bag, game } = this, { n, buy } = PRICES[key];
    if (bag.coins < buy) return game.toast(`Faltam ${buy - bag.coins} 🪙`);
    if (bag.room(key) < n) return game.toast("🎒 Não cabe na mochila. Guarde algo no banco 🏦");
    bag.pay(-buy);
    bag.give(key, n);
    game.toast(`+${n} ${GOODS[key].icon} ${GOODS[key].name}`);
    game.changed();
  }
  sell(key) {
    const { bag, game } = this, { n, sell } = PRICES[key];
    if (bag.count(key) < n) return game.toast(`Você precisa de ${n} ${GOODS[key].icon}`);
    bag.change(key, -n);
    bag.pay(sell);
    game.toast(`+${sell} 🪙`);
    game.changed();
  }
  /** Peças custam caro: o primeiro toque pergunta, o segundo confirma. */
  confirm(item) {
    if (this.armed === item) { this.armed = null; return true; }
    this.armed = item;
    return false;
  }
  buyGear(i) {
    const { bag, game } = this, item = this.stock.gear[i], price = gearBuy(item);
    if (!this.confirm(item)) return;
    if (bag.coins < price) return game.toast(`Faltam ${price - bag.coins} 🪙`);
    if (!game.gear.fits(item)) return game.toast("🎒 Não cabe na mochila. Guarde algo no banco 🏦");
    bag.pay(-price);
    this.stock.gear.splice(i, 1);
    game.gear.add(item);
    game.toast(`${SLOTS[item.slot].icon} ${gearName(item)} é sua! ${game.gear.worn[item.slot] === item ? "Já está vestindo" : "Está na mochila"}`);
    game.changed();
  }
  sellGear(i) {
    const { bag, game } = this, item = game.gear.bag[i];
    if (!this.confirm(item)) return;
    game.gear.bag.splice(i, 1);
    bag.pay(gearSell(item));
    game.toast(`+${gearSell(item)} 🪙`);
    game.changed();
  }

  // ---------- Banco ----------
  deposit(key) { this.move("deposit", key, "O banco está cheio"); }
  withdraw(key) { this.move("withdraw", key, "🎒 Não cabe na mochila"); }
  move(way, key, full) {
    if (!this.bag[way](key, AMOUNTS[this.amount][1])) return this.game.toast(full);
    this.game.changed();
  }
  depositGear(i) {
    const { bag, game } = this;
    if (bag.bankUsed >= BANK_SPACES) return game.toast("O banco está cheio");
    bag.bank.gear.push(...game.gear.bag.splice(i, 1));
    game.changed();
  }
  withdrawGear(i) {
    const { bag, game } = this;
    if (!bag.free) return game.toast("🎒 Não cabe na mochila");
    game.gear.bag.push(...bag.bank.gear.splice(i, 1));
    game.changed();
  }

  // ---------- Tela ----------
  card(act, data, icon, name, note, foot, style = "", color = "") {
    return `<button data-act="${act}" ${data} class="team-slot store-card ${style}" ${color && `style="--tier:${color}"`}><span>${icon}</span><b>${name}</b><small>${note}</small><i>${foot}</i></button>`;
  }
  gearCards(list, act, foot) {
    return list.map((item, i) => this.card(act, `data-index="${i}"`, SLOTS[item.slot].icon, gearName(item), `Nv ${item.level} · ${gearText(item)}`, foot(item), `gear ${this.armed === item ? "selected" : ""}`, gearColor(item))).join("");
  }
  render() {
    if (!this.open) return;
    const { bag } = this, { icon, title } = SERVICES[this.kind], { scrollTop } = this.body;
    this.screen.querySelector("h2").textContent = `${icon} ${title}`;
    this.screen.querySelector("header b").textContent = `🪙 ${bag.coins}`;
    this.body.innerHTML = this.kind === "market" ? this.market() : this.vault();
    this.body.scrollTop = scrollTop;
  }
  tabs(act, list, on) { return `<div class="store-tabs">${list.map(([data, text], i) => `<button data-act="${act}" ${data} class="${i === on ? "on" : ""}">${text}</button>`).join("")}</div>`; }
  market() {
    const { bag, game } = this, buying = this.tab === "buy", keys = Object.keys(PRICES);
    const top = this.tabs("tab", [['data-key="buy"', "🛒 Comprar"], ['data-key="sell"', "🪙 Vender"]], buying ? 0 : 1) + `<p class="muted">🎒 Mochila: ${bag.used} de ${BAG_SPACES} espaços</p>`;
    if (buying) {
      const goods = keys.map(key => { const { n, buy } = PRICES[key]; return this.card("buy", `data-key="${key}"`, GOODS[key].icon, `${GOODS[key].name}${n > 1 ? ` ×${n}` : ""}`, `Você tem ${bag.count(key)}`, `${buy} 🪙`, bag.coins < buy ? "off" : ""); }).join("");
      const gear = this.gearCards(this.stock.gear, "buyGear", item => this.armed === item ? `Comprar por ${gearBuy(item)} 🪙?` : `${gearBuy(item)} 🪙`);
      return `${top}<div class="store-grid">${goods}</div><h3>Equipamentos de hoje</h3>${gear ? `<div class="store-grid wide">${gear}</div>` : ""}<p class="muted">Peças novas em ${Math.max(1, Math.ceil(this.stock.left / 60))} min de jogo.</p>`;
    }
    const goods = keys.filter(key => bag.count(key) >= PRICES[key].n).map(key => { const { n, sell } = PRICES[key]; return this.card("sell", `data-key="${key}"`, GOODS[key].icon, `${GOODS[key].name}${n > 1 ? ` ×${n}` : ""}`, `Você tem ${bag.count(key)}`, `+${sell} 🪙`); }).join("");
    const gear = this.gearCards(game.gear.bag, "sellGear", item => this.armed === item ? `Vender por ${gearSell(item)} 🪙?` : `+${gearSell(item)} 🪙`);
    return `${top}${goods ? `<div class="store-grid">${goods}</div>` : ""}${gear ? `<h3>Equipamentos guardados</h3><div class="store-grid wide">${gear}</div>` : ""}${goods || gear ? "" : "<p class=\"muted\">Você não tem nada para vender agora.</p>"}`;
  }
  vault() {
    const { bag, game } = this;
    const side = (title, act, count, gear, empty) => {
      const goods = Object.keys(GOODS).filter(key => count(key) > 0).map(key => this.card(act, `data-key="${key}"`, GOODS[key].icon, GOODS[key].name, "", count(key))).join("");
      const pieces = gear.map((item, i) => this.card(`${act}Gear`, `data-index="${i}"`, SLOTS[item.slot].icon, gearName(item), "", `Nv ${item.level}`, "gear", gearColor(item))).join("");
      return `<section><h3>${title}</h3>${goods || pieces ? `<div class="store-grid">${goods}${pieces}</div>` : `<p class="muted">${empty}</p>`}</section>`;
    };
    return `${this.tabs("amount", AMOUNTS.map(([text], i) => [`data-index="${i}"`, text]), this.amount)}<p class="muted">Toque em um item para passar de um lado para o outro.</p>
      <div class="vault">${side(`🎒 Mochila · ${bag.used} de ${BAG_SPACES}`, "deposit", bag.count, game.gear.bag, "Sua mochila está vazia.")}${side(`🏦 Banco · ${bag.bankUsed} de ${BANK_SPACES}`, "withdraw", bag.saved, bag.bank.gear, "Nada guardado ainda.")}</div>`;
  }
}
