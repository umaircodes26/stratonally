import * as THREE from "three";
import { GLTFLoader } from "./assets/vendor/three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "./assets/vendor/three/addons/environments/RoomEnvironment.js";
import { MeshoptDecoder } from "./assets/vendor/three/addons/libs/meshopt_decoder.module.js";

const dialog = document.createElement("dialog");
dialog.className = "sculpture-dialog";
dialog.setAttribute("aria-labelledby", "sculpture-title");
dialog.innerHTML = `
  <div class="sculpture-heading">
    <h2 class="label" id="sculpture-title">Straton Ally 3D sculpture</h2>
    <form method="dialog"><button class="gal-btn-ghost" autofocus>Close</button></form>
  </div>
  <div class="sculpture-stage">
    <img src="assets/logo.png" alt="Straton Ally brand mark">
    <canvas hidden tabindex="0" aria-label="Three-dimensional brand sculpture. Use arrow keys to rotate."></canvas>
    <p class="mono" role="status"></p>
  </div>`;
document.body.append(dialog);

const stage = dialog.querySelector(".sculpture-stage");
const canvas = dialog.querySelector("canvas");
const status = dialog.querySelector("[role='status']");
const inline = document.querySelector("[data-inline-sculpture]");
if (inline) inline.replaceChildren(stage);
const motion = matchMedia("(prefers-reduced-motion: reduce)");
let initialize;
let draw;
let visible = true;

async function prepareSculpture() {
  status.textContent = "Loading sculpture…";
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.4;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  const generator = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = generator.fromScene(room, 0.04);
  scene.environment = environment.texture;
  room.dispose();
  generator.dispose();

  const key = new THREE.DirectionalLight(0xffedc1, 4);
  key.position.set(-3, 4, 5);
  const rim = new THREE.DirectionalLight(0xffffff, 3);
  rim.position.set(3, 1, -2);
  const group = new THREE.Group();
  scene.add(group, key, rim, new THREE.HemisphereLight(0xffffff, 0x244b36, 2));

  const modelUrl = new URL("./assets/hero-sculpture.glb", import.meta.url).href;
  const { scene: model } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(modelUrl);
  const bounds = new THREE.Box3().setFromObject(model);
  const size = bounds.getSize(new THREE.Vector3());
  model.position.sub(bounds.getCenter(new THREE.Vector3()));
  group.scale.setScalar(2 / Math.max(size.x, size.y, size.z));
  group.add(model);

  let frame;
  let angle = -0.18;
  let tilt = 0;
  let pointerAngle = 0;
  const render = () => {
    group.rotation.set(tilt, angle + pointerAngle, 0);
    renderer.render(scene, camera);
  };
  const animate = () => {
    angle += 0.018;
    render();
    frame = requestAnimationFrame(animate);
  };
  draw = () => {
    cancelAnimationFrame(frame);
    if ((!dialog.open && !visible) || canvas.hidden) return;
    const { width, height } = stage.getBoundingClientRect();
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.position.z = camera.aspect < 0.8 ? 5.2 : 4.5;
    camera.updateProjectionMatrix();
    render();
    if (!motion.matches && !document.hidden) frame = requestAnimationFrame(animate);
  };
  new ResizeObserver(draw).observe(stage);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    draw();
  }).observe(stage);
  document.addEventListener("visibilitychange", draw);
  motion.addEventListener("change", draw);
  canvas.addEventListener("pointermove", (event) => {
    if (event.pointerType === "touch") return;
    pointerAngle = (event.offsetX / canvas.clientWidth - 0.5) * 0.8;
    tilt = (event.offsetY / canvas.clientHeight - 0.5) * 0.28;
    render();
  });
  canvas.addEventListener("keydown", (event) => {
    switch (event.key) {
      case "ArrowLeft": angle -= 0.15; break;
      case "ArrowRight": angle += 0.15; break;
      case "ArrowUp": tilt -= 0.1; break;
      case "ArrowDown": tilt += 0.1; break;
      case "Home": angle = -0.18; tilt = 0; pointerAngle = 0; break;
      default: return;
    }
    event.preventDefault();
    render();
  });
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    cancelAnimationFrame(frame);
    canvas.hidden = true;
    stage.querySelector("img").hidden = false;
    status.textContent = "The 3D view is unavailable on this device.";
  });
  stage.querySelector("img").hidden = true;
  canvas.hidden = false;
  status.textContent = "";
}

export async function startSculpture() {
  try {
    initialize ??= prepareSculpture();
    await initialize;
    draw?.();
  } catch {
    status.textContent = "The 3D view is unavailable on this device.";
  }
}

dialog.addEventListener("close", () => {
  if (inline) inline.append(stage);
  draw?.();
});

export async function openSculpture() {
  dialog.append(stage);
  dialog.showModal();
  await startSculpture();
}
