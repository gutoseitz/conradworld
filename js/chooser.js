// Tela "Escolha seu personagem": uma cena separada, com os personagens em fileiras.
import * as THREE from "three";
import { Kit } from "./kit.js";
import { Character, CHARACTERS } from "./character.js";

const SPACE = { width: 1.95, height: 2.85, middle: .8 }; // área de cada personagem, em metros

export class Chooser {
  constructor() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color("#8fd0ee");
    this.camera = new THREE.PerspectiveCamera(30, 1, .1, 60);
    this.scene.add(new THREE.HemisphereLight("#e4f4ff", "#a9b58c", 2.3));
    const sun = new THREE.DirectionalLight("#ffedc9", 2.6);
    sun.position.set(-3, 6, 7);
    this.scene.add(sun);

    const k = new Kit();
    k.cylinder(14, 14, .2, 0, -.32, 0, "#6fbf62", 48);
    this.ground = k.build();
    this.scene.add(this.ground);
    this.items = Object.entries(CHARACTERS).map(([id, { look }]) => {
      const base = new Kit().cylinder(.72, .78, .22, 0, -.11, 0, "#f4ecd8", 32).build();
      const ring = new Kit().cylinder(.77, .77, .05, 0, -.06, 0, "#5ce1b6", 32, { layer: "glow" }).build();
      const body = new Character(look);
      const spot = new THREE.Group();
      spot.add(base, ring, body.root);
      this.scene.add(spot);
      return { id, body, ring, spot, turn: 0 };
    });
  }

  select(id) {
    this.selected = id;
    this.since = 0;
  }

  /** frame: retângulo da lista na tela; cada boneco fica no meio do seu botão. */
  update(dt, width, height, frame, columns) {
    this.since += dt;
    for (const item of this.items) {
      const chosen = item.id === this.selected;
      item.ring.visible = chosen;
      item.body.waving = chosen && this.since < 1.6;
      // O escolhido dá uma volta devagar, para mostrar também as costas.
      const goal = chosen && this.since > 1.8 ? item.turn + dt * .8 : THREE.MathUtils.damp(item.turn % (Math.PI * 2), 0, 6, dt);
      item.turn = goal;
      item.body.root.rotation.y = goal;
      item.body.update(dt);
    }
    const count = this.items.length, rows = Math.ceil(count / columns);
    const cell = { width: frame.width / columns, height: frame.height / rows };
    const scale = Math.min(cell.height / SPACE.height, cell.width / SPACE.width); // pixels por metro
    this.ground.visible = rows === 1;
    this.items.forEach(({ spot }, i) => spot.position.set(
      (i % columns - (columns - 1) / 2) * cell.width / scale, ((rows - 1) / 2 - Math.floor(i / columns)) * cell.height / scale, 0));
    const { camera } = this;
    camera.aspect = width / height;
    camera.position.set(0, SPACE.middle + .5, height / scale / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    camera.lookAt(0, SPACE.middle, 0);
    camera.setViewOffset(width, height, width / 2 - frame.left - frame.width / 2, height / 2 - frame.top - frame.height / 2, width, height);
  }
}
