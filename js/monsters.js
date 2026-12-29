// Monstrinhos originais da Ilha Conrad e as Sombras que aparecem à noite.
import * as THREE from "three";
import { Kit } from "./kit.js";
import { SPECIES } from "./animals.js";
import { GIANTS, GIANT_MODELS } from "./giants.js";
import { NIGHT, NIGHT_MODELS } from "./night.js";

const glow = { layer: "glow" };

function creature(draw) {
  const root = new THREE.Group(), kit = new Kit(), parts = [];
  // wing(): peça que bate sem parar, presa ao corpo no ponto indicado.
  draw(kit, (side, x, y, z, shape) => parts.push({ side, x, y, z, shape }));
  const body = kit.build();
  root.add(body);
  const wings = parts.map(({ side, x, y, z, shape }) => {
    const wing = new Kit();
    shape(wing);
    const mesh = wing.build();
    mesh.position.set(side * x, y, z);
    body.add(mesh);
    return { side, mesh };
  });
  return { root, legs: [], wings };
}
/** Dragãozinho: mesmo corpo para todos, com cores e enfeites próprios. */
function dragon(k, wing, { skin, belly, horn, spike, membrane, extra, y = 0 }) {
  k.round(.46, .46, .5, 0, .3 + y, -.02, skin, .16).round(.32, .32, .08, 0, .27 + y, .22, belly, .035);
  k.round(.54, .46, .46, 0, .74 + y, .08, skin, .16).round(.34, .2, .2, 0, .64 + y, .32, skin, .075);           // cabeça e focinho
  for (const s of [-1, 1]) {
    k.blob(.02, s * .08, .69 + y, .42, "#3a2430", { detail: 0 });
    k.add(new THREE.ConeGeometry(.055, .24, 6), horn, s * .15, 1.02 + y, -.04, { rx: -.45, rz: -s * .25 });
    k.round(.12, .16, .14, s * .23, .32 + y, .16, skin, .045).round(.17, .1, .24, s * .15, .06 + y, .06, skin, .04);
    k.round(.09, .13, .04, s * .16, .8 + y, .29, "#ffffff", .018).round(.065, .1, .04, s * .155, .795 + y, .304, "#20242c", .015).round(.024, .028, .03, s * .165, .825 + y, .32, "#ffffff", .008);
    k.add(new THREE.ConeGeometry(.02, .05, 4), "#ffffff", s * .09, .54 + y, .39, { rx: Math.PI });
    wing(s, .2, .5 + y, -.2, w => {
      w.round(.46, .05, .06, s * .23, .1, 0, skin, .02, { rz: s * .4 });
      const sail = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(s * .44, .2), new THREE.Vector2(s * .5, -.12), new THREE.Vector2(s * .33, -.06), new THREE.Vector2(s * .26, -.22), new THREE.Vector2(s * .13, -.1), new THREE.Vector2(0, -.18)]);
      w.add(new THREE.ExtrudeGeometry(sail, { depth: .025, bevelEnabled: false }), membrane, 0, 0, -.012);
    });
  }
  [[.22, -.3, .11], [.2, -.45, .085], [.24, -.58, .06]].forEach(([ty, z, size]) => k.blob(size * 1.25, 0, ty + y, z, skin)); // rabo
  for (const [sy, z, size] of [[1.0, -.1, .07], [.86, -.18, .08], [.5, -.3, .08]]) k.add(new THREE.ConeGeometry(size * .7, size * 2.2, 4), spike, 0, sy + y, z, { rx: -.8 });
  extra?.(k);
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
  },

  // ---- Dragõezinhos ----
  draguim: (k, wing) => dragon(k, wing, { skin: "#e0432f", belly: "#ffd9a0", horn: "#fff0d0", spike: "#ffb02e", membrane: "#ff9a3c",
    extra: () => k.blob(.12, 0, .33, -.7, "#ff8a1f", glow).blob(.075, 0, .43, -.73, "#ffe27a", glow) }),
  dragelo: (k, wing) => dragon(k, wing, { skin: "#5fb4ea", belly: "#eefaff", horn: "#dff6ff", spike: "#eaffff", membrane: "#c4ecff",
    extra: () => { for (const [x, y, r] of [[0, .36, .2], [-.09, .3, .13], [.09, .3, .13]]) k.add(new THREE.ConeGeometry(.05, r * 1.6, 5), "#e4fbff", x, y, -.68, { rx: -.7, rz: -x * 4, ...glow }); } }),
  draceu: (k, wing) => dragon(k, wing, { skin: "#49b98a", belly: "#f3f7c8", horn: "#f7d774", spike: "#f7d774", membrane: "#b9f0cf", y: .35,
    extra: () => { for (const s of [-1, 1]) k.round(.2, .035, .035, s * .24, 1.0, .36, "#f7d774", .012, { rz: s * .5 }); } }),

  // ---- Bichos da água ----
  baleko: k => { // baleiazinha
    k.blob(.4, 0, .42, 0, "#3d6fc4", { detail: 2 }).round(.56, .26, .56, 0, .22, .06, "#e6f1ff", .11);
    for (const s of [-1, 1]) k.round(.3, .07, .2, s * .42, .26, .05, "#2f58a3", .03, { rz: -s * .45 }).round(.26, .06, .2, s * .13, .52, -.56, "#2f58a3", .028, { ry: -s * .5 });
    k.round(.16, .16, .3, 0, .46, -.42, "#3d6fc4", .06, { rx: .3 });
    k.cylinder(.03, .04, .2, 0, .92, 0, "#9fe3ff", 6, glow);
    for (const s of [-1, 1]) k.blob(.07, s * .1, 1.03, 0, "#bff0ff", glow);
    face(k, .48, .365, .17);
  },
  polvito: k => { // polvinho
    k.blob(.36, 0, .62, 0, "#e0649b", { detail: 2 });
    for (let i = 0; i < 8; i++) {
      const a = (i + .5) / 8 * Math.PI * 2, x = Math.sin(a), z = Math.cos(a);
      k.round(.12, .3, .12, x * .24, .24, z * .24, "#e0649b", .045, { ry: a, rx: -.35 }).round(.12, .1, .26, x * .38, .06, z * .38, i % 2 ? "#c94d86" : "#e0649b", .04, { ry: a });
    }
    for (const [x, y, z] of [[-.2, .86, .1], [.12, .93, .02], [.26, .78, -.1], [-.05, .9, -.2]]) k.blob(.055, x, y, z, "#ffc0dc", { detail: 0 });
    face(k, .62, .33);
  },
  tubarim: k => { // tubarãozinho
    k.round(.46, .48, .6, 0, .36, 0, "#6d8aa3", .17).round(.36, .24, .5, 0, .22, .08, "#f2f6f8", .09);
    k.add(new THREE.ConeGeometry(.17, .36, 4), "#58738b", 0, .74, -.06, { rx: -.35 });
    for (const s of [-1, 1]) {
      k.round(.28, .06, .18, s * .32, .28, .04, "#58738b", .025, { rz: -s * .5 }).round(.16, .1, .2, s * .14, .05, .05, "#58738b", .04);
      for (const y of [.36, .42]) k.round(.02, .02, .1, s * .232, y, -.02, "#41586b", .006);
    }
    k.round(.06, .42, .16, 0, .5, -.42, "#58738b", .025, { rx: -.5 }).round(.14, .16, .2, 0, .36, -.32, "#6d8aa3", .05);
    face(k, .46, .305);
    for (let i = -2; i <= 2; i++) k.add(new THREE.ConeGeometry(.024, .06, 4), "#ffffff", i * .055, .275, .335, { rx: Math.PI });
  },

  axolina: (k, wing) => { // axolote enfermeira: mora no hospital, não dá para capturar
    k.round(.48, .46, .46, 0, .3, 0, "#ffd9e2", .16).round(.32, .3, .06, 0, .27, .21, "#ffffff", .028);
    k.round(.62, .46, .46, 0, .76, .05, "#ffd9e2", .17);
    feet(k, "#ffb9c9", .14);
    for (const s of [-1, 1]) {
      k.round(.12, .16, .14, s * .27, .38, .08, "#ffb9c9", .045);
      wing(s, .28, .8, -.02, w => { for (const a of [-.45, .1, .65]) w.round(.3, .075, .07, s * Math.cos(a) * .15, Math.sin(a) * .15, 0, "#ff7f9f", .03, { rz: s * a }).blob(.055, s * Math.cos(a) * .3, Math.sin(a) * .3, 0, "#ff5f86", { detail: 0 }); });
    }
    k.round(.14, .2, .4, 0, .24, -.36, "#ffc9d6", .06);
    k.box(.2, .06, .03, 0, .3, .25, "#2fae7d", glow).box(.06, .2, .03, 0, .3, .25, "#2fae7d", glow);
    k.round(.34, .13, .24, 0, 1.03, .05, "#ffffff", .04).round(.37, .045, .27, 0, .98, .05, "#2fae7d", .018);
    face(k, .78, .285, .15);
  },

  // ---- Bichos de choque ----
  choquinho: k => { // ouriço elétrico
    k.blob(.34, 0, .36, -.02, "#2f6f86", { detail: 2 }).round(.4, .34, .16, 0, .34, .22, "#ffe9b8", .07);
    for (let i = 0; i < 22; i++) {
      const y = 1 - (i + .5) / 22 * 1.25, a = i * 2.4, r = Math.sqrt(1 - y * y), n = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
      if (n.z > .45) continue;
      const cone = new THREE.ConeGeometry(.055, .26, 4).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n));
      k.add(cone, i % 2 ? "#ffe04f" : "#6fe8ff", n.x * .42, .36 + n.y * .42, n.z * .42 - .02, glow);
    }
    feet(k, "#d9a860", .14);
    face(k, .4, .305, .12);
  },
  enguilux: k => { // enguia que anda em pé
    for (let i = 0; i < 6; i++) k.blob(.21 - i * .022, Math.sin(i * 1.1) * .13, .13 + (i ? .02 : 0), .1 - i * .17, i % 2 ? "#2c4f9e" : "#3f6fd1");
    k.round(.3, .5, .28, 0, .4, .16, "#3f6fd1", .12).round(.44, .36, .38, 0, .74, .2, "#3f6fd1", .14).round(.2, .42, .04, 0, .38, .3, "#d7f4ff", .015);
    for (const s of [-1, 1]) k.round(.05, .24, .2, s * .24, .76, .1, "#7df3ff", .02, { ry: s * .6, ...glow }).round(.03, .05, .24, s * .15, .42, .16, "#ffe04f", .01, glow);
    k.add(new THREE.ConeGeometry(.07, .26, 4), "#7df3ff", 0, 1, .08, { rx: -.5, ...glow });
    face(k, .78, .395, .11, .095);
  },
  trovolt: k => { // tourinho de trovão
    k.round(.5, .44, .56, 0, .38, -.04, "#4a4f63", .15).round(.5, .4, .34, 0, .62, .22, "#5d6480", .13).round(.28, .17, .14, 0, .5, .4, "#d8c3b0", .055);
    for (const s of [-1, 1]) {
      for (const z of [-.18, .14]) k.round(.14, .22, .15, s * .15, .11, z, "#33374a", .04);
      k.box(.2, .07, .07, s * .3, .8, .2, "#ffe04f", { rz: s * .35, ...glow }).box(.07, .2, .07, s * .38, .92, .2, "#ffe04f", { rz: -s * .2, ...glow });
      k.box(.02, .07, .2, s * .252, .46, -.06, "#ffe04f", { rx: .6, ...glow }).box(.02, .07, .2, s * .252, .36, -.14, "#ffe04f", { rx: .6, ...glow });
      k.blob(.022, s * .06, .51, .475, "#5a3d3d", { detail: 0 });
      k.round(.09, .12, .04, s * .13, .68, .385, "#ffffff", .016).round(.06, .085, .04, s * .125, .672, .398, "#20242c", .013);
    }
    k.blob(.09, 0, .5, -.42, "#ffe04f", glow).blob(.13, 0, .86, .14, "#8fe9ff", { detail: 0, ...glow });
  }
};

/**
 * Dados de cada monstrinho: chance de captura, força do golpe, vida no nível 1 e habilidades.
 * zone: região onde aparece mais; swims: vive dentro dos lagos. As ações (kind) estão em skills.js.
 */
export const MONSTERS = {
  brasinho: { name: "Brasinho", icon: "🦊", element: "fire", chance: .6, power: 1, hp: 34, sound: ["Brasi! Brasi!"], color: "#ff9a2e", zone: "volcano", skills: [
    { icon: "🔥", name: "Bola de fogo", kind: "bolt", dmg: 6, cd: 7 }, { icon: "💥", name: "Roda de fogo", kind: "area", dmg: 3, r: 5, cd: 14 }] },
  gotix: { name: "Gotix", icon: "💧", element: "water", chance: .7, power: 1, hp: 36, sound: ["Gotii!", "*splash*"], color: "#5fc8ff", zone: "lake", skills: [
    { icon: "💦", name: "Jato d'água", kind: "bolt", dmg: 4, push: 4, cd: 6 }, { icon: "🌧️", name: "Chuva que cura", kind: "heal", heal: 25, cd: 22 }] },
  folhudo: { name: "Folhudo", icon: "🌱", element: "nature", chance: .75, power: 1, hp: 38, sound: ["Folhu…", "Dudu!"], color: "#7bdc5a", skills: [
    { icon: "🍃", name: "Folhas cortantes", kind: "bolt", dmg: 3, targets: 3, cd: 7 }, { icon: "🌿", name: "Raízes", kind: "area", dmg: 1, r: 6, stun: 3, cd: 15 }] },
  faisco: { name: "Faísco", icon: "✴️", element: "electric", chance: .5, power: 2, hp: 32, sound: ["Fá-fá-faísco!", "*bzzt*"], color: "#ffe65a", zone: "storm", skills: [
    { icon: "⚡", name: "Raio", kind: "chain", dmg: 4, targets: 3, stun: 1, cd: 8 }, { icon: "🏃", name: "Turbo", kind: "speed", time: 7, cd: 20 }] },
  pedrolho: { name: "Pedrolho", icon: "🪨", element: "rock", chance: .5, power: 2, hp: 52, sound: ["Rrrronc."], color: "#7ff0df", skills: [
    { icon: "🪨", name: "Pedrada", kind: "bolt", dmg: 8, cd: 9 }, { icon: "🛡️", name: "Muralha", kind: "shield", time: 5, cd: 20 }] },
  nuvelo: { name: "Nuvelo", icon: "☁️", element: "wind", chance: .6, power: 1, hp: 32, sound: ["Fuuuu…", "Velo!"], color: "#ffffff", skills: [
    { icon: "🌪️", name: "Ventania", kind: "area", dmg: 2, r: 7, push: 6, cd: 10 }, { icon: "🌫️", name: "Névoa", kind: "area", dmg: 0, r: 8, stun: 3.5, cd: 17 }] },
  lunari: { name: "Lunari", icon: "🌙", element: "moon", chance: .4, power: 3, hp: 40, sound: ["Luuuu…na!"], color: "#ffe9a0", night: true, skills: [
    { icon: "🌙", name: "Raio lunar", kind: "strike", dmg: 9, r: 2, cd: 10 }, { icon: "💤", name: "Canção do sono", kind: "area", dmg: 0, r: 9, stun: 5, cd: 20 }] },
  draguim: { name: "Draguim", icon: "🐲", element: "fire", chance: .4, power: 3, hp: 50, sound: ["Raaawrzinho!", "*fumacinha*"], color: "#ff6a2a", zone: "volcano", skills: [
    { icon: "🔥", name: "Sopro de fogo", kind: "breath", dmg: 6, r: 8, cd: 9 }, { icon: "☄️", name: "Meteoro", kind: "strike", dmg: 9, r: 4, cd: 18 }] },
  dragelo: { name: "Dragelo", icon: "🐉", element: "ice", chance: .4, power: 2, hp: 52, sound: ["Brrraawr!"], color: "#9fe6ff", zone: "volcano", skills: [
    { icon: "❄️", name: "Sopro de gelo", kind: "breath", dmg: 4, r: 8, stun: 2.5, cd: 10 }, { icon: "🧊", name: "Escudo de gelo", kind: "shield", time: 6, cd: 22 }] },
  draceu: { name: "Dracéu", icon: "🐲", element: "wind", chance: .4, power: 2, hp: 46, sound: ["Fiuuu-rawr!"], color: "#b9f0cf", zone: "volcano", skills: [
    { icon: "🌬️", name: "Rajada", kind: "breath", dmg: 4, r: 8, push: 5, cd: 9 }, { icon: "🪽", name: "Asas velozes", kind: "speed", time: 9, cd: 20 }] },
  baleko: { name: "Baleko", icon: "🐳", element: "water", chance: .5, power: 2, hp: 60, sound: ["Uóóóm…", "*esguicho*"], color: "#6fb8ff", zone: "lake", swims: true, skills: [
    { icon: "🌊", name: "Onda gigante", kind: "area", dmg: 4, r: 7, push: 5, cd: 12 }, { icon: "⛲", name: "Esguicho que cura", kind: "heal", heal: 40, cd: 24 }] },
  polvito: { name: "Polvito", icon: "🐙", element: "water", chance: .55, power: 2, hp: 42, sound: ["Blub, blub!"], color: "#ff8fc0", zone: "lake", swims: true, skills: [
    { icon: "🐙", name: "Oito tapas", kind: "bolt", dmg: 3, targets: 4, cd: 8 }, { icon: "🖤", name: "Nuvem de tinta", kind: "area", dmg: 1, r: 7, stun: 3.5, cd: 16, color: "#3b2a55" }] },
  tubarim: { name: "Tubarim", icon: "🦈", element: "water", chance: .45, power: 3, hp: 48, sound: ["Nhac!", "Tu-tu, tu-tu…"], color: "#8fd0f0", zone: "lake", swims: true, skills: [
    { icon: "🦈", name: "Mordida", kind: "bolt", dmg: 9, cd: 9 }, { icon: "🌀", name: "Redemoinho", kind: "area", dmg: 4, r: 8, push: -4, cd: 14 }] },
  choquinho: { name: "Choquinho", icon: "🦔", element: "electric", chance: .55, power: 2, hp: 38, sound: ["Tzzt! Tzzt!"], color: "#8ff2ff", zone: "storm", skills: [
    { icon: "🔌", name: "Choque", kind: "bolt", dmg: 6, stun: 1.5, cd: 7 }, { icon: "💥", name: "Espinhos elétricos", kind: "area", dmg: 4, r: 5, stun: 1, cd: 13 }] },
  enguilux: { name: "Enguilux", icon: "🐍", element: "electric", chance: .5, power: 2, hp: 42, sound: ["Bzzzum…"], color: "#7df3ff", zone: "storm", skills: [
    { icon: "⚡", name: "Corrente elétrica", kind: "chain", dmg: 4, targets: 5, cd: 9 }, { icon: "💡", name: "Clarão", kind: "area", dmg: 0, r: 9, stun: 4, cd: 17 }] },
  trovolt: { name: "Trovolt", icon: "🐂", element: "electric", chance: .4, power: 3, hp: 54, sound: ["Muuu-BRUM!"], color: "#ffe04f", zone: "storm", skills: [
    { icon: "🌩️", name: "Trovão", kind: "strike", dmg: 9, r: 3, stun: 1, cd: 12 }, { icon: "🐂", name: "Investida", kind: "bolt", dmg: 6, push: 6, cd: 8 }] },
  ...NIGHT,
  ...GIANTS
};
Object.assign(MODELS, NIGHT_MODELS, GIANT_MODELS);
for (const [type, data] of Object.entries(MONSTERS)) {
  SPECIES[type] = { name: data.name, sound: data.sound, speed: 1.3, radius: data.giant ? .5 : .32, height: data.giant ? 1.5 : data.element === "wind" ? 1.45 : 1.2, swims: data.swims, hop: .16, monster: true, make: () => creature(MODELS[type]) };
}

/** Tamanho conforme o nível: no 1 é filhote (0,8) e no 20 tem quase o dobro (1,56). Os gigantes multiplicam isso. */
export const sizeOf = (type, level) => (MONSTERS[type].size ?? 1) * (.8 + .04 * (level - 1));
/** Ao lado do jogador o gigante anda menor, para não tampar a visão. */
export const petSizeOf = (type, level) => sizeOf(type, level) * (MONSTERS[type].giant ? .6 : 1);
/** Altura do companheiro em metros, para mostrar nas telas. */
export const tallness = (type, level) => (SPECIES[type].height * petSizeOf(type, level)).toFixed(1).replace(".", ",");
/** Muda o corpo, o espaço que ocupa e a altura de um bicho. */
export function resize(animal, size) {
  const { radius, height } = SPECIES[animal.type];
  Object.assign(animal, { size, radius: radius * size, height: height * size });
  animal.root.scale.setScalar(size);
}
/** Quanto o corpo passa do tamanho comum: aumenta o alcance de quem luta com ele. */
export const girth = animal => animal.size ? Math.max(0, animal.radius - .32) : 0;

SPECIES.axolina = { name: "Axolina", sound: ["Axo-axo! 💖", "Li-li-lina!"], speed: 1, radius: .32, height: 1.25, hop: .16, make: () => creature(MODELS.axolina) };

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
