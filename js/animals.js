// Modelos dos bichos. Todos têm os pés em y = 0 e a frente em +Z.
import * as THREE from "three";
import { Kit } from "./kit.js";

const BLACK = "#1b1e22", PINK = "#f0a3a0";

function part(parent, x, y, z, draw) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  const kit = new Kit();
  draw(kit);
  group.add(kit.build());
  parent.add(group);
  return group;
}

function eyes(k, x, y, z, size) {
  for (const s of [-1, 1]) k.round(size, size * 1.25, size, s * x, y, z, BLACK, size * .3)
    .box(size * .3, size * .3, size * .2, s * x + size * .15, y + size * .3, z + size * .45, "#ffffff");
}

/** Bicho de quatro patas a partir de medidas simples. */
function quadruped({ color, w, h, l, leg, legWidth, hoof, headY = .75, body, head, tail }) {
  const root = new THREE.Group();
  part(root, 0, 0, 0, k => {
    k.round(w, h, l, 0, leg + h / 2, 0, color, Math.min(w, h) * .3);
    body?.(k, leg + h / 2);
  });
  const legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sz]) =>
    part(root, sx * (w / 2 - legWidth * .6), leg + h * .15, sz * (l / 2 - legWidth * .9), k => {
      const length = leg + h * .15;
      k.round(legWidth, length, legWidth, 0, -length / 2, 0, color, legWidth * .25);
      if (hoof) k.round(legWidth * 1.08, length * .24, legWidth * 1.12, 0, -length * .88, .005, hoof, legWidth * .15);
    }));
  const headPart = part(root, 0, leg + h * headY, l / 2, head);
  const tailPart = tail && part(root, 0, leg + h * .8, -l / 2 + .02, tail);
  return { root, legs, head: headPart, tail: tailPart };
}

function ears(k, color, w, h, d, x, y, z, tilt = 0) {
  for (const s of [-1, 1]) k.round(w, h, d, s * x, y, z, color, Math.min(w, d) * .35, { rz: -s * tilt });
}

const dog = (color, light, collar) => quadruped({
  color, w: .3, h: .3, l: .7, leg: .32, legWidth: .1, hoof: light, headY: .95,
  body: (k, y) => k.round(.24, .12, .5, 0, y - .11, .06, light, .05).round(.27, .07, .1, 0, y + .16, .3, collar, .03).blob(.04, 0, y + .06, .39, "#ffd23f", { detail: 0 }),
  head: k => {
    k.round(.32, .29, .29, 0, .16, .06, color, .09).round(.17, .14, .18, 0, .1, .25, light, .05).round(.08, .06, .05, 0, .16, .34, BLACK, .02);
    k.round(.07, .02, .1, 0, .025, .27, "#e86a78", .008);
    ears(k, new THREE.Color(color).multiplyScalar(.72), .07, .2, .13, .18, .18, .04, .25);
    eyes(k, .085, .21, .205, .045);
  },
  tail: k => k.round(.07, .3, .07, 0, .12, -.05, color, .03, { rx: -.5 })
});

const cat = color => quadruped({
  color, w: .2, h: .2, l: .46, leg: .2, legWidth: .065, hoof: "#ffffff", headY: 1,
  body: (k, y) => { for (const z of [-.12, 0, .12]) k.round(.205, .1, .035, 0, y + .055, z, new THREE.Color(color).multiplyScalar(.7), .015); },
  head: k => {
    k.round(.25, .21, .2, 0, .08, .04, color, .07).round(.12, .07, .06, 0, .035, .14, "#ffffff", .025).round(.03, .025, .02, 0, .06, .172, PINK, .008);
    for (const s of [-1, 1]) k.add(new THREE.ConeGeometry(.055, .11, 4), color, s * .08, .22, .02);
    eyes(k, .06, .1, .135, .034);
  },
  tail: k => k.round(.045, .36, .045, 0, .15, -.03, color, .02, { rx: -.25 })
});

const cow = () => quadruped({
  color: "#f7f4ee", w: .78, h: .8, l: 1.5, leg: .62, legWidth: .2, hoof: "#4a3c34", headY: .85,
  body: (k, y) => {
    for (const [x, dy, z, a, b, c] of [[.3, .14, .3, .25, .42, .5], [-.3, .05, -.25, .25, .5, .55], [.31, -.1, -.48, .2, .3, .32], [-.1, .33, .35, .5, .2, .4]]) {
      k.round(a, b, c, x, y + dy, z, "#2c2a2b", .08);
    }
    k.round(.34, .16, .34, 0, y - .43, -.36, PINK, .06);
  },
  head: k => {
    k.round(.42, .44, .46, 0, .12, .2, "#f7f4ee", .1).round(.44, .22, .24, 0, -.01, .4, PINK, .08).round(.2, .3, .1, .13, .22, .39, "#2c2a2b", .04);
    for (const s of [-1, 1]) k.round(.06, .06, .03, s * .1, .02, .52, "#b96a68", .012).add(new THREE.ConeGeometry(.05, .2, 7), "#e8dcc0", s * .15, .42, .12, { rz: -s * .4 });
    ears(k, "#2c2a2b", .24, .1, .08, .3, .24, .12, .2);
    eyes(k, .13, .2, .43, .06);
  },
  tail: k => k.round(.05, .6, .05, 0, -.26, -.04, "#f7f4ee", .02).round(.1, .16, .1, 0, -.6, -.04, "#2c2a2b", .03)
});

const sheep = () => quadruped({
  color: "#54484a", w: .42, h: .46, l: .8, leg: .4, legWidth: .12, headY: .85,
  body: (k, y) => {
    const wool = (r, x, dy, z) => k.blob(r, x, y + dy, z, "#fbf7ee");
    for (const z of [-.32, 0, .32]) { wool(.3, -.15, .04, z); wool(.3, .15, .04, z); wool(.27, 0, .2, z); }
  },
  head: k => {
    k.round(.26, .28, .32, 0, .1, .15, "#54484a", .08).blob(.17, 0, .27, .06, "#fbf7ee");
    ears(k, "#54484a", .17, .07, .07, .19, .15, .1, .3);
    for (const s of [-1, 1]) k.round(.05, .06, .03, s * .08, .15, .31, "#ffffff", .012).round(.025, .035, .02, s * .08, .145, .325, BLACK, .008);
  },
  tail: k => k.blob(.12, 0, -.04, -.08, "#fbf7ee")
});

const pig = () => quadruped({
  color: "#f2a7ab", w: .5, h: .48, l: .9, leg: .26, legWidth: .14, hoof: "#a8656c", headY: .7,
  head: k => {
    k.round(.42, .38, .34, 0, .08, .1, "#f2a7ab", .11).round(.2, .16, .12, 0, .03, .3, "#e5888f", .05);
    for (const s of [-1, 1]) k.round(.035, .05, .02, s * .045, .03, .36, "#a8505a", .008);
    ears(k, "#e5888f", .13, .15, .05, .15, .28, .12, -.35);
    eyes(k, .12, .13, .265, .045);
  },
  tail: k => k.add(new THREE.TorusGeometry(.06, .02, 6, 12, 5), "#e5888f", 0, 0, -.05, { ry: Math.PI / 2 })
});

const capybara = () => quadruped({
  color: "#a06c40", w: .5, h: .5, l: .98, leg: .24, legWidth: .14, hoof: "#5c3d28", headY: .85,
  head: k => {
    k.round(.34, .35, .56, 0, .1, .2, "#a9754a", .1).round(.3, .26, .14, 0, .07, .45, "#7c5233", .06);
    for (const s of [-1, 1]) k.round(.04, .035, .02, s * .06, .14, .52, BLACK, .008).round(.08, .09, .05, s * .13, .3, .02, "#7c5233", .02);
    for (const s of [-1, 1]) k.round(.03, .045, .07, s * .172, .19, .24, BLACK, .012);
    k.round(.13, .015, .02, 0, .0, .52, "#4a2f1e", .006);
  }
});

const rabbit = color => {
  const root = new THREE.Group();
  part(root, 0, 0, 0, k => k.blob(.17, 0, .19, -.04, color, { detail: 2 }).blob(.07, 0, .2, -.22, "#ffffff")
    .round(.07, .05, .18, -.09, .03, 0, color, .02).round(.07, .05, .18, .09, .03, 0, color, .02));
  const head = part(root, 0, .3, .1, k => {
    k.round(.2, .18, .18, 0, .05, .04, color, .07).round(.03, .025, .02, 0, .04, .135, PINK, .008);
    for (const s of [-1, 1]) k.round(.06, .26, .04, s * .055, .24, 0, color, .018, { rz: -s * .15 }).round(.03, .19, .02, s * .055, .24, .018, PINK, .008, { rz: -s * .15 });
    eyes(k, .065, .075, .122, .03);
  });
  return { root, legs: [], head, hop: .22 };
};

function bird({ color, wing, beak, comb, neck, size }) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  part(body, 0, 0, 0, k => {
    k.round(.26, .25, .38, 0, .3, 0, color, .11).round(.16, .17, .14, 0, .38, -.2, wing, .05, { rx: .6 });
    for (const s of [-1, 1]) k.round(.05, .16, .26, s * .14, .32, -.02, wing, .02);
  });
  const legs = [-1, 1].map(s => part(body, s * .07, .2, 0, k => k.box(.03, .18, .03, 0, -.09, 0, beak).box(.09, .02, .12, 0, -.19, .03, beak)));
  const head = part(body, 0, .4, .14, k => {
    k.round(.13, neck, .13, 0, neck / 2, .02, color, .05).round(.17, .16, .17, 0, neck + .04, .04, color, .06);
    if (comb) k.round(.04, .09, .13, 0, neck + .15, .04, "#e03a32", .018).round(.05, .07, .03, 0, neck - .05, .13, "#e03a32", .012).add(new THREE.ConeGeometry(.035, .09, 5), beak, 0, neck + .03, .16, { rx: Math.PI / 2 });
    else k.round(.11, .035, .13, 0, neck + .02, .17, beak, .014);
    eyes(k, .06, neck + .07, .115, .026);
  });
  root.scale.setScalar(size);
  return { root, legs, head, peck: true };
}

const crab = () => {
  const root = new THREE.Group(), RED = "#e8553c";
  part(root, 0, 0, 0, k => {
    k.round(.36, .15, .25, 0, .15, 0, RED, .06);
    for (const s of [-1, 1]) {
      k.box(.025, .1, .025, s * .07, .26, .08, RED).blob(.035, s * .07, .32, .08, BLACK);
      k.round(.09, .06, .12, s * .24, .16, .14, RED, .025).round(.12, .08, .16, s * .25, .18, .25, "#f0694f", .035);
      for (const z of [-.09, 0, .08]) k.box(.16, .025, .03, s * .23, .09, z, "#c9402b", { rz: -s * .7 });
    }
  });
  return { root, legs: [], sideways: true };
};

/** Bichos disponíveis: velocidade, tamanho para colisão e som. */
export const SPECIES = {
  dog: { name: "Bidu", sound: ["Au au!", "*abana o rabo*"], speed: 1.8, radius: .3, height: 1, make: () => dog("#6d4a33", "#f3e6d2", "#3a86d9") },
  caramelo: { name: "Caramelo", sound: ["Au au!", "Auuu! 🧡", "*abana o rabo*"], speed: 1.8, radius: .28, height: 1, make: () => dog("#cf8d48", "#f2d9b0", "#d8402f") },
  cat: { name: "Gatinho", sound: ["Miau!", "Prrrr…"], speed: 1.2, radius: .22, height: .7, make: i => cat(["#e2933f", "#8b929b", "#4a4543"][i % 3]) },
  cow: { name: "Mimosa", sound: ["Muuuu!", "*mastiga capim*"], speed: .7, radius: .75, height: 1.9, make: cow },
  sheep: { name: "Ovelha", sound: ["Bééé!"], speed: .8, radius: .48, height: 1.2, make: sheep },
  pig: { name: "Porquinho", sound: ["Oinc oinc!"], speed: .9, radius: .45, height: 1, make: pig },
  capybara: { name: "Capivara", sound: ["…", "*totalmente em paz*"], speed: .6, radius: .48, height: 1.1, make: capybara },
  rabbit: { name: "Coelho", speed: 1.6, radius: .18, height: .6, shy: true, make: i => rabbit(["#f7f4ee", "#b98d63", "#8d8a88"][i % 3]) },
  chicken: { name: "Galinha", speed: .9, radius: .2, height: .8, shy: true, make: i => bird({ color: i % 2 ? "#fbf7ee" : "#b8693a", wing: i % 2 ? "#e9e0cf" : "#8f4c28", beak: "#f2a02e", comb: true, neck: .12, size: 1 }) },
  duck: { name: "Pato", sound: ["Quá quá!"], speed: .7, radius: .22, height: .8, make: i => bird({ color: i % 2 ? "#fbf7ee" : "#f7d64a", wing: i % 2 ? "#e3e6e8" : "#e9bd2f", beak: "#f28a2e", neck: .16, size: .95 }) },
  crab: { name: "Caranguejo", speed: .9, radius: .25, height: .5, shy: true, beach: true, make: crab }
};

export function makeGull() {
  const root = new THREE.Group();
  part(root, 0, 0, 0, k => k.round(.22, .2, .75, 0, 0, 0, "#ffffff", .08).round(.17, .17, .2, 0, .07, .42, "#ffffff", .06)
    .add(new THREE.ConeGeometry(.045, .18, 5), "#f2a02e", 0, .05, .58, { rx: Math.PI / 2 }).box(.24, .03, .25, 0, .02, -.45, "#e3e6e8"));
  const wings = [-1, 1].map(s => part(root, s * .08, .06, 0, k => k.box(.75, .035, .3, s * .37, 0, 0, "#dfe5ea").box(.3, .035, .22, s * .85, 0, -.03, "#4c545d")));
  return { root, wings };
}

export function makeButterfly(color) {
  const root = new THREE.Group();
  part(root, 0, 0, 0, k => k.box(.025, .025, .16, 0, 0, 0, BLACK, { layer: "flat" }));
  const wings = [-1, 1].map(s => part(root, 0, 0, 0, k => k.box(.14, .01, .12, s * .08, 0, .045, color, { layer: "flat" }).box(.1, .01, .09, s * .06, 0, -.055, new THREE.Color(color).lerp(new THREE.Color("#ffffff"), .4), { layer: "flat" })));
  return { root, wings };
}
