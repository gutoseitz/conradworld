import * as THREE from "three";
import { Kit } from "./kit.js";

/** Visual do jogador. Os moradores usam o mesmo corpo com outras opções. */
export const PLAYER_LOOK = {
  skin: "#e9b48c", hair: "#4b2e1f", hairStyle: "curly",
  shirt: "#c4202f", trim: "#1d2947", polo: true, sunglasses: true, watch: true,
  pants: "#ece4d3", shorts: true, belt: null,
  shoe: "#f7f8fa", sole: "#ffffff", swoosh: "#15181d",
  backpack: "#24365c", backpackDetail: "#e9953a", axe: true
};
/** Hábito carmelita: vestido marrom, capa creme, véu preto e buquê de rosas. */
const NUN_LOOK = {
  skin: "#e3ac86", hair: "#3a251b", shirt: "#4a2f27", trim: "#4a2f27", pants: "#4a2f27", belt: null,
  shoe: "#2f211b", sole: "#1f1612", axe: true,
  habit: { cape: "#f3ead0", veil: "#1d1d24", coif: "#fbfbf8" }
};
/** Personagens que o jogador pode escolher. */
export const CHARACTERS = {
  carlo: { name: "Carlo Acutis", look: PLAYER_LOOK },
  terezinha: { name: "Terezinha", look: NUN_LOOK }
};
const DEFAULT_LOOK = {
  skin: "#e9b48c", hair: "#4b2e1f", hairStyle: "short", shirt: "#3a86d9", trim: "#ffffff",
  pants: "#3b4a66", shoe: "#f1f1ee", sole: "#8a8f98", belt: "#4a3324"
};

function joint(parent, x, y, z, draw) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  if (draw) {
    const kit = new Kit();
    draw(kit);
    group.add(kit.build());
  }
  parent.add(group);
  return group;
}

// Tecido aberto na frente (capa e véu), visível por fora e por dentro.
function drape(k, color, top, bottom, height, y, open, depth, z = 0) {
  const outside = new THREE.CylinderGeometry(top, bottom, height, 22, 1, true, open, Math.PI * 2 - open * 2).toNonIndexed();
  outside.scale(1, 1, depth);
  const inside = outside.clone(), { position, normal } = inside.attributes;
  for (let i = 0; i < position.count; i += 3) for (const data of [position, normal]) {
    const b = new THREE.Vector3().fromBufferAttribute(data, i + 1), c = new THREE.Vector3().fromBufferAttribute(data, i + 2);
    data.setXYZ(i + 1, c.x, c.y, c.z);
    data.setXYZ(i + 2, b.x, b.y, b.z);
  }
  for (let i = 0; i < normal.count; i++) normal.setXYZ(i, -normal.getX(i), -normal.getY(i), -normal.getZ(i));
  k.add(outside, color, 0, y, z).add(inside, new THREE.Color(color).multiplyScalar(.86), 0, y, z);
}

function drawVeil(k, { veil, coif }) {
  k.round(.63, .56, .46, 0, .28, -.03, coif, .13);                // touca branca
  k.round(.57, .15, .1, 0, .5, .23, coif, .045);
  for (const s of [-1, 1]) k.round(.07, .44, .12, s * .28, .28, .19, coif, .034);
  const top = new THREE.SphereGeometry(.43, 22, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  top.scale(1, .34, .86);
  k.add(top, veil, 0, .55, -.05);                                 // véu preto
  const lining = new THREE.CircleGeometry(.43, 22).rotateX(Math.PI / 2); // fecha o véu por baixo
  lining.scale(1, 1, .86);
  k.add(lining, veil, 0, .552, -.05);
  drape(k, veil, .43, .64, .85, .125, 1.25, .86, -.05);
}

function drawRoses(k) {
  for (const [x, z, tilt] of [[-.03, 0, .12], [.03, .01, -.12], [0, -.02, 0], [.01, .03, .05]]) {
    k.cylinder(.012, .012, .34, x, -.04, z, "#4f8a3c", 5, { rz: tilt });
  }
  for (const [x, y, z] of [[-.17, .16, .02], [.17, .15, .02], [-.1, .1, .09], [.11, .1, .09], [0, .33, 0], [-.15, .28, 0], [.15, .28, 0]]) {
    k.blob(.06, x, y, z, "#3f7d35", { detail: 0 });
  }
  const roses = [[0, .19, .11], [-.11, .2, .06], [.11, .19, .06], [-.055, .28, .07], [.06, .28, .07], [-.13, .29, -.01], [.13, .28, -.01], [0, .35, .02]];
  roses.forEach(([x, y, z], i) => {
    k.blob(.068, x, y, z, i % 2 ? "#c8182b" : "#dc2a38", { ry: i });
    k.blob(.032, x * 1.08, y + .02, z + .048, "#8f0f1f", { detail: 0, ry: i });
  });
}

// Braços à frente do corpo, com as mãos juntas no buquê.
const DOWN = new THREE.Vector3(0, -1, 0);
function holdingPose(side) {
  const reach = new THREE.Vector3(-side * .34, -.24, .33), length = reach.length(), dir = reach.clone().normalize();
  const along = (.29 ** 2 - .28 ** 2 + length ** 2) / (2 * length);
  const bend = Math.sqrt(Math.max(0, .29 ** 2 - along ** 2));
  const outward = new THREE.Vector3(side * .3, -1, 0).projectOnPlane(dir).normalize();
  const elbow = dir.clone().multiplyScalar(along).addScaledVector(outward, bend);
  const upper = new THREE.Quaternion().setFromUnitVectors(DOWN, elbow.clone().normalize());
  const lower = new THREE.Quaternion().setFromUnitVectors(DOWN, reach.clone().sub(elbow).normalize());
  return { upper, lower: upper.clone().invert().multiply(lower) };
}

// Símbolo lateral do tênis; m espelha para o outro lado do pé.
function swooshGeometry(m) {
  const s = new THREE.Shape();
  s.moveTo(-.1 * m, .03);
  s.quadraticCurveTo(-.15 * m, -.06, -.05 * m, -.045);
  s.quadraticCurveTo(.03 * m, -.03, .15 * m, .045);
  s.quadraticCurveTo(.02 * m, .005, -.045 * m, -.008);
  s.quadraticCurveTo(-.1 * m, -.012, -.1 * m, .03);
  return new THREE.ExtrudeGeometry(s, { depth: .012, bevelEnabled: false, curveSegments: 6 });
}

function drawHair(k, style, color) {
  const light = new THREE.Color(color).lerp(new THREE.Color("#b9804f"), .22);
  if (style === "curly") {
    k.round(.6, .2, .56, 0, .5, -.01, color, .08);
    k.round(.59, .34, .16, 0, .38, -.22, color, .07);
    let i = 0;
    const curl = (r, x, y, z) => k.blob(r, x, y, z, i++ % 3 ? color : light, { ry: i * 1.7, rx: i });
    for (const z of [-.2, -.04, .12]) for (const x of [-.22, -.075, .075, .22]) curl(.115, x, .6 - Math.abs(x) * .16, z);
    for (const x of [-.25, -.13, 0, .12, .24]) curl(.1, x, .53 + (i % 2) * .035, .25);   // franja
    for (const s of [-1, 1]) for (const [y, z] of [[.5, .12], [.5, -.06], [.42, -.17], [.31, -.2]]) curl(.09, s * .3, y, z);
    for (const y of [.46, .32, .2]) for (const x of [-.19, 0, .19]) curl(.1, x, y, -.28);
    return;
  }
  k.round(.63, .19, .59, 0, .51, -.01, color, .08);
  k.round(.61, .4, .17, 0, .37, -.22, color, .07);
  k.round(.3, .13, .14, -.13, .47, .24, color, .05, { rz: .15 });
  k.round(.25, .11, .14, .15, .48, .24, color, .05, { rz: -.2 });
  if (style === "long") {
    k.round(.64, .66, .2, 0, .2, -.23, color, .08);
    for (const s of [-1, 1]) k.round(.11, .56, .3, s * .3, .23, -.1, color, .05);
  } else if (style === "bun") {
    k.blob(.17, 0, .66, -.12, color, { detail: 1 });
  } else if (style === "cap") {
    k.round(.66, .2, .62, 0, .54, 0, "#e8483c", .08);
    k.round(.5, .05, .3, 0, .47, .4, "#c43a30", .02);
  } else if (style === "hat") {
    k.cylinder(.52, .52, .05, 0, .5, 0, "#e3c184", 20).cylinder(.27, .31, .24, 0, .63, 0, "#e3c184", 16)
      .cylinder(.315, .32, .06, 0, .54, 0, "#b5533c", 16);
  }
}

/** Boneco articulado. Os pés ficam em y = 0 e a frente aponta para +Z. */
export class Character {
  constructor(options = PLAYER_LOOK) {
    this.root = new THREE.Group();
    this.root.name = "Boneco";
    this.phase = 0;
    this.time = Math.random() * 10;
    this.walk = 0;
    this.air = 0;
    this.still = 0;
    this.rest = 0;
    this.waving = false;
    this.waveBlend = 0;
    this.swing = null;
    this.tool = "axe";
    this.setLook(options);
  }

  /** Monta o corpo. Pode ser chamada de novo para trocar de personagem durante o jogo. */
  setLook(options) {
    const look = { ...DEFAULT_LOOK, ...options };
    const dark = new THREE.Color(look.shirt).multiplyScalar(.78);
    this.root.traverse(part => part.geometry?.dispose());
    this.root.clear();
    this.axe = this.sword = this.habit = null;

    this.body = joint(this.root, 0, .86, 0, k => {
      k.round(.54, .2, .34, 0, 0, 0, look.pants, .07);
      if (look.belt) k.round(.56, .06, .36, 0, .09, 0, look.belt, .025);
    });
    this.torso = joint(this.body, 0, .08, 0, k => {
      k.round(.64, .62, .38, 0, .32, 0, look.shirt, .1);
      k.cylinder(.1, .11, .14, 0, .68, 0, look.skin, 10);
      if (look.polo) {
        k.round(.1, .24, .03, 0, .49, .185, "#cfe0f2", .012);          // abertura da gola
        k.round(.36, .13, .1, 0, .645, -.1, look.trim, .04);
        for (const s of [-1, 1]) {
          k.round(.1, .12, .3, s * .15, .645, .03, look.trim, .04);
          k.round(.15, .12, .05, s * .115, .585, .185, look.trim, .02, { rz: s * .55 });
        }
      } else {
        k.round(.34, .1, .33, 0, .63, 0, look.trim, .04);
        if (look.stripe) k.round(.66, .13, .4, 0, .3, 0, look.trim, .05);
      }
      if (look.sunglasses) {
        for (const s of [-1, 1]) k.round(.045, .1, .04, .0, .385 + s * .062, .215, "#14171c", .018, { rz: .12 });
        k.round(.07, .1, .03, .025, .315, .225, "#14171c", .014).round(.07, .1, .03, .025, .425, .225, "#14171c", .014);
        k.round(.02, .03, .02, .035, .44, .24, "#8d9bb0", .008);
      }
      if (look.backpack) {
        const bag = look.backpack, detail = look.backpackDetail;
        k.round(.5, .56, .24, 0, .34, -.3, bag, .09);
        k.round(.38, .24, .1, 0, .21, -.44, bag, .045);
        k.round(.3, .03, .03, 0, .32, -.47, detail, .012);
        k.round(.4, .03, .03, 0, .5, -.42, detail, .012);
        k.round(.16, .05, .05, 0, .65, -.3, detail, .02);
        for (const s of [-1, 1]) k.round(.085, .54, .43, s * .215, .36, .005, bag, .03);
      }
      if (look.habit) for (const s of [-1, 1]) k.round(.17, .07, .05, s * .075, .635, .18, look.habit.cape, .02, { rz: s * .5 });
      if (look.apron) k.round(.46, .5, .03, 0, .2, .195, look.apron, .012);
    });
    this.head = joint(this.torso, 0, .72, 0, k => {
      k.round(.58, .54, .54, 0, .27, 0, look.skin, .13);
      const nose = new THREE.Color(look.skin).multiplyScalar(.9);
      for (const s of [-1, 1]) {
        if (!look.habit) k.round(.08, .15, .13, s * .3, .25, 0, look.skin, .035);
        k.round(.13, look.habit ? .028 : .04, .03, s * .135, .415, .27, look.hair, .012, { rz: -s * (look.habit ? .16 : .08) });
        k.round(.09, .045, .02, s * .2, .17, .266, new THREE.Color(look.skin).lerp(new THREE.Color("#e8604f"), .3), .009);
      }
      k.round(.08, .07, .07, 0, .225, .28, nose, .03);
      k.add(new THREE.TorusGeometry(.085, .016, 6, 14, Math.PI * .8), "#8f3f35", 0, .165, .266, { rz: Math.PI * 1.1 });
      if (look.habit) drawVeil(k, look.habit);
      else drawHair(k, look.hairStyle, look.hair);
      if (look.beard) k.round(.5, .16, .1, 0, .04, .235, look.hair, .04);
      if (look.glasses) for (const s of [-1, 1]) {
        k.add(new THREE.TorusGeometry(.085, .013, 6, 16), "#22262c", s * .135, .285, .3);
      }
    });
    this.eyes = joint(this.head, 0, .285, .265, k => {
      for (const s of [-1, 1]) {
        k.round(.105, .14, .03, s * .135, 0, 0, "#ffffff", .014);
        k.round(.075, .105, .03, s * .127, -.005, .012, "#3b2417", .014);
        k.round(.022, .025, .02, s * .13 + .012, .02, .024, "#ffffff", .009);
        if (look.habit) k.round(.125, .024, .03, s * .138, .072, .008, "#2a1a14", .01, { rz: -s * .05 }); // cílios
      }
    });

    this.arms = [-1, 1].map(side => {
      const shoulder = joint(this.torso, side * .4, .54, 0, k => {
        k.round(.21, .34, .23, 0, -.1, 0, look.shirt, .07);
        k.round(.218, .06, .238, 0, -.25, 0, look.polo ? look.trim : dark, .025);
      });
      const elbow = joint(shoulder, 0, -.29, 0, k => {
        if (look.habit) k.round(.215, .27, .225, 0, -.09, 0, look.shirt, .06).round(.225, .04, .235, 0, -.205, 0, dark, .018); // manga larga
        else k.round(.155, .3, .165, 0, -.1, 0, look.skin, .055);
        k.round(.17, .16, .18, 0, -.28, .01, look.skin, .06);
        if (look.watch && side > 0) k.round(.175, .045, .185, 0, -.18, 0, "#c9d0d6", .018).round(.03, .08, .09, .085, -.18, 0, "#eef2f5", .012);
      });
      return { side, shoulder, elbow };
    });
    this.legs = [-1, 1].map(side => {
      const hip = joint(this.body, side * .145, 0, 0, k => {
        if (look.shorts) {
          k.round(.23, .5, .25, 0, -.2, 0, look.skin, .06);
          k.round(.27, .4, .31, 0, -.15, 0, look.pants, .06);
        } else k.round(.25, .48, .28, 0, -.2, 0, look.pants, .07);
      });
      const knee = joint(hip, 0, -.42, 0, k => {
        if (look.shorts) k.round(.2, .36, .22, 0, -.14, 0, look.skin, .06).round(.215, .08, .235, 0, -.27, 0, "#ffffff", .03);
        else k.round(.23, .36, .25, 0, -.14, 0, look.pants, .06);
        k.round(.25, .15, .4, 0, -.355, .055, look.shoe, .06);
        k.round(.26, .06, .42, 0, -.41, .055, look.sole, .025);
        if (look.swoosh) {
          k.add(swooshGeometry(1), look.swoosh, .122, -.35, .06, { ry: Math.PI / 2 });
          k.add(swooshGeometry(-1), look.swoosh, -.122, -.35, .06, { ry: -Math.PI / 2 });
          for (const z of [.12, .165]) k.round(.13, .02, .02, 0, -.28, z, "#c9d0d6", .008); // cadarço
        }
      });
      return { side, hip, knee };
    });
    if (look.habit) {
      const skirt = joint(this.body, 0, 0, 0, k => {
        k.cylinder(.29, .45, .84, 0, -.34, 0, look.pants, 22);
        k.cylinder(.452, .455, .05, 0, -.75, 0, dark, 22);
      });
      const lap = joint(this.body, 0, 0, 0, k => k.round(.5, .27, .52, 0, .02, .24, look.pants, .09)); // sentada
      const shoulders = joint(this.torso, 0, 0, 0, k => drape(k, look.habit.cape, .2, .61, .21, .655, .55, .82));
      const cape = joint(this.torso, 0, .5, 0, k => drape(k, look.habit.cape, .61, .72, 1.14, -.52, 1.05, .82));
      const roses = joint(this.torso, 0, .32, .37, drawRoses);
      this.habit = { skirt, lap, shoulders, cape, roses, poses: this.arms.map(arm => holdingPose(arm.side)), hold: [1, 1] };
    }
    // Machado na mão direita, visível só durante o corte.
    if (look.axe) {
      this.axe = joint(this.arms[0].elbow, 0, -.28, .01, k => {
        k.round(.055, .055, .85, 0, 0, .24, "#a86f3b", .02);
        k.round(.07, .3, .17, 0, -.09, .58, "#c3ccd4", .025);
        k.round(.05, .09, .22, 0, -.25, .58, "#f1f5f8", .02);
        k.round(.08, .14, .13, 0, .08, .58, "#d8402f", .025);
      });
      this.axe.visible = false;
      this.sword = joint(this.arms[0].elbow, 0, -.28, .01, k => {
        k.round(.05, .05, .26, 0, 0, 0, "#6b4428", .02).round(.3, .07, .07, 0, 0, .15, "#ffc93c", .025);
        k.round(.035, .12, .8, 0, 0, .56, "#dfe9f2", .015).round(.045, .035, .76, 0, 0, .55, "#9fd8ff", .012);
        k.blob(.05, 0, 0, -.14, "#e8483c", { detail: 0 });
      });
      this.sword.visible = false;
    }
  }

  /** speed em m/s; pose "sit" é usada dentro do carro. */
  update(dt, { speed = 0, grounded = true, sitting = false, steer = 0 } = {}) {
    this.time += dt;
    const damp = THREE.MathUtils.damp;
    this.walk = damp(this.walk, sitting ? 0 : Math.min(speed / 6, 1.35), 12, dt);
    this.air = damp(this.air, grounded || sitting ? 0 : 1, 14, dt);
    this.phase += dt * (4 + speed * 1.15) * (speed > .1 ? 1 : 0);

    if (this.axe) {
      const using = this.swing !== null && !sitting;
      this.axe.visible = using && this.tool === "axe";
      this.sword.visible = using && this.tool === "sword";
    }
    const blink = this.time % 3.4 < .12 ? .1 : 1;
    this.eyes.scale.y = blink;
    if (this.habit) {
      const { skirt, lap, cape, roses } = this.habit;
      skirt.visible = cape.visible = roses.visible = !sitting;
      lap.visible = sitting;
    }

    if (sitting) {
      this.body.position.y = .86;
      this.body.rotation.set(0, 0, 0);
      this.torso.rotation.set(-.06, 0, 0);
      this.head.rotation.set(0, -steer * .3, 0);
      for (const { side, hip, knee } of this.legs) { hip.rotation.set(-1.4, 0, side * .08); knee.rotation.x = 1.0; }
      for (const { side, shoulder, elbow } of this.arms) {
        shoulder.rotation.set(-.95 + side * steer * .2, 0, -side * .12);
        elbow.rotation.set(-.45, 0, 0);
      }
      return;
    }

    const w = this.walk, a = this.air, ground = 1 - a;
    const breathe = Math.sin(this.time * 2.2);
    const running = Math.max(0, w - .7);
    this.body.position.y = .86 - Math.min(w, 1) * .035 * ground + Math.abs(Math.cos(this.phase)) * .07 * w * ground;
    this.body.rotation.y = Math.sin(this.phase) * .09 * w * ground;
    this.torso.rotation.set(w * .07 + running * .16 + breathe * .012, -Math.sin(this.phase) * .16 * w * ground, 0);
    this.head.rotation.set(-w * .05 - running * .12, Math.sin(this.time * .55) * .16 * (1 - Math.min(w, 1)), 0);
    for (const { side, hip, knee } of this.legs) {
      const p = this.phase + (side > 0 ? Math.PI : 0);
      const stride = this.habit ? .5 : 1; // passos curtos: as pernas ficam dentro do vestido
      hip.rotation.x = (-Math.sin(p) * .68 * w * ground + a * (side > 0 ? -.85 : .15)) * stride;
      knee.rotation.x = ((Math.max(0, Math.cos(p)) * 1.05 + .08) * w * ground + a * (side > 0 ? 1.1 : .6)) * stride;
    }
    for (const { side, shoulder, elbow } of this.arms) {
      const p = this.phase + (side > 0 ? 0 : Math.PI);
      shoulder.rotation.x = -Math.sin(p) * .62 * w * ground - a * .5;
      shoulder.rotation.z = side * (.07 + breathe * .012 + a * .75);
      elbow.rotation.set(-(.12 + w * .4 + running * 1.3 + a * .3), 0, 0);
    }
    // Parado há um tempo: mãos na cintura.
    this.still = speed < .1 && grounded && this.swing === null && !this.waving ? this.still + dt : 0;
    this.rest = damp(this.rest, this.still > 2.5 ? 1 : 0, 7, dt);
    if (this.rest > .01) for (const { side, shoulder, elbow } of this.arms) {
      shoulder.rotation.x += .12 * this.rest;
      shoulder.rotation.z += side * .62 * this.rest;
      elbow.rotation.z = -side * 1.75 * this.rest;
    }
    // Aceno com a mão direita.
    this.waveBlend = damp(this.waveBlend, this.waving ? 1 : 0, 9, dt);
    if (this.waveBlend > .01) {
      const { shoulder, elbow } = this.arms[0], b = this.waveBlend;
      shoulder.rotation.z -= 2.3 * b;
      elbow.rotation.x *= 1 - b;
      elbow.rotation.z = (-.45 + Math.sin(this.time * 9) * .35) * b;
    }
    if (this.swing !== null) {
      // Levanta o machado, desce rápido e volta.
      const t = this.swing, ease = THREE.MathUtils.smoothstep;
      const up = ease(t, 0, .34) - ease(t, .4, .55);
      this.arms[0].shoulder.rotation.set(-.75 - up * 1.75, 0, .12);
      this.arms[0].elbow.rotation.x = -.1 - up * .5;
      this.torso.rotation.x += .16 - up * .28;
      this.torso.rotation.y += -.2 * up + .12;
    }
    if (this.habit) this.moveHabit(dt, w, a);
  }

  /** Balanço do tecido e mãos no buquê; a direita solta para acenar ou usar o machado. */
  moveHabit(dt, w, a) {
    const { skirt, cape, poses, hold } = this.habit;
    const sway = Math.sin(this.phase) * w;
    skirt.scale.set(1 + a * .08, 1, .88 + w * .2 + a * .12);
    skirt.rotation.set(w * .05, 0, sway * .035);
    cape.rotation.set(w * .12 + a * .2 + Math.sin(this.time * 1.7) * .012, 0, sway * .04);
    this.arms.forEach(({ shoulder, elbow }, i) => {
      const free = i === 0 && (this.swing !== null || this.waving);
      hold[i] = THREE.MathUtils.damp(hold[i], free ? 0 : 1, 14, dt);
      shoulder.quaternion.slerp(poses[i].upper, hold[i]);
      elbow.quaternion.slerp(poses[i].lower, hold[i]);
    });
  }
}
