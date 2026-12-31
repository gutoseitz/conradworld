// Kit de peças: junta centenas de formas coloridas em poucas malhas (leve no celular).
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

export const MATERIALS = {
  solid: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85 }),
  flat: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 }), // não projeta sombra
  glass: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .18, metalness: .1, emissive: "#ffb347", emissiveIntensity: 0 }),
  metal: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6 }), // o brilho é ligado em graphics.js
  paint: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7 }),
  leaf: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, side: THREE.DoubleSide }), // tufos de folhas; não projetam sombra
  glow: new THREE.MeshBasicMaterial({ vertexColors: true })
};

/** Textura de cada vértice; o desenho delas está em graphics.js. */
export const SURFACE = { none: 0, asphalt: 1, slabs: 2, plaster: 3, brick: 4, grass: 5, sand: 6, concrete: 7, fabric: 8, wood: 9, boards: 10, tiles: 11, leaf: 12, bark: 13, rock: 14, card: 15 };
/** No cenário (kit.auto), a cor já diz o material. Os personagens não usam: têm pele e cabelo nessas cores. */
const MATERIAL_OF = new Map(Object.entries({
  wood: "#a8703d #8a5a30 #b87a45 #c98d55 #c08a52 #b57f49 #9c5f33 #b2723f #a86f3b #d59a5b #6b4428 #c99a66 #8a5a3c #7a4e2d",
  bark: "#7a5136 #6b472f #a77b4f #94693f", rock: "#98a2aa #87929b #a9a69b #7d8891 #3f3836 #4d4442", concrete: "#8d979f #a3a9ad #b9bfc4 #d5dade", slabs: "#c9ced2", sand: "#d9c9a5",
  leaf: "#3f9c4c #57ad4e #338a52 #74b84a #4fa851 #5cb052 #4bab4c #3b9a4b", brick: "#a8604a"
}).flatMap(([name, colors]) => colors.split(" ").map(color => [color, SURFACE[name]])));
const SHADOWS = ["solid", "metal", "paint"];

export class Kit {
  constructor() {
    this.layers = {};
    this.vertices = {}; // quantos vértices cada camada já tem
    this.origin = new THREE.Matrix4();
    this.auto = false;
    this.leafy = false; // tem folhas recortadas (card)
    this.region = 0; // em metros: separa as peças em quadrados, para não desenhar o que está fora da tela
    this.layer = "solid"; // camada das peças que não dizem a sua
  }

  /** Define a origem local das próximas peças. */
  at(x = 0, y = 0, z = 0, ry = 0) {
    this.origin.makeRotationY(ry).setPosition(x, y, z);
    return this;
  }

  add(geometry, color, x, y, z, { rx = 0, ry = 0, rz = 0, layer = this.layer, faceted = false, surface = this.auto ? MATERIAL_OF.get(color) ?? 0 : 0 } = {}) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    for (const name of Object.keys(g.attributes)) {
      if (name !== "position" && name !== "normal" && !(layer === "leaf" && name === "leaf")) g.deleteAttribute(name);
    }
    g.clearGroups();
    if (faceted) g.computeVertexNormals();
    const local = new THREE.Matrix4()
      .makeRotationFromEuler(new THREE.Euler(rx, ry, rz, "YXZ"))
      .setPosition(x, y, z);
    g.applyMatrix4(local.premultiply(this.origin));
    const c = new THREE.Color(color);
    const count = g.attributes.position.count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) c.toArray(colors, i * 3);
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    g.setAttribute("surface", new THREE.BufferAttribute(new Float32Array(count).fill(surface), 1)); // textura, em graphics.js
    const [px, , pz] = g.attributes.position.array, key = this.region ? `${layer}@${Math.floor(px / this.region)},${Math.floor(pz / this.region)}` : layer;
    (this.layers[key] ??= []).push(g);
    this.vertices[layer] = (this.vertices[layer] ?? 0) + count;
    return this;
  }

  box(w, h, d, x, y, z, color, options) {
    return this.add(new THREE.BoxGeometry(w, h, d), color, x, y, z, options);
  }
  round(w, h, d, x, y, z, color, radius = .06, options) {
    const detail = Math.max(w, h, d) > .35 ? 2 : 1; // peças pequenas usam menos polígonos
    return this.add(new RoundedBoxGeometry(w, h, d, detail, radius), color, x, y, z, options);
  }
  cylinder(top, bottom, h, x, y, z, color, sides = 12, options) {
    return this.add(new THREE.CylinderGeometry(top, bottom, h, sides), color, x, y, z, options);
  }
  blob(r, x, y, z, color, options = {}) {
    return this.add(new THREE.IcosahedronGeometry(r, options.detail ?? 1), color, x, y, z, { faceted: true, ...options });
  }

  /** Tufo de folhas: um quadrado recortado pela textura e iluminado como a copa inteira. */
  card(size, x, y, z, normal, roll, color) {
    const side = new THREE.Vector3(Math.cos(roll), Math.sin(roll * 1.7) * .6, Math.sin(roll)).cross(normal).normalize(), up = normal.clone().cross(side).normalize().multiplyScalar(.8).addScaledVector(normal, .6); // uma ponta sai da copa
    const at = (u, v) => side.clone().multiplyScalar((u - .5) * size).addScaledVector(up, (v - .5) * size);
    const corners = [[0, 0], [1, 0], [1, 1], [0, 1]], positions = [], normals = [], leaf = [];
    for (const i of [0, 1, 2, 0, 2, 3]) {
      const [u, v] = corners[i];
      positions.push(...at(u, v).toArray());
      normals.push(...normal.toArray());
      leaf.push(u, v);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
    g.setAttribute("leaf", new THREE.Float32BufferAttribute(leaf, 2));
    return this.add(g, color, x, y, z, { layer: "leaf" });
  }
  /** Cobre uma bola de folhas: mais claras em cima, mais escuras embaixo. */
  foliage(r, x, y, z, color, count, size, seed) {
    const n = new THREE.Vector3(), tone = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const up = 1 - (i + .5) / count * 1.75, a = i * 2.39996 + seed, w = Math.sqrt(Math.max(0, 1 - up * up));
      n.set(Math.cos(a) * w, up, Math.sin(a) * w).normalize();
      tone.set(color).multiplyScalar(.82 + up * .24 + Math.sin(i * 7.3 + seed) * .1);
      this.card(size * (.8 + .4 * Math.abs(Math.sin(i * 3.1))), x + n.x * r, y + n.y * r, z + n.z * r, n, i * 1.9 + seed, tone);
    }
    return this;
  }

  build() {
    const group = new THREE.Group();
    for (const [key, list] of Object.entries(this.layers)) {
      const [layer] = key.split("@");
      const mesh = new THREE.Mesh(mergeGeometries(list), MATERIALS[layer]);
      mesh.castShadow = SHADOWS.includes(layer);
      mesh.receiveShadow = layer !== "glow";
      group.add(mesh);
    }
    this.layers = {};
    this.vertices = {};
    return group;
  }
}

export function addTree(kit, x, y, z, s = 1, green = "#4fa851", ry = 0) {
  const inner = new THREE.Color(green).multiplyScalar(kit.leafy ? .8 : 1), top = new THREE.Color(green).lerp(new THREE.Color("#d9f28a"), .22), leaf = { surface: SURFACE.leaf };
  kit.at(x, y, z, ry);
  kit.cylinder(.16 * s, .26 * s, 1.9 * s, 0, .9 * s, 0, "#7a5136", 7);
  for (const [r, bx, by, bz, color] of [[1.25, 0, 2.7, 0, green], [.95, .65, 2.25, .3, green], [.85, -.6, 2.35, -.35, green], [.8, .05, 3.55, .05, top]]) {
    kit.blob(r * s, bx * s, by * s, bz * s, color === green ? inner : top.clone().multiplyScalar(kit.leafy ? .85 : 1), leaf);
    if (kit.leafy) kit.foliage(r * s * .97, bx * s, by * s, bz * s, color, Math.round(30 * r), .78 * s, ry + r * 9);
  }
}
