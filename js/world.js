import * as THREE from "three";
import { Kit, MATERIALS, addTree } from "./kit.js";
import { SURFACE, surfaceShader, withSurface } from "./graphics.js";
import { buildHouse, buildHospital, inHospitalLot } from "./homes.js";

export const SEA = -.9;
const PI = Math.PI;
const FLOORS = { "#4d5662": SURFACE.asphalt, "#c9ced2": SURFACE.slabs, "#6cbf4f": SURFACE.grass }; // textura de cada piso, pela cor
const HILLS = [[52, -52, 20, 9], [-54, -50, 19, 7], [-52, 53, 21, 8], [53, 52, 18, 6], [-80, -60, 18, 10], [-60, 82, 16, 6], [62, 84, 16, 7], [30, -92, 15, 5],
  [-122, -82, 27, 15], [-70, 138, 20, 8], [140, 40, 17, 7], [60, -138, 18, 7], [-150, -14, 16, 6]];
export const LAKES = [{ x: -90, z: 24, r: 13 }, { x: 106, z: 86, r: 18 }];
export const PIER = 170; // onde o píer começa
/** Regiões especiais: cada uma atrai um tipo de monstrinho. */
export const ZONES = {
  volcano: { x: -122, z: -82, r: 34, name: "Vulcão dos Dragões" },
  lake: { x: 106, z: 86, r: 26, name: "Lago das Marés" },
  storm: { x: 112, z: -98, r: 22, name: "Campo dos Raios" },
  saucer: { x: -112, z: 92, r: 15, name: "Pouso do Bilu" },
  chapel: { x: 30, z: -146, r: 13, name: "Capela de São Miguel" }
};
/** Lotes livres para construir: centro de cada um. */
export const LOTS = [80, 94, 108, 122, 136, 150].flatMap(x => [[x, 16], [x, -16]]);
/** Desenho do cenário: a cor escolhe a textura. leafy: com folhas. */
const scenery = (leafy = false, region = 48) => Object.assign(new Kit(), { auto: true, leafy, region });
const smooth = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };

let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const pick = list => list[Math.floor(rnd() * list.length)];

export class World {
  constructor(scene) {
    this.colliders = [];
    this.focusDepth = { value: 0 };
    this.trees = [];    // árvores que podem ser cortadas
    this.floors = [];   // pisos planos: ruas, calçadas, píer
    this.kit = scenery();
    this.shrubs = scenery(true); // arbustos
    this.bare = [];     // caminhos onde não nasce grama
    this.groves = new Map(); // árvores e pedras, que podem ser cortadas, separadas por região
    this.time = 0;
    this.group = new THREE.Group();
    this.group.name = "Ilha Conrad";
    scene.add(this.group);

    this.createSky();
    this.createTerrain();
    this.createOcean();
    this.createStreets();
    this.createCity();
    this.createPark(-14, 14);
    this.rooms = [];  // interiores onde dá para entrar
    this.beds = [];
    this.doors = [];
    // Casas somem na frente da câmera e perdem o teto quando o jogador entra; as construídas usam os mesmos valores.
    this.houseView = { cone: { value: 1.6 }, hideAbove: { value: 1e5 } };
    this.houseMaterials = Object.fromEntries(Object.keys(MATERIALS).map(name => [name, this.createSeeThrough(MATERIALS[name], this.houseView)]));
    for (const name of ["solid", "flat", "leaf"]) withSurface(this.houseMaterials[name], { ready: true, leaves: name === "leaf" });
    const cityKit = this.kit;
    this.kit = scenery();
    this.createSuburb();
    buildHospital(this);
    this.group.add(this.throughWalls(this.kit.build()));
    this.kit = cityKit;
    this.createNature();
    this.createLandmarks();
    const shrubs = this.shrubs.build();
    this.group.add(this.kit.build(), shrubs);
    this.foliage = shrubs.children.filter(mesh => mesh.material === MATERIALS.leaf); // malhas de folhas: só as de perto são desenhadas
    // Uma malha por região: o que está fora da tela não é desenhado.
    const seeThrough = withSurface(this.createSeeThrough(), { ready: true });
    for (const grove of this.groves.values()) {
      for (const mesh of [...grove.build().children]) {
        const leaves = mesh.material === MATERIALS.leaf;
        mesh.material = leaves ? this.houseMaterials.leaf : seeThrough;
        if (leaves) this.foliage.push(mesh);
        grove[leaves ? "leaves" : "mesh"] = mesh;
        this.group.add(mesh);
      }
    }
    for (const mesh of this.foliage) mesh.geometry.computeBoundingSphere();
    for (const tree of this.trees) {
      const { mesh, leaves } = tree.grove;
      tree.parts = [{ mesh, start: tree.start, count: tree.count }];
      if (tree.leafCount) tree.parts.push({ mesh: leaves, start: tree.leafStart, count: tree.leafCount });
      delete tree.grove;
    }
  }
  /** Região (quadrado de 48 m) onde a próxima árvore ou pedra será desenhada. */
  enterGrove(x, z) {
    const key = `${Math.round(x / 48)},${Math.round(z / 48)}`;
    if (!this.groves.has(key)) this.groves.set(key, scenery(true, 0));
    this.flora = this.groves.get(key);
    this.leafStart = this.flora.vertices.leaf ?? 0;
  }

  skipRandom(n) { while (n--) rnd(); }
  throughWalls(group) {
    for (const mesh of group.children) mesh.material = this.houseMaterials[Object.keys(MATERIALS).find(name => MATERIALS[name] === mesh.material)];
    return group;
  }

  // ---------- Consulta do mundo ----------
  /** Interior onde o ponto está, se houver. */
  roomAt(p) {
    return this.rooms.find(r => p.x > r.minX && p.x < r.maxX && p.z > r.minZ && p.z < r.maxZ && (p.y === undefined || Math.abs(p.y - r.y) < 2.6));
  }
  shoreDistance(x, z) {
    return Math.min(this.coastRadius(Math.atan2(z, x)) - Math.hypot(x, z), this.lakeDistance(x, z));
  }
  coastRadius(a) { return 185 + 5 * Math.sin(3 * a + .5) + 4 * Math.sin(5 * a + 1.3); }
  nearestLake(x, z) {
    return LAKES.reduce((a, b) => Math.hypot(x - a.x, z - a.z) - a.r <= Math.hypot(x - b.x, z - b.z) - b.r ? a : b);
  }
  lakeDistance(x, z) { const l = this.nearestLake(x, z); return Math.hypot(x - l.x, z - l.z) - l.r; }
  terrain(x, z) {
    const d = this.shoreDistance(x, z);
    if (d < 0) return Math.max(-4, -1.1 + d * .35);
    let h = d < 10 ? -1.1 * Math.pow(1 - d / 10, 1.5) : 0;
    for (const [hx, hz, r, height] of HILLS) {
      h += height * smooth(1 - Math.hypot(x - hx, z - hz) / r) * smooth((d - 3) / 10);
    }
    const crater = Math.hypot(x - ZONES.volcano.x, z - ZONES.volcano.z);
    if (crater < 7) h -= 4 * smooth((7 - crater) / 4);
    return h;
  }
  groundAt(x, z) {
    let h = this.terrain(x, z);
    for (const f of this.floors) if (x >= f[0] && x <= f[1] && z >= f[2] && z <= f[3] && f[4] > h) h = f[4];
    return h;
  }
  /**
   * Obstáculos perto de um ponto. A ilha é dividida em quadrados de 8 m; cada um guarda o que está até 3 m dele.
   * A divisão é refeita quando algo é construído ou demolido. O jipe se move, então entra sempre.
   */
  near(x, z) {
    const { colliders } = this, last = colliders[colliders.length - 1];
    if (this.grid?.count !== colliders.length || this.grid.last !== last) {
      const cells = new Map(), moving = colliders.filter(c => c.vehicle);
      for (const c of colliders) {
        if (c.vehicle) continue;
        const [x1, x2, z1, z2] = c.r ? [c.x - c.r, c.x + c.r, c.z - c.r, c.z + c.r] : [c.minX, c.maxX, c.minZ, c.maxZ];
        for (let i = Math.floor((x1 - 3) / 8); i <= Math.floor((x2 + 3) / 8); i++) for (let j = Math.floor((z1 - 3) / 8); j <= Math.floor((z2 + 3) / 8); j++) {
          const key = i * 4096 + j;
          if (!cells.has(key)) cells.set(key, []);
          cells.get(key).push(c);
        }
      }
      for (const list of cells.values()) list.push(...moving);
      this.grid = { cells, moving, count: colliders.length, last };
    }
    return this.grid.cells.get(Math.floor(x / 8) * 4096 + Math.floor(z / 8)) ?? this.grid.moving;
  }
  /** Chão sob os pés, contando o topo de blocos e objetos. */
  floorAt(x, z, y) {
    let h = this.groundAt(x, z);
    for (const c of this.near(x, z)) {
      if (c.heightAt) { // escadas e telhados: altura varia conforme o ponto
        if (x < c.minX || x > c.maxX || z < c.minZ || z > c.maxZ) continue;
        const top = c.heightAt(x, z);
        if (top > h && top <= y + .9) h = top;
        continue;
      }
      if (c.top <= h || c.top > y + .35) continue;
      const over = c.r ? Math.hypot(x - c.x, z - c.z) < c.r
        : x > c.minX - .2 && x < c.maxX + .2 && z > c.minZ - .2 && z < c.maxZ + .2;
      if (over) h = c.top;
    }
    return h;
  }
  /** Empurra um círculo para fora de tudo que for sólido. */
  resolve(p, radius, y, ignoreVehicle = false, filter) {
    for (let pass = 0; pass < 2; pass++) for (const c of this.near(p.x, p.z)) {
      if (c.top <= y + .35 || c.bottom > y + 1.75 || (ignoreVehicle && c.vehicle) || (filter && !filter(c))) continue;
      if (c.r) {
        const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz) || .001, min = c.r + radius;
        if (d < min) { p.x = c.x + dx / d * min; p.z = c.z + dz / d * min; }
        continue;
      }
      const nx = Math.min(c.maxX, Math.max(c.minX, p.x)), nz = Math.min(c.maxZ, Math.max(c.minZ, p.z));
      if (c.heightAt && c.heightAt(nx, nz) <= y + .9) continue;
      const dx = p.x - nx, dz = p.z - nz, d = Math.hypot(dx, dz);
      if (d >= radius) continue;
      if (d > 1e-5) { p.x = nx + dx / d * radius; p.z = nz + dz / d * radius; continue; }
      const exits = [p.x - c.minX, c.maxX - p.x, p.z - c.minZ, c.maxZ - p.z];
      const side = exits.indexOf(Math.min(...exits));
      if (side === 0) p.x = c.minX - radius;
      else if (side === 1) p.x = c.maxX + radius;
      else if (side === 2) p.z = c.minZ - radius;
      else p.z = c.maxZ + radius;
    }
  }
  /** Ponto livre mais próximo, procurando em círculos cada vez maiores. */
  freeSpot(x, z) {
    const test = new THREE.Vector3(), room = this.roomAt({ x, z });
    for (let r = 0; r < 12; r += .5) for (let i = 0; i < 12; i++) {
      const px = x + Math.cos(i * PI / 6) * r, pz = z + Math.sin(i * PI / 6) * r, y = this.groundAt(px, pz);
      test.set(px, y, pz);
      this.resolve(test, .4, y);
      this.keepOnIsland(test);
      if (Math.hypot(test.x - px, test.z - pz) < .001 && this.roomAt(test) === room) return test; // não atravessa paredes
    }
    return test.set(0, this.groundAt(0, 8), 8);
  }
  keepOnIsland(p, margin = .5, allowPier = true) {
    if (this.shoreDistance(p.x, p.z) >= margin) return;
    if (allowPier && Math.abs(p.x) < 3.2 && p.z > 0) {
      p.x = THREE.MathUtils.clamp(p.x, -2.5, 2.5);
      p.z = Math.min(p.z, PIER + 29.5);
      return;
    }
    const lake = this.lakeDistance(p.x, p.z);
    if (lake < margin) { // empurra para a margem do lago
      const water = this.nearestLake(p.x, p.z), d = Math.max(.01, lake + water.r), out = (water.r + margin) / d;
      p.x = water.x + (p.x - water.x) * out;
      p.z = water.z + (p.z - water.z) * out;
      return;
    }
    const r = Math.hypot(p.x, p.z), k = (r + this.shoreDistance(p.x, p.z) - margin) / r;
    p.x *= k; p.z *= k;
  }
  inside(c, p, margin = .15) {
    if (p.y < c.bottom) return false;
    if (c.r) return p.y < c.top && Math.hypot(p.x - c.x, p.z - c.z) < c.r;
    return p.x > c.minX - margin && p.x < c.maxX + margin && p.z > c.minZ - margin && p.z < c.maxZ + margin
      && p.y < (c.heightAt ? c.heightAt(p.x, p.z) : c.top);
  }
  /** Só o cenário barra a câmera: construções ficam transparentes. */
  hits(p) { return this.near(p.x, p.z).some(c => !c.vehicle && !c.placed && !c.home && this.inside(c, p)); }
  /** Há uma parede construída entre dois pontos? */
  wallBetween(a, b, height = 1) {
    const p = new THREE.Vector3();
    for (let t = .1; t < 1; t += .1) {
      p.lerpVectors(a, b, t).y += height;
      if (this.near(p.x, p.z).some(c => (c.placed || c.home) && this.inside(c, p, .05))) return true;
    }
    return false;
  }
  /** Altura do teto logo acima de quem pula. */
  ceilingAt(x, z, y) {
    let h = Infinity;
    for (const c of this.near(x, z)) if ((c.placed || c.home) && !c.r && c.bottom > y + .6 && c.bottom < h && x > c.minX && x < c.maxX && z > c.minZ && z < c.maxZ) h = c.bottom;
    return h;
  }
  clearDistance(from, dir, max) {
    const p = new THREE.Vector3();
    for (let t = .4; t <= max; t += .2) {
      if (this.hits(p.copy(from).addScaledVector(dir, t))) { max = Math.max(.8, t - .35); break; }
    }
    return max;
  }

  // ---------- Ajudantes ----------
  solid(x, z, w, d, top, bottom = 0) {
    this.colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, top, bottom });
  }
  pole(x, z, r, top, bottom = 0) {
    const collider = { x, z, r, top, bottom };
    this.colliders.push(collider);
    return collider;
  }
  /** Guarda onde a árvore recém-desenhada está na malha, para poder cortá-la. */
  registerTree(x, y, z, start, collider, kind = "tree") {
    this.trees.push({ x, y, z, start, count: this.flora.vertices.solid - start, leafStart: this.leafStart, leafCount: (this.flora.vertices.leaf ?? 0) - this.leafStart, collider, kind, grove: this.flora });
  }
  floor(x1, x2, z1, z2, y, color) {
    this.floors.push([x1, x2, z1, z2, y, color === "#6cbf4f"]); // o último diz se tem grama
    this.kit.at().box(x2 - x1, .5, z2 - z1, (x1 + x2) / 2, y - .25, (z1 + z2) / 2, color, { layer: "flat", surface: FLOORS[color] ?? SURFACE.none });
  }
  /** Retângulo sem grama. */
  clear(x, z, w, d) { this.bare.push((px, pz) => Math.abs(px - x) < w / 2 && Math.abs(pz - z) < d / 2); }
  tree(x, z, s = 1, color = pick(["#3f9c4c", "#57ad4e", "#338a52", "#74b84a"])) {
    this.enterGrove(x, z);
    const y = this.groundAt(x, z);
    const start = this.flora.vertices.solid ?? 0;
    addTree(this.flora, x, y - .1, z, s, color, rnd() * 6);
    this.registerTree(x, y, z, start, this.pole(x, z, .3 * s, y + 3.5 * s, y - 1));
  }
  bush(x, z, s = 1) {
    const g = pick(["#3f9c4c", "#5cb052"]);
    const k = this.shrubs.at(x, this.groundAt(x, z), z, rnd() * 6);
    for (const [r, bx, by, bz] of [[.5, 0, .3, 0], [.38, .42, .22, .1], [.35, -.38, .2, .12]]) {
      k.blob(r * s, bx * s, by * s, bz, g).foliage(r * s * .96, bx * s, by * s, bz, g, Math.round(26 * r), .42 * s, x + r * 9);
    }
  }
  flower(x, z) {
    const y = this.groundAt(x, z), c = pick(["#ff6b81", "#ffd23f", "#ffffff", "#b57bff", "#ff9d3c"]);
    this.kit.at(x, y, z)
      .cylinder(.02, .02, .3, 0, .15, 0, "#3d8a3f", 4, { layer: "flat" })
      .blob(.1, 0, .34, 0, c, { detail: 0, layer: "flat" });
  }
  lamp(x, z, ry) {
    const y = this.groundAt(x, z);
    this.kit.at(x, y, z, ry)
      .cylinder(.13, .17, .3, 0, .15, 0, "#36424f", 8)
      .cylinder(.055, .075, 4.4, 0, 2.2, 0, "#36424f", 8)
      .box(.08, .08, 1.1, 0, 4.4, .5, "#36424f")
      .round(.3, .1, .55, 0, 4.37, .95, "#36424f", .04)
      .box(.22, .03, .42, 0, 4.31, .95, "#fff0b8", { layer: "glow" });
    this.pole(x, z, .14, y + 4.4);
  }
  bench(x, z, ry) {
    const y = this.groundAt(x, z);
    this.kit.at(x, y, z, ry);
    for (const i of [-1, 0, 1]) this.kit.box(1.7, .06, .14, 0, .46, i * .17, "#b87a45");
    for (const i of [0, 1]) this.kit.box(1.7, .14, .05, 0, .68 + i * .19, -.27, "#b87a45");
    for (const s of [-1, 1]) this.kit.box(.08, .46, .45, s * .65, .23, 0, "#36424f").box(.08, .5, .06, s * .65, .7, -.3, "#36424f");
    const turned = Math.abs(Math.sin(ry)) > .5;
    this.solid(x, z, turned ? .6 : 1.7, turned ? 1.7 : .6, y + .5);
  }
  /** Janela com moldura; face 0 = frente, 1 = direita, 2 = fundo, 3 = esquerda. */
  window(face, dist, u, y, w, h, frame = "#ffffff") {
    const a = face * PI / 2, s = Math.sin(a), c = Math.cos(a);
    const put = (fw, fh, fd, dy, out, color, layer) =>
      this.kit.box(fw, fh, fd, s * (dist + out) + c * u, y + dy, c * (dist + out) - s * u, color, { ry: a, layer });
    put(w + .2, h + .2, .08, 0, .02, frame, "flat");
    put(w, h, .06, 0, .05, "#7cc4e6", "glass");
    put(.05, h, .05, 0, .075, frame, "flat");
    put(w + .34, .1, .24, -h / 2 - .1, .08, frame, "flat");
  }
  sign(text, background, color, w, h, position, ry) {
    const canvas = document.createElement("canvas");
    canvas.width = 512; canvas.height = Math.round(512 * h / w);
    const g = canvas.getContext("2d");
    g.fillStyle = background; g.fillRect(0, 0, canvas.width, canvas.height);
    g.fillStyle = color; g.textAlign = "center"; g.textBaseline = "middle";
    let size = canvas.height * .66;
    g.font = `900 ${size}px system-ui, sans-serif`;
    size *= Math.min(1, 460 / g.measureText(text).width);
    g.font = `900 ${size}px system-ui, sans-serif`;
    g.fillText(text, 256, canvas.height * .53);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, roughness: .8 }));
    mesh.position.copy(position);
    mesh.rotation.y = ry;
    this.group.add(mesh);
    return mesh;
  }

  // ---------- Céu, terreno e mar ----------
  createSky() {
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(450, 32, 20), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { night: { value: 0 }, sun: { value: new THREE.Vector3(-.5, .72, .42).normalize() } },
      vertexShader: "varying vec3 v; void main(){ v = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
      fragmentShader: `varying vec3 v; uniform vec3 sun; uniform float night;
        float hash(vec3 p){ return fract(sin(dot(p, vec3(12.99, 78.23, 37.72))) * 43758.55); }
        void main(){
          vec3 d = normalize(v);
          vec3 c = mix(vec3(.80,.92,.97), vec3(.22,.56,.90), pow(clamp(d.y, 0., 1.), .55));
          float s = max(dot(d, sun), 0.);
          c += vec3(1.,.9,.65) * (pow(s, 12.) * .16 + smoothstep(.9975, .9985, s));
          vec3 n = mix(vec3(.08,.12,.25), vec3(.02,.03,.11), pow(clamp(d.y, 0., 1.), .5));
          vec3 cell = floor(d * 90.);
          float star = step(.9965, hash(cell)) * smoothstep(.42, .1, length(fract(d * 90.) - .5));
          n += star * smoothstep(.02, .25, d.y) + vec3(.95,.95,.85) * smoothstep(.9965, .9975, s);
          c = mix(c, n, night);
          gl_FragColor = vec4(c, 1.);
        }`
    }));
    this.group.add(this.sky);

    const kit = new Kit();
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * PI * 2 + rnd() * .3, r = 130 + rnd() * 190, s = 6 + rnd() * 6;
      kit.at(Math.cos(a) * r, 52 + rnd() * 35, Math.sin(a) * r, rnd() * 6);
      for (let j = -2; j <= 2; j++) {
        kit.blob(s * (1 - Math.abs(j) * .24), j * s * .85, rnd() * 1.5, (rnd() - .5) * s * .6, "#ffffff", { layer: "flat" });
      }
    }
    this.clouds = kit.build();
    this.clouds.children[0].material = new THREE.MeshLambertMaterial({ color: "#ffffff", emissive: "#dfeefa", emissiveIntensity: .7, fog: false });
    this.clouds.children[0].receiveShadow = false;
    this.group.add(this.clouds);
  }

  createTerrain() {
    const geometry = new THREE.PlaneGeometry(430, 430, 250, 250).rotateX(-PI / 2);
    const pos = geometry.attributes.position, colors = [], sandy = [];
    const grass = new THREE.Color("#6cbf4f"), dark = new THREE.Color("#4ea548");
    const ash = new THREE.Color("#5b5250"), dry = new THREE.Color("#d9c95a");
    const { volcano, storm } = ZONES;
    const sand = new THREE.Color("#f3dfa2"), wet = new THREE.Color("#cfae72"), c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i), d = this.shoreDistance(x, z);
      pos.setY(i, this.terrain(x, z));
      const patch = .5 + .5 * Math.sin(x * .21 + Math.sin(z * .13) * 2) * Math.sin(z * .19 + 1);
      c.copy(grass).lerp(dark, patch * .75);
      c.lerp(ash, smooth((volcano.r - Math.hypot(x - volcano.x, z - volcano.z)) / 9));
      c.lerp(dry, smooth((storm.r - Math.hypot(x - storm.x, z - storm.z)) / 7) * .8);
      c.lerp(sand, 1 - smooth((d - 8) / 2.5));
      c.lerp(wet, 1 - smooth((d + .5) / 3));
      colors.push(c.r, c.g, c.b);
      sandy.push(Math.max(1 - smooth((d - 8) / 2.5), smooth((volcano.r - Math.hypot(x - volcano.x, z - volcano.z)) / 9)));
    }
    geometry.setAttribute("surface", new THREE.Float32BufferAttribute(sandy, 1));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geometry.computeVertexNormals();
    const material = withSurface(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), { terrain: true });
    // Pedaços do terreno: dividem os mesmos vértices, e só os que estão na tela são desenhados.
    const SIDE = 250, STEP = 25, index = geometry.index.array;
    for (let a = 0; a < SIDE; a += STEP) for (let b = 0; b < SIDE; b += STEP) {
      const part = new THREE.BufferGeometry(), list = [], box = new THREE.Box3(), p = new THREE.Vector3();
      for (let row = a; row < a + STEP; row++) {
        const from = (row * SIDE + b) * 6;
        for (let i = from; i < from + STEP * 6; i++) { list.push(index[i]); box.expandByPoint(p.fromBufferAttribute(pos, index[i])); }
      }
      if (box.max.y < SEA - 1) continue; // fundo do mar
      for (const name of ["position", "normal", "color", "surface"]) part.setAttribute(name, geometry.attributes[name]);
      part.setIndex(list);
      part.boundingBox = box;
      part.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
      const mesh = new THREE.Mesh(part, material);
      mesh.receiveShadow = true;
      this.group.add(mesh);
    }
  }

  createOcean() {
    this.oceanMaterial = new THREE.ShaderMaterial({
      uniforms: { time: { value: 0 }, night: { value: 0 }, shine: { value: 0 } },
      vertexShader: "varying vec3 w; void main(){ vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }",
      fragmentShader: `varying vec3 w; uniform float time; uniform float night; uniform float shine;
        float shore(vec2 p){ float a = atan(p.y, p.x); return max(length(p) - 185. - 5.*sin(3.*a+.5) - 4.*sin(5.*a+1.3), ${LAKES.map(l => `${l.r.toFixed(1)} - distance(p, vec2(${l.x.toFixed(1)}, ${l.z.toFixed(1)}))`).reduce((a, b) => `max(${a}, ${b})`)}); }
        void main(){
          float d = shore(w.xz);
          float wob = sin(w.x*.35 + time*.8) * .5 + sin(w.z*.42 - time*.6) * .5;
          vec3 c = mix(vec3(.30,.80,.80), vec3(.09,.55,.76), smoothstep(0., 16., d + wob));
          c = mix(c, vec3(.05,.40,.66), smoothstep(14., 70., d));
          float n = sin(w.x*.55 + time + sin(w.z*.31)*2.) * sin(w.z*.62 - time*.7 + sin(w.x*.27)*2.);
          c += vec3(.10) * smoothstep(.80, .92, n) * smoothstep(3., 12., d);
          float edge = d + wob*.35 + sin(time*.7)*.5;
          float foam = smoothstep(.9, .2, abs(edge - .2)) + smoothstep(.35, .0, abs(edge - 3.2)) * .45;
          c = mix(c, vec3(.96,1.,1.), clamp(foam, 0., 1.) * .85);
          c *= mix(vec3(1.), vec3(.13,.18,.36), night);
          if (shine > .5) { // ondas pequenas, reflexo do céu e brilho do sol (ou da lua)
            vec3 eye = cameraPosition - w;
            float far = length(eye), calm = 1. / (1. + far * .035);
            vec2 slope = vec2(cos(w.x*1.3 + w.z*.5 + time*1.6), cos(w.z*1.5 - w.x*.4 + time*1.3)) * .11
              + vec2(cos(w.x*2.9 - w.z*1.7 - time*2.3), cos(w.z*3.3 + w.x*1.1 + time*2.)) * .07
              + vec2(cos(w.x*6.1 + w.z*4.3 + time*3.1), cos(w.z*7.3 - w.x*3.7 - time*2.7)) * .05;
            vec3 up = normalize(vec3(-slope.x * calm * 1.6, 1., -slope.y * calm * 1.6));
            eye /= far;
            vec3 back = reflect(-eye, up);
            float edgeOn = .05 + .8 * pow(1. - max(dot(up, eye), 0.), 4.);
            vec3 sky = mix(mix(vec3(.80,.92,.97), vec3(.22,.56,.90), pow(clamp(back.y, 0., 1.), .55)), mix(vec3(.08,.12,.25), vec3(.02,.03,.11), pow(clamp(back.y, 0., 1.), .5)), night);
            c = mix(c * (1. + slope.x * calm * .9), sky, edgeOn * (1. - foam * .7));
            c += mix(vec3(1., .93, .75), vec3(.55, .62, .8), night) * pow(max(dot(back, normalize(vec3(-.5, .72, .42))), 0.), 260.) * 1.6;
          }
          c = mix(c, mix(vec3(.80,.92,.97), vec3(.08,.12,.25), night), smoothstep(110., 400., distance(w, cameraPosition)));
          gl_FragColor = vec4(c, 1.);
        }`
    });
    const ocean = new THREE.Mesh(new THREE.CircleGeometry(640, 64).rotateX(-PI / 2), this.oceanMaterial);
    ocean.position.y = SEA;
    this.group.add(ocean);
  }

  // ---------- Cidade ----------
  createStreets() {
    const ROAD = "#4d5662", WALK = "#c9ced2", CURB = "#aab1b7", LINE = "#ffe08a", WHITE = "#f4f5f7";
    this.floor(-130, 158, -4, 4, .05, ROAD);
    this.floor(-4, 4, -160, PIER, .06, ROAD);
    for (const s of [-28, 28]) {
      this.floor(-32, 32, s - 4, s + 4, .07, ROAD);
      this.floor(s - 4, s + 4, -32, 32, .08, ROAD);
    }
    const flat = { layer: "flat", surface: SURFACE.asphalt }, curb = { layer: "flat", surface: SURFACE.concrete };
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      this.floor(Math.min(sx * 4, sx * 24), Math.max(sx * 4, sx * 24), Math.min(sz * 4, sz * 24), Math.max(sz * 4, sz * 24), .2, WALK);
      // calçada externa
      const a = [Math.min(sx * 4, sx * 34), Math.max(sx * 4, sx * 34)], b = [Math.min(sz * 32, sz * 34), Math.max(sz * 32, sz * 34)];
      this.floor(...a, ...b, .2, WALK);
      const e = [Math.min(sx * 32, sx * 34), Math.max(sx * 32, sx * 34)], f = [Math.min(sz * 4, sz * 32), Math.max(sz * 4, sz * 32)];
      this.floor(...e, ...f, .2, WALK);
      // meio-fio
      this.kit.at();
      for (const v of [4.08, 23.92]) {
        this.kit.box(20, .1, .16, sx * 14, .17, sz * v, CURB, curb).box(.16, .1, 20, sx * v, .17, sz * 14, CURB, curb);
      }
    }
    // Faixas tracejadas e faixas de pedestre
    const dash = (x, z, alongX) => this.kit.at().box(alongX ? 1.8 : .16, .02, alongX ? .16 : 1.8, x, .1, z, LINE, flat);
    for (let i = 8.5; i < PIER; i += 3.6) {
      if (i > 20.5 && i < 35.5) continue;
      if (i < 156) dash(i, 0, true);
      if (i < 128) dash(-i, 0, true);
      if (i < PIER - 2) dash(0, i, false);
      if (i < 158) dash(0, -i, false);
    }
    for (const r of [-28, 28]) for (let i = 8.5; i < 21; i += 3.6) for (const s of [-1, 1]) { dash(s * i, r, true); dash(r, s * i, false); }
    for (const at of [-22.6, -5.6, 5.6, 22.6]) for (let i = -3; i <= 3; i++) {
      this.kit.at().box(1.7, .02, .55, at, .1, i * 1.08, WHITE, flat).box(.55, .02, 1.7, i * 1.08, .1, at, WHITE, flat);
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      this.lamp(sx * 4.7, sz * 9, sx > 0 ? -PI / 2 : PI / 2);
      this.lamp(sx * 4.7, sz * 20, sx > 0 ? -PI / 2 : PI / 2);
      this.lamp(sx * 13, sz * 4.7, sz > 0 ? PI : 0);
      this.lamp(sx * 14, sz * 33.2, sz > 0 ? PI : 0);
      this.lamp(sx * 33.2, sz * 14, sx > 0 ? -PI / 2 : PI / 2);
      // hidrante
      const x = sx * 4.9, z = sz * 6.6;
      this.kit.at(x, .2, z).cylinder(.13, .16, .5, 0, .25, 0, "#e8483c", 10).blob(.15, 0, .54, 0, "#e8483c")
        .cylinder(.06, .06, .42, 0, .34, 0, "#ffd23f", 8, { rz: PI / 2 });
      this.pole(x, z, .18, .8);
    }
  }

  createCity() {
    const shops = [["PADARIA", "#e8503f"], ["MERCADO", "#2a9d6f"], ["CAFÉ", "#8a5a3c"], ["LIVROS", "#3668c9"],
      ["PIZZARIA", "#d94a38"], ["BANCO", "#1f4e8c"], ["SORVETE", "#e66a9a"], ["FLORES", "#3c9c58"],
      ["CINEMA", "#28344f"], ["GAMES", "#5a48c9"], ["FARMÁCIA", "#2b8fc0"], ["BRINQUEDOS", "#a34fc4"]];
    const walls = ["#f2b880", "#8ec6d8", "#f4e3b8", "#a9d3a4", "#ef9f93", "#c9b6e4", "#f7cf7f", "#9fb7e8"];
    const floors = [4, 3, 5, 2, 2, 3, 2, 4, 3, 2, 4, 3];
    let i = 0;
    for (const [sx, sz] of [[1, -1], [-1, -1], [1, 1]]) for (const zi of [10, 18]) for (const xi of [10, 18]) {
      const facing = (zi === 10 ? -sz : sz) > 0 ? 0 : PI;
      this.building(sx * xi, sz * zi, facing, floors[i], walls[i % walls.length], ...shops[i]);
      i++;
    }
  }

  building(x, z, ry, floors, wall, name, accent) {
    const W = 6.8, D = 6.6, FH = 2.9, H = floors * FH + .4, k = this.kit;
    k.at(x, .2, z, ry);
    const tone = new THREE.Color(wall), dark = tone.clone().multiplyScalar(.72), white = "#fbf7ee";
    const stone = { surface: SURFACE.concrete }, cloth = { surface: SURFACE.fabric };
    k.box(W, H, D, 0, H / 2, 0, tone, { surface: floors % 2 ? SURFACE.brick : SURFACE.plaster });
    k.box(W + .14, .5, D + .14, 0, .25, 0, "#7c8791", stone);
    k.box(W + .16, .22, D + .16, 0, FH + .15, 0, white, stone);
    for (const s of [-1, 1]) k.box(.3, H - FH, .14, s * (W / 2 - .12), (H + FH) / 2, D / 2 + .03, dark, stone);
    // platibanda
    k.box(W + .4, .3, D + .4, 0, H + .1, 0, white, stone);
    for (const s of [-1, 1]) {
      k.box(W + .3, .5, .22, 0, H + .45, s * (D / 2 + .03), dark).box(.22, .5, D + .3, s * (W / 2 + .03), H + .45, 0, dark);
    }
    // telhado: caixa d'água e ar-condicionado
    k.cylinder(.75, .75, 1.2, 1.7, H + 1.1, -1.4, "#4f8fd0", 14).cylinder(.2, .8, .3, 1.7, H + 1.85, -1.4, "#3d76b0", 14);
    k.box(1.2, .8, .9, -1.6, H + .65, -1, "#d6dce2").cylinder(.3, .3, .05, -1.6, H + 1.07, -1, "#5d6873", 12);
    // loja no térreo
    this.window(0, D / 2, -1.55, 1.5, 2.6, 1.7, accent);
    this.window(0, D / 2, 2.4, 1.6, 1.1, 1.5, accent);
    k.box(1.3, 2.35, .1, .85, 1.18, D / 2 + .03, accent).box(.95, 1.9, .08, .85, 1.12, D / 2 + .07, "#7cc4e6", { layer: "glass" });
    k.box(.05, .4, .08, 1.22, 1.1, D / 2 + .14, "#ffd23f").box(1.5, .1, .8, .85, .05, D / 2 + .3, "#aab1b7");
    // toldo listrado
    for (let j = 0; j < 12; j++) {
      const u = -W / 2 + .35 + (j + .5) * (W - .7) / 12, c = j % 2 ? white : accent;
      k.box((W - .7) / 12, .07, 1.25, u, 2.6, D / 2 + .58, c, { rx: .32, ...cloth });
      k.box((W - .7) / 12, .24, .05, u, 2.3, D / 2 + 1.17, c, cloth);
    }
    k.box(4.4, .62, .14, 0, FH + .42, D / 2 + .1, accent);
    const out = D / 2 + .19;
    this.sign(name, accent, "#ffffff", 4.2, .54, new THREE.Vector3(x + Math.sin(ry) * out, .2 + FH + .42, z + Math.cos(ry) * out), ry);
    // andares
    for (let f = 1; f < floors; f++) {
      const y = f * FH + 1.75;
      for (const u of [-2.1, 0, 2.1]) {
        this.window(0, D / 2, u, y, 1.05, 1.3);
        this.window(2, D / 2, u, y, 1.05, 1.3);
      }
      for (const u of [-1.6, 1.6]) { this.window(1, W / 2, u, y, 1, 1.3); this.window(3, W / 2, u, y, 1, 1.3); }
      if (f % 2 === 0) { // varanda
        k.box(1.9, .12, .8, 0, y - .85, D / 2 + .4, white);
        k.box(1.9, .06, .06, 0, y - .2, D / 2 + .77, "#36424f");
        for (let b = -4; b <= 4; b++) k.box(.035, .6, .035, b * .22, y - .5, D / 2 + .77, "#36424f");
      }
    }
    this.solid(x, z, W + .1, D + .1, H + .9);
  }

  createPark(x, z) {
    this.floor(x - 8, x + 8, z - 8, z + 8, .24, "#6cbf4f");
    const PATH = "#e8d3a6", flat = { layer: "flat" }, path = { layer: "flat", surface: SURFACE.sand }, stone = { surface: SURFACE.concrete }, k = this.kit;
    k.at(x, .25, z).box(16, .03, 2, 0, 0, 0, PATH, path).box(2, .036, 16, 0, 0, 0, PATH, path)
      .cylinder(4.1, 4.1, .04, 0, .004, 0, PATH, 32, path);
    this.clear(x, z, 16.2, 2.3);
    this.clear(x, z, 2.3, 16.2);
    this.bare.push((px, pz) => Math.hypot(px - x, pz - z) < 4.25);
    // fonte
    k.cylinder(2.3, 2.45, .55, 0, .27, 0, "#d5dade", 28, stone).cylinder(2.05, 2.05, .06, 0, .55, 0, "#56c3e8", 28, { layer: "paint" });
    k.cylinder(.3, .45, 1.4, 0, .9, 0, "#d5dade", 12, stone).cylinder(1.05, .3, .35, 0, 1.6, 0, "#d5dade", 20, stone);
    k.cylinder(.92, .92, .05, 0, 1.77, 0, "#56c3e8", 20, { layer: "paint" }).blob(.22, 0, 1.95, 0, "#d5dade");
    this.pole(x, z, 2.4, .85);
    this.pole(x, z, 1, 2.1);
    this.fountain = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ color: "#dff6ff", size: .11, transparent: true, opacity: .85 }));
    this.fountain.geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(140 * 3), 3));
    this.fountain.position.set(x, 2.25, z);
    this.fountain.frustumCulled = false;
    this.group.add(this.fountain);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      this.tree(x + sx * 6, z + sz * 6, 1.05);
      this.bush(x + sx * 3.8, z + sz * 6.8);
      this.bush(x + sx * 6.9, z + sz * 3.6);
      for (let i = 0; i < 9; i++) this.flower(x + sx * (4 + rnd() * 1.6), z + sz * (4 + rnd() * 1.6));
    }
    this.bench(x + 3.2, z - 5.2, -PI / 2);
    this.bench(x - 3.2, z + 5.2, PI / 2);
    this.bench(x + 5.2, z + 2.6, PI);
    this.bench(x - 5.2, z - 2.6, 0);
  }

  createSuburb() {
    const walls = ["#fbe3c0", "#bfe0ee", "#f8c9b8", "#d7ecc4", "#fff1c9", "#dccff0"];
    const roofs = ["#c9553f", "#3f6f9c", "#a8483e", "#55708a", "#b5653a"];
    let i = 0;
    for (const u of [-23, -12, 12, 23]) for (let side = 0; side < 4; side++) {
      const a = side * PI / 2; // casas viradas para a rua do anel
      const x = Math.sin(a) * -40 + Math.cos(a) * u, z = Math.cos(a) * -40 - Math.sin(a) * u;
      buildHouse(this, x, z, a, walls[i % walls.length], roofs[(i * 2) % roofs.length], i);
      i++;
    }
  }

  // ---------- Natureza ----------
  /** No terreno do hospital sorteia igual, mas joga o desenho fora: o resto da ilha não muda de lugar. */
  plant(x, z, draw) {
    if (!inHospitalLot(x, z)) return draw();
    const { kit, groves } = this, trees = this.trees.length, colliders = this.colliders.length;
    const { shrubs } = this;
    this.kit = scenery();
    this.shrubs = scenery(true);
    this.groves = new Map();
    draw();
    this.shrubs = shrubs;
    Object.assign(this, { kit, groves });
    this.trees.length = trees;
    this.colliders.length = colliders;
  }
  createNature() {
    const spots = [];
    const open = (x, z, gap) => {
      if (Math.max(Math.abs(x), Math.abs(z)) < 45.5 || Math.abs(x) < 7.5 || Math.abs(z) < 7.5) return false;
      if (x > 68 && Math.abs(z) < 28) return false; // loteamento
      if (Math.hypot(x - HILLS[0][0], z - HILLS[0][1]) < 7) return false; // farol
      return spots.every(s => Math.hypot(s[0] - x, s[1] - z) > gap);
    };
    // Miolo da ilha: mesma sequência das versões anteriores, para nenhuma árvore nascer dentro das casas já construídas.
    const core = (x, z) => {
      const a = Math.atan2(z, x);
      return Math.min(this.coastRadius(a) - 60 - Math.hypot(x, z), Math.hypot(x - LAKES[0].x, z - LAKES[0].z) - LAKES[0].r) >= 11;
    };
    for (let i = 0; i < 5000 && spots.length < 230; i++) {
      const x = (rnd() - .5) * 236, z = (rnd() - .5) * 236;
      if (!core(x, z) || !open(x, z, 4.2)) continue;
      spots.push([x, z]);
      this.plant(x, z, () => {
        if (rnd() < .3) this.pine(x, z, .85 + rnd() * .5);
        else this.tree(x, z, .8 + rnd() * .55);
      });
    }
    const details = (x, z) => {
      const kind = rnd();
      if (kind < .22) this.bush(x, z, .7 + rnd() * .6);
      else if (kind < .36) this.rock(x, z, .5 + rnd() * .9);
      else for (let j = 0; j < 4; j++) this.flower(x + rnd() * 1.6, z + rnd() * 1.6);
    };
    for (let i = 0; i < 560; i++) {
      const x = (rnd() - .5) * 236, z = (rnd() - .5) * 236;
      if (core(x, z) && open(x, z, 1.2)) this.plant(x, z, () => details(x, z));
    }

    // Anel novo, em volta do miolo.
    const outer = (x, z, gap) => !core(x, z) && this.shoreDistance(x, z) >= 11 && open(x, z, gap)
      && Object.values(ZONES).every(zone => Math.hypot(x - zone.x, z - zone.z) > zone.r);
    const total = spots.length + 210;
    for (let i = 0; i < 5000 && spots.length < total; i++) {
      const x = (rnd() - .5) * 360, z = (rnd() - .5) * 360;
      if (!outer(x, z, 5)) continue;
      spots.push([x, z]);
      if (rnd() < .4) this.pine(x, z, .85 + rnd() * .6);
      else this.tree(x, z, .8 + rnd() * .6);
    }
    for (let i = 0; i < 700; i++) {
      const x = (rnd() - .5) * 360, z = (rnd() - .5) * 360;
      if (outer(x, z, 1.4)) details(x, z);
    }
    for (let i = 0; i < 50; i++) {
      const a = i / 50 * PI * 2 + rnd() * .09;
      if (Math.abs(Math.cos(a)) < .1 && Math.sin(a) > 0) continue;
      const r = this.coastRadius(a) - 5.5 - rnd() * 3;
      if (i % 5 === 4) this.rock(Math.cos(a) * (r + 4), Math.sin(a) * (r + 4), 1.3);
      this.palm(Math.cos(a) * r, Math.sin(a) * r, .9 + rnd() * .35);
    }
  }
  pine(x, z, s) {
    this.enterGrove(x, z);
    const y = this.groundAt(x, z), c = new THREE.Color("#2f7f56"), start = this.flora.vertices.solid ?? 0;
    this.flora.at(x, y - .1, z, rnd() * 6).cylinder(.15 * s, .22 * s, 1.2 * s, 0, .6 * s, 0, "#6b472f", 7);
    for (let i = 0; i < 4; i++) {
      this.flora.cylinder(0, (1.5 - i * .3) * s, 1.5 * s, 0, (1.6 + i * .85) * s, 0,
        c.clone().lerp(new THREE.Color("#8fd07a"), i * .1), 8, { faceted: true, ry: i, surface: SURFACE.leaf });
      // Galhos na borda de cada saia do pinheiro
      const r = (1.5 - i * .3) * s, low = (.85 + i * .85) * s, count = 15 - i * 2, n = new THREE.Vector3();
      for (let j = 0; j < count * 2; j++) {
        const a = j / count * PI * 2 + i, k = j < count ? .9 : .52;
        n.set(Math.cos(a), .55, Math.sin(a)).normalize();
        this.flora.card((j < count ? .62 : .54) * s, Math.cos(a) * r * k, low + (1 - k) * 1.5 * s + .08 * s, Math.sin(a) * r * k, n, a * 3 + i,
          c.clone().lerp(new THREE.Color("#a5dc86"), .12 + i * .1 + (j % 3) * .07));
      }
    }
    this.registerTree(x, y, z, start, this.pole(x, z, .3 * s, y + 4 * s, y - 1));
  }
  rock(x, z, s) {
    this.enterGrove(x, z);
    const start = this.flora.vertices.solid ?? 0;
    const y = this.groundAt(x, z), c = pick(["#98a2aa", "#87929b", "#a9a69b"]);
    this.flora.at(x, y, z, rnd() * 6).blob(.75 * s, 0, .2 * s, 0, c).blob(.5 * s, .6 * s, .1 * s, .2 * s, c);
    this.registerTree(x, y, z, start, this.pole(x, z, .75 * s, y + .85 * s, y - 1), "rock");
  }
  palm(x, z, s) {
    this.enterGrove(x, z);
    const start = this.flora.vertices.solid ?? 0;
    const y = this.groundAt(x, z), k = this.flora.at(x, y - .15, z, rnd() * 6);
    let px = 0;
    for (let i = 0; i < 7; i++) {
      k.cylinder((.15 - i * .008) * s, (.2 - i * .01) * s, .68 * s, px, (.3 + i * .62) * s, 0, i % 2 ? "#a77b4f" : "#94693f", 8, { rz: -i * .035 });
      px += i * .035 * .66 * s;
    }
    const top = 4.45 * s;
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * PI * 2, green = i % 2 ? "#4bab4c" : "#3b9a4b";
      for (const [r, dy, tilt, w] of [[.6, .12, .1, .5], [1.45, -.12, .5, .42], [2.1, -.62, .95, .24]]) {
        k.box(w * s, .06 * s, 1 * s, px + Math.sin(a) * r * s, top + dy * s, Math.cos(a) * r * s, green, { ry: a, rx: tilt });
      }
    }
    for (let i = 0; i < 3; i++) k.blob(.16 * s, px + Math.cos(i * 2.1) * .22 * s, top - .15 * s, Math.sin(i * 2.1) * .22 * s, "#7a4e2d");
    this.registerTree(x, y, z, start, this.pole(x, z, .25 * s, y + 4 * s, y - 1));
  }

  createLandmarks() {
    const k = this.kit;
    // Portal de boas-vindas
    k.at(0, 0, 50);
    for (const s of [-1, 1]) {
      k.box(.6, 5.6, .6, s * 5, 2.8, 0, "#f4f5f7").box(.9, .8, .9, s * 5, .4, 0, "#8d979f").blob(.42, s * 5, 5.85, 0, "#ffd23f");
      this.solid(s * 5, 50, .9, .9, 5.6);
    }
    k.box(10.4, 1.5, .4, 0, 5, 0, "#1f6f8f");
    for (const s of [-1, 1]) this.sign("★ ILHA CONRAD ★", "#1f6f8f", "#ffffff", 9.2, 1.3, new THREE.Vector3(0, 5, 50 + s * .22), s > 0 ? 0 : PI);

    // Píer com barquinho
    this.floors.push([-3, 3, PIER, PIER + 30, .22]);
    k.at();
    for (let z = PIER + .3; z < PIER + 30; z += .6) k.box(6, .14, .52, 0, .15, z, Math.round(z / .6) % 2 ? "#b98552" : "#a87646");
    for (const s of [-1, 1]) {
      for (let z = PIER + 6; z <= PIER + 30; z += 4) k.cylinder(.16, .18, 4.2, s * 2.95, -1, z, "#7a5136", 8);
      k.box(.07, .07, 24, s * 2.95, .95, PIER + 18, "#efe6d6");
    }
    k.box(1.7, .5, 3.6, 5, -.7, PIER + 22, "#f4f5f7").box(1.75, .14, 3.7, 5, -.42, PIER + 22, "#e8483c")
      .cylinder(0, .85, 1.2, 5, -.7, PIER + 24.4, "#f4f5f7", 4, { rx: PI / 2, ry: 0 })
      .cylinder(.05, .06, 4, 5, 1.5, PIER + 22.4, "#8a5a3c", 8);
    const sail = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(2, 0), new THREE.Vector2(0, 3)]);
    k.add(new THREE.ExtrudeGeometry(sail, { depth: .05, bevelEnabled: false }), "#ffd98a", 5, .3, PIER + 22.2, { ry: PI / 2 });

    this.createLots();
    this.createZones();
    // Farol no morro
    const [x, z] = HILLS[0], y = this.groundAt(x, z);
    k.at(x, y - .4, z).cylinder(2.6, 2.9, 1, 0, .5, 0, "#8d979f", 20);
    for (let i = 0; i < 5; i++) k.cylinder(1.8 - i * .16, 1.96 - i * .16, 2, 0, 2 + i * 2, 0, i % 2 ? "#f7f7f2" : "#e8483c", 20);
    k.cylinder(1.7, 1.5, .3, 0, 11.1, 0, "#36424f", 20).cylinder(.85, .85, 1.5, 0, 12, 0, "#ffeeb0", 14, { layer: "glow" });
    k.cylinder(0, 1.35, 1.2, 0, 13.3, 0, "#e8483c", 20);
    for (let i = 0; i < 6; i++) k.cylinder(.05, .05, 1.5, Math.cos(i * PI / 3) * .95, 12, Math.sin(i * PI / 3) * .95, "#36424f", 6);
    k.box(1, 2, .3, 0, 1.9, 1.85, "#6b4428");
    this.pole(x, z, 2.7, y + 12, y - 2);
  }

  /** Placa de madeira com o nome da região, virada para o centro da ilha. */
  signpost(text, x, z) {
    const y = this.groundAt(x, z), ry = Math.atan2(-x, -z), k = this.kit;
    k.at(x, y, z, ry);
    for (const s of [-1, 1]) k.box(.1, 2.2, .1, s * 1.4, 1.1, 0, "#7a5136");
    k.box(3.6, .8, .16, 0, 2, 0, "#f7ead2");
    for (const s of [-1, 1]) this.sign(text, "#f7ead2", "#6b3f22", 3.4, .66,
      new THREE.Vector3(x + Math.sin(ry) * s * .09, y + 2, z + Math.cos(ry) * s * .09), ry + (s > 0 ? 0 : PI));
    this.pole(x, z, .4, y + 2.4, y - 1);
  }

  createZones() {
    const k = this.kit, glow = { layer: "glow" };
    for (const { x, z, r, name } of Object.values(ZONES)) {
      const d = Math.hypot(x, z), at = (d - r - 1) / d; // na chegada, do lado da cidade
      this.signpost(name.toUpperCase(), x * at, z * at);
    }
    // Vulcão: lava na cratera e pedras quentes em volta
    const { volcano, storm, saucer, chapel } = ZONES;
    const lava = this.terrain(volcano.x, volcano.z) + .5;
    k.at(volcano.x, lava, volcano.z).cylinder(5, 5, .1, 0, 0, 0, "#ff6a1f", 28, glow);
    for (let i = 0; i < 9; i++) k.blob(.5 + rnd() * .5, Math.cos(i * 2.4) * (1 + i * .35), .02, Math.sin(i * 2.4) * (1 + i * .35), i % 2 ? "#ffc53d" : "#ff8f2b", { ...glow, detail: 0 });
    this.pole(volcano.x, volcano.z, 4.6, lava + 3, lava - 3);
    // Rios de lava escorrendo até o pé do morro
    for (const [a0, end] of [[.35, 21], [1.5, 17], [2.9, 20], [4.6, 18]]) for (let r = 5.5; r < end; r += .75) {
      const a = a0 + Math.sin(r * .5) * .12, x = volcano.x + Math.cos(a) * r, z = volcano.z + Math.sin(a) * r;
      k.at(x, this.terrain(x, z), z, r).blob(.95 - r * .024, 0, -.42, 0, r % 1.5 < .75 ? "#ff6a1f" : "#ff8f2b", { ...glow, detail: 1 });
    }
    for (let i = 0; i < 22; i++) {
      const a = i * 2.4, r = 9 + (i * 7.3) % 21, x = volcano.x + Math.cos(a) * r, z = volcano.z + Math.sin(a) * r;
      if (this.shoreDistance(x, z) < 6) continue;
      const y = this.groundAt(x, z), s = .5 + (i % 4) * .22;
      k.at(x, y, z, i).blob(s, 0, s * .3, 0, i % 2 ? "#3f3836" : "#4d4442");
      if (i % 3 === 0) k.blob(s * .35, s * .5, s * .5, s * .3, "#ff7a2a", { ...glow, detail: 0 });
      this.pole(x, z, s * .9, y + s, y - 1);
    }
    // Campo dos Raios: torres com esferas elétricas
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * PI * 2, r = i % 2 ? 8 : 13, x = storm.x + Math.cos(a) * r, z = storm.z + Math.sin(a) * r, y = this.groundAt(x, z);
      const h = 3.6 + (i % 3) * .9;
      k.at(x, y, z).cylinder(.7, .9, .5, 0, .2, 0, "#56616e", 10).cylinder(.12, .2, h, 0, h / 2, 0, "#7c8791", 8);
      for (let j = 0; j < 4; j++) k.cylinder(.5 - j * .07, .5 - j * .07, .12, 0, h * .45 + j * .42, 0, "#c97b3a", 14);
      k.blob(.48, 0, h + .3, 0, "#9fe8ff", { ...glow, detail: 2 });
      this.pole(x, z, .75, y + h, y - 1);
    }
    // Disco voador do Bilu
    const sy = this.groundAt(saucer.x, saucer.z);
    k.at(saucer.x, sy, saucer.z, .4);
    const dome = new THREE.SphereGeometry(1.7, 20, 8, 0, PI * 2, 0, PI / 2);
    k.cylinder(2.2, 4.6, .8, 0, 2.6, 0, "#c9d3dc", 28).cylinder(4.6, 2.6, .9, 0, 1.75, 0, "#9aa7b4", 28).add(dome, "#7cf0c0", 0, 2.95, 0, { layer: "glass" });
    for (let i = 0; i < 12; i++) k.blob(.2, Math.cos(i * PI / 6) * 4.4, 2.2, Math.sin(i * PI / 6) * 4.4, i % 2 ? "#ffe04f" : "#7dffb2", { ...glow, detail: 0 });
    for (let i = 0; i < 3; i++) { const a = i * PI * 2 / 3; k.cylinder(.1, .14, 1.7, Math.cos(a) * 2.6, .8, Math.sin(a) * 2.6, "#56616e", 8).cylinder(.4, .4, .1, Math.cos(a) * 2.6, .05, Math.sin(a) * 2.6, "#56616e", 12); }
    k.box(1.1, .1, 2.6, 0, .75, 3.6, "#aab6c2", { rx: .62 });
    for (const [r, w] of [[7, .5], [10, .35]]) k.add(new THREE.TorusGeometry(r, w, 4, 48).scale(1, 1, .06), "#c9b85a", 0, .03, 0, { rx: PI / 2, layer: "flat" });
    this.pole(saucer.x, saucer.z, 4.2, sy + 3, sy - 1);
    // Capela
    const cy = this.groundAt(chapel.x, chapel.z), white = "#fbf7ee", blue = "#3f6f9c";
    k.at(chapel.x, cy, chapel.z);
    const gable = new THREE.Shape([new THREE.Vector2(-2.8, 0), new THREE.Vector2(2.8, 0), new THREE.Vector2(0, 2.4)]);
    k.box(5.6, 4, 7, 0, 2, 0, white).add(new THREE.ExtrudeGeometry(gable, { depth: 7, bevelEnabled: false }), white, 0, 4, -3.5);
    const slope = Math.atan2(2.4, 2.8), length = Math.hypot(2.4, 2.8) + .5;
    for (const s of [-1, 1]) k.box(length, .2, 7.8, s * (Math.cos(slope) * length / 2 + .08), 6.45 - Math.sin(slope) * length / 2 + .1, 0, "#b5533c", { rz: -s * slope });
    k.box(1.8, 7.4, 1.8, 0, 3.7, 3.6, white).cylinder(0, 1.5, 2, 0, 8.4, 3.6, "#b5533c", 4, { ry: PI / 4 });
    k.box(.14, 1.3, .14, 0, 9.8, 3.6, "#ffd23f").box(.75, .14, .14, 0, 9.95, 3.6, "#ffd23f");
    k.box(1.1, 2.2, .1, 0, 1.1, 4.52, "#6b4428").blob(.35, 0, 6.2, 4.4, "#ffd23f").cylinder(.5, .5, .1, 0, 3.6, 4.5, "#7cc4e6", 18, { rx: PI / 2, layer: "glass" });
    for (const s of [-1, 1]) {
      k.at(chapel.x, cy, chapel.z); // arbustos e flores mudam a origem
      for (const u of [-1.8, 0, 1.8]) k.box(.1, 1.6, .8, s * 2.82, 2.2, u, "#7cc4e6", { layer: "glass" }).box(.08, 1.8, 1, s * 2.8, 2.2, u, blue);
      this.bush(chapel.x + s * 3.6, chapel.z + 4.4);
      for (let i = 0; i < 6; i++) this.flower(chapel.x + s * (1.6 + rnd() * 2), chapel.z + 6 + rnd() * 3);
    }
    this.solid(chapel.x, chapel.z, 5.8, 7.2, cy + 6, cy - 1);
    this.solid(chapel.x, chapel.z + 3.6, 1.9, 1.9, cy + 8, cy - 1);
  }

  createLots() {
    const k = this.kit;
    for (const s of [-1, 1]) {
      this.floor(66, 158, Math.min(s * 4, s * 6), Math.max(s * 4, s * 6), .2, "#c9ced2");
      for (const x of [73, 87, 101, 115, 129, 143, 157]) this.lamp(x, s * 5.3, s > 0 ? PI : 0);
    }
    LOTS.forEach(([x, z], i) => {
      const s = Math.sign(z), flat = { layer: "flat" };
      k.at(x, .02, z).box(12, .04, .22, 0, 0, 6, "#f4f5f7", flat).box(12, .04, .22, 0, 0, -6, "#f4f5f7", flat).box(.22, .04, 12, 6, 0, 0, "#f4f5f7", flat).box(.22, .04, 12, -6, 0, 0, "#f4f5f7", flat);
      k.at(x, 0, z).box(1.6, .05, 4, 0, 0, -s * 8, "#d9c9a5", flat);
      this.clear(x, z - s * 8, 1.7, 4.1);
      for (const a of [-6, 6]) for (const b of [-6, 6]) { k.box(.16, .7, .16, a, .35, b, "#e8503f"); this.pole(x + a, z + b, .1, .7); }
      k.at(x + 4.4, 0, z - s * 6.6).box(.1, 1.2, .1, 0, .6, 0, "#8a5a3c").box(1.5, .6, .08, 0, 1.3, 0, "#f7ead2");
      for (const f of [-1, 1]) this.sign(`LOTE ${i + 1}`, "#f7ead2", "#8a4a2a", 1.4, .5, new THREE.Vector3(x + 4.4, 1.3, z - s * 6.6 + f * .05), f > 0 ? 0 : PI);
      this.pole(x + 4.4, z - s * 6.6, .15, 1.6);
    });
    // Portal do bairro
    k.at(68, 0, 0);
    for (const s of [-1, 1]) { k.box(.5, 5, .5, 0, 2.5, s * 6.6, "#f4f5f7").blob(.36, 0, 5.2, s * 6.6, "#7bdc5a"); this.solid(68, s * 6.6, .7, .7, 5); }
    k.box(.35, 1.2, 13.4, 0, 4.4, 0, "#2f8f5b");
    for (const s of [-1, 1]) this.sign("CONSTRUA SUA CASA", "#2f8f5b", "#ffffff", 11, 1, new THREE.Vector3(68 + s * .2, 4.4, 0), s * PI / 2);
  }

  /** Material que some onde taparia a visão entre a câmera e o jogador. */
  createSeeThrough(base = MATERIALS.solid, view = { cone: { value: 1.6 }, hideAbove: { value: 1e5 } }) {
    const material = base.clone();
    material.onBeforeCompile = shader => {
      surfaceShader(shader);
      Object.assign(shader.uniforms, { focusDepth: this.focusDepth, cone: view.cone, hideAbove: view.hideAbove });
      shader.vertexShader = "varying vec3 seeView; varying float seeY;\n" + shader.vertexShader.replace("#include <project_vertex>", `#include <project_vertex>
        seeView = -mvPosition.xyz;
        vec4 seeWorld = vec4(transformed, 1.);
        #ifdef USE_INSTANCING
          seeWorld = instanceMatrix * seeWorld;
        #endif
        seeY = (modelMatrix * seeWorld).y;`);
      shader.fragmentShader = "uniform float focusDepth; uniform float cone; uniform float hideAbove; varying vec3 seeView; varying float seeY;\n" + shader.fragmentShader.replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>
        if (seeY > hideAbove) discard;
        float depth = seeView.z;
        if (depth < focusDepth - (cone > 5. ? .55 : 1.2) && (depth < 2.5 || length(seeView.xy) / depth < cone / focusDepth)) discard;`);
    };
    return material;
  }

  /** 0 = dia, 1 = noite: céu, mar, nuvens e janelas acesas. */
  setNight(k) {
    this.sky.material.uniforms.night.value = k;
    this.oceanMaterial.uniforms.night.value = k;
    this.clouds.children[0].material.emissiveIntensity = .7 * (1 - k * .93);
    MATERIALS.glass.emissiveIntensity = k * .75;
    this.houseMaterials.glass.emissiveIntensity = k * .75;
  }

  update(dt, camera, { surface: shine = 0, leaves = 0 } = {}) {
    for (const mesh of this.foliage) {
      const { center, radius } = mesh.geometry.boundingSphere;
      mesh.visible = Math.hypot(center.x - camera.position.x, center.z - camera.position.z) - radius < leaves;
    }
    this.time += dt;
    this.oceanMaterial.uniforms.shine.value = shine ? 1 : 0;
    this.oceanMaterial.uniforms.time.value = this.time;
    this.clouds.rotation.y += dt * .004;
    this.sky.position.copy(camera.position);
    const p = this.fountain.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const t = (this.time * .9 + i * .618) % 1, a = i * 2.4, r = t * (.6 + (i % 5) * .22);
      p.setXYZ(i, Math.cos(a) * r, 1.9 * t - 3.4 * t * t, Math.sin(a) * r);
    }
    p.needsUpdate = true;
  }
}
