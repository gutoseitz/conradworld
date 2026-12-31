// Qualidade gráfica: texturas geradas por código, reflexos do céu, sombras e a opção do Menu.
import * as THREE from "three";
import { MATERIALS, SURFACE } from "./kit.js";

export { SURFACE };

const KEY = "conradworld-graphics"; // separado do progresso: cada aparelho tem o seu
/**
 * ratio: nitidez máxima; shadow: tamanho do mapa de sombras; surface: 0 sem textura, 1 com, 2 com variação de longe.
 * leaves: até quantos metros as copas têm folhas; shadowEvery: quadros entre uma sombra e outra.
 * shiny: só vidro e metal refletem o céu (bem mais barato); senão, tudo recebe a luz dele.
 * grass: tufos por canteiro, folhas por tufo e até onde a grama 3D aparece.
 * sun, sky e env: força do sol, da luz do céu e dos reflexos.
 */
export const LEVELS = {
  low: { name: "Leve", ratio: 1.25, shadow: 1024, surface: 0, grass: null, leaves: 0, shadowEvery: 2, sun: 1, sky: 1, env: 0, exposure: 1.05 },
  medium: { name: "Médio", ratio: 1.6, shadow: 2048, surface: 1, grass: { tufts: 60, blades: 5, reach: 15 }, leaves: 42, shadowEvery: 2, shiny: true, sun: 1.22, sky: .95, env: .55, exposure: 1.02 },
  high: { name: "Alto", ratio: 2, shadow: 4096, surface: 2, grass: { tufts: 130, blades: 7, reach: 24 }, leaves: 95, shadowEvery: 1, sun: 1.22, sky: .5, env: .55, exposure: 1.02 }
};

/** Metros que cada repetição da textura cobre, na ordem de SURFACE. */
const SCALE = [1, 2.4, 2, 2.4, 1.6, 2.6, 2.2, 1.8, .5, 1.2, 1.6, 1.8, 1.4, 1, 1.8, 1];
const SIZE = 256;

// ---------- Desenho das texturas ----------
const hash = (x, y, s) => { const h = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return h - Math.floor(h); };
const mod = (a, n) => (a % n + n) % n;
/** Ruído suave que emenda nas bordas; n: quantas células cabem na textura. */
function noise(u, v, n, s, m = n) {
  const x = u * n, y = v * m, x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
  const a = fx * fx * (3 - 2 * fx), b = fy * fy * (3 - 2 * fy), at = (i, j) => hash(mod(x0 + i, n), mod(y0 + j, m), s);
  return (at(0, 0) * (1 - a) + at(1, 0) * a) * (1 - b) + (at(0, 1) * (1 - a) + at(1, 1) * a) * b;
}
const edge = (t, w) => Math.min(1, Math.min(t, 1 - t) / w); // 0 na junta, 1 no meio da peça

/** Cada textura devolve [altura, claridade (.5 = cor original), aspereza]. */
const DRAW = {
  [SURFACE.asphalt](u, v) {
    const grain = noise(u, v, 128, 1), stone = noise(u, v, 60, 2), patch = noise(u, v, 4, 3) * .6 + noise(u, v, 9, 4) * .4;
    const crack = Math.abs(noise(u, v, 5, 5) - .5) < .008 && patch > .5 ? 1 : 0;
    return [grain * .5 + stone * .5 - crack, .4 + (grain - .5) * .2 + (stone > .78 ? .1 : 0) + (patch - .5) * .16 - crack * .16, .9 - patch * .12];
  },
  [SURFACE.slabs](u, v) {
    const x = u * 2, y = v * 2, i = Math.floor(x), j = Math.floor(y), joint = Math.min(edge(x - i, .022), edge(y - j, .022));
    const grain = noise(u, v, 120, 6), stain = noise(u, v, 5, 7);
    return [joint * 2.2 + grain * .16, (.36 + hash(i, j, 8) * .08 + (grain - .5) * .1 + (stain - .5) * .13) * (.62 + joint * .38), .84];
  },
  [SURFACE.plaster](u, v) {
    const big = noise(u, v, 7, 9), mid = noise(u, v, 26, 10), fine = noise(u, v, 90, 11);
    return [mid * .5 + fine * .3, .49 + (big - .5) * .1 + (mid - .5) * .06 + (fine - .5) * .05, .9];
  },
  [SURFACE.brick](u, v) {
    const row = Math.floor(v * 8), x = u * 4 + (row % 2) * .5, i = mod(Math.floor(x), 4), joint = Math.min(edge(x - Math.floor(x), .045), edge(v * 8 - row, .09));
    const grain = noise(u, v, 80, 12), tone = hash(i, row, 13);
    return [joint * 1.8 + grain * .3, joint < .75 ? .6 + (grain - .5) * .08 : .39 + tone * .14 + (grain - .5) * .1, .88];
  },
  [SURFACE.grass](u, v) {
    // Folhinhas: ruído esticado e entortado, para não parecer uma trama.
    const bend = (noise(u, v, 9, 14) - .5) * .09, lean = (noise(u, v, 12, 15) - .5) * .07;
    const a = noise(mod(u + bend, 1), v, 84, 16, 26), b = noise(mod(u - lean, 1), mod(v + bend, 1), 58, 17, 34), fine = noise(u, v, 120, 18), patch = noise(u, v, 4, 19);
    const blade = Math.max(a, b * .94);
    return [blade * 1.5 + fine * .3, .2 + blade * .3 + (fine - .5) * .08 + (patch - .5) * .16, .95];
  },
  [SURFACE.sand](u, v) {
    const grain = noise(u, v, 128, 18), wave = noise(u, v, 6, 19, 16), pebble = noise(u, v, 40, 20);
    return [wave * 1.1 + grain * .4 + (pebble > .86 ? .8 : 0), .47 + (grain - .5) * .14 + (wave - .5) * .1 + (pebble > .86 ? .06 : 0), .95];
  },
  [SURFACE.concrete](u, v) {
    const big = noise(u, v, 5, 21), fine = noise(u, v, 100, 22), pore = noise(u, v, 48, 23);
    return [fine * .35 - (pore > .88 ? .6 : 0), .49 + (big - .5) * .12 + (fine - .5) * .07 - (pore > .88 ? .06 : 0), .86];
  },
  [SURFACE.fabric](u, v) {
    const x = Math.sin(u * Math.PI * 64), y = Math.sin(v * Math.PI * 64), weave = (Math.floor(u * 32) + Math.floor(v * 32)) % 2 ? Math.abs(x) : Math.abs(y);
    return [weave * .7, .45 + weave * .08, .95];
  },
  [SURFACE.wood](u, v) { // veios ao longo de u
    const wave = noise(u, v, 4, 24) * .12, rings = noise(u, mod(v + wave, 1), 3, 25, 34), fine = noise(u, v, 8, 26, 120);
    return [rings * .5 + fine * .3, .4 + rings * .14 + (fine - .5) * .1, .72];
  },
  [SURFACE.boards](u, v) {
    const row = Math.floor(v * 8), x = u * 2 + hash(row, 2, 27), joint = Math.min(edge(v * 8 - row, .05), edge(x - Math.floor(x), .008));
    const tone = hash(mod(Math.floor(x), 2), row, 28), rings = noise(u, v, 4, 29, 48), fine = noise(u, v, 10, 30, 128);
    return [joint * 1.1 + fine * .2, (.36 + tone * .12 + rings * .1 + (fine - .5) * .07) * (.55 + joint * .45), .6];
  },
  [SURFACE.tiles](u, v) { // telhas em fileiras; v desce o telhado
    const row = Math.floor(v * 6), x = u * 6 + (row % 2) * .5, i = mod(Math.floor(x), 6), fx = x - Math.floor(x), fy = v * 6 - row;
    const curve = Math.sin(fx * Math.PI), grain = noise(u, v, 90, 31), lip = Math.min(1, (1 - fy) / .1);
    return [curve * 2.6 * lip + fy * 1.4 + grain * .15, (.34 + curve * .12 + hash(i, row, 32) * .09 + (grain - .5) * .08) * (.6 + lip * .4) * (.86 + fy * .14), .75];
  },
  [SURFACE.leaf](u, v) {
    const a = noise(u, v, 22, 33), b = noise(u, v, 48, 34), clump = noise(u, v, 7, 35);
    return [a * 1.8 + b, .24 + a * .2 + b * .1 + clump * .1, .85];
  },
  [SURFACE.bark](u, v) { // sulcos ao longo de v
    const groove = noise(mod(u + (noise(u, v, 5, 36) - .5) * .12, 1), v, 22, 37, 5), fine = noise(u, v, 60, 38, 24);
    return [groove * 2.4 + fine * .5, .26 + groove * .32 + (fine - .5) * .12, .95];
  },
  [SURFACE.rock](u, v) {
    const big = noise(u, v, 5, 39), mid = noise(u, v, 14, 40), fine = noise(u, v, 70, 41), vein = Math.abs(noise(u, v, 6, 42) - .5) < .02 ? 1 : 0;
    return [big * 1.4 + mid * 1.2 + fine * .4 - vein, .34 + big * .12 + mid * .12 + (fine - .5) * .12 - vein * .08, .9];
  },
  [SURFACE.card](u, v) { // tufo de folhas; a "aspereza" guarda o recorte: 0 transparente, 1 folha
    let best = 0, light = .3, high = 0;
    for (let i = 0; i < 17; i++) {
      const a = i * 2.39996, r = Math.sqrt((i + .4) / 17) * .36, x = u - .5 - Math.cos(a) * r, y = v - .5 - Math.sin(a) * r, turn = a + hash(i, 1, 43) * 1.6;
      const along = (x * Math.cos(turn) + y * Math.sin(turn)) / .135, across = (y * Math.cos(turn) - x * Math.sin(turn)) / .062, d = along * along + across * across * (1 + Math.max(0, along) * 1.2);
      if (d < 1) { best = 1; light = .37 + hash(i, 2, 44) * .17 - Math.max(0, .12 - Math.abs(across)) * .5 + (1 - d) * .05; high = (1 - d) * 1.2 + i * .05; }
    }
    return [high, light, best];
  }
};

/** Uma imagem por textura: claridade, inclinação do relevo (x e y) e aspereza. */
function drawSurfaces() {
  const layers = SCALE.length, data = new Uint8Array(SIZE * SIZE * 4 * layers).fill(128), height = new Float32Array(SIZE * SIZE);
  for (let layer = 1; layer < layers; layer++) {
    const base = layer * SIZE * SIZE * 4;
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      const [h, light, rough] = DRAW[layer](x / SIZE, y / SIZE), i = y * SIZE + x;
      height[i] = h;
      data[base + i * 4] = Math.max(0, Math.min(255, light * 255));
      data[base + i * 4 + 3] = rough * 255;
    }
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      const at = (i, j) => height[mod(y + j, SIZE) * SIZE + mod(x + i, SIZE)], i = base + (y * SIZE + x) * 4;
      data[i + 1] = Math.max(0, Math.min(255, 127.5 + (at(-1, 0) - at(1, 0)) * 90));
      data[i + 2] = Math.max(0, Math.min(255, 127.5 + (at(0, -1) - at(0, 1)) * 90));
    }
  }
  const map = new THREE.DataArrayTexture(data, SIZE, SIZE, layers);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

// ---------- Texturas nos materiais ----------
const uniforms = { surfaceMap: { value: null } };
const textured = new Set();

/** Acrescenta as texturas a um material padrão. Só vale quando SURFACE_ON está ligado (níveis Médio e Alto). */
export function surfaceShader(shader) {
  Object.assign(shader.uniforms, uniforms);
  shader.vertexShader = `
    #ifdef SURFACE_ON
      attribute float surface; varying float vSurface; varying vec3 sPos; varying vec3 sNor; varying mat3 sMat;
    #endif
    #ifdef LEAVES
      attribute vec2 leaf; varying vec2 vLeaf;
    #endif
    ` + shader.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
    #ifdef SURFACE_ON
      vSurface = surface; sPos = position; sNor = normal;
      sMat = normalMatrix;
      #ifdef USE_INSTANCING
        sMat = normalMatrix * mat3(instanceMatrix);
      #endif
    #endif
    #ifdef LEAVES
      vLeaf = leaf;
    #endif`);
  shader.fragmentShader = `
    #ifdef SURFACE_ON
      uniform highp sampler2DArray surfaceMap; varying mat3 sMat;
      #ifdef LEAVES
        varying vec2 vLeaf;
      #endif
      varying float vSurface; varying vec3 sPos; varying vec3 sNor;
      const float SCALE[${SCALE.length}] = float[${SCALE.length}](${SCALE.map(s => s.toFixed(2)).join(", ")});
      const vec3 GRASS = vec3(.98, .84, .8); // tira o verde vivo demais da grama
      vec4 sTex = vec4(.5); vec3 sTint = vec3(1.); vec3 sSlope = vec3(0.);
      vec4 surfaceAt(vec2 at, int layer) {
        vec2 uv = at / SCALE[layer];
        vec4 t = texture(surfaceMap, vec3(uv, float(layer)));
        #if SURFACE_ON > 1
          t.r *= .82 + texture(surfaceMap, vec3(uv * .137, 3.)).r * .36; // de longe, a repetição não aparece
        #endif
        return t;
      }
    #endif
    ` + shader.fragmentShader
    .replace("#include <color_fragment>", `#include <color_fragment>
    #ifdef SURFACE_ON
      bool sOn = false;
      #ifdef LEAVES
        vec4 sGot = texture(surfaceMap, vec3(vLeaf, ${SURFACE.card}.));
        if (sGot.a < .5) discard;
        diffuseColor.rgb *= sGot.r * 2.;
      #elif defined(TERRAIN)
        sOn = true; // vSurface: 0 grama, 1 areia
        sTex = mix(surfaceAt(sPos.xz, ${SURFACE.grass}), surfaceAt(sPos.xz, ${SURFACE.sand}), clamp(vSurface, 0., 1.));
        sSlope = vec3(sTex.g - .5, 0., sTex.b - .5);
        sTint = mix(GRASS, vec3(1.), clamp(vSurface, 0., 1.));
      #else
        int sLayer = int(vSurface + .5);
        vec3 sAxis = abs(sNor);
        vec3 sU = vec3(1., 0., 0.), sV = vec3(0., 1., 0.); // direções da textura sobre a face
        if (sAxis.y > .6) {
          sV = vec3(0., 0., sNor.z < 0. ? -1. : 1.);
          if (sLayer == ${SURFACE.tiles} && sAxis.x > sAxis.z) { sU = vec3(0., 0., 1.); sV = vec3(sign(sNor.x), 0., 0.); } // as telhas descem o telhado
        } else if (sAxis.x > sAxis.z) sU = vec3(0., 0., 1.);
        vec4 sGot = surfaceAt(vec2(dot(sPos, sU), dot(sPos, sV)), max(sLayer, 1)); // lida sempre, para as distâncias saírem certas
        if (sLayer > 0) {
          sOn = true; sTex = sGot;
          if (sLayer == ${SURFACE.grass}) sTint = GRASS;
          vec2 slope = sTex.gb - .5;
          sSlope = sU * slope.x + sV * slope.y;
          if (sAxis.y < .6 && sLayer < ${SURFACE.leaf}) diffuseColor.rgb *= mix(.72, 1., smoothstep(-.1, 1.3, sPos.y)); // encontro da parede com o chão
        }
      #endif
      if (sOn) diffuseColor.rgb *= sTex.r * 2. * sTint;
    #endif`)
    .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
    #ifdef SURFACE_ON
      if (sOn) roughnessFactor = sTex.a;
    #endif`)
    .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
    #ifdef SURFACE_ON
      if (sOn) normal = normalize(normal + sMat * sSlope * 1.5);
    #endif
    #ifdef LEAVES
      normal = normalize(vNormal); // os dois lados da folha recebem a mesma luz
    #endif`);
}
/** Registra um material que recebe as texturas. ready: ele já chama surfaceShader por conta própria. */
export function withSurface(material, { ready = false, terrain = false, leaves = false } = {}) {
  if (!ready) material.onBeforeCompile = surfaceShader;
  if (terrain) material.defines = { ...material.defines, TERRAIN: 1 };
  if (leaves) material.defines = { ...material.defines, LEAVES: 1 };
  textured.add(material);
  return material;
}
withSurface(MATERIALS.solid);
withSurface(MATERIALS.flat);
withSurface(MATERIALS.leaf, { leaves: true });

// ---------- Céu refletido ----------
function drawReflections(renderer) {
  const scene = new THREE.Scene();
  const sky = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide,
    vertexShader: "varying vec3 v; void main(){ v = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `varying vec3 v; void main(){
      vec3 d = normalize(v);
      vec3 c = mix(vec3(1.05, 1.05, 1.), vec3(.25, .52, .95), pow(clamp(d.y, 0., 1.), .5));
      if (d.y < 0.) c = mix(vec3(.62, .66, .55), vec3(.24, .27, .22), clamp(-d.y * 2.5, 0., 1.));
      c += vec3(9., 7.6, 5.4) * smoothstep(.965, .995, dot(d, normalize(vec3(-.5, .72, .42))));
      gl_FragColor = vec4(c, 1.); }` }));
  scene.add(sky);
  // Silhueta de prédios no horizonte, para os vidros terem o que refletir.
  const tones = ["#c99a76", "#8fb0ba", "#cfc3a4", "#8da688"];
  for (let i = 0; i < 18; i++) {
    const a = i / 18 * Math.PI * 2, h = 4 + hash(i, 1, 30) * 9, box = new THREE.Mesh(new THREE.BoxGeometry(8, h, 2), new THREE.MeshBasicMaterial({ color: tones[i % 4] }));
    box.position.set(Math.cos(a) * 34, h / 2 - 1, Math.sin(a) * 34);
    box.lookAt(0, box.position.y, 0);
    if (i % 5) scene.add(box);
  }
  const maker = new THREE.PMREMGenerator(renderer), { texture } = maker.fromScene(scene, .01);
  maker.dispose();
  scene.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
  return texture;
}

export class Graphics {
  /** scenes: cenas que recebem os reflexos; resized: chamada com a nitidez máxima do nível. */
  constructor({ renderer, scene, sun, resized }) {
    Object.assign(this, { renderer, scene, sun, resized });
    this.night = 0;
    let saved = null;
    try { saved = localStorage.getItem(KEY); } catch { /* sem armazenamento: usa o padrão */ }
    this.set(Object.hasOwn(LEVELS, saved ?? "") ? saved : matchMedia("(pointer:coarse)").matches ? "medium" : "high", false);
  }
  set(level, save = true) {
    const l = this.level = LEVELS[level];
    this.id = level;
    if (save) try { localStorage.setItem(KEY, level); } catch { /* vale só até fechar */ }
    if (l.surface) uniforms.surfaceMap.value ??= drawSurfaces();
    if (uniforms.surfaceMap.value) {
      uniforms.surfaceMap.value.anisotropy = Math.min(l.surface > 1 ? 8 : 4, this.renderer.capabilities.getMaxAnisotropy());
      uniforms.surfaceMap.value.needsUpdate = true;
    }
    if (l.env) this.reflections ??= drawReflections(this.renderer);
    this.scene.environment = l.env && !l.shiny ? this.reflections : null;
    for (const material of textured) {
      if (material.defines.LEAVES) material.visible = !!l.surface; // no Leve a copa fica lisa
      if (l.surface) material.defines.SURFACE_ON = l.surface;
      else delete material.defines.SURFACE_ON;
      material.needsUpdate = true;
    }
    this.renderer.toneMappingExposure = l.exposure;
    const { shadow } = this.sun;
    if (shadow.mapSize.x !== l.shadow) {
      shadow.mapSize.set(l.shadow, l.shadow);
      shadow.map?.dispose();
      shadow.map = null;
    }
    this.shine();
    this.setNight(this.night);
    this.resized(l.ratio);
  }
  /** Vidro, metal e pintura só brilham quando há o que refletir. */
  shine() {
    const on = !!this.level.env, put = (material, roughness, metalness) => Object.assign(material, { roughness, metalness });
    for (const set of [MATERIALS, this.houses ?? {}]) {
      if (set.glass) put(set.glass, on ? .05 : .18, on ? .8 : .1);
      if (set.metal) put(set.metal, on ? .3 : .6, on ? .85 : 0);
      if (set.paint) put(set.paint, on ? .22 : .7, on ? .25 : 0);
      for (const name of ["glass", "metal", "paint"]) if (set[name]) {
        const map = this.level.shiny ? this.reflections : null;
        if (!set[name].envMap !== !map) set[name].needsUpdate = true;
        set[name].envMap = map;
      }
    }
  }
  setNight(k) {
    this.night = k;
    const power = this.level.env * (1 - k * .9);
    this.scene.environmentIntensity = power;
    for (const set of [MATERIALS, this.houses ?? {}]) for (const name of ["glass", "metal", "paint"]) if (set[name]) set[name].envMapIntensity = this.level.shiny ? power : 1;
  }
  /** O aparelho não está dando conta: grama mais rala e sombras menos vezes. Vale até trocar de nível ou recarregar. */
  ease() {
    const { grass, leaves, shadowEvery } = this.level;
    this.level = { ...this.level, grass: grass && { ...grass, tufts: Math.round(grass.tufts * .5), reach: grass.reach * .8 }, leaves: leaves * .65, shadowEvery: shadowEvery + 1 };
  }
}
