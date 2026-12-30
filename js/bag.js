// Espaço da mochila, cofre do banco e moedas.
import { ITEMS } from "./items.js";

export const BAG_SPACES = 20, BANK_SPACES = 60;
/** Itens iguais dividem um espaço até este tanto; cada peça de equipamento guardada ocupa um. */
export const STACK = { wood: 50, stone: 30, apple: 10, fish: 10, juice: 10, capsule: 20 };
export const GOODS = Object.fromEntries(Object.keys(STACK).map(key => [key, key === "wood" ? { icon: "🪵", name: "Madeira" } : ITEMS[key]]));

const spaces = (count, gear) => Object.keys(STACK).reduce((sum, key) => sum + Math.ceil(count(key) / STACK[key]), gear.length);
const roomFor = (count, gear, limit, key) => {
  const n = count(key);
  return Math.ceil(n / STACK[key]) * STACK[key] - n + Math.max(0, limit - spaces(count, gear)) * STACK[key];
};

export class Bag {
  constructor(game) {
    this.game = game; // a sobrevivência
    game.saveData.coins ??= 30;
    this.bank = game.saveData.bank ??= { items: {}, gear: [] };
    this.warned = -9;
  }
  get coins() { return this.game.saveData.coins; }
  pay(amount) { this.game.saveData.coins += amount; this.renderCoins(); }
  renderCoins() { document.getElementById("coin-count").textContent = this.coins; }

  // ---------- Mochila ----------
  count = key => key === "wood" ? this.game.getWood() : this.game.items[key];
  /** Muda a quantidade sem olhar o limite (gastos, devoluções). */
  change(key, n) { key === "wood" ? this.game.addWood(n) : this.game.items[key] += n; }
  get used() { return spaces(this.count, this.game.gear.bag); }
  get free() { return Math.max(0, BAG_SPACES - this.used); }
  room(key) { return roomFor(this.count, this.game.gear.bag, BAG_SPACES, key); }
  /** Põe o que couber e devolve quanto coube. */
  give(key, n) {
    const fits = Math.min(n, this.room(key));
    if (fits) this.change(key, fits);
    return fits;
  }
  /** Prêmio: nunca se perde. O que não cabe vai para o banco. */
  reward(key, n) {
    const left = n - this.give(key, n);
    if (!left) return;
    this.bank.items[key] = this.saved(key) + left;
    this.game.toast(`🎒 Mochila cheia: +${left} ${GOODS[key].icon} foi para o banco 🏦`);
  }
  /** Avisa que está cheia, sem repetir a cada quadro. */
  full() {
    const now = performance.now() / 1000;
    if (now - this.warned < 4) return;
    this.warned = now;
    this.game.toast("🎒 Mochila cheia! Guarde no banco 🏦 ou venda no mercado 🛒");
  }

  // ---------- Banco ----------
  saved = key => this.bank.items[key] ?? 0;
  get bankUsed() { return spaces(this.saved, this.bank.gear); }
  bankRoom(key) { return roomFor(this.saved, this.bank.gear, BANK_SPACES, key); }
  /** Guarda (ou retira) até n; devolve quanto passou. */
  deposit(key, n) {
    const moved = Math.min(n, this.count(key), this.bankRoom(key));
    if (moved) { this.change(key, -moved); this.bank.items[key] = this.saved(key) + moved; }
    return moved;
  }
  withdraw(key, n) {
    const moved = this.give(key, Math.min(n, this.saved(key)));
    this.bank.items[key] = this.saved(key) - moved;
    return moved;
  }
}
