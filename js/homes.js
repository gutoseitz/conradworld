// Casas dos moradores e hospital: dá para entrar. Paredes, portas, móveis e colisão.
import * as THREE from "three";
import { Kit, SURFACE } from "./kit.js";

const OWNERS = ["Dona Lurdes", "Seu Antônio", "Bia", "Rafa", "Camila", "Davi", "Lia", "Padeiro Zé", "Clara", "Pescador Tião"];
/** Terreno do hospital: nada nasce nem é construído aqui. */
export const HOSPITAL = { x: 56, z: 14, w: 12, d: 9, ry: Math.PI };
export const inHospitalLot = (x, z) => Math.abs(x - HOSPITAL.x) < 8 && z > 4.5 && z < 21;

/** Converte medidas da casa (u: direita, v: frente) para o mundo; ry é múltiplo de 90°. */
function plan(world, x, z, ry, y) {
  const c = Math.round(Math.cos(ry)), s = Math.round(Math.sin(ry));
  const at = (u, v) => [x + c * u + s * v, z - s * u + c * v];
  const box = (u, v, w, d) => {
    const [px, pz] = at(u, v), hw = (c ? w : d) / 2, hd = (c ? d : w) / 2;
    return { minX: px - hw, maxX: px + hw, minZ: pz - hd, maxZ: pz + hd };
  };
  const solid = (u, v, w, d, bottom, top, extra) => world.colliders.push({ ...box(u, v, w, d), bottom: y + bottom, top: y + top, home: true, ...extra });
  return { at, box, solid };
}

/** Quatro paredes com o vão da porta no meio da frente. Devolve os ajudantes da planta. */
function shell(world, { x, z, ry, y, W, D, H, gap, wall, floorColor, roofTop }) {
  const k = world.kit, p = plan(world, x, z, ry, y), T = .2, side = (W - gap) / 2, DOOR = 2.35;
  const plaster = { surface: SURFACE.plaster };
  const wallBox = (u, v, w, d) => { k.box(w, H, d, u, H / 2, v, wall, plaster); p.solid(u, v, w, d, 0, H); };
  k.at(x, y, z, ry).box(W + .16, .2, D + .16, 0, .09, 0, "#8d979f", { layer: "flat" }).box(W - T, .04, D - T, 0, .19, 0, floorColor, { layer: "flat", surface: floorColor === "#d8ebe6" ? SURFACE.slabs : SURFACE.boards });
  wallBox(0, -D / 2 + T / 2, W, T);
  for (const s of [-1, 1]) {
    wallBox(s * (W / 2 - T / 2), 0, T, D - T * 2);
    wallBox(s * (gap / 2 + side / 2), D / 2 - T / 2, side, T);
    k.box(.1, DOOR, T + .1, s * (gap / 2 + .03), DOOR / 2, D / 2 - T / 2, "#ffffff", { layer: "flat" });
  }
  k.box(gap, H - DOOR, T, 0, (H + DOOR) / 2, D / 2 - T / 2, wall, plaster).box(gap + .2, .1, T + .1, 0, DOOR, D / 2 - T / 2, "#ffffff", { layer: "flat" });
  p.solid(0, D / 2 - T / 2, gap, T, DOOR, H);
  p.solid(0, D / 2 - T / 2, gap, .1, 0, DOOR, { door: true }); // o jogador passa; as Sombras não
  p.solid(0, 0, W, D, H, roofTop);
  const area = p.box(0, 0, W, D);
  world.floors.push([area.minX, area.maxX, area.minZ, area.maxZ, y + .21]);
  return { ...p, area };
}
/** Janela vista dos dois lados da parede. */
function pane(world, face, dist, u, y, w, h) {
  world.window(face, dist, u, y, w, h);
  world.window(face + 2, .2 - dist, -u, y, w, h);
}

function bed(k, u, v, color) {
  k.round(1.15, .28, 2, u, .36, v, "#a8703d", .04).round(1.05, .2, 1.9, u, .58, v, "#ffffff", .07).round(1.09, .16, 1.25, u, .66, v + .32, color, .06, { surface: SURFACE.fabric })
    .round(.72, .16, .36, u, .73, v - .7, "#fdf6e8", .06).round(1.15, .95, .1, u, .66, v - 1, "#8a5a30", .04);
}
function table(k, u, v, cloth) {
  k.round(1.2, .09, .95, u, .95, v, "#b87a45", .03).round(.7, .02, .97, u, 1, v, cloth, .008, { layer: "flat" });
  for (const a of [-.5, .5]) for (const b of [-.38, .38]) k.box(.08, .74, .08, u + a, .57, v + b, "#8a5a30");
  for (const s of [-1, 1]) k.round(.42, .07, .4, u, .66, v + s * .78, "#c98d55", .02).box(.4, .85, .06, u, .85, v + s * .96, "#8a5a30").box(.32, .42, .06, u, .42, v + s * .7, "#8a5a30");
  k.cylinder(.22, .12, .1, u, 1.05, v, "#f4f5f7", 14).blob(.09, u - .07, 1.14, v, "#e23b36").blob(.09, u + .08, 1.13, v + .04, "#ffb13d").blob(.08, u, 1.2, v - .03, "#7bbf4a");
}
/** Móvel especial de cada casa, encostado na parede lateral. m: lado (-1 ou 1). */
const EXTRAS = [
  (k, u, v, m) => { // estante de livros
    k.box(.36, 2, 1.5, u, 1.2, v, "#8a5a30");
    for (let r = 0; r < 4; r++) for (let i = 0; i < 7; i++) k.box(.2, .3 + (i * r % 3) * .04, .13, u - m * .12, .55 + r * .46, v - .58 + i * .19, ["#e8503f", "#3f7fae", "#ffc83d", "#4caf7a", "#b57bff"][(i + r) % 5]);
  },
  (k, u, v, m) => { // televisão
    k.round(.42, .5, 1.6, u, .45, v, "#6b4428", .04).round(.08, .85, 1.45, u, 1.2, v, "#1c2127", .03).box(.02, .72, 1.3, u - m * .05, 1.2, v, "#7fd4ff", { layer: "glow" });
    k.box(.02, .2, 1.3, u - m * .056, .94, v, "#6cbf4f", { layer: "glow" }).blob(.12, u - m * .06, 1.35, v + .35, "#ffe04f", { layer: "glow" });
  },
  (k, u, v, m) => { // aquário
    k.round(.5, .6, 1.4, u, .5, v, "#55708a", .04).box(.44, .62, 1.3, u, 1.12, v, "#4fc3e8", { layer: "glass" }).box(.48, .06, 1.36, u, 1.45, v, "#36424f");
    for (const [y, z, c] of [[1.2, -.3, "#ff8a3c"], [1, .1, "#ffe04f"], [1.25, .4, "#ff6b9a"]]) k.blob(.08, u - m * .22, y, v + z, c, { detail: 0 });
  },
  (k, u, v, m) => { // piano
    k.round(.5, 1.15, 1.6, u, .78, v, "#2c2430", .04).box(.34, .08, 1.5, u - m * .34, .86, v, "#ffffff");
    for (let i = 0; i < 9; i++) k.box(.2, .05, .07, u - m * .3, .92, v - .64 + i * .16, "#1c2127");
    k.round(.5, .1, .8, u - m * .95, .65, v, "#8f2f3f", .03).box(.1, .4, .6, u - m * .95, .4, v, "#2c2430");
  }
];

export function buildHouse(world, x, z, ry, wall, roof, index) {
  const W = 6.4, D = 5.6, H = 3.1, RH = 2.1, k = world.kit, y = world.groundAt(x, z), m = index % 2 ? 1 : -1;
  const cloth = ["#e8503f", "#4f8fe0", "#ffc83d", "#7bbf4a", "#b57bff"][index % 5], owner = OWNERS[index];
  const { at, solid, area } = shell(world, { x, z, ry, y, W, D, H, gap: 1.2, wall, floorColor: index % 3 ? "#c08a52" : "#d9c3a0", roofTop: H + 1.6 });
  // Telhado, chaminé e varandinha
  const gable = new THREE.Shape([new THREE.Vector2(-W / 2, 0), new THREE.Vector2(W / 2, 0), new THREE.Vector2(0, RH)]);
  k.at(x, y, z, ry).add(new THREE.ExtrudeGeometry(gable, { depth: D, bevelEnabled: false }), wall, 0, H, -D / 2, { surface: SURFACE.plaster });
  const A = Math.atan2(RH, W / 2), L = Math.hypot(RH, W / 2) + .55;
  for (const s of [-1, 1]) k.box(L, .2, D + 1, s * (Math.cos(A) * L / 2 + Math.sin(A) * .1), H + RH - Math.sin(A) * L / 2 + Math.cos(A) * .1, 0, roof, { rz: -s * A, surface: SURFACE.tiles });
  k.box(.3, .2, D + 1.04, 0, H + RH + .18, 0, new THREE.Color(roof).multiplyScalar(.75), { surface: SURFACE.concrete });
  k.box(.7, 1.6, .7, 1.7, H + 1.7, -1.2, "#a8604a").box(.86, .16, .86, 1.7, H + 2.55, -1.2, "#d5dade");
  k.box(2.2, .16, 1.1, 0, .1, D / 2 + .55, "#c9ced2").box(2.3, .12, 1.3, 0, 2.7, D / 2 + .6, roof, { surface: SURFACE.concrete });
  for (const s of [-1, 1]) k.box(.1, 2.6, .1, s, 1.35, D / 2 + 1.1, "#ffffff");
  k.box(1.2, .06, 2.4, 0, .02, D / 2 + 2, "#d9c9a5", { layer: "flat" });
  const [px, pz] = at(0, D / 2 + 2);
  world.clear(px, pz, 2.6, 2.6);
  for (const u of [-2.1, 2.1]) {
    pane(world, 0, D / 2, u, 1.75, 1.1, 1.15);
    k.box(1.3, .24, .3, u, .98, D / 2 + .2, "#8a5a3c");
    for (const f of [-.4, 0, .4]) k.blob(.13, u + f, 1.16, D / 2 + .22, ["#ff6b81", "#ffd23f", "#ffffff"][Math.round(f + 1 + index) % 3], { detail: 0 });
  }
  world.skipRandom(6); // sorteios das flores antigas: mantém as árvores da ilha no lugar
  for (const u of [-1.4, 1.4]) { pane(world, 1, W / 2, u, 1.75, 1, 1.15); pane(world, 3, W / 2, u, 1.75, 1, 1.15); }
  k.cylinder(.42, .42, .1, 0, H + .8, D / 2 + .02, "#ffffff", 18, { rx: Math.PI / 2 }).cylinder(.32, .32, .12, 0, H + .8, D / 2 + .03, "#7cc4e6", 18, { rx: Math.PI / 2, layer: "glass" });

  // Por dentro: cama num canto, cozinha no outro, mesa, tapete e o móvel especial
  k.round(2.3, .03, 1.7, 0, .225, .35, cloth, .01, { layer: "flat", surface: SURFACE.fabric }).round(1.8, .035, 1.2, 0, .228, .35, "#fbf7ee", .01, { layer: "flat", surface: SURFACE.fabric });
  bed(k, m * 2.35, -1.55, cloth);
  solid(m * 2.35, -1.55, 1.15, 2, 0, .8);
  const [bx, bz] = at(m * 2.35, -1.55);
  world.beds.push({ type: "bed", x: bx, y: y + .2, z: bz });
  k.box(2.5, .9, .62, -m * 1.75, .65, -2.25, "#f4f5f7").box(2.56, .08, .68, -m * 1.75, 1.13, -2.25, "#a8703d");              // pia
  for (let i = 0; i < 3; i++) k.box(.7, .66, .04, -m * 1.75 + (i - 1) * .8, .66, -1.92, roof).blob(.04, -m * 1.75 + (i - 1) * .8 + .25, .8, -1.89, "#ffd23f", { detail: 0 });
  k.box(.7, .05, .45, -m * 1.2, 1.19, -2.25, "#36424f").cylinder(.16, .14, .2, -m * 1.2, 1.31, -2.25, "#d8402f", 12);
  k.round(.75, 1.8, .68, -m * .1, 1.1, -2.2, "#dfe7ee", .06).box(.03, .5, .05, -m * .1 + .26, 1.3, -1.84, "#8d979f");           // geladeira
  solid(-m * 1.55, -2.22, 2.95, .72, 0, 1.2);
  table(k, -m * 2.15, .55, cloth);
  solid(-m * 2.15, .55, 1.1, 1.9, 0, 1);
  EXTRAS[index % 4](k, m * 2.8, 1.35, m);
  solid(m * 2.8, 1.35, .55, 1.6, 0, 1.7);
  k.box(1, .7, .05, m * .55, 1.9, -2.56, "#6b4428").box(.86, .56, .06, m * .55, 1.9, -2.55, cloth).blob(.13, m * .55, 1.88, -2.51, "#fff4c4", { detail: 1 }); // quadro
  k.cylinder(.18, .14, .3, -m * 2.75, .36, 2.2, "#b5533c", 12).blob(.3, -m * 2.75, .75, 2.2, "#3f9c4c").blob(.2, -m * 2.7, 1.02, 2.15, "#57ad4e");

  world.rooms.push({ ...area, y: y + .21, name: owner ? `Casa: ${owner}` : "Casa de vizinhos", owner });
  addDoor(world, x, y, z, ry, D, kit => kit.box(1.14, 2.1, .08, .57, 1.26, 0, roof).box(.8, .7, .1, .57, 1.75, 0, new THREE.Color(roof).lerp(new THREE.Color("#ffffff"), .2))
    .box(.8, .75, .1, .57, .82, 0, new THREE.Color(roof).lerp(new THREE.Color("#ffffff"), .2)).blob(.06, 1.02, 1.25, .07, "#ffd23f").blob(.06, 1.02, 1.25, -.07, "#ffd23f"), [[-.57, 0]]);

  const [mx, mz] = at(1.1, 5); // caixa de correio e arbustos
  k.at(mx, world.groundAt(mx, mz), mz, ry).box(.08, .9, .08, 0, .45, 0, "#8a5a3c").round(.26, .26, .42, 0, 1, 0, "#e8483c", .08);
  for (const u of [-2.7, 2.7]) world.bush(...at(u, 3.5), .8);
}

/** leaves: [posição, deslize]. Deslize 0 gira na dobradiça; outro valor corre para o lado. */
function addDoor(world, x, y, z, ry, D, draw, leaves) {
  const kit = new Kit(), group = new THREE.Group();
  draw(kit);
  const model = world.throughWalls(kit.build());
  group.position.set(x + Math.sin(ry) * (D / 2 - .1), y, z + Math.cos(ry) * (D / 2 - .1));
  group.rotation.y = ry;
  world.group.add(group);
  world.doors.push({ group, amount: 0, leaves: leaves.map(([u, slide]) => {
    const mesh = model.clone();
    mesh.position.x = u;
    group.add(mesh);
    return { mesh, u, slide };
  }) });
}

export function buildHospital(world) {
  const { x, z, w: W, d: D, ry } = HOSPITAL, H = 3.6, k = world.kit, y = world.groundAt(x, z), flat = { layer: "flat" }, glow = { layer: "glow" };
  const GREEN = "#2fae7d", white = "#f8fbfb";
  const { at, solid, area } = shell(world, { x, z, ry, y, W, D, H, gap: 2.2, wall: white, floorColor: "#d8ebe6", roofTop: H + 1 });
  world.rooms.push({ ...area, y: y + .21, name: "Hospital da Ilha", hospital: true });
  const cross = (u, cy, v, size, turn = 0) => k.box(size, size * .34, .08, u, cy, v, GREEN, { ry: turn, ...glow }).box(size * .34, size, .08, u, cy, v, GREEN, { ry: turn, ...glow });

  // Fachada e telhado
  k.at(x, y, z, ry).box(W + .3, .3, D + .3, 0, H + .15, 0, "#e3ecec", { surface: SURFACE.concrete });
  for (const s of [-1, 1]) k.box(W + .3, .5, .2, 0, H + .5, s * (D / 2 + .05), GREEN).box(.2, .5, D + .3, s * (W / 2 + .05), H + .5, 0, GREEN);
  k.box(W + .06, .35, .06, 0, .5, D / 2 + .02, GREEN, flat);
  k.round(4, .2, 1.8, 0, 2.75, D / 2 + .9, GREEN, .06);
  for (const s of [-1, 1]) k.cylinder(.08, .08, 2.7, s * 1.8, 1.35, D / 2 + 1.6, "#dfe7ee", 10);
  k.box(1.9, 1.9, .3, 0, H + 1.8, D / 2 - .4, white).box(.2, .6, .2, 0, H + .7, D / 2 - .4, "#8d979f");
  for (const s of [-1, 1]) cross(0, H + 1.8, D / 2 - .4 + s * .15, 1.4);
  k.box(4, .06, 6, 0, .03, D / 2 + 3, "#c9ced2", flat);
  const [ex, ez] = at(0, D / 2 + 3);
  world.clear(ex, ez, 4.1, 6.1);
  const [sx, sz] = at(3.9, D / 2 + .1);
  const signs = [world.sign("HOSPITAL", GREEN, "#ffffff", 3.6, .62, new THREE.Vector3(sx, y + 3.02, sz), ry)];
  const [tx, tz] = at(-3.9, D / 2 + .1);
  signs.push(world.sign("PESSOAS E BICHOS", GREEN, "#ffffff", 3.6, .62, new THREE.Vector3(tx, y + 3.02, tz), ry));
  for (const mesh of signs) mesh.material = world.createSeeThrough(mesh.material, world.houseView);
  for (const u of [-3.9, 3.9]) pane(world, 0, D / 2, u, 1.7, 2.4, 1.3);
  for (const u of [-2.2, 1.6]) { pane(world, 1, W / 2, u, 1.75, 1.6, 1.2); pane(world, 3, W / 2, u, 1.75, 1.6, 1.2); }

  // Recepção
  k.at(x, y, z, ry).round(3.4, .95, .6, 0, .68, -1.5, white, .05).round(3.6, .1, .75, 0, 1.2, -1.5, "#a8703d", .03);
  solid(0, -1.5, 3.5, .7, 0, 1.25);
  k.box(1.1, .7, .05, 0, .72, -1.18, "#d8f3e8");
  cross(0, .72, -1.15, .5);
  k.box(.55, .4, .05, -1.1, 1.5, -1.5, "#1c2127").box(.48, .33, .02, -1.1, 1.5, -1.54, "#8fe9ff", glow).cylinder(.13, .1, .22, 1.3, 1.36, -1.5, "#5aa9d6", 10).blob(.16, 1.3, 1.6, -1.5, "#ff7f9f");
  // Painel atrás da recepção: coração
  k.box(3, 1.3, .06, 0, 2.05, -D / 2 + .24, "#d8f3e8", flat);
  for (const s of [-1, 1]) k.blob(.2, s * .16, 2.15, -D / 2 + .3, "#ff6b8a", { detail: 2 });
  k.box(.38, .38, .3, 0, 1.98, -D / 2 + .3, "#ff6b8a", { rz: Math.PI / 4 });
  // Leitos com soro, armário e bancos de espera
  for (const s of [-1, 1]) for (const v of [-2.6, .2]) {
    const u = s * 4.75;
    k.round(2, .16, 1.05, u, .7, v, "#ffffff", .05).round(1.25, .1, 1.09, u - s * .35, .8, v, s > 0 ? "#8fd8c0" : "#a9d3f0", .04).round(.4, .14, .75, u + s * .7, .84, v, "#fdf6e8", .05);
    for (const a of [-.85, .85]) for (const b of [-.42, .42]) k.cylinder(.035, .035, .5, u + a, .42, v + b, "#8d979f", 6);
    k.round(.08, .75, 1.05, u + s * 1.02, .85, v, "#b9c6cc", .03).cylinder(.025, .025, 1.9, u + s * .75, 1.15, v + .85, "#8d979f", 6).round(.2, .32, .1, u + s * .75, 1.95, v + .85, "#9fe3ff", .04);
    solid(u, v, 2.1, 1.1, 0, .85);
    const [bx, bz] = at(u, v);
    world.beds.push({ type: "bed", x: bx, y: y + .2, z: bz });
  }
  for (const s of [-1, 1]) {
    k.round(.55, .1, 1.9, s * 5.4, .62, 2.9, GREEN, .03).round(.08, .6, 1.9, s * 5.7, .92, 2.9, GREEN, .03);
    for (const b of [-.8, .8]) k.box(.45, .4, .06, s * 5.4, .4, 2.9 + b, "#8d979f");
    solid(s * 5.45, 2.9, .6, 1.9, 0, .7);
    k.cylinder(.24, .18, .42, s * 1.9, .42, 3.7, "#e8efef", 12).blob(.34, s * 1.9, .9, 3.7, "#3f9c4c").blob(.24, s * 1.95, 1.25, 3.7, "#57ad4e");
    solid(s * 1.9, 3.7, .5, .5, 0, 1.2);
  }
  // Tapete-verde do bicho da enfermeira
  k.cylinder(.55, .6, .12, 1.15, .27, -.55, "#ffd3dc", 20, flat);
  addDoor(world, x, y, z, ry, D, kit => kit.box(1.06, 2.2, .05, 0, 1.3, 0, "#9adfe8", { layer: "glass" }).box(1.1, .1, .08, 0, 2.38, 0, GREEN).box(1.1, .12, .08, 0, .26, 0, GREEN).box(.06, 2.1, .08, .52, 1.3, 0, GREEN).box(.06, 2.1, .08, -.52, 1.3, 0, GREEN), [[-.55, -1.02], [.55, 1.02]]);
  const spot = (u, v) => { const [px, pz] = at(u, v); return { x: px, y: y + .21, z: pz }; };
  world.hospital = { nurse: spot(0, -2.5), pet: spot(1.15, -.55), wake: spot(-.6, .9), facing: ry };
}

/** Abre as portas perto do jogador e fecha as outras. */
export function moveDoors(world, dt, p, driving) {
  for (const door of world.doors) {
    const { position } = door.group, near = !driving && Math.abs(p.y - position.y) < 1.8 && Math.hypot(p.x - position.x, p.z - position.z) < 2.3;
    door.amount = THREE.MathUtils.damp(door.amount, near ? 1 : 0, 9, dt);
    for (const { mesh, u, slide } of door.leaves) {
      if (slide) mesh.position.x = u + slide * door.amount;
      else mesh.rotation.y = 1.8 * door.amount;
    }
  }
}
