// Tela de troca: os bichos da bolsa, os que ficaram no hospital e os cuidados de cada um.
import { MONSTERS, tallness } from "./monsters.js";
import { skillsOf, mpCost } from "./advanced.js";
import { BAG_LIMIT, MAX_LEVEL, maxHp, xpNeeded } from "./squad.js";

const percent = (value, total) => `${Math.max(0, Math.min(100, value / total * 100))}%`;

export class Team {
  constructor(game) {
    this.game = game; // a sobrevivência
    this.screen = document.getElementById("team-overlay");
    this.body = document.getElementById("team-body");
    this.picked = -1;
    this.screen.addEventListener("click", e => {
      const { act, pet } = e.target.closest("button")?.dataset ?? {};
      if (act === "close") this.close();
      else if (act === "pick") { this.picked = +pet; this.render(); }
      else if (act) this.act(act, +pet);
    });
    window.addEventListener("keydown", e => {
      if (e.repeat || !game.playing() || game.gear.open || game.store.open) return;
      if (e.code === "Escape" && this.open || e.code === "KeyT") this.open ? this.close() : this.show();
    });
  }
  get open() { return !this.screen.classList.contains("hidden"); }
  get atHospital() { return !!this.game.building.room?.hospital; }

  show() {
    const { game } = this;
    if (game.vehicles.driving) return game.toast("Saia do jipe para trocar de bicho");
    document.querySelectorAll(".panel").forEach(panel => panel.classList.add("hidden"));
    game.woodcutting.held = false;
    const { bag } = game.squad;
    this.picked = game.squad.pet ? game.state.active : bag.length ? game.squad.list.indexOf(bag[0]) : -1;
    this.screen.classList.remove("hidden");
    this.render();
    this.body.scrollTop = 0;
  }
  close() { this.screen.classList.add("hidden"); }

  act(act, i) {
    const { game } = this, { squad } = game, pet = squad.list[i];
    if (!pet) return;
    if (act === "swap") {
      if (squad.swap(i)) this.close(); // fecha para mostrar a animação
    } else if (act === "store" || act === "take") {
      if (!this.atHospital) return game.toast("Vá até o hospital para fazer essa troca");
      act === "store" ? squad.store(i) : squad.take(i);
    } else squad[act]?.(pet); // feed, cure e cuddle
    this.render();
  }

  render() {
    if (!this.open) return;
    const { squad, state } = this.game, { list, bag, stored } = squad;
    const face = (pet, i) => {
      const { icon, name } = MONSTERS[pet.type], out = i === state.active;
      const label = out ? "Com você" : pet.down ? "Desmaiado" : pet.stored ? "No hospital" : "Na cápsula";
      return `<button data-act="pick" data-pet="${i}" aria-pressed="${i === this.picked}" class="team-slot ${i === this.picked ? "selected" : ""} ${out ? "out" : ""} ${pet.down ? "down" : ""}">
        <span>${icon}</span><b>${name}</b><small>Nv ${pet.level} · ${label}</small><div class="team-bar"><i class="hp" style="width:${percent(pet.hp, maxHp(pet))}"></i></div></button>`;
    };
    const slots = Array.from({ length: BAG_LIMIT }, (_, n) => bag[n] ? face(bag[n], list.indexOf(bag[n])) : "<div class=\"team-slot empty\"><span>🔮</span><small>Vazio</small></div>").join("");
    const rest = stored.length ? `<h3>No hospital com a Aurora · ${stored.length}</h3><p class="muted">${this.atHospital ? "Escolha um bicho para levar ou deixar aqui." : "Para levar um deles, vá até o hospital da rua leste."}</p><div class="team-slots">${stored.map(p => face(p, list.indexOf(p))).join("")}</div>` : "";
    const kinds = new Set(list.map(p => p.type)).size;
    this.body.innerHTML = `<h3>Na bolsa · ${bag.length} de ${BAG_LIMIT}</h3><div class="team-slots">${slots}</div>${this.details()}${rest}
      <p class="muted">Coleção: ${kinds} de ${Object.keys(MONSTERS).length} tipos</p>
      <h3>Monstros gigantes</h3><p class="muted">${Object.entries(MONSTERS).filter(([, m]) => m.giant).map(([type, m]) => `${list.some(p => p.type === type) ? "✅" : "👑"} ${m.name}: ${m.place}, a partir do nível ${m.from}`).join("<br>")}</p>
      <h3>Bichos da noite</h3><p class="muted">Só aparecem quando escurece: ${Object.entries(MONSTERS).filter(([, m]) => m.night && !m.giant).map(([type, m]) => `${list.some(p => p.type === type) ? "✅" : m.icon} ${m.name}`).join(", ")}</p>`;
  }
  details() {
    const { squad, state } = this.game, i = this.picked, pet = squad.list[i];
    if (!pet) return "<p class=\"muted\">Nenhum bicho ainda. Desafie um, vença a luta e jogue uma cápsula!</p>";
    const s = MONSTERS[pet.type], max = maxHp(pet), top = pet.level >= MAX_LEVEL, out = i === state.active;
    const button = (act, text, style = "") => `<button data-act="${act}" data-pet="${i}" class="${style}">${text}</button>`;
    const bar = (label, kind, width) => `<span>${label}</span><div class="team-bar"><i class="${kind}" style="width:${width}"></i></div>`;
    let actions = "";
    if (pet.stored) actions = this.atHospital ? button("take", "🎒 Levar na bolsa", `main ${squad.bag.length < BAG_LIMIT ? "" : "off"}`) : "";
    else {
      actions = button("swap", out ? "🔮 Guardar na cápsula" : pet.down ? "🏥 Leve à Enfermeira Aurora para reanimar" : squad.pet ? "🔁 Trocar por este" : "🔮 Chamar", `main ${pet.down ? "off" : ""}`)
        + button("feed", "🍎 Alimentar") + button("cure", "🧃 Curar") + button("cuddle", "💖 Carinho")
        + (this.atHospital ? button("store", "🏥 Deixar aqui") : "");
    }
    return `<section class="team-details"><strong>${s.icon} ${s.name} · Nv ${pet.level} · ${tallness(pet.type, pet.level)} m</strong><small>${s.giant ? "👑 Gigante · " : ""}${skillsOf(pet.type).map(k => pet.level < (k.from ?? 1) ? `🔒 ${k.name} (Nv ${k.from})` : `${k.icon} ${k.name} (${mpCost(k)} MP)`).join(" · ")}</small>
      <div class="team-bars">${bar(`❤️ ${Math.ceil(pet.hp)}/${max}`, "hp", percent(pet.hp, max))}${bar(`🍗 ${Math.round(pet.food)}%`, "food", percent(pet.food, 100))}${bar(`⭐ ${top ? "máx." : `${pet.xp}/${xpNeeded(pet)}`}`, "xp", top ? "100%" : percent(pet.xp, xpNeeded(pet)))}</div>
      <div class="team-actions">${actions}</div></section>`;
  }
}
