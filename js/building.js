// Construção: peças de casa, móveis, casas prontas e demolição.
import * as THREE from "three";
import { Kit, MATERIALS, SURFACE, addTree } from "./kit.js";
import { withSurface } from "./graphics.js";
import { moveDoors, inHospitalLot } from "./homes.js";

const WALL_H = 2.5, STAIR_H = 2.5, ROOF_STEP = .6;
export const PALETTE = ["#f7ead2", "#ffffff", "#f3a58c", "#8ec6e0", "#a8d69a", "#f5cf6b", "#c4afe6"];
const ROOF_COLORS = ["#c9553f", "#55606e", "#a8443a", "#3f6f9c", "#4d8a57", "#c98a35", "#7a5aa8"];

/** Catálogo. size: largura, altura e profundidade; edge: fica na borda do quadrado. */
export const PIECES = {
  floor: { name: "Piso", icon: "🟫", cost: 1, size: [2, .2, 2], group: "Estrutura" },
  wall: { name: "Parede", icon: "🧱", cost: 2, size: [2, WALL_H, .24], edge: true, paint: true, group: "Estrutura" },
  window: { name: "Janela", icon: "🪟", cost: 2, size: [2, WALL_H, .24], edge: true, paint: true, group: "Estrutura" },
  door: { name: "Porta", icon: "🚪", cost: 2, size: [2, WALL_H, .24], edge: true, paint: true, group: "Estrutura" },
  roof: { name: "Telhado", icon: "🔺", cost: 1, size: [2, .5, 2], paint: true, group: "Estrutura" },
  stairs: { name: "Escada", icon: "🪜", cost: 3, size: [1.8, STAIR_H, 2], group: "Estrutura" },
  bed: { name: "Cama", icon: "🛏️", cost: 4, size: [1.1, .6, 1.9], group: "Móveis e outros" },
  table: { name: "Mesa", icon: "🪑", cost: 2, size: [1.6, .8, 1], group: "Móveis e outros" },
  lamp: { name: "Luminária", icon: "💡", cost: 1, size: [.5, 1.7, .5], group: "Móveis e outros" },
  campfire: { name: "Fogueira", icon: "🔥", cost: 5, size: [1.4, .7, 1.4], group: "Móveis e outros" },
  block: { name: "Bloco", icon: "📦", cost: 2, size: [2, 2, 2], group: "Móveis e outros" },
  tree: { name: "Árvore", icon: "🌳", cost: 1, size: [2, 4, 2], group: "Móveis e outros" }
};

// ---------- Plantas das casas prontas (porta virada para +Z) ----------
function room(W, D, y, { door = -1, blind = [], skip = [] } = {}) {
  const x0 = -2 * Math.floor((W - 1) / 2), z0 = -2 * Math.floor((D - 1) / 2), list = [];
  for (let i = 0; i < W; i++) for (let j = 0; j < D; j++) {
    if (!skip.includes(`${i},${j}`)) list.push({ type: "floor", x: x0 + i * 2, z: z0 + j * 2, y, r: 0 });
  }
  const side = name => blind.includes(name) ? "wall" : "window";
  for (let i = 0; i < W; i++) {
    list.push({ type: side(`b${i}`), x: x0 + i * 2, z: z0 - 1, y, r: 0 });
    list.push({ type: i === door ? "door" : side(`f${i}`), x: x0 + i * 2, z: z0 + D * 2 - 1, y, r: 0 });
  }
  for (let j = 0; j < D; j++) {
    list.push({ type: side(`l${j}`), x: x0 - 1, z: z0 + j * 2, y, r: 1 });
    list.push({ type: side(`r${j}`), x: x0 + W * 2 - 1, z: z0 + j * 2, y, r: 1 });
  }
  return { list, at: (type, i, j, r = 0, dy = .2) => ({ type, x: x0 + i * 2, z: z0 + j * 2, y: y + dy, r }),
    roof: () => Array.from({ length: W * D }, (_, n) => ({ type: "roof", x: x0 + (n % W) * 2, z: z0 + Math.floor(n / W) * 2, y: y + WALL_H, r: 0 })) };
}
function cabin() {
  const a = room(2, 2, 0, { door: 1, blind: ["b0", "l1", "r0"] });
  return [...a.list, ...a.roof(), a.at("bed", 0, 0)];
}
function cottage() {
  const a = room(3, 3, 0, { door: 1, blind: ["b1", "l0", "r0", "l2"] });
  return [...a.list, ...a.roof(), a.at("bed", 0, 0), a.at("table", 2, 1, 1), a.at("lamp", 2, 0), a.at("lamp", 0, 2)];
}
function townhouse() {
  const a = room(3, 3, 0, { door: 1, blind: ["l1", "l2", "b1", "r2"] }), b = room(3, 3, WALL_H, { blind: ["l1", "b0", "r1"], skip: ["0,1"] });
  return [...a.list, a.at("stairs", 0, 1, 2), a.at("table", 2, 1, 1), a.at("lamp", 2, 0), ...b.list, b.at("bed", 2, 0), b.at("lamp", 2, 2), ...b.roof()];
}
const house = (name, icon, W, D, parts) => ({ name, icon, group: "Casas prontas", parts, W, D, paint: true, cost: parts.reduce((sum, p) => sum + PIECES[p.type].cost, 0) });
export const HOUSES = {
  cabin: house("Cabana", "🛖", 2, 2, cabin()),
  cottage: house("Casa", "🏠", 3, 3, cottage()),
  townhouse: house("Sobrado", "🏡", 3, 3, townhouse())
};
export const CATALOG = { ...HOUSES, ...PIECES };

// ---------- Modelos ----------
function drawPiece(kit, type) {
  const plaster = { surface: SURFACE.plaster }, glow = { layer: "glow" }, trim = { layer: "flat" }, WOOD = "#a8703d", white = "#ffffff";
  if (type === "tree") addTree(kit, 0, 0, 0, 1);
  else if (type === "floor" || type === "slab") { // o térreo tem alicerce; o andar de cima não
    if (type === "floor") kit.box(2, 1.3, 2, 0, -.56, 0, "#a3a9ad");
    else kit.box(2, .1, 2, 0, .05, 0, "#d9cbb3");
    for (let i = 0; i < 5; i++) kit.box(2, .11, .385, 0, .145, -.8 + i * .4, i % 2 ? "#c08a52" : "#b57f49");
  } else if (type === "wall") {
    kit.box(2, WALL_H, .2, 0, WALL_H / 2, 0, white, plaster).box(2.02, .22, .25, 0, .11, 0, "#b9bfc4", trim).box(2.02, .1, .25, 0, WALL_H - .05, 0, "#e3e3e3", trim);
  } else if (type === "window") {
    kit.box(2, .95, .2, 0, .475, 0, white, plaster).box(2, .45, .2, 0, 2.275, 0, white, plaster);
    for (const s of [-1, 1]) kit.box(.45, 1.1, .2, s * .775, 1.5, 0, white, plaster).box(.07, 1.1, .28, s * .55, 1.5, 0, "#c99a66", trim);
    kit.box(2.02, .22, .25, 0, .11, 0, "#b9bfc4", trim).box(2.02, .1, .25, 0, WALL_H - .05, 0, "#e3e3e3", trim);
    kit.box(1.3, .09, .4, 0, .95, 0, "#c99a66", trim).box(1.17, .08, .28, 0, 2.04, 0, "#c99a66", trim).box(.05, 1.1, .1, 0, 1.5, 0, "#c99a66", trim).box(1.1, .05, .1, 0, 1.5, 0, "#c99a66", trim);
    kit.box(1.1, 1.1, .03, 0, 1.5, 0, "#9ad8f0", { layer: "glass" });
  } else if (type === "door") {
    for (const s of [-1, 1]) kit.box(.42, WALL_H, .2, s * .79, WALL_H / 2, 0, white, plaster).box(.08, 2.15, .28, s * .56, 1.075, 0, "#c99a66", trim).box(.42, .22, .25, s * .8, .11, 0, "#b9bfc4", trim);
    kit.box(1.2, .35, .2, 0, 2.325, 0, white, plaster).box(1.2, .08, .28, 0, 2.15, 0, "#c99a66", trim).box(2.02, .1, .25, 0, WALL_H - .05, 0, "#e3e3e3", trim);
  } else if (type === "leaf") { // folha da porta, com a dobradiça em x = 0
    kit.box(1.03, 1.9, .08, .515, 1.15, 0, "#9c5f33").box(.78, .65, .1, .515, 1.65, 0, "#b2723f").box(.78, .7, .1, .515, .75, 0, "#b2723f").blob(.06, .92, 1.15, .07, "#ffd23f").blob(.06, .92, 1.15, -.07, "#ffd23f");
  } else if (type === "stairs") {
    for (let i = 0; i < 9; i++) {
      const h = (i + 1) / 9 * STAIR_H, z = -1 + (i + .5) * .19 + (i === 8 ? .1 : 0);
      kit.box(1.7, .1, i === 8 ? .42 : .24, 0, h - .05, z, i % 2 ? "#c08a52" : "#b57f49").box(1.6, h - .1, .06, 0, (h - .1) / 2, -1 + i * .19 + .05, "#e8dcc6");
    }
    for (const s of [-1, 1]) kit.box(.07, .07, 2.75, s * .84, STAIR_H / 2 + .85, -.15, WOOD, { rx: -.97 }).box(.07, .9, .07, s * .84, .55, -.9, WOOD);
  } else if (type === "bed") {
    kit.round(1.1, .25, 1.9, 0, .22, 0, WOOD, .04).round(1.02, .2, 1.8, 0, .42, .02, white, .07).round(1.06, .16, 1.2, 0, .5, .32, "#4f8fe0", .06);
    kit.round(.72, .16, .36, 0, .58, -.66, "#fdf6e8", .06).round(1.1, .95, .1, 0, .5, -.95, WOOD, .04);
  } else if (type === "table") {
    kit.round(1.1, .09, .9, 0, .74, 0, WOOD, .03);
    for (const x of [-.46, .46]) for (const z of [-.36, .36]) kit.box(.08, .7, .08, x, .35, z, "#8a5a30");
    for (const s of [-1, 1]) kit.round(.36, .07, .4, s * .76, .44, 0, "#c98d55", .02).box(.06, .85, .38, s * .92, .43, 0, "#8a5a30").box(.06, .42, .06, s * .62, .21, 0, "#8a5a30");
    kit.cylinder(.1, .07, .16, 0, .86, 0, "#5aa9d6", 10).blob(.13, 0, 1.03, 0, "#ff7f9f");
  } else if (type === "lamp") {
    kit.cylinder(.18, .2, .06, 0, .03, 0, "#36424f", 14).cylinder(.03, .03, 1.3, 0, .68, 0, "#36424f", 8).cylinder(.15, .26, .34, 0, 1.48, 0, "#ffe9b0", 14, glow);
  } else if (type === "campfire") {
    for (let i = 0; i < 9; i++) kit.blob(.17, Math.cos(i * .7) * .62, .1, Math.sin(i * .7) * .62, i % 2 ? "#98a2aa" : "#7d8891", { detail: 0, ry: i });
    for (let i = 0; i < 4; i++) kit.cylinder(.08, .09, .95, 0, .24, 0, "#7a4e2d", 7, { rx: 1.15, ry: i * Math.PI / 2 });
    for (const [x, h, z, r, c] of [[0, .95, 0, .26, "#ff7a1f"], [.12, .7, .08, .18, "#ff9d2e"], [-.12, .66, -.06, .18, "#ff9d2e"], [0, .62, .04, .15, "#ffe07a"]]) kit.add(new THREE.ConeGeometry(r, h, 6), c, x, .25 + h / 2, z, glow);
  } else {
    kit.box(1.9, 1.9, 1.9, 0, 1, 0, "#d59a5b");
    for (const a of [-.93, .93]) for (const b of [-.93, .93]) kit.box(.14, 2, .14, a, 1, b, "#a86f3b").box(2, .14, .14, 0, a + 1, b, "#a86f3b").box(.14, .14, 2, a, b + 1, 0, "#a86f3b");
  }
}

const near = (a, b) => Math.abs(a - b) < .3;
const NEIGHBORS = [[2, 0], [-2, 0], [0, 2], [0, -2]];

export class BuildingSystem {
  constructor(scene, camera, domElement, world, canAfford, onPlace) {
    Object.assign(this, { scene, camera, domElement, world, canAfford, onPlace });
    this.enabled = false;
    this.piece = "cabin";
    this.color = 0;
    this.placed = [];
    this.entries = [];
    this.indoor = false;
    this.pending = null;
    this.raycaster = new THREE.Raycaster();

    // Paredes e telhado somem quando tapam o jogador ou quando ele está dentro de casa.
    this.view = world.houseView;
    this.materials = world.houseMaterials;
    this.templates = {};
    for (const type of [...Object.keys(PIECES), "leaf", "slab"]) if (type !== "roof") {
      const kit = Object.assign(new Kit(), { auto: true, leafy: type === "tree" });
      drawPiece(kit, type);
      const group = kit.build();
      group.children.forEach(mesh => {
        const layer = Object.keys(MATERIALS).find(name => MATERIALS[name] === mesh.material);
        mesh.material = this.materials[layer];
      });
      this.templates[type] = group;
    }
    this.instances = {};
    this.roofMaterial = this.materials.solid.clone();
    this.roofMaterial.onBeforeCompile = this.materials.solid.onBeforeCompile;
    withSurface(this.roofMaterial, { ready: true });
    this.roofMaterial.side = THREE.DoubleSide;
    this.roofs = new Map();

    this.ghost = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ transparent: true, opacity: .4, depthWrite: false }));
    this.ghost.visible = false;
    scene.add(this.ghost);
    domElement.addEventListener("pointermove", e => {
      if (this.enabled && e.pointerType === "mouse" && !e.buttons) this.preview(e.clientX, e.clientY);
    });
    domElement.addEventListener("pointerleave", () => { if (!this.pending) this.ghost.visible = false; });
  }

  setEnabled(value) { this.enabled = value; this.clearGhost(); }
  setPiece(piece) { this.piece = piece; this.clearGhost(); }
  clearGhost() { this.ghost.visible = false; this.pending = null; }

  // ---------- Mira ----------
  /** Segue o raio da câmera até o chão ou uma peça. */
  trace(clientX, clientY) {
    const rect = this.domElement.getBoundingClientRect();
    this.raycaster.setFromCamera(new THREE.Vector2(
      (clientX - rect.left) / rect.width * 2 - 1, 1 - (clientY - rect.top) / rect.height * 2), this.camera);
    const { origin, direction } = this.raycaster.ray, p = new THREE.Vector3();
    // Dentro de casa, ignora paredes e móveis transparentes entre a câmera e o jogador.
    const slope = direction.dot(this.camera.getWorldDirection(new THREE.Vector3()));
    const clear = this.indoor ? (this.world.focusDepth.value - .55) / slope : 0;
    const solid = this.entries.flatMap(e => e.colliders).filter(c => c.bottom < this.view.hideAbove.value);
    for (let t = 1; t < 48; t += .1) {
      p.copy(origin).addScaledVector(direction, t);
      const hit = solid.find(c => (t > clear || c.item.type === "floor") && this.world.inside(c, p, .02));
      if (hit) return { p, item: hit.item, direction };
      if (p.y <= this.world.groundAt(p.x, p.z)) return { p, item: null, direction };
    }
    return null;
  }

  at(types, x, z) { return this.placed.filter(i => types.includes(i.type) && near(i.x, x) && near(i.z, z)); }
  edgesOf(x, z) { return this.placed.filter(i => PIECES[i.type].edge && Math.abs(i.x - x) + Math.abs(i.z - z) < 1.1); }

  /** Todos os pisos ligados a este, no mesmo andar. */
  floorGroup(start) {
    const group = [start], floors = this.placed.filter(i => i.type === "floor" && near(i.y, start.y));
    for (let n = 0; n < group.length; n++) for (const i of floors) {
      if (!group.includes(i) && Math.abs(i.x - group[n].x) + Math.abs(i.z - group[n].z) < 2.2) group.push(i);
    }
    return group;
  }
  /** Cobre a casa inteira de uma vez, com telhado ou com o piso do andar de cima. */
  cover(start, type) {
    let group = this.floorGroup(start), y = start.y + WALL_H;
    const above = g => this.placed.find(i => i.type === "floor" && near(i.y, y) && g.some(c => near(c.x, i.x) && near(c.z, i.z)));
    if (type === "roof") for (let up = above(group); up; up = above(group)) { group = this.floorGroup(up); y = up.y + WALL_H; }
    const walls = this.placed.some(i => PIECES[i.type].edge && near(i.y + WALL_H, y) && group.some(c => Math.abs(i.x - c.x) + Math.abs(i.z - c.z) < 1.1));
    // No telhado, o vão da escada também é coberto.
    const cells = group.map(({ x, z }) => ({ x, z }));
    if (type === "roof") for (const s of this.placed) if (s.type === "stairs" && near(s.y + STAIR_H, y - WALL_H + .2) && cells.some(c => Math.abs(c.x - s.x) + Math.abs(c.z - s.z) < 2.2)) cells.push({ x: s.x, z: s.z });
    const free = cells.filter(c => !this.placed.some(i => near(i.x, c.x) && near(i.z, c.z) && (["roof", "floor"].includes(i.type) && near(i.y, y) || type === "floor" && i.type === "stairs" && near(i.y, y - WALL_H + .2))));
    const xs = cells.map(c => c.x), zs = cells.map(c => c.z);
    const spot = { x: start.x, z: start.z, y, tall: .5, cover: true, cost: free.length, house: free.map(c => ({ type, ...c, y, r: 0 })),
      box: { minX: Math.min(...xs) - 1, maxX: Math.max(...xs) + 1, minZ: Math.min(...zs) - 1, maxZ: Math.max(...zs) + 1 } };
    if (!walls) spot.error = "Levante as paredes primeiro";
    else if (!free.length) spot.error = type === "roof" ? "Esta casa já tem telhado" : "O andar de cima já tem piso";
    return spot;
  }

  groundLevel(x, z, half = 1) {
    let low = Infinity, high = -Infinity;
    for (let i = -half; i <= half; i++) for (let j = -half; j <= half; j++) {
      const h = this.world.groundAt(x + i, z + j);
      low = Math.min(low, h); high = Math.max(high, h);
    }
    return high - low < 1 ? high : null;
  }

  /** Onde a peça escolhida encaixa. Devolve { error } quando não dá. */
  findSpot(clientX, clientY) {
    const hit = this.trace(clientX, clientY);
    if (!hit) return null;
    const { p, item, direction } = hit, type = this.piece;
    if (type === "remove") return item ? { remove: item } : { error: "Toque em uma peça construída" };
    let x = Math.round(p.x / 2) * 2, z = Math.round(p.z / 2) * 2;
    // Para que lado o jogador está olhando (0: +Z, 1: +X, 2: -Z, 3: -X)
    const facing = Math.abs(direction.x) > Math.abs(direction.z) ? (direction.x > 0 ? 1 : 3) : direction.z > 0 ? 0 : 2;

    if (HOUSES[type]) {
      const turn = (facing + 2) % 4; // a porta fica virada para o jogador
      const parts = HOUSES[type].parts.map(part => {
        let { x: px, z: pz } = part;
        for (let i = 0; i < turn; i++) [px, pz] = [pz, -px];
        return { ...part, x: x + px, z: z + pz, r: (part.r + turn) % (PIECES[part.type].edge ? 2 : 4) };
      });
      const floors = parts.filter(i => i.type === "floor"), xs = floors.map(i => i.x), zs = floors.map(i => i.z);
      const box = { minX: Math.min(...xs) - 1, maxX: Math.max(...xs) + 1, minZ: Math.min(...zs) - 1, maxZ: Math.max(...zs) + 1 };
      const levels = [];
      for (let gx = box.minX; gx <= box.maxX; gx++) for (let gz = box.minZ; gz <= box.maxZ; gz++) levels.push(this.world.groundAt(gx, gz));
      const y = Math.max(...levels), tall = Math.max(...parts.map(i => i.y)) + .6;
      const spot = { house: parts.map(i => ({ ...i, y: i.y + y })), box, y, tall, x, z };
      if (y - Math.min(...levels) > 1) spot.error = "Terreno muito inclinado para a casa";
      return spot;
    }

    const spec = PIECES[type];
    if (spec.edge) {
      if (item && PIECES[item.type].edge && item.type !== type) return { x: item.x, z: item.z, y: item.y, r: item.r, replace: item };
      const dx = p.x - x, dz = p.z - z, r = Math.abs(dx) > Math.abs(dz) ? 1 : 0;
      if (item && PIECES[item.type].edge) { x = item.x; z = item.z; }
      else if (r) x += dx > 0 ? 1 : -1;
      else z += dz > 0 ? 1 : -1;
      const side = item && PIECES[item.type].edge ? item.r : r;
      const below = this.placed.filter(i => PIECES[i.type].edge && near(i.x, x) && near(i.z, z) && i.y <= p.y + .3);
      const floors = this.placed.filter(i => i.type === "floor" && Math.abs(i.x - x) + Math.abs(i.z - z) < 1.1).sort((a, b) => Math.abs(a.y - p.y) - Math.abs(b.y - p.y));
      const y = below.length ? Math.max(...below.map(i => i.y)) + WALL_H : floors.length ? floors[0].y : this.world.groundAt(x, z);
      return { x, z, y, r: side };
    }
    if (type === "floor") {
      const here = this.at(["floor"], x, z), beside = this.placed.filter(i => i.type === "floor" && NEIGHBORS.some(([a, b]) => near(i.x, x + a) && near(i.z, z + b)));
      const ground = this.groundLevel(x, z);
      if (!here.length) {
        const same = beside.find(i => ground !== null && i.y >= ground - .1 && i.y - ground < 1);
        if (same) return { x, z, y: same.y, r: 0 };
        return ground === null ? { error: "Terreno muito inclinado" } : { x, z, y: ground, r: 0 };
      }
      return this.cover(here.sort((a, b) => Math.abs(a.y - p.y) - Math.abs(b.y - p.y))[0], "floor");
    }
    if (type === "roof") {
      const reach = i => Math.max(Math.abs(i.x - p.x), Math.abs(i.z - p.z));
      const base = this.placed.filter(i => i.type === "floor" && reach(i) < 1.5).sort((a, b) => reach(a) - reach(b) || a.y - b.y)[0];
      if (base) return this.cover(base, "roof");
      const tops = this.edgesOf(x, z).map(i => i.y + WALL_H);
      for (const i of this.placed) if (i.type === "roof" && NEIGHBORS.some(([a, b]) => near(i.x, x + a) && near(i.z, z + b))) tops.push(i.y);
      return tops.length ? { x, z, y: Math.max(...tops), r: 0 } : { x, z, y: p.y, error: "O telhado precisa de paredes embaixo" };
    }
    // Demais peças: em cima do que já existe no quadrado.
    const stack = this.placed.filter(i => near(i.x, x) && near(i.z, z) && i.type !== "roof" && i.y <= p.y + .1).map(i => i.y + PIECES[i.type].size[1]);
    const y = stack.length ? Math.max(...stack) : this.world.groundAt(x, z);
    const above = type === "stairs" && this.placed.find(i => i.type === "floor" && near(i.x, x) && near(i.z, z) && near(i.y, y + STAIR_H - .2));
    return { x, z, r: facing, y, open: above || null }; // open: abre o vão da escada no piso de cima
  }

  /** Motivo para não construir ali, ou null se estiver livre. */
  problem(spot) {
    if (spot.error) return spot.error;
    if (spot.remove || spot.replace || spot.cover) return null;
    if (this.world.roomAt({ x: spot.x, z: spot.z })) return "Esta casa já tem dono";
    if (inHospitalLot(spot.x, spot.z)) return "Aqui é o terreno do hospital";
    const solid = c => !c.placed, p = new THREE.Vector3();
    const blocked = (x, z, reach, y, filter) => {
      this.world.resolve(p.set(x, 0, z), reach, y, false, filter);
      return Math.hypot(p.x - x, p.z - z) > .01;
    };
    if (spot.house) {
      for (const i of spot.house) if (i.type === "floor" && near(i.y, spot.y)) {
        if (this.world.shoreDistance(i.x, i.z) < 5) return "Muito perto da água";
        if (blocked(i.x, i.z, .95, spot.y, () => true)) return "Precisa de espaço livre. Tire árvores e pedras";
        if (this.placed.some(o => Math.abs(o.x - i.x) < 1.5 && Math.abs(o.z - i.z) < 1.5)) return "Já tem algo construído aqui";
      }
      return null;
    }
    if (this.world.shoreDistance(spot.x, spot.z) < 4) return "Muito perto da água";
    if (spot.y > 26) return "Alto demais!";
    const spec = PIECES[this.piece];
    const reach = spec.edge ? .2 : { floor: .85, roof: .85, tree: .4, campfire: .6 }[this.piece] ?? Math.max(spec.size[0], spec.size[2]) / 2 - .1;
    if (blocked(spot.x, spot.z, reach, spot.y + .4, solid)) return "Tem alguma coisa no caminho";
    if (this.placed.some(i => (i.type === this.piece || spec.edge && PIECES[i.type].edge) && near(i.x, spot.x) && near(i.z, spot.z) && near(i.y, spot.y))) return "Já existe uma peça aqui";
    const a = this.avatar?.position;
    if (a && !spec.edge && !["floor", "roof"].includes(this.piece) && Math.abs(a.x - spot.x) < 1.2 && Math.abs(a.z - spot.z) < 1.2
      && a.y < spot.y + spec.size[1] && a.y + 1.8 > spot.y) return "Saia um pouquinho do lugar";
    return null;
  }

  preview(clientX, clientY) {
    const spot = this.findSpot(clientX, clientY), g = this.ghost;
    g.visible = !!spot && (spot.x !== undefined || !!spot.remove);
    if (!g.visible) return spot;
    const target = spot.remove ?? spot;
    if (spot.house) {
      const { box, y, tall } = spot;
      g.scale.set(box.maxX - box.minX, tall, box.maxZ - box.minZ);
      g.rotation.y = 0;
      g.position.set((box.minX + box.maxX) / 2, y + tall / 2, (box.minZ + box.maxZ) / 2);
    } else {
      const [w, h, d] = PIECES[spot.remove?.type ?? this.piece].size;
      g.scale.set(w + .04, h + .04, d + .06);
      g.rotation.y = target.r * Math.PI / 2;
      g.position.set(target.x, target.y + h / 2, target.z);
    }
    const good = !spot.remove && !this.problem(spot) && this.canAfford(spot.cost ?? CATALOG[this.piece].cost);
    g.material.color.set(good ? "#62e4bd" : "#ff5a4d");
    return spot;
  }

  /** Toque do jogador. Devolve a mensagem para mostrar. */
  tap(clientX, clientY, touch) {
    let spot = this.findSpot(clientX, clientY);
    // No celular, a casa pronta mostra a posição antes; o segundo toque confirma.
    if (touch && this.pending && spot) {
      const b = this.pending.box;
      if (spot.x > b.minX - 1.1 && spot.x < b.maxX + 1.1 && spot.z > b.minZ - 1.1 && spot.z < b.maxZ + 1.1) spot = this.pending;
    }
    if (!spot) return "Mire no chão, mais perto";
    if (spot.remove) {
      const { type, paid = 0 } = spot.remove;
      this.removeAt(this.placed.indexOf(spot.remove));
      this.refresh();
      this.clearGhost();
      this.onPlace?.(paid, "remove");
      return `${PIECES[type].name}: removido. +${paid} 🪵`;
    }
    const issue = this.problem(spot);
    const { name, icon } = CATALOG[this.piece], cost = spot.cost ?? CATALOG[this.piece].cost;
    if (issue) { if (touch) this.clearGhost(); return issue; }
    if (!this.canAfford(cost)) return `Falta madeira: precisa de ${cost}. Corte árvores! 🪓`;
    if (touch && HOUSES[this.piece] && spot !== this.pending) {
      this.preview(clientX, clientY);
      this.pending = spot;
      return `Toque de novo para construir (−${cost} 🪵)`;
    }
    let refund = 0;
    for (const old of [spot.replace, spot.open]) if (old) {
      refund += old.paid ?? 0;
      this.removeAt(this.placed.indexOf(old));
    }
    const group = Date.now();
    if (spot.house) for (const part of spot.house) this.spawn({ ...part, c: this.color, g: group, paid: PIECES[part.type].cost });
    else this.spawn({ type: this.piece, x: spot.x, y: spot.y, z: spot.z, r: spot.r, c: this.color, g: group, paid: cost });
    this.refresh();
    this.clearGhost();
    this.onPlace?.(refund - cost, this.piece);
    return `${icon} ${name}: −${cost} 🪵`;
  }

  // ---------- Peças no mundo ----------
  collidersFor(item) {
    const { type, x, y, z, r } = item, [w, h, d] = PIECES[type].size, base = { placed: true, item };
    const box = (cx, cz, bw, bd, bottom, top, extra) => { // em coordenadas da peça, giradas
      const a = r * Math.PI / 2, c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a));
      const px = x + c * cx + s * cz, pz = z - s * cx + c * cz, hw = (c ? bw : bd) / 2, hd = (c ? bd : bw) / 2;
      return { ...base, minX: px - hw, maxX: px + hw, minZ: pz - hd, maxZ: pz + hd, bottom: y + bottom, top: y + top, ...extra };
    };
    if (type === "tree") return [{ ...base, x, z, r: .3, bottom: y, top: y + h }];
    if (type === "campfire" || type === "lamp") return [{ ...base, x, z, r: type === "lamp" ? .2 : .6, bottom: y, top: y + h }];
    if (type === "door") return [box(-.79, 0, .42, d, 0, h), box(.79, 0, .42, d, 0, h), box(0, 0, 1.2, d, 2.15, h), box(0, 0, 1.2, .1, 0, 2.15, { door: true })];
    if (type === "roof") return [box(0, 0, w, 2, 0, .3, { heightAt: (px, pz) => y + this.roofHeight(item, px, pz) })];
    if (type === "stairs") {
      const a = r * Math.PI / 2, sx = Math.round(Math.sin(a)), sz = Math.round(Math.cos(a));
      return [box(0, 0, w, d, 0, h, { heightAt: (px, pz) => {
        const along = (px - x) * sx + (pz - z) * sz + 1;
        return y + STAIR_H * Math.min(1, Math.max(.02, along / 1.6));
      } })];
    }
    return [box(0, 0, w, d, type === "floor" ? -1 : 0, h)];
  }

  isUpper(item) { return item.y > this.world.groundAt(item.x, item.z) + 1.5; }
  spawn(item) {
    const entry = { item, colliders: this.collidersFor(item) };
    const place = mesh => { mesh.position.set(item.x, item.y, item.z); mesh.rotation.y = item.r * Math.PI / 2; this.scene.add(mesh); return mesh; };
    if (item.type === "floor" && this.isUpper(item)) entry.colliders[0].bottom = item.y;
    if (item.type === "tree") {
      entry.mesh = place(this.templates.tree.clone());
      entry.tree = { x: item.x, y: item.y, z: item.z, collider: entry.colliders[0], planted: true, paid: item.paid ?? 0, mesh: entry.mesh };
    }
    if (item.type === "door") {
      entry.mesh = place(new THREE.Group());
      entry.leaf = this.templates.leaf.clone();
      entry.leaf.position.x = -.515;
      entry.mesh.add(entry.leaf);
    }
    this.world.colliders.push(...entry.colliders);
    this.placed.push(item);
    this.entries.push(entry);
  }
  removeAt(index) {
    const [entry] = this.entries.splice(index, 1);
    const [item] = this.placed.splice(index, 1);
    if (entry.mesh) this.scene.remove(entry.mesh);
    for (const c of entry.colliders) this.world.colliders.splice(this.world.colliders.indexOf(c), 1);
    return item;
  }

  /** Redesenha: peças iguais viram uma única malha com várias cópias. */
  refresh() {
    const matrix = new THREE.Matrix4(), color = new THREE.Color();
    for (const type of [...Object.keys(PIECES), "slab"]) {
      if (type === "tree" || type === "roof") continue;
      const items = this.placed.filter(i => type === "slab" ? i.type === "floor" && this.isUpper(i) : i.type === type && (type !== "floor" || !this.isUpper(i)));
      for (const mesh of this.instances[type] ?? []) { this.scene.remove(mesh); mesh.dispose(); }
      this.instances[type] = items.length ? this.templates[type].children.map(source => {
        const mesh = new THREE.InstancedMesh(source.geometry, source.material, items.length);
        items.forEach((item, n) => {
          matrix.makeRotationY(item.r * Math.PI / 2).setPosition(item.x, item.y, item.z);
          mesh.setMatrixAt(n, matrix);
          if (PIECES[type]?.paint && source.castShadow) mesh.setColorAt(n, color.set(PALETTE[item.c ?? 0]));
        });
        mesh.castShadow = source.castShadow;
        mesh.receiveShadow = source.receiveShadow;
        mesh.frustumCulled = false;
        this.scene.add(mesh);
        return mesh;
      }) : [];
    }
    this.refreshRoofs();
  }

  // O telhado se molda sozinho: quanto mais longe da borda, mais alto.
  refreshRoofs() {
    this.roofs.clear();
    const items = this.placed.filter(i => i.type === "roof"), level = i => i.y.toFixed(1);
    for (const i of items) {
      if (!this.roofs.has(level(i))) this.roofs.set(level(i), new Set());
      for (const a of [-1, 0]) for (const b of [-1, 0]) this.roofs.get(level(i)).add(`${i.x + a},${i.z + b}`);
    }
    const positions = [], colors = [], color = new THREE.Color();
    for (const i of items) {
      const cells = this.roofs.get(level(i));
      color.set(ROOF_COLORS[i.c ?? 0]);
      const vertex = (vx, vz) => {
        const rise = this.roofRise(cells, vx, vz);
        if (rise) return [vx, i.y + rise * ROOF_STEP + .02, vz];
        // Beiral: a borda avança para fora e desce um pouco.
        const has = (a, b) => cells.has(`${vx + a},${vz + b}`) ? 1 : 0;
        const ex = Math.sign(has(-1, -1) + has(-1, 0) - has(0, -1) - has(0, 0)), ez = Math.sign(has(-1, -1) + has(0, -1) - has(-1, 0) - has(0, 0));
        return [vx + ex * .38, i.y - .21, vz + ez * .38];
      };
      for (const a of [-1, 0]) for (const b of [-1, 0]) {
        const x = i.x + a, z = i.z + b;
        const p = [vertex(x, z), vertex(x, z + 1), vertex(x + 1, z + 1), vertex(x + 1, z)];
        const order = Math.abs(p[0][1] - p[2][1]) >= Math.abs(p[1][1] - p[3][1]) ? [0, 1, 2, 0, 2, 3] : [1, 2, 3, 1, 3, 0];
        for (const n of order) { positions.push(...p[n]); colors.push(color.r, color.g, color.b); }
      }
    }
    if (this.roofMesh) { this.scene.remove(this.roofMesh); this.roofMesh.geometry.dispose(); this.roofMesh = null; }
    if (!positions.length) return;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geometry.setAttribute("surface", new THREE.BufferAttribute(new Float32Array(positions.length / 3).fill(SURFACE.tiles), 1));
    geometry.computeVertexNormals();
    this.roofMesh = new THREE.Mesh(geometry, this.roofMaterial);
    this.roofMesh.castShadow = this.roofMesh.receiveShadow = true;
    this.scene.add(this.roofMesh);
  }
  roofRise(cells, vx, vz) {
    for (let k = 1; k < 12; k++) for (let a = -k; a < k; a++) for (let b = -k; b < k; b++) if (!cells.has(`${vx + a},${vz + b}`)) return k - 1;
    return 12;
  }
  roofHeight(item, x, z) {
    const cells = this.roofs.get(item.y.toFixed(1));
    if (!cells) return .3;
    const fx = Math.floor(x), fz = Math.floor(z), u = x - fx, v = z - fz, h = (a, b) => this.roofRise(cells, fx + a, fz + b) * ROOF_STEP;
    return .05 + (h(0, 0) * (1 - u) + h(1, 0) * u) * (1 - v) + (h(0, 1) * (1 - u) + h(1, 1) * u) * v;
  }

  /** Desfaz a última construção (a casa pronta sai inteira) e devolve a madeira. */
  undo() {
    if (!this.placed.length) return false;
    const group = this.placed.at(-1).g;
    let refund = 0;
    do refund += this.removeAt(this.placed.length - 1).paid ?? 0;
    while (group && this.placed.at(-1)?.g === group);
    this.refresh();
    this.clearGhost();
    this.onPlace?.(refund, "undo");
    return true;
  }

  /** Árvores plantadas pelo jogador que podem ser cortadas (sem nada apoiado em cima). */
  plantedTrees() {
    return this.entries.filter(({ tree }) => tree && !this.placed.some(o => o.x === tree.x && o.z === tree.z && o.y > tree.y)).map(entry => entry.tree);
  }
  removePlanted(tree) {
    const index = this.entries.findIndex(entry => entry.tree === tree);
    if (index >= 0) this.removeAt(index);
  }

  restore(items = []) {
    for (const item of items) {
      if (!PIECES[item.type]) continue;
      // Salvamentos da v0.1 não tinham altura nem rotação.
      this.spawn({ ...item, r: item.r ?? 0, y: item.y ?? this.world.groundAt(item.x, item.z) });
    }
    this.refresh();
  }

  /** Há um teto construído sobre o jogador? */
  get sheltered() {
    const p = this.avatar.position;
    return !!this.world.roomAt(p) || this.placed.some(i => (i.type === "roof" || i.type === "floor") && i.y > p.y + 1.2 && Math.abs(i.x - p.x) < 1.05 && Math.abs(i.z - p.z) < 1.05);
  }

  /** Tem porta e telhado suficientes para ser uma casa? */
  houseProgress() {
    const count = type => this.placed.filter(i => i.type === type).length;
    return Math.min(1, count("door")) + Math.min(4, count("roof"));
  }

  update(dt, driving) {
    const p = this.avatar.position;
    const here = i => Math.abs(i.x - p.x) < 1.05 && Math.abs(i.z - p.z) < 1.05;
    // Dentro: há teto em cima, ou piso embaixo com paredes por perto (casa em obra).
    this.room = driving ? null : this.world.roomAt(p);
    this.indoor = !driving && (!!this.room || this.placed.some(i => (i.type === "roof" || i.type === "floor") && i.y > p.y + 1.2 && here(i))
      || this.placed.some(i => i.type === "floor" && here(i) && Math.abs(i.y + .2 - p.y) < .5) && this.placed.some(i => PIECES[i.type].edge && Math.abs(i.y - p.y) < 1 && Math.hypot(i.x - p.x, i.z - p.z) < 3));
    moveDoors(this.world, dt, p, driving);
    this.view.cone.value = THREE.MathUtils.damp(this.view.cone.value, this.indoor ? 12 : 1.6, 8, dt);
    this.view.hideAbove.value = this.indoor ? p.y + 2.27 : 1e5;
    for (const { item, leaf } of this.entries) if (leaf) {
      const open = Math.abs(p.y - item.y) < 1.5 && Math.hypot(p.x - item.x, p.z - item.z) < 1.9 && !driving;
      leaf.rotation.y = THREE.MathUtils.damp(leaf.rotation.y, open ? 1.75 : 0, 9, dt);
    }
  }
}
