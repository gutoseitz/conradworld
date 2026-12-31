// Grama em 3D em volta do jogador: balança com o vento e abre passagem para quem anda.
import * as THREE from "three";
import { ZONES } from "./world.js";

const CELL = 4, PER_FRAME = 5; // lado de cada canteiro, em metros; canteiros preenchidos por quadro
const LIGHT = new THREE.Color("#6cbf4f"), DARK = new THREE.Color("#4ea548"), DRY = new THREE.Color("#d9c95a");
const hash = (x, y, s) => { const h = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return h - Math.floor(h); };

/** Um tufo: folhas finas que se curvam para fora. bend guarda a altura (0 no chão, 1 na ponta). */
function tuft(blades) {
  const position = [], bend = [];
  for (let i = 0; i < blades; i++) {
    const a = i * 2.4, r = .05 + hash(i, 1, 1) * .13, h = .2 + hash(i, 2, 1) * .16, lean = .05 + hash(i, 3, 1) * .1, w = .017;
    const x = Math.cos(a) * r, z = Math.sin(a) * r, sx = -Math.sin(a + i) * w, sz = Math.cos(a + i) * w;
    const at = (side, k) => [x + Math.cos(a) * lean * k * k + sx * side * (1 - k * .5), h * k, z + Math.sin(a) * lean * k * k + sz * side * (1 - k * .5)];
    const tip = [x + Math.cos(a) * lean, h, z + Math.sin(a) * lean];
    for (const [p, k] of [[at(-1, 0), 0], [at(1, 0), 0], [at(1, .55), .55], [at(-1, 0), 0], [at(1, .55), .55], [at(-1, .55), .55], [at(-1, .55), .55], [at(1, .55), .55], [tip, 1]]) {
      position.push(...p);
      bend.push(k);
    }
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(bend.flatMap(() => [0, 1, 0]), 3)); // ilumina igual ao chão
  g.setAttribute("bend", new THREE.Float32BufferAttribute(bend, 1));
  return g;
}

export class Meadow {
  constructor(scene, world, building, graphics) {
    Object.assign(this, { scene, world, building, graphics });
    this.uniforms = { time: { value: 0 }, walker: { value: new THREE.Vector3() }, reach: { value: 20 } };
    this.material = new THREE.MeshStandardMaterial({ roughness: 1, side: THREE.DoubleSide });
    this.material.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, this.uniforms);
      shader.vertexShader = "attribute float bend; attribute vec4 spot; attribute vec4 look; uniform float time; uniform vec3 walker; uniform float reach; varying vec3 blade;\n" + shader.vertexShader.replace("#include <begin_vertex>", `
        float far = distance(spot.xz, walker.xz), size = spot.w * (1. - smoothstep(reach * .6, reach, far)) * smoothstep(.9, 2.2, distance(spot.xyz, cameraPosition));
        float c = cos(look.w), s = sin(look.w);
        vec3 transformed = vec3(position.x * c - position.z * s, position.y, position.x * s + position.z * c) * size;
        float k = bend * bend * size;
        transformed.xz += vec2(sin(time * 1.7 + spot.x * .35 + spot.z * .2), cos(time * 1.3 + spot.z * .4)) * .055 * k + sin(time * 5. + spot.x * 3.) * .012 * k;
        vec2 away = spot.xz - walker.xz;
        float push = (1. - smoothstep(.15, .75, far)) * step(abs(walker.y - spot.y), 1.);
        transformed.xz += away / max(far, .05) * push * .22 * bend;
        transformed.y *= 1. - push * .6;
        transformed += spot.xyz;
        blade = look.rgb * mix(.62, 1.3, bend);`);
      shader.fragmentShader = "varying vec3 blade;\n" + shader.fragmentShader
        .replace("#include <color_fragment>", "diffuseColor.rgb = blade;")
        .replace("#include <normal_fragment_begin>", "#include <normal_fragment_begin>\n normal = normalize(vNormal);");
    };
    this.level = null;
    this.mesh = null;
  }

  /** Refaz tudo no tamanho do nível de gráficos. */
  rebuild() {
    this.level = this.graphics.level;
    if (this.mesh) { this.scene.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh = null; }
    const { grass } = this.level;
    if (!grass) return;
    const n = Math.ceil(grass.reach / CELL), offsets = [];
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) if (Math.hypot(i, j) * CELL < grass.reach + CELL * .5) offsets.push([i, j]);
    this.offsets = offsets.sort((a, b) => Math.hypot(...a) - Math.hypot(...b)); // os de perto primeiro
    this.uniforms.reach.value = grass.reach;
    const geometry = tuft(grass.blades), total = offsets.length * grass.tufts;
    this.spot = new THREE.InstancedBufferAttribute(new Float32Array(total * 4), 4);
    this.look = new THREE.InstancedBufferAttribute(new Float32Array(total * 4), 4);
    geometry.setAttribute("spot", this.spot);
    geometry.setAttribute("look", this.look);
    geometry.instanceCount = total;
    this.mesh = new THREE.Mesh(geometry, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
    this.scene.add(this.mesh);
    this.reset();
  }
  /** Esvazia os canteiros: serão preenchidos de novo aos poucos. */
  reset() {
    this.cells = new Map(); // "x,z" -> posição nas listas
    this.free = this.offsets.map((_, i) => i);
    this.spot.array.fill(0);
    this.spot.needsUpdate = true;
    this.center = null;
    this.placed = this.building.placed.length;
    this.queue = [];
  }

  update(dt, player) {
    if (this.level !== this.graphics.level) this.rebuild();
    if (!this.mesh) return;
    if (this.placed !== this.building.placed.length) this.reset();
    this.uniforms.time.value += dt;
    this.uniforms.walker.value.copy(player);
    const cx = Math.round(player.x / CELL), cz = Math.round(player.z / CELL);
    if (this.center !== `${cx},${cz}`) {
      this.center = `${cx},${cz}`;
      const wanted = this.offsets.map(([i, j]) => [cx + i, cz + j]), keep = new Set(wanted.map(String));
      for (const [key, slot] of this.cells) if (!keep.has(key)) { this.cells.delete(key); this.free.push(slot); }
      this.queue = wanted.filter(cell => !this.cells.has(String(cell)));
    }
    for (let i = 0; i < PER_FRAME && this.queue.length; i++) this.fill(this.queue.shift());
  }
  fill([cx, cz]) {
    const slot = this.free.pop(), { tufts } = this.level.grass, { world } = this, x0 = cx * CELL, z0 = cz * CELL, color = new THREE.Color();
    this.cells.set(`${cx},${cz}`, slot);
    // Só o que está perto deste canteiro precisa ser conferido.
    const solid = world.colliders.filter(c => !c.vehicle && !c.door && (c.r ? Math.abs(c.x - x0) < CELL + c.r && Math.abs(c.z - z0) < CELL + c.r : c.minX < x0 + CELL && c.maxX > x0 - CELL && c.minZ < z0 + CELL && c.maxZ > z0 - CELL));
    for (let i = 0; i < tufts; i++) {
      const at = (slot * tufts + i) * 4, x = x0 + (hash(cx, cz, i) - .5) * CELL, z = z0 + (hash(cz, cx, i + 500) - .5) * CELL, y = this.ground(x, z, solid);
      this.spot.array.set([x, y ?? 0, z, y === null ? 0 : .75 + hash(i, cx, cz) * .6], at);
      if (y === null) continue;
      // Mesma cor do chão naquele ponto (world.js), um pouco variada.
      const patch = .5 + .5 * Math.sin(x * .21 + Math.sin(z * .13) * 2) * Math.sin(z * .19 + 1), storm = Math.hypot(x - ZONES.storm.x, z - ZONES.storm.z) < ZONES.storm.r;
      color.copy(LIGHT).lerp(DARK, patch * .75);
      if (storm) color.lerp(DRY, .7);
      const tone = .62 + hash(cx + i, cz, 9) * .3;
      this.look.array.set([color.r * tone * 1.02, color.g * tone * .86, color.b * tone * .8, hash(i, cz, cx) * 6.28], at);
    }
    for (const attribute of [this.spot, this.look]) {
      attribute.addUpdateRange(slot * tufts * 4, tufts * 4);
      attribute.needsUpdate = true;
    }
  }
  /** Altura do chão se ali nasce grama; senão, null. */
  ground(x, z, solid) {
    const { world } = this;
    if (world.shoreDistance(x, z) < 10.6 || Math.hypot(x - ZONES.volcano.x, z - ZONES.volcano.z) < ZONES.volcano.r) return null;
    let y = world.terrain(x, z), green = true; // vale o piso mais alto: o parque fica sobre a calçada
    for (const f of world.floors) {
      const out = f[5] ? -.22 : .12; // as folhas não passam por cima da calçada
      if (x < f[0] - out || x > f[1] + out || z < f[2] - out || z > f[3] + out) continue;
      if (f[4] >= y) { y = f[4]; green = !!f[5]; }
    }
    if (!green) return null;
    if (world.bare.some(test => test(x, z))) return null;
    for (const c of solid) if (c.bottom < y + .4 && c.top > y + .05 && (c.r ? Math.hypot(x - c.x, z - c.z) < c.r * .8 : x > c.minX && x < c.maxX && z > c.minZ && z < c.maxZ)) return null;
    return y - .02;
  }
}
