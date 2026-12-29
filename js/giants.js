// Monstros gigantes: modelos e dados. Cada um vive em um canto da ilha e só luta se for desafiado.
import * as THREE from "three";

const glow = { layer: "glow" };
const cone = (r, h, sides = 5) => new THREE.ConeGeometry(r, h, sides);

/** Olhos bravos, com sobrancelha inclinada. */
function glare(k, y, z, gap, size, iris, brow) {
  for (const s of [-1, 1]) {
    k.round(size, size, .04, s * gap, y, z, "#ffffff", .016).round(size * .55, size * .75, .04, s * gap * .93, y - .006, z + .014, iris, .012);
    k.round(size * .2, size * .22, .03, s * gap, y + .02, z + .03, "#ffffff", .006);
    k.round(size * 1.6, size * .45, .07, s * gap, y + size * .62, z + .012, brow, .016, { rz: s * .38 });
  }
}
const teeth = (k, y, z, count, step, size = .06) => { for (let i = 0; i < count; i++) k.add(cone(size * .4, size, 4), "#ffffff", (i - (count - 1) / 2) * step, y, z, { rx: Math.PI }); };

export const GIANT_MODELS = {
  florossauro: k => { // dinossauro com jardim nas costas
    k.round(.62, .5, .8, 0, .44, -.1, "#4f9e4a", .2).round(.46, .3, .6, 0, .3, -.02, "#d9eda0", .13);
    k.round(.3, .42, .3, 0, .74, .3, "#4f9e4a", .12, { rx: .35 }).round(.44, .32, .46, 0, .98, .44, "#4f9e4a", .13).round(.34, .16, .24, 0, .9, .62, "#6fbf5c", .06);
    for (const s of [-1, 1]) for (const z of [-.36, .2]) k.round(.2, .3, .22, s * .24, .15, z, "#3b7d3a", .07).round(.18, .05, .06, s * .24, .03, z + .12, "#f3f0d0", .02);
    [[.42, -.56, .16], [.36, -.74, .12], [.34, -.9, .08]].forEach(([y, z, r]) => k.blob(r, 0, y, z, "#4f9e4a"));
    for (const [z, y, h] of [[.16, .84, .26], [-.06, .86, .34], [-.28, .82, .3], [-.48, .68, .22]]) for (const s of [-1, 0, 1]) k.add(cone(.09, h, 4), s ? "#2f7d3c" : "#7bdc5a", s * .17, y - Math.abs(s) * .07, z, { rz: -s * .55, rx: -.2 });
    for (const [x, y, z, c] of [[-.2, .8, .06, "#ff6b9a"], [.22, .8, -.18, "#ffd23f"], [.02, 1.2, .36, "#ff6b9a"]]) k.blob(.08, x, y, z, c).blob(.04, x, y + .06, z + .03, "#fff6c4", { detail: 0 });
    glare(k, 1.05, .665, .13, .1, "#234d1f", "#2f6b2e");
    teeth(k, .82, .72, 5, .06);
  },
  montanhao: k => { // golem de pedra com uma montanha nos ombros
    k.blob(.42, 0, .64, 0, "#7d8790").blob(.3, 0, .34, 0, "#6a747d");
    for (const s of [-1, 1]) {
      k.blob(.27, s * .42, .84, 0, "#8c97a1").blob(.17, s * .56, .54, .06, "#77828c").blob(.23, s * .6, .26, .12, "#5d6770");
      k.round(.26, .28, .32, s * .2, .14, .03, "#5d6770", .06);
      k.add(cone(.17, .36, 6), "#99a3ac", s * .4, 1.14, -.06, { faceted: true }).add(cone(.08, .15, 6), "#ffffff", s * .4, 1.26, -.06, { faceted: true });
    }
    k.round(.42, .32, .34, 0, 1.04, .14, "#8c97a1", .07).round(.3, .1, .16, 0, .9, .26, "#6a747d", .035);
    k.add(cone(.24, .5, 7), "#99a3ac", 0, 1.38, -.02, { faceted: true }).add(cone(.12, .22, 7), "#ffffff", 0, 1.54, -.02, { faceted: true });
    for (const [x, y, z, r] of [[-.12, .7, .4, .4], [.1, .56, .4, -.5], [.02, .78, .42, 1.1]]) k.box(.04, .2, .04, x, y, z, "#5fe3d0", { rz: r, ...glow });
    glare(k, 1.07, .32, .1, .095, "#1f7f76", "#5d6770");
  },
  trovamute: k => { // mamute da tempestade
    k.round(.76, .66, .86, 0, .62, -.12, "#3f4a78", .22).round(.84, .3, .92, 0, .42, -.12, "#2f3860", .12);
    k.round(.56, .54, .46, 0, .92, .4, "#4d5a90", .18).blob(.24, 0, 1.18, .32, "#2f3860");
    for (const s of [-1, 1]) {
      for (const z of [-.38, .18]) k.round(.24, .38, .26, s * .25, .19, z, "#2f3860", .08);
      k.round(.08, .4, .32, s * .36, .94, .3, "#5f6eab", .035, { ry: s * .5 });
      for (const [y, z, x, r] of [[.72, .66, .2, .07], [.62, .8, .23, .06], [.64, .94, .22, .05], [.74, 1.03, .19, .035]]) k.blob(r, s * x, y, z, "#fff4d8");
      k.box(.03, .2, .06, s * .43, .72, -.1, "#ffe04f", { rx: .7, ...glow }).box(.03, .2, .06, s * .43, .6, -.2, "#ffe04f", { rx: .7, ...glow });
    }
    for (const [y, z, r] of [[.84, .66, .13], [.68, .73, .115], [.52, .76, .1], [.37, .79, .09], [.26, .87, .08]]) k.blob(r, 0, y, z, "#5f6eab");
    for (const [y, x] of [[1.42, 0], [1.56, .07], [1.7, 0]]) k.box(.06, .18, .06, x, y, .3, "#8fe9ff", { rz: x ? .6 : -.6, ...glow });
    glare(k, .98, .635, .17, .09, "#ffb400", "#2f3860");
  },
  krakentao: k => { // polvo colossal com coroa de coral
    k.blob(.48, 0, .86, -.04, "#5a2f86", { detail: 2 }).blob(.36, 0, 1.18, -.12, "#6b3b9e", { detail: 2 }).blob(.3, 0, .56, 0, "#4a2570");
    for (let i = 0; i < 8; i++) {
      const a = (i + .5) / 8 * Math.PI * 2, x = Math.sin(a), z = Math.cos(a), lift = i % 2 ? .28 : 0;
      for (const [d, y, r] of [[.34, .36, .13], [.52, .2, .115], [.7, .14 + lift * .3, .095], [.84, .2 + lift, .075], [.86, .32 + lift, .055]]) k.blob(r, x * d, y, z * d, i % 2 ? "#5a2f86" : "#6b3b9e");
      for (const d of [.52, .7]) k.blob(.035, x * (d + .08), .16 + (d > .6 ? lift * .3 : 0), z * (d + .08), "#ffb3e6", { detail: 0, ...glow });
    }
    for (let i = -2; i <= 2; i++) k.add(cone(.055, .3 - Math.abs(i) * .04), "#ff7a6b", i * .14, 1.48 - Math.abs(i) * .06, -.08, { rz: -i * .25 });
    for (const [x, y, z] of [[-.3, 1.08, .16], [.32, 1.02, .14], [.14, 1.36, .14]]) k.blob(.05, x, y, z, "#8ff2ff", { detail: 0, ...glow });
    glare(k, .92, .41, .18, .14, "#e0a81c", "#3b1c5c");
    k.add(cone(.09, .18, 4), "#ffc65c", 0, .72, .44, { rx: Math.PI * .9 });
  },
  nevasco: k => { // abominável das neves
    k.round(.74, .72, .54, 0, .66, 0, "#e9f4ff", .22).round(.46, .44, .08, 0, .6, .26, "#a9d4f2", .035);
    k.round(.54, .44, .42, 0, 1.16, .08, "#e9f4ff", .15).round(.38, .28, .08, 0, 1.13, .28, "#7fb8e0", .035);
    for (const s of [-1, 1]) {
      k.round(.26, .32, .3, s * .2, .16, .03, "#d5e8f8", .09).round(.26, .1, .36, s * .2, .05, .08, "#7fb8e0", .04);
      k.round(.26, .62, .28, s * .48, .7, .06, "#e9f4ff", .1, { rz: s * .22 }).blob(.17, s * .58, .36, .1, "#7fb8e0");
      for (const i of [-1, 0, 1]) k.add(cone(.03, .12, 4), "#ffffff", s * .58 + i * .07, .24, .18, { rx: Math.PI });
      k.add(cone(.09, .34, 6), "#9fe6ff", s * .28, 1.42, .04, { rz: -s * .6, ...glow });
      for (const [y, h] of [[1.06, .2], [.92, .15]]) k.add(cone(.08, h, 5), "#c4ecff", s * .42, y, -.12, { rz: -s * .9 });
    }
    for (const x of [-.12, 0, .12]) k.add(cone(.07, .2, 4), "#ffffff", x, 1.44 - Math.abs(x) * .3, .1, { rz: -x * 2 });
    glare(k, 1.18, .32, .1, .09, "#1b5f9e", "#d5e8f8");
    k.round(.2, .07, .03, 0, 1.04, .32, "#2c4a66", .012);
    teeth(k, 1.055, .335, 4, .05, .05);
  },
  vulcanor: (k, wing) => { // o dragão adulto do vulcão
    k.round(.6, .62, .62, 0, .56, -.06, "#8f1f1f", .2).round(.4, .5, .1, 0, .5, .23, "#ffb45c", .045);
    k.round(.3, .42, .3, 0, .96, .14, "#8f1f1f", .11, { rx: .3 }).round(.44, .32, .42, 0, 1.24, .28, "#a62a24", .12).round(.32, .19, .32, 0, 1.17, .54, "#a62a24", .07);
    k.round(.26, .06, .28, 0, 1.05, .5, "#701616", .025, { rx: .15 });
    for (const s of [-1, 1]) {
      k.round(.24, .36, .3, s * .24, .18, .02, "#701616", .09).round(.22, .1, .34, s * .24, .05, .1, "#701616", .04).round(.13, .3, .14, s * .33, .62, .2, "#8f1f1f", .05, { rx: -.6 });
      for (const i of [-1, 0, 1]) k.add(cone(.03, .1, 4), "#fff0d0", s * .24 + i * .07, .04, .3, { rx: Math.PI / 2 });
      k.add(cone(.075, .42, 6), "#3a2430", s * .17, 1.5, .08, { rx: -.75, rz: -s * .3 }).add(cone(.05, .2, 5), "#3a2430", s * .24, 1.26, .12, { rz: -s * 1.2 });
      k.blob(.03, s * .08, 1.25, .69, "#ffb02e", { detail: 0, ...glow });
      for (const [y, r] of [[.72, .5], [.5, -.4]]) k.box(.03, .2, .04, s * .3, y, -.02, "#ff8a1f", { rx: r, ...glow });
      wing(s, .24, .84, -.26, w => {
        w.round(.95, .08, .09, s * .46, .26, 0, "#701616", .03, { rz: s * .5 });
        const sail = new THREE.Shape([[0, 0], [.88, .48], [1.02, -.12], [.72, .02], [.6, -.36], [.36, -.08], [.2, -.36], [0, -.24]].map(([x, y]) => new THREE.Vector2(s * x, y)));
        w.add(new THREE.ExtrudeGeometry(sail, { depth: .03, bevelEnabled: false }), "#ff7a2e", 0, 0, -.015);
      });
    }
    [[.42, -.42, .2], [.32, -.62, .16], [.26, -.8, .125], [.27, -.96, .095], [.34, -1.1, .07]].forEach(([y, z, r]) => k.blob(r, 0, y, z, "#8f1f1f"));
    k.blob(.13, 0, .44, -1.18, "#ff8a1f", glow).blob(.08, 0, .55, -1.2, "#ffe27a", glow);
    for (const [y, z, h] of [[1.46, .18, .2], [1.22, -.02, .22], [.98, -.28, .26], [.7, -.42, .22], [.52, -.62, .18]]) k.add(cone(.07, h, 4), "#ffb02e", 0, y, z, { rx: -.7, ...glow });
    glare(k, 1.29, .48, .15, .095, "#ff5a1f", "#701616");
    teeth(k, 1.07, .67, 5, .05);
  }
};

/**
 * Mesmos campos dos outros bichos, mais:
 * size: quantas vezes maior que um bicho comum; from: menor nível em que aparece.
 */
export const GIANTS = {
  florossauro: { name: "Florossauro", icon: "🦕", element: "nature", chance: .35, power: 4, hp: 84, size: 1.8, from: 4, sound: ["Rooooar!"], color: "#7bdc5a", place: "no campo, longe da cidade", skills: [
    { icon: "🌳", name: "Floresta viva", kind: "area", dmg: 6, r: 8, stun: 2, cd: 13 }, { icon: "🌸", name: "Pólen que cura", kind: "heal", heal: 45, cd: 22 }] },
  montanhao: { name: "Montanhão", icon: "🗿", element: "rock", chance: .3, power: 5, hp: 104, size: 2, from: 5, sound: ["RRROOONC."], color: "#7ff0df", zone: "saucer", place: "perto do Pouso do Bilu", skills: [
    { icon: "🏔️", name: "Avalanche", kind: "strike", dmg: 12, r: 5, cd: 13 }, { icon: "🛡️", name: "Fortaleza", kind: "shield", time: 8, cd: 24 }] },
  trovamute: { name: "Trovamute", icon: "🦣", element: "electric", chance: .3, power: 5, hp: 96, size: 2, from: 7, sound: ["BRRRUUUM!"], color: "#ffe04f", zone: "storm", place: "no Campo dos Raios", skills: [
    { icon: "⛈️", name: "Tempestade", kind: "chain", dmg: 9, targets: 5, stun: 1, cd: 11 }, { icon: "🦣", name: "Pisada", kind: "area", dmg: 8, r: 7, push: 5, cd: 14 }] },
  krakentao: { name: "Krakentão", icon: "🦑", element: "water", chance: .3, power: 5, hp: 100, size: 2, from: 8, swims: true, sound: ["GLUB… GLUUUB!"], color: "#d08cff", zone: "lake", place: "no Lago das Marés", skills: [
    { icon: "🦑", name: "Oito tentáculos", kind: "bolt", dmg: 8, targets: 5, cd: 10 }, { icon: "🌊", name: "Maremoto", kind: "area", dmg: 8, r: 9, push: 6, cd: 16 }] },
  nevasco: { name: "Nevasco", icon: "❄️", element: "ice", chance: .28, power: 6, hp: 98, size: 2.1, from: 9, sound: ["UUUURGH!"], color: "#9fe6ff", zone: "chapel", place: "perto da Capela de São Miguel", skills: [
    { icon: "🌨️", name: "Nevasca", kind: "breath", dmg: 9, r: 9, stun: 2.5, cd: 12 }, { icon: "🧊", name: "Soco de gelo", kind: "bolt", dmg: 14, push: 5, cd: 10 }] },
  vulcanor: { name: "Vulcanor", icon: "🌋", element: "fire", chance: .25, power: 7, hp: 110, size: 2.2, from: 11, sound: ["RAAAAWR!"], color: "#ff6a2a", zone: "volcano", place: "no Vulcão dos Dragões", skills: [
    { icon: "🔥", name: "Mar de fogo", kind: "breath", dmg: 12, r: 10, cd: 11 }, { icon: "🌋", name: "Erupção", kind: "strike", dmg: 16, r: 6, cd: 19 }] }
};
for (const data of Object.values(GIANTS)) data.giant = true;
