// Habilidades que os bichos aprendem ao subir de nível: mais fortes que as duas primeiras.
import { MONSTERS } from "./monsters.js";

export const THIRD = 6, FOURTH = 12; // níveis em que cada uma é liberada

/** Por elemento: duas opções para a terceira (as espécies se alternam) e o golpe máximo. As ações (kind) estão em skills.js. */
const LEARNED = {
  fire: [[{ icon: "☄️", name: "Chuva de brasas", kind: "strike", dmg: 14, r: 5, cd: 16 }, { icon: "🧨", name: "Explosão", kind: "area", dmg: 12, r: 6, push: 4, cd: 16 }],
    { icon: "🌋", name: "Inferno", kind: "breath", dmg: 26, r: 12, cd: 34 }],
  water: [[{ icon: "🌊", name: "Maré alta", kind: "area", dmg: 12, r: 7, push: 5, cd: 16 }, { icon: "🫧", name: "Bolhas curativas", kind: "area", dmg: 7, r: 6, heal: 22, cd: 18 }],
    { icon: "🌀", name: "Tsunami", kind: "strike", dmg: 24, r: 8, push: 4, cd: 34 }],
  nature: [[{ icon: "🌵", name: "Espinhos", kind: "strike", dmg: 13, r: 5, stun: 2, cd: 16 }, { icon: "🌸", name: "Jardim da vida", kind: "heal", heal: 45, cd: 26 }],
    { icon: "🌳", name: "Fúria da floresta", kind: "area", dmg: 20, r: 9, stun: 3, heal: 20, cd: 36 }],
  electric: [[{ icon: "🌩️", name: "Relâmpago em cadeia", kind: "chain", dmg: 11, targets: 5, stun: 1.5, cd: 16 }, { icon: "🔋", name: "Descarga", kind: "area", dmg: 12, r: 6, stun: 1.5, cd: 17 }],
    { icon: "⛈️", name: "Supertempestade", kind: "strike", dmg: 26, r: 7, stun: 2, cd: 35 }],
  rock: [[{ icon: "🌎", name: "Terremoto", kind: "area", dmg: 12, r: 7, stun: 2, cd: 17 }, { icon: "🧱", name: "Muro de pedra", kind: "shield", time: 9, heal: 15, cd: 24 }],
    { icon: "🪨", name: "Meteoro de pedra", kind: "strike", dmg: 28, r: 6, stun: 1.5, cd: 36 }],
  wind: [[{ icon: "🍃", name: "Lâminas de vento", kind: "bolt", dmg: 11, targets: 4, cd: 14 }, { icon: "💨", name: "Vendaval", kind: "breath", dmg: 14, r: 9, push: 6, cd: 16 }],
    { icon: "🌪️", name: "Furacão", kind: "area", dmg: 23, r: 9, push: 7, cd: 34 }],
  moon: [[{ icon: "🌘", name: "Garras da noite", kind: "bolt", dmg: 13, targets: 3, cd: 15 }, { icon: "🔮", name: "Feitiço lunar", kind: "strike", dmg: 13, r: 5, stun: 2.5, cd: 17 }],
    { icon: "🌑", name: "Eclipse", kind: "area", dmg: 24, r: 9, stun: 3, cd: 36 }],
  ice: [[{ icon: "🧊", name: "Estacas de gelo", kind: "strike", dmg: 14, r: 5, stun: 1.5, cd: 16 }, { icon: "❄️", name: "Vento gelado", kind: "breath", dmg: 13, r: 9, stun: 2, cd: 17 }],
    { icon: "🥶", name: "Era do gelo", kind: "area", dmg: 22, r: 10, stun: 4, cd: 36 }]
};
const known = new Map();

/** As quatro habilidades de uma espécie; "from" é o nível em que ela aprende. */
export function skillsOf(type) {
  if (!known.has(type)) {
    const { element, skills } = MONSTERS[type], [options, best] = LEARNED[element];
    const family = Object.keys(MONSTERS).filter(t => MONSTERS[t].element === element);
    known.set(type, [...skills, { ...options[family.indexOf(type) % options.length], from: THIRD }, { ...best, from: FOURTH }]);
  }
  return known.get(type);
}

/** MP que uma habilidade gasta: quanto mais forte, mais caro. */
export const mpCost = ({ dmg = 0, targets = 1, heal = 0, stun = 0, time = 0 }) => Math.round(4 + dmg * .9 + (targets - 1) * 1.5 + heal * .25 + stun * 2 + time);
