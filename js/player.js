import * as THREE from "three";

const WALK = 5.5, RUN = 9.5, JUMP = 9.6, GRAVITY = 21;

export class PlayerController {
  constructor(camera, character, world, domElement) {
    this.camera = camera;
    this.character = character;
    this.avatar = character.root;
    this.world = world;
    this.yaw = 0;
    this.pitch = -.2;
    this.verticalSpeed = 0;
    this.onGround = true;
    this.velocity = new THREE.Vector3();
    this.keys = {};
    this.joystick = { x: 0, y: 0 };
    this.focus = new THREE.Vector3();
    this.cameraDistance = 5.5;
    this.lookIdle = 10;
    this.onTap = null;
    this.boost = 0; // segundos restantes de velocidade extra
    this.pace = 1; // as botas deixam mais rápido
    this.busy = false; // parado enquanto dá um golpe de machado

    window.addEventListener("keydown", e => {
      this.keys[e.code] = true;
      if (e.code === "Space" || e.code.startsWith("Arrow")) e.preventDefault();
    });
    window.addEventListener("keyup", e => this.keys[e.code] = false);
    window.addEventListener("blur", () => this.keys = {});
    domElement.addEventListener("contextmenu", e => e.preventDefault());

    // Arrastar gira a câmera (dedo ou mouse); um toque curto vira "tap".
    let drag = null;
    domElement.addEventListener("pointerdown", e => {
      if (drag) return;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0, button: e.button };
      domElement.setPointerCapture(e.pointerId);
    });
    domElement.addEventListener("pointermove", e => {
      if (e.pointerId !== drag?.id) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag.moved += Math.hypot(dx, dy);
      drag.x = e.clientX; drag.y = e.clientY;
      if (drag.moved > 8) this.rotate(dx, dy);
    });
    domElement.addEventListener("pointerup", e => {
      if (e.pointerId !== drag?.id) return;
      if (drag.moved <= 8 && drag.button === 0) this.onTap?.(e.clientX, e.clientY, e.pointerType !== "mouse");
      drag = null;
    });
    domElement.addEventListener("pointercancel", e => { if (e.pointerId === drag?.id) drag = null; });
  }

  rotate(dx, dy) {
    this.yaw -= dx * .005;
    this.pitch = THREE.MathUtils.clamp(this.pitch - dy * .004, -1.15, .3);
    this.lookIdle = 0;
  }

  setJoystick(x, y) { this.joystick.x = x; this.joystick.y = y; }
  jump() { if (this.onGround && !this.busy) { this.verticalSpeed = JUMP; this.onGround = false; } }

  /** Direção pedida pelo teclado ou joystick (x: direita, y: frente). */
  input() {
    const k = this.keys;
    const x = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0);
    const y = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0);
    return { x: this.joystick.x || x, y: this.joystick.y || y };
  }

  update(dt) {
    const { x, y } = this.busy ? { x: 0, y: 0 } : this.input();
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    const wanted = new THREE.Vector3(cos * x - sin * y, 0, -sin * x - cos * y);
    if (wanted.lengthSq() > 1) wanted.normalize();
    const sprint = this.keys.ShiftLeft || this.keys.ShiftRight || Math.hypot(this.joystick.x, this.joystick.y) > .97;
    this.boost = Math.max(0, this.boost - dt);
    wanted.multiplyScalar((sprint ? RUN : WALK) * (this.boost > 0 ? 1.5 : 1) * this.pace);
    const grip = this.onGround ? 12 : 4;
    this.velocity.x = THREE.MathUtils.damp(this.velocity.x, wanted.x, grip, dt);
    this.velocity.z = THREE.MathUtils.damp(this.velocity.z, wanted.z, grip, dt);

    const pos = this.avatar.position;
    const oldX = pos.x, oldZ = pos.z;
    pos.x += this.velocity.x * dt;
    pos.z += this.velocity.z * dt;
    this.world.resolve(pos, .34, pos.y, false, c => !c.door); // portas abrem para o jogador
    this.world.keepOnIsland(pos);
    const speed = dt > 0 ? Math.hypot(pos.x - oldX, pos.z - oldZ) / dt : 0;

    if (wanted.lengthSq() > .1) {
      const diff = Math.atan2(wanted.x, wanted.z) - this.avatar.rotation.y;
      const shortest = Math.atan2(Math.sin(diff), Math.cos(diff));
      this.avatar.rotation.y += shortest * (1 - Math.exp(-14 * dt));
    }

    if (this.keys.Space) this.jump();
    const floor = this.world.floorAt(pos.x, pos.z, pos.y);
    if (this.onGround && pos.y - floor < .45) {
      pos.y = THREE.MathUtils.damp(pos.y, floor, 25, dt); // degraus e ladeiras suaves
      this.verticalSpeed = 0;
    } else {
      this.onGround = false;
      this.verticalSpeed -= GRAVITY * dt;
      pos.y += this.verticalSpeed * dt;
      const ceiling = this.world.ceilingAt(pos.x, pos.z, pos.y) - 1.95;
      if (this.verticalSpeed > 0 && pos.y > ceiling) { pos.y = ceiling; this.verticalSpeed = 0; }
      if (pos.y <= floor) { pos.y = floor; this.verticalSpeed = 0; this.onGround = true; }
    }
    this.character.update(dt, { speed: Math.min(speed, RUN), grounded: this.onGround });
    this.follow(dt, pos, 1.45, 5.5);
  }

  /** Câmera orbital que se aproxima quando há parede no caminho. */
  follow(dt, position, height, distance) {
    this.lookIdle += dt;
    const target = new THREE.Vector3(position.x, position.y + height, position.z);
    if (this.focus.distanceToSquared(target) > 100) this.focus.copy(target);
    this.focus.x = THREE.MathUtils.damp(this.focus.x, target.x, 18, dt);
    this.focus.y = THREE.MathUtils.damp(this.focus.y, target.y, 9, dt);
    this.focus.z = THREE.MathUtils.damp(this.focus.z, target.z, 18, dt);

    const dir = new THREE.Vector3(
      Math.sin(this.yaw) * Math.cos(this.pitch), -Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch));
    const free = this.world.clearDistance(this.focus, dir, distance);
    this.cameraDistance = free < this.cameraDistance ? free : THREE.MathUtils.damp(this.cameraDistance, free, 5, dt);
    this.world.focusDepth.value = this.cameraDistance;
    this.camera.position.copy(this.focus).addScaledVector(dir, this.cameraDistance);
    const ground = this.world.groundAt(this.camera.position.x, this.camera.position.z) + .35;
    this.camera.position.y = Math.max(this.camera.position.y, ground);
    this.camera.lookAt(this.focus);
  }
}
