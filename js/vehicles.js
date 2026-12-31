import * as THREE from "three";
import { Kit } from "./kit.js";

const REACH = 1.5; // até que distância da lataria dá para entrar
const SEAT = new THREE.Vector3(.42, .1, -.3);

export class VehicleSystem {
  constructor(scene, controller, world, saved) {
    this.controller = controller;
    this.character = controller.character;
    this.player = controller.avatar;
    this.world = world;
    this.driving = false;
    this.speed = 0;
    this.steer = 0;
    this.vehicle = this.createJeep();
    this.vehicle.rotation.order = "YXZ";
    this.vehicle.position.set(saved?.x ?? 2.1, 0, saved?.z ?? 2);
    this.vehicle.rotation.y = saved?.r ?? Math.PI;
    scene.add(this.vehicle);
    this.colliders = [0, 1].map(() => ({ x: 0, z: 0, r: 1, bottom: 0, top: 1.2, vehicle: true }));
    world.colliders.push(...this.colliders);
    this.settle(1);
  }

  createJeep() {
    const RED = "#e8483c", DARK = "#2b333d", car = new THREE.Group();
    const k = new Kit(), seat = { layer: "solid" };
    k.layer = "paint"; // lataria com brilho
    k.round(1.75, .3, 3.7, 0, .5, 0, DARK, .08);                    // chassi
    k.round(1.95, .5, 1.35, 0, .85, 1.2, RED, .12);                 // capô
    k.round(1.95, .5, .75, 0, .85, -1.5, RED, .1);                  // traseira
    for (const s of [-1, 1]) {
      k.round(.14, .42, 1.9, s * .905, .8, -.2, RED, .06);          // portas
      k.round(.03, .06, .22, s * .98, .92, -.45, "#f4f5f7", .012);
      k.round(.42, .16, 1.1, s * .92, .93, 1.2, DARK, .06);         // para-lamas
      k.round(.42, .16, 1.1, s * .92, .93, -1.25, DARK, .06);
      k.cylinder(.15, .15, .06, s * .62, .9, 1.88, "#fff3c4", 16, { rx: Math.PI / 2, layer: "glow" });
      k.round(.22, .12, .05, s * .72, .92, -1.88, "#ff3b30", .02, { layer: "glow" });
      k.cylinder(.045, .045, 1.15, s * .82, 1.55, -1.05, DARK, 8);  // santantônio
      k.cylinder(.035, .035, .72, s * .82, 1.4, .53, DARK, 8, { rx: -.2 });
      k.round(.55, .16, .6, s * .42, .76, -.38, "#4a3a31", .06, seat);    // bancos
      k.round(.55, .68, .15, s * .42, 1.1, -.76, "#4a3a31", .06, { rx: -.12, ...seat });
      k.round(.07, .16, .2, s * 1.03, 1.18, .55, DARK, .03);        // retrovisores
    }
    k.cylinder(.045, .045, 1.68, 0, 2.12, -1.05, DARK, 8, { rz: Math.PI / 2 });
    k.cylinder(.035, .035, 1.68, 0, 1.75, .46, DARK, 8, { rz: Math.PI / 2 });
    k.round(1.75, .28, .16, 0, 1.03, .5, DARK, .05);                // painel
    for (let i = -2; i <= 2; i++) k.round(.08, .26, .04, i * .16, .87, 1.875, DARK, .015);
    k.round(1.95, .18, .2, 0, .52, 1.95, "#aeb8c2", .07, { layer: "metal" });
    k.round(1.95, .18, .2, 0, .52, -1.95, "#aeb8c2", .07, { layer: "metal" });
    k.round(.55, .17, .03, 0, .72, -1.89, "#f4f5f7", .012);
    k.cylinder(.4, .4, .22, 0, 1.12, -1.98, "#1c2127", 18, { rx: Math.PI / 2, ...seat }); // estepe
    k.cylinder(.2, .2, .24, 0, 1.12, -1.98, "#d6dce2", 12, { rx: Math.PI / 2, layer: "metal" });
    car.add(k.build());

    const steering = new THREE.Mesh(new THREE.TorusGeometry(.19, .028, 8, 20), new THREE.MeshStandardMaterial({ color: "#1c2127" }));
    steering.position.set(.42, 1.17, .3);
    steering.rotation.x = -.35;
    car.add(steering);
    this.steeringWheel = steering;

    this.wheels = [];
    for (const x of [-.92, .92]) for (const z of [-1.25, 1.2]) {
      const pivot = new THREE.Group();
      pivot.position.set(x, .43, z);
      const w = new Kit();
      const side = { rz: Math.PI / 2 };
      w.cylinder(.43, .43, .32, 0, 0, 0, "#1c2127", 20, side);
      w.cylinder(.25, .25, .34, 0, 0, 0, "#d6dce2", 14, { ...side, layer: "metal" });
      w.cylinder(.09, .09, .37, 0, 0, 0, RED, 8, side);
      for (let i = 0; i < 5; i++) {
        const a = i / 5 * Math.PI * 2;
        w.cylinder(.045, .045, .355, 0, Math.cos(a) * .16, Math.sin(a) * .16, DARK, 6, side);
      }
      const spin = w.build();
      pivot.add(spin);
      car.add(pivot);
      this.wheels.push({ pivot, spin, front: z > 0 });
    }
    return car;
  }

  /** O jogador está ao lado do jipe, sem parede no meio? */
  get near() {
    const p = this.player.position, car = this.vehicle.position, r = this.vehicle.rotation.y;
    const dx = p.x - car.x, dz = p.z - car.z;
    const side = Math.abs(dx * Math.cos(r) - dz * Math.sin(r)) - .98, along = Math.abs(dx * Math.sin(r) + dz * Math.cos(r)) - 1.98;
    return Math.hypot(Math.max(0, side), Math.max(0, along)) < REACH && Math.abs(p.y - car.y) < 1.6 && !this.world.wallBetween(p, car);
  }
  /** Onde está o jipe, visto pela câmera: "a 40 m, à esquerda". */
  whereabouts() {
    const p = this.player.position, car = this.vehicle.position, dx = car.x - p.x, dz = car.z - p.z;
    const turn = Math.atan2(dx, dz) - this.controller.yaw - Math.PI; // 0: à frente; positivo: à esquerda
    const way = ["à frente", "à esquerda", "atrás de você", "à direita"][(Math.round(turn / (Math.PI / 2)) % 4 + 4) % 4];
    return `a ${Math.max(1, Math.round(Math.hypot(dx, dz)))} m, ${way}`;
  }

  toggle() {
    this.driving = !this.driving;
    if (this.driving) {
      this.controller.velocity.set(0, 0, 0);
      this.controller.yaw = this.vehicle.rotation.y + Math.PI;
      this.sit(0);
    } else {
      this.speed = 0;
      const r = this.vehicle.rotation.y;
      // Sai pelo lado do motorista ou no espaço livre mais próximo.
      const p = this.vehicle.position;
      this.player.rotation.set(0, r, 0);
      this.player.position.copy(this.world.freeSpot(p.x + Math.cos(r) * 1.7, p.z - Math.sin(r) * 1.7));
      this.controller.verticalSpeed = 0;
      this.controller.onGround = true;
    }
    return this.driving;
  }

  sit(dt) {
    this.vehicle.updateMatrixWorld();
    this.player.position.copy(SEAT).applyMatrix4(this.vehicle.matrixWorld);
    this.player.quaternion.copy(this.vehicle.quaternion);
    this.character.update(dt, { sitting: true, steer: this.steer });
  }

  /** Apoia as quatro rodas no terreno e atualiza a colisão do carro. */
  settle(blend) {
    const car = this.vehicle, p = car.position, r = car.rotation.y;
    const fx = Math.sin(r), fz = Math.cos(r);
    const h = (f, s) => this.world.groundAt(p.x + fx * f + fz * s, p.z + fz * f - fx * s);
    const front = h(1.2, 0), back = h(-1.2, 0), left = h(0, .9), right = h(0, -.9);
    const lerp = THREE.MathUtils.lerp;
    p.y = lerp(p.y, (front + back) / 2, blend);
    car.rotation.x = lerp(car.rotation.x, Math.atan2(back - front, 2.4), blend);
    car.rotation.z = lerp(car.rotation.z, Math.atan2(left - right, 1.8), blend);
    this.colliders.forEach((c, i) => {
      const f = i ? .95 : -.95;
      c.x = p.x + fx * f; c.z = p.z + fz * f;
      c.bottom = p.y; c.top = p.y + 1.15;
    });
  }

  update(dt) {
    if (!this.driving) return;
    const { x, y } = this.controller.input();
    const damp = THREE.MathUtils.damp;
    const braking = this.controller.keys.Space || y * this.speed < -.1;
    const target = this.controller.keys.Space ? 0 : y > 0 ? y * 18 : y * 7;
    this.speed = damp(this.speed, target, braking ? 4 : Math.abs(y) > .05 ? 1.3 : 1, dt);
    this.steer = damp(this.steer, x, 8, dt);

    const car = this.vehicle, p = car.position;
    const turn = THREE.MathUtils.clamp(this.speed / 6, -1, 1) * (1 - Math.abs(this.speed) / 45);
    car.rotation.y -= this.steer * turn * 1.75 * dt;
    const fx = Math.sin(car.rotation.y), fz = Math.cos(car.rotation.y);
    p.x += fx * this.speed * dt;
    p.z += fz * this.speed * dt;

    let hit = 0;
    for (const f of [.95, -.95]) {
      const probe = new THREE.Vector3(p.x + fx * f, 0, p.z + fz * f);
      const bx = probe.x, bz = probe.z;
      this.world.resolve(probe, 1, p.y, true);
      this.world.keepOnIsland(probe, 5, false);
      p.x += probe.x - bx; p.z += probe.z - bz;
      hit += Math.hypot(probe.x - bx, probe.z - bz);
    }
    if (hit > .001) this.speed *= Math.exp(-6 * dt);

    this.settle(1 - Math.exp(-16 * dt));
    for (const { pivot, spin, front } of this.wheels) {
      if (front) pivot.rotation.y = -this.steer * .45;
      spin.rotation.x += this.speed * dt / .43;
    }
    this.steeringWheel.rotation.z = this.steer * 1.4;
    this.sit(dt);

    // A câmera volta para trás do carro quando o jogador não está olhando em volta.
    if (this.controller.lookIdle > 1.2 && Math.abs(this.speed) > 1) {
      const diff = car.rotation.y + Math.PI - this.controller.yaw;
      this.controller.yaw += Math.atan2(Math.sin(diff), Math.cos(diff)) * (1 - Math.exp(-3 * dt));
    }
    this.controller.follow(dt, p, 1.6, 8);
  }
}
