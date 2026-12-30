// Atalhos de itens: comer, beber e jogar a cápsula sem abrir a mochila.
import { ITEMS } from "./items.js";

const KEYS = ["apple", "fish", "juice", "capsule"], FIRST = 6; // teclas 6 a 9, depois dos bichos

export class Shortcuts {
  constructor(game) {
    this.game = game; // a sobrevivência
    const box = document.getElementById("item-slots");
    box.innerHTML = KEYS.map((key, i) => `<button><kbd>${i + FIRST}</kbd><span>${ITEMS[key].icon}</span><b></b></button>`).join("");
    this.buttons = [...box.children];
    this.buttons.forEach((button, i) => button.addEventListener("pointerdown", e => { e.preventDefault(); this.use(KEYS[i]); }));
    window.addEventListener("keydown", e => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const key = KEYS[/^Digit(\d)$/.exec(e.code)?.[1] - FIRST];
      if (key) this.use(key);
    });
    this.render();
  }
  use(key) {
    const { game } = this, { name } = ITEMS[key];
    if (!game.playing() || game.screenOpen) return;
    if (key === "capsule") return this.capture();
    if (!game.items[key]) return game.toast({ apple: "Sem maçãs! Elas caem quando corta árvore", fish: "Sem peixe! Pesque no píer ou nos lagos 🎣", juice: "Sem Suco mágico! Fabrique na Mochila com 3 🍎" }[key] ?? `Sem ${name}`);
    game.use(key);
    this.render();
  }
  /** Mesma regra do botão laranja: precisa de um bicho tonto por perto. */
  capture() {
    const { game } = this, near = game.vehicles.driving ? null : game.wilds.action();
    if (near && near.icon !== "⚔️") near.run();
    else game.toast("Vença um bicho e chegue perto dele tonto 💫 para jogar a cápsula");
    this.render();
  }
  render() {
    KEYS.forEach((key, i) => {
      const button = this.buttons[i], n = this.game.items[key], text = String(n), hint = `${ITEMS[key].use ?? "Jogar"} ${ITEMS[key].name}: ${n}`;
      if (button.children[2].textContent !== text) button.children[2].textContent = text;
      button.classList.toggle("empty", !n);
      button.title = `${hint} (${i + FIRST})`;
      button.setAttribute("aria-label", hint);
    });
  }
}
