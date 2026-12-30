// Vida da ilha: moradores que passeiam e conversam, e bichos que vagueiam.
import * as THREE from "three";
import { Character } from "./character.js";
import { SPECIES, makeGull, makeButterfly } from "./animals.js";
import { PIER, SEA } from "./world.js";

const TALK = 3.2, NPC_VIEW = 80, ANIMAL_VIEW = 60;
const turn = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

// loop: quarteirão [x, z] que o morador contorna; spot: lugar fixo [x, z, direção].
const PEOPLE = [
  { name: "Dona Lurdes", loop: [1, -1], look: { hair: "#c9c9c9", hairStyle: "bun", shirt: "#b567c4", trim: "#ffffff", pants: "#5a4a78", glasses: true },
    says: ["Bom dia, meu querido! Já passou na padaria?", "O pãozinho está quentinho!", "Leva um casaquinho, viu?"] },
  { name: "Seu Antônio", loop: [1, -1], reverse: true, look: { skin: "#c98f66", hair: "#d9d9d9", hairStyle: "hat", beard: true, shirt: "#7a9a5a", pants: "#6b5640" },
    says: ["Esta ilha já foi só mato, sabia?", "O farol fica lá no alto do morro. Vista linda!", "Cortou árvore? Fique tranquilo, ela cresce de novo."] },
  { name: "Bia", loop: [-1, -1], look: { skin: "#8a5a3c", hair: "#241915", hairStyle: "curly", shirt: "#ffc83d", trim: "#e8503f", stripe: true, pants: "#3f6fb0", shorts: true, shoe: "#e8503f" },
    says: ["Oi! Bora brincar na praça?", "Eu vi uma capivara perto da praia!", "Tem lotes livres no bairro novo. Constrói uma casa lá!"] },
  { name: "Rafa", loop: [-1, -1], reverse: true, look: { skin: "#f1c7a3", hair: "#b5532c", hairStyle: "cap", shirt: "#2a9d8f", pants: "#2c3440", backpack: "#8a4fc4", backpackDetail: "#ffd23f" },
    says: ["Esse jipe é seu? Que demais!", "Aperta Shift para correr!", "Vou jogar no GAMES, quer vir?"] },
  { name: "Camila", loop: [1, 1], look: { skin: "#d9a074", hair: "#2a1c17", hairStyle: "long", shirt: "#f08a9b", trim: "#ffffff", pants: "#e8e2d5", belt: "#8a5a3c" },
    says: ["Amei sua mochila!", "Estou indo comprar flores.", "O píer fica lindo a essa hora."] },
  { name: "Davi", loop: [1, 1], reverse: true, look: { skin: "#6f4630", hair: "#1c1412", hairStyle: "short", shirt: "#f4f5f7", trim: "#2f7df0", stripe: true, pants: "#2f7df0", shorts: true, beard: true },
    says: ["Correr faz bem! Vamos?", "Já dei dez voltas no quarteirão!", "Cuidado ao atravessar a rua!"] },
  { name: "Lia", loop: [-1, 1], look: { skin: "#f3cba8", hair: "#e3b45a", hairStyle: "long", shirt: "#7cc6e8", pants: "#c95a7e", shorts: true, shoe: "#ffd23f" },
    says: ["O Caramelo gosta muito de você!", "Os patinhos moram perto do lago.", "Oi, oi!"] },
  { name: "Padeiro Zé", spot: [6.6, -5.5, 0], look: { skin: "#d9a074", hair: "#3b2a20", shirt: "#ffffff", pants: "#4a5568", apron: "#e8503f", beard: true },
    says: ["Olha o pão de queijo!", "Fornada nova saindo agora!"] },
  { name: "Dona Nair", service: "market", spot: [15.6, -5.5, 0], look: { skin: "#a8714c", hair: "#2a1c17", hairStyle: "bun", shirt: "#f7efe0", trim: "#2a9d6f", pants: "#4a5568", apron: "#2a9d6f" },
    says: ["Pode chegar, freguês! Tem de tudo um pouco.", "Compro o que estiver sobrando na sua mochila!"] },
  { name: "Seu Osvaldo", service: "bank", spot: [-15.6, -5.5, 0], look: { skin: "#f1c7a3", hair: "#8d8d8d", shirt: "#1f3f73", trim: "#ffd23f", pants: "#26324a", belt: "#15181d", shoe: "#15181d", glasses: true },
    says: ["Mochila cheia? Eu guardo para você.", "No banco, suas coisas ficam seguras."] },
  { name: "Clara", spot: [-10.2, 14.2, Math.PI / 2], look: { skin: "#a8714c", hair: "#3a221a", hairStyle: "bun", shirt: "#4caf7a", pants: "#f0e6d2", glasses: true },
    says: ["Adoro o barulho da fonte.", "Já viu as borboletas por aqui?"] },
  { name: "Pescador Tião", spot: [1.8, PIER + 27.5, Math.PI / 2], rod: true, look: { skin: "#b97b52", hair: "#8d8d8d", hairStyle: "hat", beard: true, shirt: "#3f7fae", pants: "#8b7a55" },
    says: ["Shhh… o peixe está quase mordendo.", "O mar está bom hoje!", "Já pesquei um deste tamanho!"] }
];

const NURSE = { name: "Enfermeira Aurora", nurse: true, look: { skin: "#c98f66", hair: "#4a2a1e", hairStyle: "bun", shirt: "#ffffff", trim: "#2fae7d", pants: "#d8f3e8", shoe: "#ffffff", apron: "#ffb3c4", nurseCap: "#ffffff" },
  says: ["Descansem bastante, viu?", "A Axolina adora receber visitas!", "Desmaiou? A gente cuida de você aqui."] };

// [espécie, quantidade, x, z, raio do passeio]
const HERDS = [
  ["dog", 1, -14, 20, 6], ["cat", 1, -9, 9, 5], ["cat", 1, 14, 34, 5], ["cat", 1, 34, -13, 5],
  ["cow", 4, -58, 20, 9], ["sheep", 4, 58, 32, 9], ["pig", 3, 58, -20, 7], ["capybara", 4, -68, -17, 7],
  ["chicken", 5, 17, 55, 6], ["duck", 4, -66, 32, 5], ["rabbit", 3, -48, -46, 9], ["rabbit", 2, 47, 50, 8], ["sheep", 3, 24, 92, 8], ["rabbit", 3, -30, -84, 9], ["capybara", 3, -88, 48, 6], ["crab", 7, 0, 0, 0],
  ["sheep", 4, -40, 150, 8], ["cow", 3, 150, 62, 8], ["pig", 3, -28, -150, 7], ["duck", 5, 106, 112, 5], ["rabbit", 4, -158, 40, 8], ["capybara", 4, 82, 98, 6]
];

export class Life {
  constructor(scene, world, controller, vehicles) {
    Object.assign(this, { scene, world, controller, vehicles });
    this.time = 0;
    this.people = PEOPLE.map((data, i) => this.createPerson(data, i));
    const { nurse, pet: bed, facing } = world.hospital;
    this.people.push(this.createPerson({ ...NURSE, spot: [nurse.x, nurse.z, facing] }, this.people.length));
    this.animals = [];
    for (const [type, count, x, z, range] of HERDS) for (let i = 0; i < count; i++) {
      const spec = SPECIES[type];
      let home = [x, z];
      if (spec.beach) {
        const a = .5 + i * .9, r = world.coastRadius(a) - 5;
        home = [Math.cos(a) * r, Math.sin(a) * r];
      }
      this.animals.push(this.createAnimal(type, i, ...home, spec.beach ? 5 : range));
    }
    const p = controller.avatar.position;
    this.pet = this.createAnimal("caramelo", 0, p.x + 1.6, p.z + 1.2, 0);
    this.pet.follows = true;
    this.pet.side = 1;
    this.animals.push(this.pet);

    this.healer = this.createAnimal("axolina", 0, bed.x, bed.z, 0);
    this.healer.root.rotation.y = facing;
    this.animals.push(this.healer);

    this.gulls = Array.from({ length: 9 }, (_, i) => {
      const gull = makeGull();
      scene.add(gull.root);
      return { ...gull, angle: i * 2.1, radius: 78 + i * 13, height: 17 + (i % 4) * 4, speed: (.07 + (i % 3) * .015) * (i % 2 ? 1 : -1) };
    });
    const flowers = [[-14, 14], [-9, 10], [-19, 18], [-15, 21], [40, 8], [-41, -7], [12, 47], [50, 30]];
    this.butterflies = flowers.map(([x, z], i) => {
      const b = makeButterfly(["#ff9d3c", "#5aa9f0", "#f06aa5", "#ffe04f"][i % 4]);
      scene.add(b.root);
      return { ...b, x, z, seed: i * 1.7 };
    });
    this.bubble = document.querySelector("#speech");
    this.speaker = null;
  }

  createPerson(data, i) {
    const body = new Character(data.look), root = body.root;
    this.scene.add(root);
    const person = { ...data, body, root, line: i, stuck: 0, talk: 0, radius: .3, height: 2.15, rate: 1.25 + (i % 3) * .2 };
    if (data.loop) {
      const [sx, sz] = data.loop;
      person.path = [[5.6, 5.6], [22.8, 5.6], [22.8, 22.8], [5.6, 22.8]].map(([x, z]) => new THREE.Vector3(x * sx, 0, z * sz));
      if (data.reverse) person.path.reverse();
      person.next = 1;
      root.position.lerpVectors(person.path[0], person.path[1], .35 + (i % 3) * .2);
    } else {
      root.position.set(data.spot[0], 0, data.spot[1]);
      person.home = root.position.clone();
      root.rotation.y = data.spot[2];
    }
    if (data.rod) {
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(.012, .025, 2.4, 6), new THREE.MeshStandardMaterial({ color: "#7a5136" }));
      rod.position.set(0, -.2, .95);
      rod.rotation.x = 1.15;
      body.arms[0].elbow.add(rod);
    }
    root.position.y = this.world.groundAt(root.position.x, root.position.z);
    return person;
  }

  createAnimal(type, i, x, z, range) {
    const spec = SPECIES[type], model = spec.make(i);
    const a = i * 2.4, spread = range * .55;
    model.root.position.copy(this.world.freeSpot(x + Math.cos(a) * spread, z + Math.sin(a) * spread));
    model.root.rotation.y = Math.random() * 6;
    this.scene.add(model.root);
    if (range && spec.swims) model.root.position.set(x, SEA, z); // selvagem: nasce dentro do lago
    return { ...spec, ...model, says: spec.sound, type, home: new THREE.Vector3(x, 0, z), range,
      wait: Math.random() * 4, target: null, phase: Math.random() * 6, speedNow: 0, walk: 0, line: i, inWater: !!(range && spec.swims), pace: spec.speed, stuck: 0 };
  }

  /** Move em direção a um ponto, desviando do que for sólido. Devolve a velocidade real. */
  move(who, target, speed, dt, face = true) {
    const p = who.root.position, dx = target.x - p.x, dz = target.z - p.z, d = Math.hypot(dx, dz);
    if (d < .01 || dt <= 0) return 0;
    const angle = Math.atan2(dx, dz), oldX = p.x, oldZ = p.z;
    if (face) who.root.rotation.y += turn(who.root.rotation.y, angle) * (1 - Math.exp(-7 * dt));
    const step = Math.min(d, speed * dt);
    p.x += dx / d * step;
    p.z += dz / d * step;
    this.settle(who, dt);
    const real = Math.hypot(p.x - oldX, p.z - oldZ) / dt;
    who.stuck = real < speed * .35 ? who.stuck + dt : 0;
    return Math.min(real, speed);
  }
  settle(who, dt) {
    const p = who.root.position;
    if (who.inWater) { // fica nadando perto da margem, ao alcance de uma cápsula
      const lake = this.world.nearestLake(p.x, p.z), dx = p.x - lake.x, dz = p.z - lake.z, d = Math.hypot(dx, dz) || .01;
      const r = THREE.MathUtils.clamp(d, lake.r - 5, lake.r - (who.angry || who.down ? .8 : 2)); // lutando, chega até a margem
      p.set(lake.x + dx / d * r, SEA - .12 + Math.sin(this.time * 1.8 + who.line + who.home.x) * .06, lake.z + dz / d * r);
      return;
    }
    this.world.resolve(p, who.radius, p.y, false, who.follows ? c => !c.door : undefined);
    this.world.keepOnIsland(p, who.beach ? 1.5 : 3);
    p.y = THREE.MathUtils.damp(p.y, this.world.floorAt(p.x, p.z, p.y), 18, dt);
  }

  /** Perigo próximo: o jipe em movimento (todos fogem) ou o jogador (só os ariscos). */
  threat(who) {
    const p = who.root.position, car = this.vehicles.vehicle.position;
    if (this.vehicles.driving && Math.abs(this.vehicles.speed) > 2 && car.distanceTo(p) < 5.5) return car;
    const player = this.controller.avatar.position;
    return who.shy && !this.vehicles.driving && player.distanceTo(p) < 3 ? player : null;
  }
  flee(who, from, speed, dt) {
    const p = who.root.position, away = p.clone().sub(from).setY(0);
    if (away.lengthSq() < .01) away.set(1, 0, 0);
    who.target = null;
    who.wait = .3;
    return this.move(who, away.normalize().multiplyScalar(3).add(p), speed, dt);
  }

  updatePerson(person, dt, playing) {
    const { root, body } = person, player = this.controller.avatar.position;
    const near = playing && !this.vehicles.driving && root.position.distanceTo(player) < TALK;
    let speed = 0;
    // Depois de uma boa conversa o morador segue o caminho.
    if (near) person.talk += dt;
    else if (root.position.distanceTo(player) > TALK + 2) person.talk = 0;
    const danger = this.threat(person);
    const listening = near && (person.talk < 9 || person.chatting) || person.chatting;
    if (danger) speed = this.flee(person, danger, 4.5, dt);
    else if (listening) {
      root.rotation.y += turn(root.rotation.y, Math.atan2(player.x - root.position.x, player.z - root.position.z)) * (1 - Math.exp(-6 * dt));
    } else if (person.path) {
      const goal = person.path[person.next];
      speed = this.move(person, goal, person.rate, dt);
      if (Math.hypot(goal.x - root.position.x, goal.z - root.position.z) < .5) person.next = (person.next + 1) % 4;
      else if (person.stuck > 1.5) { // caminho bloqueado: dá meia-volta
        person.path.reverse();
        person.next = (4 - person.next) % 4;
        person.stuck = 0;
      }
    } else {
      if (person.home.distanceTo(root.position) > .4) speed = this.move(person, person.home, person.rate, dt);
      else root.rotation.y += turn(root.rotation.y, person.spot[2]) * (1 - Math.exp(-4 * dt));
    }
    body.waving = !person.rod && listening && person.talk < 1.8;
    if (person.rod || listening) body.still = 0;
    body.update(dt, { speed });
    if (person.rod) { body.arms[0].shoulder.rotation.x = -.7; body.arms[0].elbow.rotation.x = -.5; }
    return near;
  }

  /** Cada companheiro anda de um lado do jogador. */
  besidePlayer(side, wide = 0) {
    const { position, rotation } = this.controller.avatar, far = 1.5 + wide;
    if (wide) { // os grandes ficam à esquerda da tela e um pouco à frente, sem tampar a câmera
      const { yaw } = this.controller, sin = Math.sin(yaw), cos = Math.cos(yaw);
      return new THREE.Vector3(position.x - cos * far - sin * .8, 0, position.z + sin * far - cos * .8);
    }
    return new THREE.Vector3(position.x + Math.cos(rotation.y) * side * far, 0, position.z - Math.sin(rotation.y) * side * far);
  }

  updateAnimal(animal, dt, playing) {
    const { root } = animal, p = root.position, player = this.controller.avatar.position;
    if (animal.held) return false; // preso na cápsula
    const danger = this.threat(animal), battle = animal.mind?.(dt);
    let speed = 0;
    if (battle !== undefined) speed = battle; else
    if (animal.scared > 0) { animal.scared -= dt; speed = this.flee(animal, player, 4.5, dt); } else
    if (danger && !animal.follows) speed = this.flee(animal, danger, 4 + animal.pace, dt);
    else if (animal.follows) {
      const wide = animal.radius > .7 ? animal.radius - .45 : 0, gap = Math.hypot(player.x - p.x, player.z - p.z) - wide;
      const place = this.besidePlayer(animal.side, wide), away = wide ? Math.hypot(place.x - p.x, place.z - p.z) > (animal.speedNow > .3 ? .3 : 1.1) : gap > (animal.speedNow > .3 ? 1.9 : 2.8);
      if (gap > 30 || animal.stuck > 4) {
        const yaw = this.controller.yaw; // reaparece atrás da câmera
        p.copy(this.world.freeSpot(player.x + Math.sin(yaw) * 9, player.z + Math.cos(yaw) * 9));
        animal.stuck = 0;
      } else if (away) speed = this.move(animal, place, THREE.MathUtils.clamp(1.5 + (gap - 1.6) * 2.4, wide ? 2.5 : 0, 13), dt);
      else { this.settle(animal, dt); animal.stuck = 0; }
    } else if (animal.target) {
      speed = this.move(animal, animal.target, animal.pace, dt, !animal.sideways);
      if (animal.sideways) root.rotation.y += turn(root.rotation.y, Math.atan2(animal.target.x - p.x, animal.target.z - p.z) + Math.PI / 2) * (1 - Math.exp(-7 * dt));
      if (Math.hypot(animal.target.x - p.x, animal.target.z - p.z) < .3 || animal.stuck > 1) {
        animal.target = null;
        animal.stuck = 0;
        animal.wait = 1.5 + Math.random() * 6;
      }
    } else if ((animal.wait -= dt) < 0) {
      const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * animal.range;
      const goal = new THREE.Vector3(animal.home.x + Math.cos(a) * r, 0, animal.home.z + Math.sin(a) * r);
      const shore = this.world.shoreDistance(goal.x, goal.z);
      if (animal.inWater) { // próximo ponto ao longo da margem
        const lake = this.world.nearestLake(p.x, p.z), at = Math.atan2(p.z - lake.z, p.x - lake.x) + (Math.random() < .5 ? .35 : -.35);
        animal.target = new THREE.Vector3(lake.x + Math.cos(at) * (lake.r - 3), 0, lake.z + Math.sin(at) * (lake.r - 3));
      } else if (animal.beach ? shore > 2 && shore < 9 : shore > 9) animal.target = goal;
    }

    // Animação
    animal.speedNow = speed;
    const damp = THREE.MathUtils.damp;
    animal.walk = damp(animal.walk, Math.min(1, speed / animal.pace), 10, dt);
    animal.phase += dt * (speed > .05 ? 3 + speed * 4.5 / Math.max(.6, animal.height) : 0);
    const w = animal.walk, t = this.time + animal.line * 3;
    animal.legs.forEach((leg, i) => {
      const diagonal = animal.legs.length === 4 ? (i === 0 || i === 3) : i === 0;
      leg.rotation.x = Math.sin(animal.phase + (diagonal ? 0 : Math.PI)) * .6 * w;
    });
    if (animal.head) {
      // Parado, às vezes abaixa a cabeça para comer ou bicar.
      const eating = speed < .05 && !animal.follows && animal.type !== "dog" && Math.sin(t * .5) > .2;
      const dip = eating ? (animal.peck ? .7 + Math.sin(t * 11) * .35 : .5 + Math.sin(t * 4) * .07) : 0;
      animal.head.rotation.x = damp(animal.head.rotation.x, dip, animal.peck ? 14 : 4, dt);
      animal.head.rotation.y = eating ? 0 : Math.sin(t * .7) * .3 * (1 - w);
    }
    if (animal.tail) {
      const excited = animal.type === "dog" || animal.follows;
      animal.tail.rotation.z = Math.sin(t * (excited ? 13 : 2)) * (excited ? .5 : .2);
    }
    if (animal.hop || animal.sideways) root.children[0].position.y = Math.abs(Math.sin(animal.phase)) * (animal.hop ?? .03) * w;
    if (animal.inWater && speed < .05) this.settle(animal, dt); // continua boiando
    if (animal.wings) for (const { side, mesh } of animal.wings) mesh.rotation.y = side * (Math.sin(t * (7 + w * 9)) * .45 + .15);
    if (animal.joy > 0) { // pulinhos de alegria
      animal.joy -= dt;
      root.children[0].position.y = Math.abs(Math.sin(animal.joy * 7)) * .4;
    }
    if (animal.hop && animal.head) animal.head.position.y = .3 + root.children[0].position.y;
    return playing && !animal.follows && !animal.wild && animal.says && !this.vehicles.driving && p.distanceTo(player) < 1.9 + animal.radius;
  }

  /** Balão de fala preso à cabeça de quem está falando. */
  speak(speaker, dt, camera) {
    if (this.quiet) speaker = null; // a janela de conversa está aberta
    if (speaker !== this.speaker) {
      this.speaker = speaker;
      if (speaker) {
        const [name, text] = this.bubble.children;
        name.textContent = speaker.name;
        text.textContent = speaker.says[speaker.line++ % speaker.says.length];
        this.lineTime = 0;
      }
    }
    if (speaker && (this.lineTime += dt) > 4.5) {
      this.bubble.children[1].textContent = speaker.says[speaker.line++ % speaker.says.length];
      this.lineTime = 0;
    }
    let visible = false;
    if (speaker) {
      const v = speaker.root.position.clone();
      v.y += speaker.height + .15;
      camera.updateMatrixWorld();
      v.project(camera);
      visible = v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1.1;
      const x = THREE.MathUtils.clamp((v.x + 1) / 2 * innerWidth, 120, innerWidth - 120);
      const y = Math.max(76, (1 - v.y) / 2 * innerHeight);
      this.bubble.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
    }
    this.bubble.classList.toggle("hidden", !visible);
  }

  update(dt, playing, camera) {
    this.time += dt;
    const focus = playing ? this.controller.avatar.position : new THREE.Vector3();
    const player = this.controller.avatar.position;
    let speaker = null, best = Infinity;
    const consider = (who, wants) => {
      const d = who.root.position.distanceTo(player);
      if (wants && d < best) { best = d; speaker = who; }
    };
    // O que está longe não aparece nem gasta processamento.
    // Um bicho grande encostado na câmera some por um instante, para não tampar a tela.
    const covers = ({ size = 1, height, root: { position: p } }) => size > 1.4 && Math.hypot(camera.position.x - p.x, camera.position.y - p.y - height / 2, camera.position.z - p.z) < size * .85;
    const awake = (who, view) => {
      const near = who.follows || who.root.position.distanceTo(focus) < view;
      who.root.visible = near && !(playing && covers(who));
      return near;
    };
    for (const person of this.people) if (awake(person, NPC_VIEW)) consider(person, this.updatePerson(person, dt, playing));
    for (const animal of this.animals) if (awake(animal, ANIMAL_VIEW)) consider(animal, this.updateAnimal(animal, dt, playing));

    // Dá um espacinho entre o jogador e quem encostar nele.
    if (playing && !this.vehicles.driving) for (const who of [...this.people, ...this.animals]) {
      if (!who.root.visible) continue;
      const p = who.root.position, dx = p.x - player.x, dz = p.z - player.z, d = Math.hypot(dx, dz), min = who.radius + .32;
      if (d < min && Math.abs(p.y - player.y) < 1) { p.x += dx / (d || 1) * (min - d); p.z += dz / (d || 1) * (min - d); }
    }

    // De vez em quando o Caramelo late, se ninguém estiver conversando.
    if (!speaker && playing && !this.vehicles.driving && this.time % 22 < 2.2) speaker = this.pet;
    this.speak(speaker, dt, camera);

    for (const g of this.gulls) {
      g.angle += g.speed * dt;
      const wave = Math.sin(this.time * .5 + g.radius);
      g.root.position.set(Math.cos(g.angle) * g.radius, g.height + wave * 2, Math.sin(g.angle) * g.radius);
      g.root.rotation.set(0, -g.angle + (g.speed < 0 ? Math.PI : 0), -Math.sign(g.speed) * .2, "YXZ");
      const flap = Math.sin(this.time * 7 + g.radius) * (wave > -.2 ? .5 : .08) + .1;
      g.wings[0].rotation.z = -flap;
      g.wings[1].rotation.z = flap;
    }
    for (const b of this.butterflies) {
      const t = this.time * .6 + b.seed;
      const x = b.x + Math.sin(t) * 2.2 + Math.sin(t * 2.3) * .6, z = b.z + Math.cos(t * .8) * 2.2;
      b.root.position.set(x, this.world.groundAt(x, z) + 1 + Math.sin(t * 3.1) * .35, z);
      b.root.rotation.y = t * 1.3;
      const flap = Math.sin(this.time * 18 + b.seed) * .9;
      b.wings[0].rotation.z = -flap;
      b.wings[1].rotation.z = flap;
    }
  }
}
