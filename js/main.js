import * as THREE from "three";
import { World } from "./world.js";
import { Character, CHARACTERS } from "./character.js";
import { Chooser } from "./chooser.js";
import { PlayerController } from "./player.js";
import { BuildingSystem, CATALOG, PALETTE } from "./building.js";
import { Woodcutting } from "./woodcutting.js";
import { VehicleSystem } from "./vehicles.js";
import { Life } from "./life.js";
import { Survival } from "./survival.js";
import { inHospitalLot } from "./homes.js";
import { POWERS } from "./skills.js";
import { Graphics, LEVELS } from "./graphics.js";
import { Meadow } from "./meadow.js";
import { loadGame, saveGame, resetGame } from "./save.js";

const mount = document.querySelector("#game-canvas");
const scene = new THREE.Scene();
scene.fog = new THREE.Fog("#cdeaf6", 90, 330);

const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, .25, 1000);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.05;
mount.appendChild(renderer.domElement);

// Confere o tamanho real da área do jogo a cada quadro: ao girar o iPhone, o evento
// "resize" pode chegar com a medida antiga e deixar a imagem cortada.
let viewWidth = 0, viewHeight = 0;
function fitScreen() {
  const width = mount.clientWidth, height = mount.clientHeight;
  if (!width || !height || (width === viewWidth && height === viewHeight)) return;
  viewWidth = width; viewHeight = height;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height, false); // o CSS mantém o canvas do tamanho da tela
}
fitScreen();

const skyLight = new THREE.HemisphereLight("#d6efff", "#b9c39a", 2.2);
scene.add(skyLight);
const sun = new THREE.DirectionalLight("#ffedc9", 2.9);
const SUN_OFFSET = new THREE.Vector3(-.5, .72, .42).normalize().multiplyScalar(90);
const SHADOW_SIZE = 45;
sun.castShadow = true;
sun.shadow.camera.left = sun.shadow.camera.bottom = -SHADOW_SIZE;
sun.shadow.camera.right = sun.shadow.camera.top = SHADOW_SIZE;
sun.shadow.camera.near = 10; sun.shadow.camera.far = 190;
sun.shadow.bias = -.0004; sun.shadow.normalBias = .04;
scene.add(sun, sun.target);

// A sombra acompanha o jogador, em passos de um pixel do mapa para não tremer.
const sunRight = new THREE.Vector3(0, 1, 0).cross(SUN_OFFSET).normalize();
const sunUp = SUN_OFFSET.clone().cross(sunRight).normalize();
function moveSun(center) {
  const texel = SHADOW_SIZE * 2 / sun.shadow.mapSize.x;
  const a = Math.round(center.dot(sunRight) / texel) * texel - center.dot(sunRight);
  const b = Math.round(center.dot(sunUp) / texel) * texel - center.dot(sunUp);
  sun.target.position.copy(center).addScaledVector(sunRight, a).addScaledVector(sunUp, b);
  sun.position.copy(sun.target.position).add(SUN_OFFSET);
}

const world = new World(scene);
renderer.shadowMap.autoUpdate = false; // quem decide é o laço principal
const adapt = { step: 0, before: 0, stopped: false }; // ajuste automático de qualidade
let pixelRatio = 1, frames = 0, frameTime = 0, frameCount = 0;
const graphics = new Graphics({ renderer, scene, sun, resized(max) {
  pixelRatio = Math.min(devicePixelRatio, max);
  frames = frameTime = 0;
  Object.assign(adapt, { step: 0, before: 0, stopped: false });
  renderer.setPixelRatio(pixelRatio);
} });
graphics.houses = world.houseMaterials;
graphics.shine();
sun.intensity = 2.9 * graphics.level.sun;
skyLight.intensity = 2.2 * graphics.level.sky;
const saveData = loadGame();
let wood = saveData.wood ?? 12;
if (!Object.hasOwn(CHARACTERS, saveData.character ?? "")) saveData.character = "carlo";
const character = new Character(CHARACTERS[saveData.character].look);
const player = character.root;
player.rotation.order = "YXZ";
scene.add(player);

const controller = new PlayerController(camera, character, world, renderer.domElement);
const building = new BuildingSystem(scene, camera, renderer.domElement, world, cost => wood >= cost, (change, piece) => {
  addWood(change);
  survival.built(piece);
});
building.avatar = player;
// Peças antigas no terreno onde agora fica o hospital: a madeira volta para o jogador.
const kept = (saveData.placed || []).filter(i => !inHospitalLot(i.x, i.z));
for (const i of saveData.placed || []) if (!kept.includes(i)) wood += i.paid ?? 0;
building.restore(kept);
const vehicles = new VehicleSystem(scene, controller, world, saveData.car);
player.position.copy(world.freeSpot(saveData.player?.x ?? 0, saveData.player?.z ?? 8));
player.rotation.y = Math.PI;
let playing = false;
saveData.chopped ??= {};
const life = new Life(scene, world, controller, vehicles);
const woodcutting = new Woodcutting(scene, world, controller, building, saveData.chopped, (...args) => survival.gathered(...args));
let buildMode = false;

const $ = selector => document.querySelector(selector);
const toastEl = $("#toast");
let toastTimer;
function toast(message) {
  toastEl.textContent = message;
  toastEl.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove("show"), 1800);
}
function updateWood() {
  $("#wood-count").textContent = `Madeira: ${wood}`;
}
function addWood(amount) {
  if (!amount) return;
  wood += amount;
  updateWood();
  const chip = $(".inventory-chip");
  chip.classList.remove("bump");
  void chip.offsetWidth; // reinicia a animação
  chip.classList.add("bump");
}
function persist() {
  saveData.wood = wood;
  saveData.player = { x: player.position.x, z: player.position.z };
  saveData.car = { x: vehicles.vehicle.position.x, z: vehicles.vehicle.position.z, r: vehicles.vehicle.rotation.y };
  saveData.placed = building.placed;
  const ok = saveGame(saveData);
  $("#save-status").textContent = ok ? "● Salvamento ativo" : "● Falha ao salvar";
  $("#save-status").style.color = ok ? "#c4f5dd" : "#ffb4a8";
}
updateWood();

function showPanel(id) {
  document.querySelectorAll(".panel").forEach(panel => panel.classList.add("hidden"));
  $( "#" + id).classList.remove("hidden");
}
const survival = new Survival({
  scene, world, controller, vehicles, building, life, woodcutting, saveData, toast, addWood, persist,
  graphics, lights: { sun, sky: skyLight }, getWood: () => wood, playing: () => playing
});
const meadow = new Meadow(scene, world, building, graphics);
woodcutting.hasSword = () => !!survival.gear.worn.weapon;
if (survival.state.stats.wood || survival.state.day > 1) $("#play-button").textContent = `CONTINUAR SOBREVIVÊNCIA · DIA ${survival.state.day}`;
function play(survive) {
  $("#start-overlay").classList.add("hidden");
  playing = true;
  survival.start(survive);
  // Prepara desde já os materiais com as luzes da noite, para o jogo não engasgar ao escurecer.
  survival.lantern.visible = survival.fireLight.visible = true;
  renderer.compile(scene, camera);
  survival.lantern.visible = survival.fireLight.visible = false;
  if (survive) survival.banner("Proteja a Ilha Conrad!", "As Sombras apagaram o farol. Cumpra as missões para acendê-lo");
  else toast("Modo livre: explore à vontade!");
}
// No iPhone, só o jogo aberto pela Tela de Início fica sem as barras do Safari.
if (/iPhone|iPod/.test(navigator.userAgent) && !navigator.standalone) {
  $("#start-note").textContent = "📲 Tela cheia: Compartilhar › Adicionar à Tela de Início";
}
// ---------- Escolha de personagem ----------
let chooser = null, choosing = null, picked = saveData.character;
function pick(id) {
  picked = id;
  chooser.select(id);
  document.querySelectorAll("[data-character]").forEach(b => {
    b.classList.toggle("selected", b.dataset.character === id);
    b.setAttribute("aria-pressed", b.dataset.character === id);
  });
  $("#choose-button").textContent = `JOGAR COM ${CHARACTERS[id].name.toUpperCase()}`;
}
function openChooser(done) {
  chooser ??= new Chooser();
  choosing = { done, playing };
  playing = false; // o jogo fica pausado durante a escolha
  $("#game").classList.add("choosing");
  $("#character-overlay").classList.remove("hidden");
  pick(saveData.character);
}
function closeChooser(confirmed) {
  const { done, playing: resume } = choosing;
  choosing = null;
  playing = resume;
  $("#game").classList.remove("choosing");
  $("#character-overlay").classList.add("hidden");
  if (!confirmed) return;
  if (picked !== saveData.character) {
    saveData.character = picked;
    character.setLook(CHARACTERS[picked].look);
    survival.gear.total(); // veste de novo no corpo novo
  }
  persist();
  done?.();
}
$("#character-list").innerHTML = Object.entries(CHARACTERS).map(([id, { name }]) =>
  `<button data-character="${id}"><b>${name}<small>${POWERS[id].icon} ${POWERS[id].name}</small></b></button>`).join("");
$("#character-list").addEventListener("click", e => {
  const button = e.target.closest("[data-character]");
  if (button) pick(button.dataset.character);
});
$("#choose-button").addEventListener("click", () => closeChooser(true));
$("#choose-back").addEventListener("click", () => closeChooser(false));
$("#character-button").addEventListener("click", () => {
  $("#menu-panel").classList.add("hidden");
  openChooser();
});
$("#play-button").addEventListener("click", () => openChooser(() => play(true)));
$("#free-button").addEventListener("click", () => openChooser(() => play(false)));
function openBag() {
  survival.renderBag();
  showPanel("inventory-panel");
  $("#inventory-panel").scrollTop = 0;
}
$("#inventory-button").addEventListener("click", () => openBag());
$("#gear-button").addEventListener("click", () => { if (playing) survival.gear.show(); });
$("#menu-button").addEventListener("click", () => showPanel("menu-panel"));
document.querySelectorAll("[data-close]").forEach(btn => btn.addEventListener("click", () => {
  $("#" + btn.dataset.close).classList.add("hidden");
}));
// ---------- Construção ----------
function setBuildMode(value) {
  buildMode = value;
  building.setEnabled(value);
  $("#build-button").classList.toggle("active", value);
  $("#build-bar").classList.toggle("hidden", !value);
  if (value) showPanel("build-panel");
  else $("#build-panel").classList.add("hidden");
}
function choosePiece(piece) {
  building.setPiece(piece);
  document.querySelectorAll("[data-piece]").forEach(b => b.classList.toggle("selected", b.dataset.piece === piece));
  const spec = CATALOG[piece];
  $("#build-current").textContent = spec ? `${spec.icon} ${spec.name} · ${spec.cost} 🪵` : "🔨 Demolir";
  $("#colors").classList.toggle("hidden", !spec?.paint);
}
const groups = Map.groupBy ? Map.groupBy(Object.entries(CATALOG), ([, p]) => p.group) : Object.entries(CATALOG).reduce((map, e) => map.set(e[1].group, [...(map.get(e[1].group) ?? []), e]), new Map());
$("#build-list").innerHTML = [...groups].map(([name, list]) => `<h3>${name}</h3><div class="build-options">${list.map(([key, p]) =>
  `<button data-piece="${key}">${p.icon} ${p.name}<small>${p.cost} 🪵</small></button>`).join("")}</div>`).join("");
$("#colors").innerHTML = PALETTE.map((color, i) => `<button data-color="${i}" style="background:${color}" aria-label="Cor ${i + 1}"></button>`).join("");
$("#colors").addEventListener("click", e => {
  const { color } = e.target.dataset;
  if (color === undefined) return;
  building.color = +color;
  document.querySelectorAll("[data-color]").forEach(b => b.classList.toggle("selected", b.dataset.color === color));
});
$("#build-list").addEventListener("click", e => {
  const button = e.target.closest("[data-piece]");
  if (!button) return;
  choosePiece(button.dataset.piece);
  $("#build-panel").classList.add("hidden"); // libera a tela para mirar
});
choosePiece("cabin");
$("[data-color]").classList.add("selected");
$("#build-button").addEventListener("click", () => setBuildMode(!buildMode));
$("#pieces-button").addEventListener("click", () => showPanel("build-panel"));
$("#remove-button").addEventListener("click", () => choosePiece(building.piece === "remove" ? "cabin" : "remove"));
$("#undo-button").addEventListener("click", () => toast(building.undo() ? "Desfeito! Madeira devolvida" : "Nada para desfazer"));
controller.onTap = (x, y, touch) => {
  if (buildMode && !vehicles.driving) toast(building.tap(x, y, touch));
};
// Cortar: segure o botão ou a tecla F perto de uma árvore.
const chopButton = $("#chop-button");
let action = null;
function pressAction() {
  woodcutting.held = true;
  action?.run?.();
}
chopButton.addEventListener("pointerdown", e => { e.preventDefault(); pressAction(); });
for (const type of ["pointerup", "pointercancel", "blur"]) window.addEventListener(type, () => woodcutting.held = false);
window.addEventListener("keydown", e => { if (e.code === "KeyF" && playing && !survival.screenOpen && !e.repeat) pressAction(); });
window.addEventListener("keyup", e => { if (e.code === "KeyF") woodcutting.held = false; });
// Tira o foco dos botões para o Espaço pular em vez de clicar de novo.
document.addEventListener("click", () => document.activeElement?.blur());
window.addEventListener("keydown", e => { if (e.code === "KeyE" && playing && !survival.screenOpen && !e.repeat) $("#vehicle-button").click(); });
$("#vehicle-button").addEventListener("click", () => {
  if (!vehicles.driving && !vehicles.near) return toast(`🚙 Chegue perto do jipe para entrar. Ele está ${vehicles.whereabouts()}`);
  const driving = vehicles.toggle();
  $("#vehicle-button").classList.toggle("active", driving);
  toast(driving ? "Você entrou no jipe! Dirija com WASD ou o joystick." : "Você saiu do jipe.");
});
$("#jump-button").addEventListener("pointerdown", e => { e.preventDefault(); controller.jump(); });
$("#graphics").innerHTML = Object.entries(LEVELS).map(([id, { name }]) => `<button data-graphics="${id}">${name}</button>`).join("");
function showGraphics() {
  document.querySelectorAll("[data-graphics]").forEach(b => {
    b.classList.toggle("selected", b.dataset.graphics === graphics.id);
    b.setAttribute("aria-pressed", b.dataset.graphics === graphics.id);
  });
}
$("#graphics").addEventListener("click", e => {
  const id = e.target.closest("button")?.dataset.graphics;
  if (!id || id === graphics.id) return;
  graphics.set(id);
  showGraphics();
  toast(`🎨 Gráficos: ${LEVELS[id].name}`);
});
showGraphics();
$("#reset-button").addEventListener("click", () => {
  if (confirm("Apagar construções e progresso salvo neste navegador?")) {
    resetting = true; // evita salvar de novo ao recarregar
    resetGame();
    location.reload();
  }
});

// Joystick touch
const zone = $("#joystick-zone");
const base = $("#joystick-base");
const knob = $("#joystick-knob");
let joyPointer = null;
function joystickMove(e) {
  const rect = base.getBoundingClientRect();
  const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
  const max = rect.width * .34;
  let dx = e.clientX - cx, dy = e.clientY - cy;
  const length = Math.hypot(dx, dy);
  if (length > max) { dx *= max / length; dy *= max / length; }
  knob.style.transform = `translate(${dx}px,${dy}px)`;
  controller.setJoystick(dx / max, -dy / max);
}
zone.addEventListener("pointerdown", e => { joyPointer = e.pointerId; zone.setPointerCapture(joyPointer); joystickMove(e); });
zone.addEventListener("pointermove", e => { if (e.pointerId === joyPointer) joystickMove(e); });
function stopJoy() { joyPointer = null; knob.style.transform = ""; controller.setJoystick(0, 0); }
zone.addEventListener("pointerup", stopJoy);
zone.addEventListener("pointercancel", stopJoy);

// Resolução adaptativa: em aparelhos lentos reduz os pixels para manter a fluidez.
function adaptQuality(ms) {
  if (ms > 250 || document.hidden || adapt.stopped) return; // janela em segundo plano não conta
  frames++; frameTime += ms;
  if (frames < 75) return;
  const average = frameTime / frames;
  frames = frameTime = 0;
  // A cada dois passos confere se ajudou. Se nem os primeiros ajudaram, o limite é do aparelho
  // (como a economia de bateria do iPhone, que trava em 30 quadros): devolve a qualidade.
  if (adapt.step && adapt.step % 2 === 0 && average > adapt.before * .93) {
    if (adapt.step === 2) graphics.set(graphics.id, false);
    adapt.stopped = true;
    return;
  }
  if (average < 19.5) return; // perto de 60 quadros por segundo
  if (adapt.step % 2 === 0) adapt.before = average;
  adapt.step++;
  if (adapt.step % 3 === 0) graphics.ease();
  else if (pixelRatio > .85) {
    pixelRatio = Math.max(.85, pixelRatio * .86);
    renderer.setPixelRatio(pixelRatio);
  } else if (adapt.step > 8) adapt.stopped = true;
}

let lastTime = performance.now();
let saveClock = 0;
function animate(now) {
  requestAnimationFrame(animate);
  fitScreen();
  const dt = Math.min((now - lastTime) / 1000, .04);
  adaptQuality(now - lastTime);
  lastTime = now;
  if (choosing) {
    chooser.update(dt, viewWidth, viewHeight, $("#character-list").getBoundingClientRect(), viewHeight > viewWidth ? 2 : Object.keys(CHARACTERS).length);
    chooser.scene.environment = graphics.level.shiny ? null : scene.environment;
    chooser.scene.environmentIntensity = .5;
    renderer.render(chooser.scene, chooser.camera);
    return;
  }
  if (!playing) {
    // Passeio de câmera na tela inicial.
    const a = now * .00006 + .6;
    camera.position.set(Math.sin(a) * 58, 27, Math.cos(a) * 58);
    camera.lookAt(0, 3, 0);
    character.update(dt);
    moveSun(new THREE.Vector3());
  } else {
    if (vehicles.driving) vehicles.update(dt);
    else controller.update(dt);
    moveSun(player.position);
    woodcutting.update(dt, !vehicles.driving);
    building.update(dt, vehicles.driving);
    survival.update(dt);
    $("#vehicle-button").classList.toggle("far", !vehicles.driving && !vehicles.near);
    const near = woodcutting.target?.hit ? null : woodcutting.target;
    action = survival.action(near);
    woodcutting.forced = action?.target ?? null;
    const shown = action ?? (near && (near.kind === "rock" ? { icon: "⛏️", label: "Quebrar" } : { icon: "🪓", label: "Cortar" }));
    chopButton.classList.toggle("hidden", !shown);
    $("#look-hint").classList.toggle("hidden", !!shown);
    if (shown) {
      const [icon, label] = chopButton.children;
      if (icon.textContent !== shown.icon) icon.textContent = shown.icon;
      if (label.textContent !== shown.label) label.textContent = shown.label;
    }
  }
  life.update(dt, playing, camera);
  if (playing) survival.wilds.render(camera);
  if (playing) meadow.update(dt, player.position);
  world.update(dt, camera, graphics.level);
  saveClock += dt;
  if (saveClock > 5) { persist(); saveClock = 0; }
  renderer.shadowMap.needsUpdate = frameCount++ % graphics.level.shadowEvery === 0;
  if (playing && survival.gear.open) survival.gear.draw(dt, viewWidth, viewHeight, renderer);
  else renderer.render(scene, camera);
}
requestAnimationFrame(animate);

let resetting = false;
window.addEventListener("beforeunload", () => { if (!resetting) persist(); });
document.addEventListener("visibilitychange", () => { if (document.hidden && !resetting) persist(); });

if ("serviceWorker" in navigator && location.protocol !== "file:") {
  window.addEventListener("load", () => navigator.serviceWorker.register("./service-worker.js").catch(console.warn));
}
