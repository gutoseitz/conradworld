// Monstros da noite: aparecem quando escurece e somem em fumaça ao amanhecer.
import * as THREE from "three";

const glow = { layer: "glow" };
const cone = (r, h, sides = 5) => new THREE.ConeGeometry(r, h, sides);

/** Olhos que brilham no escuro. */
function shine(k, y, z, gap, size, color, tilt = 0) {
  for (const s of [-1, 1]) k.round(size, size * 1.15, .04, s * gap, y, z, color, .018, { rz: s * tilt, ...glow }).round(size * .34, size * .7, .03, s * gap * .94, y, z + .016, "#1a1430", .01, { rz: s * tilt });
}
const feet = (k, color, x = .14) => { for (const s of [-1, 1]) k.round(.16, .09, .22, s * x, .045, .05, color, .035); };

export const NIGHT_MODELS = {
  morceguim: (k, wing) => { // morceguinho que voa baixo
    k.blob(.3, 0, .72, 0, "#5b3a86", { detail: 2 }).round(.3, .26, .08, 0, .64, .24, "#c9a7ee", .035);
    for (const s of [-1, 1]) {
      k.add(cone(.12, .34, 4), "#5b3a86", s * .18, 1.04, 0, { rz: -s * .3 }).add(cone(.06, .22, 4), "#ff9ac0", s * .175, 1.01, .05, { rz: -s * .3 });
      k.add(cone(.028, .08, 4), "#ffffff", s * .06, .56, .29, { rx: Math.PI }).round(.07, .1, .1, s * .1, .42, .02, "#3c2560", .03);
      wing(s, .24, .74, -.06, w => {
        const sail = new THREE.Shape([[0, .1], [.34, .34], [.72, .2], [.62, -.1], [.46, 0], [.34, -.22], [.18, -.06], [0, -.16]].map(([x, y]) => new THREE.Vector2(s * x, y)));
        w.add(new THREE.ExtrudeGeometry(sail, { depth: .03, bevelEnabled: false }), "#3c2560", 0, 0, -.015).round(.42, .045, .05, s * .18, .23, .01, "#7a52ad", .018, { rz: s * .6 });
      });
    }
    shine(k, .78, .275, .115, .12, "#ffe04f", .2);
  },
  corujito: (k, wing) => { // corujinha de olhos enormes
    k.round(.52, .6, .46, 0, .42, 0, "#6b4a35", .2).round(.36, .34, .08, 0, .32, .21, "#e8cfa4", .035);
    for (const [x, y] of [[-.09, .38], [.09, .38], [0, .29], [-.09, .2], [.09, .2]]) k.add(cone(.04, .07, 4), "#a9794f", x, y, .255, { rx: Math.PI });
    for (const s of [-1, 1]) {
      k.cylinder(.145, .145, .05, s * .13, .58, .215, "#e8cfa4", 16, { rx: Math.PI / 2 });
      k.add(cone(.08, .24, 4), "#4d3323", s * .2, .8, .04, { rz: -s * .5 }).round(.14, .07, .18, s * .12, .035, .1, "#ffb02e", .025);
      wing(s, .25, .46, 0, w => w.round(.08, .42, .3, s * .03, -.06, -.02, "#4d3323", .035).round(.06, .2, .2, s * .04, -.24, -.06, "#a9794f", .025));
    }
    shine(k, .58, .245, .13, .17, "#ffd23f");
    k.add(cone(.05, .13, 4), "#ff9a2e", 0, .5, .27, { rx: Math.PI * .85 }).round(.16, .3, .1, 0, .2, -.26, "#4d3323", .035, { rx: .4 });
  },
  fantasmim: k => { // fantasminha com lanterna
    k.blob(.32, 0, .78, 0, "#eef4ff", { detail: 2 }).cylinder(.31, .37, .4, 0, .56, 0, "#eef4ff", 16);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; k.add(cone(.13, .26, 6), i % 2 ? "#eef4ff" : "#cfdcff", Math.cos(a) * .26, .27, Math.sin(a) * .26, { rx: Math.PI }); }
    for (const s of [-1, 1]) k.round(.22, .13, .13, s * .4, .62, .14, "#eef4ff", .05, { rz: s * .3 }).round(.09, .15, .04, s * .11, .84, .295, "#2b2850", .018).round(.03, .04, .03, s * .1, .88, .315, "#ffffff", .01).round(.08, .04, .02, s * .2, .74, .29, "#ff9ac0", .01);
    k.blob(.055, 0, .7, .3, "#2b2850");
    k.box(.02, .16, .02, .5, .54, .18, "#3a3a4a").round(.15, .19, .15, .5, .38, .18, "#8fffd0", .04, glow).round(.18, .04, .18, .5, .48, .18, "#3a3a4a", .012).round(.18, .04, .18, .5, .28, .18, "#3a3a4a", .012);
  },
  abobrasa: k => { // abóbora com fogo dentro
    k.blob(.28, 0, .4, 0, "#ff8a1f", { detail: 2 });
    for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * Math.PI * 2; k.blob(.2, Math.sin(a) * .19, .4, Math.cos(a) * .19, i % 2 ? "#ff8a1f" : "#ee7412", { detail: 2 }); }
    feet(k, "#3f6b35");
    k.cylinder(.04, .07, .2, 0, .72, 0, "#3f6b35", 6, { rz: .25 }).round(.26, .03, .16, .16, .66, .02, "#5a8f3a", .012, { rz: -.3 });
    for (const s of [-1, 1]) k.add(cone(.085, .15, 3), "#ffe04f", s * .14, .5, .365, { rz: s * .2, ...glow }).round(.18, .06, .06, s * .42, .4, .06, "#5a8f3a", .02, { rz: s * .5 });
    k.round(.34, .07, .05, 0, .3, .375, "#ffe04f", .02, glow);
    for (const x of [-.09, .03, .12]) k.box(.05, .05, .06, x, .315, .385, "#ee7412");
    for (const [x, y, r, c] of [[0, .86, .1, "#ff6a2a"], [.03, .97, .07, "#ffc02e"], [0, 1.05, .04, "#fff0a0"]]) k.blob(r, x, y, 0, c, glow);
  },
  lobisombra: k => { // lobo gigante da lua cheia
    const FUR = "#2a2f52", DARK = "#1b1f3a", PALE = "#8d97c9";
    k.round(.5, .52, .84, 0, .66, -.16, FUR, .19).round(.62, .5, .36, 0, .78, .2, "#363c68", .16).round(.38, .34, .12, 0, .68, .38, PALE, .05);
    k.round(.46, .4, .4, 0, 1.1, .4, FUR, .14).round(.24, .19, .3, 0, 1.01, .66, "#363c68", .06).round(.09, .07, .06, 0, 1.07, .82, "#0f1124", .022);
    for (const s of [-1, 1]) {
      k.add(cone(.11, .32, 4), FUR, s * .16, 1.42, .34, { rz: -s * .2 }).add(cone(.055, .2, 4), "#ff8fb0", s * .158, 1.39, .39, { rz: -s * .2 });
      for (const z of [-.46, .22]) {
        k.round(.18, .52, .22, s * .2, .28, z, DARK, .07).round(.21, .11, .3, s * .2, .055, z + .06, "#363c68", .04);
        for (const i of [-1, 0, 1]) k.add(cone(.022, .08, 4), "#ffffff", s * .2 + i * .06, .04, z + .22, { rx: Math.PI / 2 });
      }
      k.add(cone(.026, .1, 4), "#ffffff", s * .08, .9, .76, { rx: Math.PI });
      k.box(.02, .05, .3, s * .262, .74, -.2, "#9fb4ff", { rx: .3, ...glow });
    }
    for (const [y, z, h] of [[1.34, .22, .26], [1.16, .04, .28], [1.04, -.16, .24], [.98, -.38, .2]]) k.add(cone(.1, h, 4), PALE, 0, y, z, { rx: -.8 });
    [[.74, -.64, .13], [.84, -.8, .15], [.98, -.92, .13], [1.12, -.98, .08]].forEach(([y, z, r], i) => k.blob(r, 0, y, z, i === 3 ? PALE : FUR));
    k.add(new THREE.TorusGeometry(.055, .02, 6, 14, Math.PI * 1.3), "#ffe9a0", 0, 1.25, .605, { rz: Math.PI * .35, ...glow });
    shine(k, 1.13, .6, .135, .09, "#ff5b6b", .35);
  }
};

/** Mesmos campos dos outros bichos; "night" faz aparecer só quando escurece. */
export const NIGHT = {
  morceguim: { name: "Morceguim", icon: "🦇", element: "moon", chance: .55, power: 2, hp: 38, sound: ["Iiic! Iiic!"], color: "#b58cff", skills: [
    { icon: "🦇", name: "Voo rasante", kind: "bolt", dmg: 4, targets: 3, cd: 8 }, { icon: "🔊", name: "Grito agudo", kind: "area", dmg: 1, r: 8, stun: 3, cd: 16 }] },
  corujito: { name: "Corujito", icon: "🦉", element: "wind", chance: .55, power: 2, hp: 42, sound: ["Uuuh-uuuh!"], color: "#ffd98a", skills: [
    { icon: "🪶", name: "Chuva de penas", kind: "bolt", dmg: 3, targets: 4, cd: 8 }, { icon: "👁️", name: "Olhar hipnótico", kind: "area", dmg: 0, r: 9, stun: 4, cd: 18 }] },
  fantasmim: { name: "Fantasmim", icon: "👻", element: "moon", chance: .45, power: 3, hp: 40, sound: ["Buuu… oi!", "Uuuuh…"], color: "#8fffd0", skills: [
    { icon: "🏮", name: "Luz fantasma", kind: "strike", dmg: 8, r: 3, cd: 10 }, { icon: "👻", name: "Ficar invisível", kind: "shield", time: 6, cd: 22 }] },
  abobrasa: { name: "Abobrasa", icon: "🎃", element: "fire", chance: .5, power: 3, hp: 48, sound: ["Hi-hi-hi!"], color: "#ff9a2e", skills: [
    { icon: "🎃", name: "Risada de fogo", kind: "breath", dmg: 6, r: 8, cd: 9 }, { icon: "💥", name: "Estouro", kind: "area", dmg: 5, r: 5, push: 4, cd: 14 }] },
  lobisombra: { name: "Lobisombra", icon: "🐺", element: "moon", giant: true, chance: .28, power: 6, hp: 100, size: 2, from: 6, sound: ["AUUUUUU!"], color: "#9fb4ff", place: "só à noite, longe da cidade", skills: [
    { icon: "🌕", name: "Uivo da lua cheia", kind: "area", dmg: 7, r: 9, stun: 2.5, cd: 14 }, { icon: "🐾", name: "Garras sombrias", kind: "bolt", dmg: 11, targets: 2, cd: 10 }] }
};
for (const data of Object.values(NIGHT)) data.night = true;
