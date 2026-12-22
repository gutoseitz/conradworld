// Monstrinhos originais da Ilha Conrad e as Sombras que aparecem à noite.
import * as THREE from "three";
import { Kit } from "./kit.js";
import { SPECIES } from "./animals.js";

const glow = { layer: "glow" };

function creature(draw) {
  const root = new THREE.Group(), kit = new Kit();
  draw(kit);
  root.add(kit.build());
  return { root, legs: [] };
}
function face(k, y, z, gap = .13, size = .11, iris = "#20242c") {
  for (const s of [-1, 1]) {
    k.round(size, size * 1.35, .04, s * gap, y, z, "#ffffff", .018);
    k.round(size * .7, size, .04, s * gap * .95, y - .008, z + .014, iris, .015);
    k.round(size * .26, size * .28, .03, s * gap + .012, y + .03, z + .03, "#ffffff", .01);
    k.round(.07, .035, .02, s * (gap + .09), y - .11, z - .005, "#ff9aa2", .009);
  }
  k.add(new THREE.TorusGeometry(.045, .012, 5, 10, Math.PI * .8), "#6d2f36", 0, y - .08, z + .012, { rz: Math.PI * 1.1 });
}
const feet = (k, color, x = .15) => { for (const s of [-1, 1]) k.round(.17, .1, .22, s * x, .05, .05, color, .04); };

const MODELS = {
  brasinho: k => { // raposinha de fogo
    k.round(.5, .5, .44, 0, .34, 0, "#f07a35", .16).round(.32, .28, .06, 0, .25, .2, "#ffe6c0", .025);
    feet(k, "#7a3420");
    for (const s of [-1, 1]) k.add(new THREE.ConeGeometry(.1, .26, 4), "#f07a35", s * .17, .68, 0, { rz: -s * .25 }).round(.1, .16, .12, s * .28, .32, .06, "#f07a35", .04);
    for (const [x, y, z, r, c] of [[0, .36, -.34, .17, "#ff8a1f"], [0, .52, -.4, .13, "#ffc02e"], [0, .66, -.42, .08, "#fff0a0"]]) k.blob(r, x, y, z, c, glow);
    face(k, .42, .225);
  },
  gotix: k => { // gota-d'água
    k.blob(.32, 0, .36, 0, "#3fa9e8", { detail: 2 }).add(new THREE.ConeGeometry(.22, .4, 10), "#6cc6f5", 0, .74, -.03, { rx: -.2 });
    feet(k, "#2374b5", .14);
    for (const s of [-1, 1]) k.round(.22, .05, .16, s * .35, .36, 0, "#8fdcff", .02, { rz: s * .5 });
    k.round(.05, .2, .24, 0, .4, -.33, "#8fdcff", .02);
    face(k, .4, .295);
  },
  folhudo: k => { // sementinha com broto
    k.round(.54, .46, .48, 0, .32, 0, "#8bcf5e", .18).round(.56, .12, .5, 0, .16, 0, "#a4713f", .05);
    feet(k, "#5a8f3a");
    k.cylinder(.03, .04, .22, 0, .62, 0, "#4c8a35", 6);
    for (const s of [-1, 1]) k.round(.32, .04, .18, s * .17, .74, 0, "#3f9c4c", .018, { rz: s * .4 });
    k.blob(.1, 0, .78, 0, "#ff6b9a").blob(.05, 0, .86, .04, "#ffe04f", { detail: 0 });
    face(k, .37, .245);
  },
  faisco: k => { // elétrico, com antenas em zigue-zague
    k.round(.48, .5, .42, 0, .34, 0, "#8a5be0", .15).round(.3, .24, .06, 0, .23, .19, "#cbb3ff", .025);
    feet(k, "#5b36a8");
    for (const s of [-1, 1]) {
      k.box(.06, .2, .06, s * .15, .66, 0, "#ffe04f", { rz: -s * .5, ...glow }).box(.06, .18, .06, s * .16, .79, 0, "#ffe04f", { rz: s * .6, ...glow });
      k.blob(.07, s * .12, .9, 0, "#fff7b0", glow).round(.09, .18, .12, s * .27, .33, .05, "#8a5be0", .035);
      k.box(.03, .05, .2, s * .245, .42, -.05, "#ffe04f", glow);
    }
    face(k, .41, .215);
  },
  pedrolho: k => { // pedra de um olho só
    k.blob(.36, 0, .36, 0, "#8c97a1").blob(.18, .28, .2, .08, "#77828c").blob(.18, -.28, .2, .08, "#77828c");
    feet(k, "#5d6770", .16);
    for (const [x, y, z, c] of [[-.12, .72, -.05, "#5fe3d0"], [.08, .76, -.1, "#8ff3e4"], [.22, .64, -.05, "#5fe3d0"]]) k.add(new THREE.ConeGeometry(.07, .26, 5), c, x, y, z, { rz: -x, ...glow });
    k.round(.24, .24, .05, 0, .42, .32, "#ffffff", .022).round(.14, .16, .05, 0, .415, .34, "#1f7f76", .022).round(.05, .05, .03, .03, .46, .365, "#ffffff", .012);
    k.round(.14, .025, .03, 0, .25, .34, "#3b444c", .01);
  },
  nuvelo: k => { // nuvenzinha flutuante
    for (const [x, y, z, r] of [[0, .72, 0, .3], [-.28, .66, 0, .21], [.28, .66, 0, .21], [-.12, .9, -.05, .2], [.15, .88, -.05, .18], [0, .66, -.22, .22]]) k.blob(r, x, y, z, "#f4f9ff", { detail: 2 });
    for (const [x, y] of [[-.18, .34], [0, .28], [.18, .36]]) k.blob(.045, x, y, 0, "#7cc8f5", { detail: 0, ...glow });
    face(k, .73, .285);
  },
  lunari: k => { // raro, só à noite
    k.round(.48, .52, .42, 0, .36, 0, "#2c3a78", .16).round(.3, .26, .06, 0, .25, .19, "#5468b5", .025);
    feet(k, "#1c2654");
    k.add(new THREE.TorusGeometry(.17, .045, 6, 16, Math.PI * 1.25), "#ffe9a0", 0, .84, 0, { rz: Math.PI * .4, ...glow });
    for (const s of [-1, 1]) k.add(new THREE.ConeGeometry(.08, .3, 5), "#2c3a78", s * .2, .7, -.02, { rz: -s * .45 }).blob(.04, s * .2, .5, .16, "#fff4c4", { detail: 0, ...glow });
    k.blob(.09, 0, .34, -.3, "#ffe9a0", glow);
    face(k, .43, .215, .13, .11, "#e0a81c");
  }
};

/** Dados de cada monstrinho: chance de captura e força do golpe. */
export const MONSTERS = {
  brasinho: { name: "Brasinho", icon: "🔥", chance: .6, power: 1, sound: ["Brasi! Brasi!"], color: "#ff9a2e" },
  gotix: { name: "Gotix", icon: "💧", chance: .7, power: 1, sound: ["Gotii!", "*splash*"], color: "#5fc8ff" },
  folhudo: { name: "Folhudo", icon: "🌱", chance: .75, power: 1, sound: ["Folhu…", "Dudu!"], color: "#7bdc5a" },
  faisco: { name: "Faísco", icon: "⚡", chance: .5, power: 2, sound: ["Fá-fá-faísco!", "*bzzt*"], color: "#ffe65a" },
  pedrolho: { name: "Pedrolho", icon: "🪨", chance: .5, power: 2, sound: ["Rrrronc."], color: "#7ff0df" },
  nuvelo: { name: "Nuvelo", icon: "☁️", chance: .6, power: 1, sound: ["Fuuuu…", "Velo!"], color: "#ffffff" },
  lunari: { name: "Lunari", icon: "🌙", chance: .4, power: 3, sound: ["Luuuu…na!"], color: "#ffe9a0", night: true }
};
for (const [type, data] of Object.entries(MONSTERS)) {
  SPECIES[type] = { name: data.name, sound: data.sound, speed: 1.3, radius: .32, height: 1.05, hop: .16, monster: true, make: () => creature(MODELS[type]) };
}

export function makeShadow(king = false) {
  const { root } = creature(k => {
    const DARK = "#2d1f4d", MID = "#43306e";
    k.blob(.42, 0, .52, 0, DARK).blob(.36, 0, .95, .02, MID).blob(.22, -.32, .2, 0, DARK).blob(.22, .32, .2, 0, DARK).blob(.24, 0, .2, -.2, DARK);
    for (const s of [-1, 1]) {
      k.add(new THREE.ConeGeometry(.09, .34, 5), DARK, s * .2, 1.3, 0, { rz: -s * .35, faceted: true });
      k.blob(.14, s * .48, .7, .18, MID).round(.13, .1, .05, s * .14, 1, .33, "#ff4f6d", .02, { rz: s * .35, ...glow });
    }
    for (let i = -2; i <= 2; i++) k.add(new THREE.ConeGeometry(.03, .08, 4), "#f4f0ff", i * .07, .8, .34, { rx: Math.PI, ...glow });
    if (king) for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2;
      k.add(new THREE.ConeGeometry(.06, .24, 4), "#ffc93c", Math.cos(a) * .22, 1.36, Math.sin(a) * .22, glow).box(.16, .08, .06, Math.cos(a) * .22, 1.24, Math.sin(a) * .22, "#e8a51f", { ry: -a + Math.PI / 2 });
    }
  });
  if (king) root.scale.setScalar(2.5);
  return root;
}
