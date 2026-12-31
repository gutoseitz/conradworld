// Corte de árvores e pedras: golpes, queda, toco, lascas e rebrota.
import * as THREE from "three";
import { Kit } from "./kit.js";

const HITS = 3, SWING = .5, IMPACT = .27, REACH = 1.35, WOOD = 6, STONE = 2;
const REGROW_MS = 3 * 60 * 1000;

export class Woodcutting {
  /** chopped: { id da árvore: horário do corte }, vindo do salvamento. */
  constructor(scene, world, controller, building, chopped, onGather) {
    Object.assign(this, { scene, world, controller, building, chopped, onGather });
    this.character = controller.character;
    this.target = null;
    this.forced = null; // alvo de combate, tem prioridade
    this.held = false;
    this.swing = null;
    this.falling = [];
    this.regrowClock = 0;

    const stump = Object.assign(new Kit(), { auto: true });
    stump.cylinder(.24, .3, .34, 0, .17, 0, "#7a5136", 9).cylinder(.2, .2, .02, 0, .35, 0, "#e3bd86", 9);
    this.stump = stump.build();
    const rubble = Object.assign(new Kit(), { auto: true });
    rubble.blob(.13, .1, .05, 0, "#87929b", { detail: 0 }).blob(.1, -.15, .04, .1, "#98a2aa", { detail: 0 }).blob(.08, 0, .03, -.16, "#87929b", { detail: 0 });
    this.rubble = rubble.build();

    this.chips = Array.from({ length: 24 }, () => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(.11, .04, .07), new THREE.MeshStandardMaterial({ color: "#e3bd86" }));
      mesh.visible = false;
      scene.add(mesh);
      return { mesh, velocity: new THREE.Vector3(), life: 0 };
    });

    for (const id of Object.keys(chopped)) {
      const tree = world.trees[id];
      if (tree) { this.setGeometry(tree, false); this.leaveStump(tree); }
      else delete chopped[id];
    }
  }

  // As árvores da ilha moram em poucas malhas, uma por região; aqui escondemos ou devolvemos os vértices de uma delas.
  setGeometry(tree, visible) {
    for (const part of tree.parts) { // tronco e copa, folhas
      const attribute = part.mesh.geometry.attributes.position, from = part.start * 3, size = part.count * 3;
      part.original ??= attribute.array.slice(from, from + size);
      if (visible) attribute.array.set(part.original, from);
      else for (let i = 0; i < size; i += 3) attribute.array.set([tree.x, tree.y, tree.z], from + i);
      attribute.addUpdateRange(from, size);
      attribute.needsUpdate = true;
    }
  }

  /** Transforma a árvore em um objeto solto, para poder balançar e cair. */
  detach(tree) {
    if (tree.mesh) return;
    const [body, ...leaves] = tree.parts.map(({ mesh, start, count }) => {
      const geometry = new THREE.BufferGeometry();
      for (const [name, { array, itemSize }] of Object.entries(mesh.geometry.attributes)) {
        geometry.setAttribute(name, new THREE.BufferAttribute(array.slice(start * itemSize, (start + count) * itemSize), itemSize));
      }
      geometry.translate(-tree.x, -tree.y, -tree.z);
      return new THREE.Mesh(geometry, mesh.material);
    });
    this.setGeometry(tree, false);
    tree.mesh = body;
    for (const mesh of leaves) { mesh.receiveShadow = true; body.add(mesh); }
    tree.mesh.position.set(tree.x, tree.y, tree.z);
    tree.mesh.castShadow = tree.mesh.receiveShadow = true;
    this.scene.add(tree.mesh);
  }

  leaveStump(tree) {
    tree.cut = true;
    tree.fullTop ??= tree.collider.top;
    const rock = tree.kind === "rock";
    tree.collider.top = rock ? tree.y - .5 : tree.y + .34; // baixo o bastante para passar por cima
    tree.stump = (rock ? this.rubble : this.stump).clone();
    tree.stump.position.set(tree.x, tree.y, tree.z);
    this.scene.add(tree.stump);
  }

  regrow() {
    for (const [id, time] of Object.entries(this.chopped)) {
      const tree = this.world.trees[id];
      const age = Date.now() - time;
      if (tree.mesh || (age >= 0 && age < REGROW_MS)) continue;
      // Espera o espaço ficar livre para não prender ninguém.
      const blocked = Math.hypot(tree.x - this.controller.avatar.position.x, tree.z - this.controller.avatar.position.z) < 4
        || this.world.colliders.some(c => (c.placed || c.vehicle) && Math.hypot(
          tree.x - (c.r ? c.x : (c.minX + c.maxX) / 2), tree.z - (c.r ? c.z : (c.minZ + c.maxZ) / 2)) < 2.6);
      if (blocked) continue;
      this.scene.remove(tree.stump);
      tree.stump = null;
      tree.cut = false;
      tree.hits = 0;
      tree.collider.top = tree.fullTop;
      this.setGeometry(tree, true);
      delete this.chopped[id];
    }
  }

  findTarget() {
    const p = this.controller.avatar.position;
    let best = null, distance = Infinity;
    for (const tree of [...this.world.trees, ...this.building.plantedTrees()]) {
      if (tree.cut || Math.abs(tree.y - p.y) > 1) continue;
      const d = Math.hypot(tree.x - p.x, tree.z - p.z) - tree.collider.r;
      if (d < REACH && d < distance) { best = tree; distance = d; }
    }
    return best;
  }

  throwChips(tree) {
    const p = this.controller.avatar.position;
    const dx = p.x - tree.x, dz = p.z - tree.z, d = Math.hypot(dx, dz) || 1;
    for (const chip of this.chips.filter(c => c.life <= 0).slice(0, 8)) {
      chip.life = .8;
      chip.mesh.visible = true;
      chip.mesh.position.set(tree.x + dx / d * tree.collider.r, tree.y + .95, tree.z + dz / d * tree.collider.r);
      chip.velocity.set(dx / d * 1.5 + (Math.random() - .5) * 3, 1.5 + Math.random() * 2.5, dz / d * 1.5 + (Math.random() - .5) * 3);
    }
  }

  impact(tree) {
    if (tree.hit) return tree.hit(); // inimigo
    this.throwChips(tree);
    this.detach(tree);
    tree.hits = (tree.hits ?? 0) + 1;
    tree.shake = 1;
    if (tree.hits < HITS) return;
    const p = this.controller.avatar.position;
    // Cai para o lado oposto ao do jogador.
    const axis = new THREE.Vector3(tree.z - p.z, 0, p.x - tree.x).normalize();
    this.falling.push({ tree, axis, time: 0 });
    if (tree.planted) {
      tree.cut = true;
      this.building.removePlanted(tree);
      this.scene.add(tree.mesh); // continua visível enquanto cai
    } else {
      this.leaveStump(tree);
      this.chopped[this.world.trees.indexOf(tree)] = Date.now();
    }
    // Uma muda plantada devolve só o que custou.
    const rock = tree.kind === "rock";
    this.onGather(rock ? "rock" : "tree", rock ? STONE : tree.planted ? tree.paid : WOOD, tree.planted);
  }

  update(dt, active) {
    this.target = active ? this.forced ?? this.findTarget() : null;
    if (active && this.held && !this.swing && this.target && this.controller.onGround) this.swing = { tree: this.target, time: 0, landed: false };
    if (!active) this.swing = null;

    if (this.swing) {
      const s = this.swing;
      s.time += dt;
      const avatar = this.controller.avatar;
      const diff = Math.atan2(s.tree.x - avatar.position.x, s.tree.z - avatar.position.z) - avatar.rotation.y;
      avatar.rotation.y += Math.atan2(Math.sin(diff), Math.cos(diff)) * (1 - Math.exp(-18 * dt));
      if (!s.landed && s.time >= IMPACT) { s.landed = true; this.impact(s.tree); }
      if (s.time >= SWING) this.swing = null;
    }
    this.controller.busy = !!this.swing;
    this.character.tool = this.swing?.tree.hit && this.hasSword?.() ? "sword" : "axe";
    this.character.swing = this.swing ? this.swing.time / SWING : null;

    if (this.swing) this.lastHit = this.swing.tree;
    const shaken = this.lastHit;
    if (shaken?.shake > 0 && shaken.mesh && !shaken.cut) {
      shaken.shake = Math.max(0, shaken.shake - dt * 2.5);
      shaken.mesh.rotation.z = Math.sin(shaken.shake * 28) * .04 * shaken.shake;
    }

    this.falling = this.falling.filter(fall => {
      fall.time += dt;
      const { tree, axis, time } = fall;
      const t = Math.min(1, time / .9);
      if (tree.kind === "rock") tree.mesh.scale.setScalar(Math.max(.001, 1 - time * 3)); // esfarela
      else tree.mesh.quaternion.setFromAxisAngle(axis, t * t * Math.PI * .47);
      if (time > 1.3 && tree.kind !== "rock") tree.mesh.scale.setScalar(Math.max(.001, 1 - (time - 1.3) / .4));
      if (time < 1.7) return true;
      this.scene.remove(tree.mesh);
      if (!tree.planted) tree.mesh.traverse(o => o.geometry?.dispose()); // a plantada usa o modelo compartilhado
      tree.mesh = null;
      return false;
    });

    for (const chip of this.chips) {
      if (chip.life <= 0) continue;
      chip.life -= dt;
      chip.velocity.y -= 12 * dt;
      chip.mesh.position.addScaledVector(chip.velocity, dt);
      chip.mesh.rotation.x += dt * 9;
      chip.mesh.rotation.y += dt * 7;
      chip.mesh.visible = chip.life > 0;
    }

    this.regrowClock += dt;
    if (this.regrowClock > 1) { this.regrowClock = 0; this.regrow(); }
  }
}
