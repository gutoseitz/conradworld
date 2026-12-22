// Kit de peças: junta centenas de formas coloridas em poucas malhas (leve no celular).
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

export const MATERIALS = {
  solid: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85 }),
  flat: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 }), // não projeta sombra
  glass: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .18, metalness: .1, emissive: "#ffb347", emissiveIntensity: 0 }),
  glow: new THREE.MeshBasicMaterial({ vertexColors: true })
};

export class Kit {
  constructor() {
    this.layers = {};
    this.vertices = {}; // quantos vértices cada camada já tem
    this.origin = new THREE.Matrix4();
  }

  /** Define a origem local das próximas peças. */
  at(x = 0, y = 0, z = 0, ry = 0) {
    this.origin.makeRotationY(ry).setPosition(x, y, z);
    return this;
  }

  add(geometry, color, x, y, z, { rx = 0, ry = 0, rz = 0, layer = "solid", faceted = false } = {}) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    for (const name of Object.keys(g.attributes)) {
      if (name !== "position" && name !== "normal") g.deleteAttribute(name);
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
    (this.layers[layer] ??= []).push(g);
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

  build() {
    const group = new THREE.Group();
    for (const [layer, list] of Object.entries(this.layers)) {
      const mesh = new THREE.Mesh(mergeGeometries(list), MATERIALS[layer]);
      mesh.castShadow = layer === "solid";
      mesh.receiveShadow = layer !== "glow";
      group.add(mesh);
    }
    this.layers = {};
    this.vertices = {};
    return group;
  }
}

export function addTree(kit, x, y, z, s = 1, green = "#4fa851", ry = 0) {
  kit.at(x, y, z, ry);
  kit.cylinder(.16 * s, .26 * s, 1.9 * s, 0, .9 * s, 0, "#7a5136", 7);
  kit.blob(1.25 * s, 0, 2.7 * s, 0, green);
  kit.blob(.95 * s, .65 * s, 2.25 * s, .3 * s, green);
  kit.blob(.85 * s, -.6 * s, 2.35 * s, -.35 * s, green);
  kit.blob(.8 * s, .05 * s, 3.55 * s, .05 * s, new THREE.Color(green).lerp(new THREE.Color("#d9f28a"), .22));
}
