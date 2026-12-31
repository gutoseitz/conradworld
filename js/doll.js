// Peças de equipamento desenhadas no corpo e o boneco da tela de equipamentos.
import * as THREE from "three";
import { Kit } from "./kit.js";
import { Character, CHARACTERS } from "./character.js";

const SPACE = { width: 1.75, height: 3.1, middle: 1.22, slots: 176 }; // metros ocupados pelo boneco; pixels das duas colunas de lugares

/** Cada peça: em que partes do corpo vai e como é desenhada. "alien" tem cabeça e tronco mais largos. */
const DRAW = {
  head: { on: c => [c.head], draw(k, main, trim, alien) {
    const dome = new THREE.SphereGeometry(.505, 22, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    dome.scale(alien ? 1.16 : 1, .92, .96);
    const brim = new THREE.CylinderGeometry(.515, .525, .07, 24);
    brim.scale(alien ? 1.16 : 1, 1, .96);
    k.add(dome, main, 0, .47, -.01).add(brim, trim, 0, .47, -.01).round(.08, .16, .62, 0, .92, -.02, trim, .035);
  } },
  body: { on: c => [c.torso], draw(k, main, trim, alien) {
    const depth = alien ? .62 : .48;
    k.round(.7, .46, depth, 0, .33, 0, main, .1).round(.72, .06, depth + .02, 0, .13, 0, trim, .025);
    k.round(.07, .3, .03, 0, .36, depth / 2 + .005, trim, .012).round(.26, .07, .03, 0, .43, depth / 2 + .005, trim, .012);
    for (const s of [-1, 1]) k.round(.27, .15, .36, s * .38, .61, 0, main, .06).round(.28, .045, .37, s * .38, .55, 0, trim, .02);
  } },
  legs: { on: c => c.habit ? [c.habit.skirt] : c.legs.map(l => l.hip), draw(k, main, trim, alien, habit) {
    if (habit) return void k.cylinder(.372, .4, .15, 0, -.36, 0, main, 22).cylinder(.434, .447, .07, 0, -.64, 0, trim, 22); // faixas no vestido
    k.round(.295, .38, .345, 0, -.17, 0, main, .07).round(.3, .05, .35, 0, -.33, 0, trim, .02).round(.18, .14, .08, 0, -.42, .13, trim, .035);
  } },
  feet: { on: c => c.legs.map(l => l.knee), draw(k, main, trim, alien) {
    k.round(.27, .22, .29, 0, -.21, 0, main, .06).round(.285, .05, .305, 0, -.11, 0, trim, .02);
    k.round(alien ? .33 : .285, .18, alien ? .56 : .45, 0, -.35, alien ? .1 : .055, main, .06).round(alien ? .34 : .295, .05, alien ? .57 : .46, 0, -.42, alien ? .1 : .055, trim, .02);
  } },
  neck: { on: c => [c.torso], draw(k, main, trim, alien) {
    const z = alien ? .34 : .27;
    for (const s of [-1, 1]) k.round(.03, .24, .03, s * .09, .54, z - .01, "#ffd23f", .012, { rz: s * -.75 });
    k.add(new THREE.OctahedronGeometry(.075), main, 0, .43, z + .02).add(new THREE.OctahedronGeometry(.035), trim, 0, .43, z + .085, { layer: "glow" });
  } },
  ring: { on: c => [c.arms[1].elbow], draw(k, main, trim) {
    k.round(.2, .05, .21, 0, -.27, .01, "#ffd23f", .02).add(new THREE.OctahedronGeometry(.05), main, .02, -.27, .13).add(new THREE.OctahedronGeometry(.03), trim, .115, -.27, .01, { layer: "glow" });
  } }
};

export const LEATHER = "#d9a877"; // cor das peças simples, as únicas que não são de metal
/** Veste o personagem. colors: { lugar: [cor principal, cor do detalhe] }. A espada já faz parte do boneco. */
export function dress(character, colors) {
  for (const piece of character.outfit ?? []) {
    piece.removeFromParent();
    piece.traverse(o => o.geometry?.dispose());
  }
  character.outfit = [];
  const habit = !!character.habit, alien = !!character.root.getObjectByName("alien");
  for (const [slot, [main, trim]] of Object.entries(colors)) for (const part of DRAW[slot]?.on(character) ?? []) {
    const kit = new Kit();
    if (main !== LEATHER) kit.layer = "metal";
    DRAW[slot].draw(kit, main, trim, alien, habit);
    const piece = kit.build();
    part.add(piece);
    character.outfit.push(piece);
  }
}

/** Para onde aponta a linha de cada lugar. */
const ANCHORS = {
  head: c => [c.head, 0, .5, .3], neck: c => [c.torso, 0, .5, .25], body: c => [c.torso, .16, .28, .22], weapon: c => [c.arms[0].elbow, 0, -.28, .05],
  ring: c => [c.arms[1].elbow, 0, -.28, .08], legs: c => [c.legs[0].hip, 0, -.18, .16], feet: c => [c.legs[1].knee, 0, -.34, .2]
};

/** Cena separada, desenhada no lugar do mundo enquanto a tela de equipamentos está aberta. */
export class Doll {
  constructor(frame) {
    this.frame = frame; // elemento que mostra o boneco
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color("#1b4560");
    this.camera = new THREE.PerspectiveCamera(26, 1, .1, 60);
    this.scene.add(new THREE.HemisphereLight("#e4f4ff", "#8fa08c", 2.4));
    const sun = new THREE.DirectionalLight("#ffedc9", 2.6);
    sun.position.set(-3, 5, 7);
    this.scene.add(sun);
    this.scene.add(new Kit().cylinder(.85, .95, .16, 0, -.08, 0, "#f4ecd8", 36).cylinder(.97, .97, .04, 0, -.13, 0, "#5ce1b6", 36, { layer: "glow" }).build());
    this.turn = 0;
    this.point = new THREE.Vector3();
    let drag = null;
    frame.addEventListener("pointerdown", e => {
      if (e.target.closest("button")) return;
      drag = { id: e.pointerId, x: e.clientX };
      frame.setPointerCapture(e.pointerId);
    });
    frame.addEventListener("pointermove", e => {
      if (e.pointerId !== drag?.id) return;
      this.turn += (e.clientX - drag.x) * .012;
      drag.x = e.clientX;
    });
    for (const type of ["pointerup", "pointercancel"]) frame.addEventListener(type, e => { if (e.pointerId === drag?.id) drag = null; });
  }
  /** Copia o personagem escolhido e o que ele está vestindo. */
  wear(id, colors) {
    if (this.id !== id) {
      const { look } = CHARACTERS[id];
      if (this.body) this.body.setLook(look);
      else this.scene.add((this.body = new Character(look)).root);
      this.id = id;
    }
    this.armed = !!colors.weapon;
    dress(this.body, colors);
  }
  update(dt, width, height) {
    const { body, camera } = this, area = this.frame.getBoundingClientRect();
    if (!body || !area.width) return;
    const sword = this.armed || !!body.angel;
    body.still = 0; // sem mãos na cintura: elas apontam os lugares
    if (body.habit && sword) body.habit.hold[0] = 0; // solta o buquê com a mão da espada
    body.update(dt);
    body.root.rotation.y = this.turn;
    body.sword.visible = sword;
    if (sword && !body.angel) body.arms[0].elbow.rotation.set(-1.1, 0, -.25);

    const scale = Math.min(area.height / SPACE.height, (area.width - SPACE.slots) / SPACE.width); // pixels por metro
    camera.aspect = width / height;
    camera.position.set(0, SPACE.middle + .35, height / scale / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    camera.lookAt(0, SPACE.middle, 0);
    camera.setViewOffset(width, height, width / 2 - area.left - area.width / 2, height / 2 - area.top - area.height / 2, width, height);
    this.link(area, width, height);
  }
  /** Linhas entre os lugares e o corpo. */
  link(area, width, height) {
    this.scene.updateMatrixWorld();
    this.camera.updateMatrixWorld();
    for (const line of this.frame.querySelectorAll("line")) {
      const { slot } = line.dataset, [part, x, y, z] = ANCHORS[slot](this.body);
      const p = part.localToWorld(this.point.set(x, y, z)).project(this.camera);
      const box = this.frame.querySelector(`[data-slot="${slot}"]:not(line)`).getBoundingClientRect(), left = box.left + box.width / 2 < area.left + area.width / 2;
      const to = [(p.x + 1) / 2 * width - area.left, (1 - p.y) / 2 * height - area.top];
      line.setAttribute("x1", (left ? box.right : box.left) - area.left);
      line.setAttribute("y1", box.top + box.height / 2 - area.top);
      line.setAttribute("x2", to[0]);
      line.setAttribute("y2", to[1]);
    }
  }
}
