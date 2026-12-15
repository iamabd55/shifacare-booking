"use client";
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { HeartMark } from "../Logo";

type Point = [number, number, number];
const SIDES = 240, RINGS = 72, DEPTH = 0.95;

/** A heart outline drawn with bezier curves, then rounded front and back like a cushion. */
function heartGeometry() {
  const outline = new THREE.Shape();
  outline.moveTo(0, -1.3);
  outline.bezierCurveTo(-0.5, -0.92, -1.42, -0.3, -1.42, 0.45);
  outline.bezierCurveTo(-1.42, 1.06, -0.98, 1.38, -0.62, 1.38);
  outline.bezierCurveTo(-0.32, 1.38, -0.1, 1.2, 0, 0.92);
  outline.bezierCurveTo(0.1, 1.2, 0.32, 1.38, 0.62, 1.38);
  outline.bezierCurveTo(0.98, 1.38, 1.42, 1.06, 1.42, 0.45);
  outline.bezierCurveTo(1.42, -0.3, 0.5, -0.92, 0, -1.3);
  const points = outline.getSpacedPoints(SIDES).slice(0, SIDES);

  // Rings of the same outline shrink towards the front and the back, where one point closes each side.
  const positions = [0, 0, -DEPTH];
  const faces: number[] = [];
  for (let ring = 1; ring < RINGS; ring++) {
    const angle = (ring / RINGS - 0.5) * Math.PI;
    const size = 1.15 * Math.cos(angle) ** 0.8;
    const z = DEPTH * Math.sign(angle) * Math.abs(Math.sin(angle)) ** 0.9;
    for (const { x, y } of points) positions.push(x * size, (y - 0.1) * size, z);
  }
  positions.push(0, 0, DEPTH);
  const at = (ring: number, side: number) => 1 + (ring - 1) * SIDES + (side % SIDES);
  const front = positions.length / 3 - 1;
  for (let side = 0; side < SIDES; side++) {
    faces.push(0, at(1, side), at(1, side + 1), front, at(RINGS - 1, side + 1), at(RINGS - 1, side));
    for (let ring = 1; ring < RINGS - 1; ring++) {
      const [a, b, c, d] = [at(ring, side), at(ring, side + 1), at(ring + 1, side), at(ring + 1, side + 1)];
      faces.push(a, c, b, b, c, d);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  return geometry;
}

const tube = (points: Point[], radius: number) =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, "catmullrom", 0.5), 160, radius, 20);

/** A soft round shadow, painted once on a small canvas. */
function shadowTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const c = canvas.getContext("2d")!;
  const fade = c.createRadialGradient(128, 128, 0, 128, 128, 128);
  fade.addColorStop(0, "rgba(0,0,0,.42)"); fade.addColorStop(0.5, "rgba(0,0,0,.14)"); fade.addColorStop(1, "rgba(0,0,0,0)");
  c.fillStyle = fade; c.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(canvas);
}

function buildModel() {
  const model = new THREE.Group();
  const green = new THREE.MeshPhysicalMaterial({ color: "#067a37", roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.06 });
  const black = new THREE.MeshPhysicalMaterial({ color: "#0b0d0c", roughness: 0.34, clearcoat: 0.7, clearcoatRoughness: 0.2 });
  const white = new THREE.MeshPhysicalMaterial({ color: "#ffffff", roughness: 0.2, clearcoat: 1 });
  const add = (geometry: THREE.BufferGeometry, material: THREE.Material, position: Point = [0, 0, 0], rotation: Point = [0, 0, 0]) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(...position); mesh.rotation.set(...rotation);
    model.add(mesh);
    return mesh;
  };
  const heart = add(heartGeometry(), green);

  // Stethoscope: two white ear tubes join, then one black tube wraps around the heart to the chest piece.
  add(tube([[-0.95, 2.3, 0.2], [-1.2, 1.95, 0.5], [-1.1, 1.3, 0.86], [-0.62, 0.72, 0.98], [-0.42, 0.3, 1]], 0.05), white);
  add(tube([[0.3, 2.35, 0.2], [0.42, 1.95, 0.5], [0.22, 1.3, 0.86], [-0.2, 0.72, 0.98], [-0.42, 0.3, 1]], 0.05), white);
  add(new THREE.SphereGeometry(0.11, 24, 16), black, [-0.95, 2.34, 0.18]);
  add(new THREE.SphereGeometry(0.11, 24, 16), black, [0.3, 2.39, 0.18]);
  add(new THREE.CapsuleGeometry(0.1, 0.18, 8, 24), white, [-0.42, 0.26, 1]);
  add(tube([[-0.42, 0.2, 1], [-0.5, -0.3, 1], [-0.95, -0.85, 0.8], [-1.5, -0.95, 0.1], [-1.35, -0.8, -0.72], [-0.3, -0.35, -0.98], [0.95, 0, -0.86], [1.78, 0.05, 0], [1.62, 0.16, 0.6], [1.3, 0.24, 0.9], [0.95, 0.22, 0.97]], 0.08), black);
  const front: Point = [Math.PI / 2, 0, 0];
  add(new THREE.CylinderGeometry(0.4, 0.36, 0.14, 64), black, [0.62, 0.22, 0.98], front);
  add(new THREE.TorusGeometry(0.39, 0.05, 20, 72), black, [0.62, 0.22, 1.06]);
  add(new THREE.CylinderGeometry(0.34, 0.34, 0.05, 64), white, [0.62, 0.22, 1.06], front);
  add(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 32), green, [0.62, 0.22, 1.09], front);
  return { model, heart };
}

const easeOut = (t: number) => 1 - (1 - t) ** 4;
/** Two quick beats, then a rest. */
const beat = (t: number) => { const p = t % 1.6; return Math.exp(-((p - 0.2) ** 2) / 0.006) + 0.6 * Math.exp(-((p - 0.5) ** 2) / 0.008); };

function startScene(host: HTMLElement) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 0.95;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
  camera.position.set(0, 0.1, 9.9);
  const room = new RoomEnvironment();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(room, 0.03);
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.5;
  const light = new THREE.DirectionalLight("#ffffff", 1.9);
  light.position.set(-3, 5, 6);
  const { model, heart } = buildModel();
  const texture = shadowTexture();
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.5), new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false }));
  shadow.rotation.x = -1.25;
  shadow.position.y = -1.98;
  scene.add(light, model, shadow);

  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const mouse = { x: 0, y: 0 };
  let time = 0, last = 0, frame = 0, onScreen = true;

  function draw() {
    const intro = still ? 1 : easeOut(Math.min(time / 1.4, 1));
    const pulse = still ? 0 : beat(time) * 0.035;
    model.scale.setScalar(0.6 + 0.4 * intro);
    heart.scale.setScalar(1 + pulse);
    const turn = -0.32 + Math.sin(time * 0.55) * 0.26 + window.scrollY * 0.0012 + mouse.x * 0.3 - (1 - intro) * 2.2;
    model.rotation.y += (turn - model.rotation.y) * (time < 1.4 || still ? 1 : 0.08);
    model.rotation.x += (0.06 + mouse.y * 0.16 - model.rotation.x) * 0.08;
    model.position.y = 0.02 + Math.sin(time * 1.1) * 0.05;
    shadow.scale.setScalar(intro);
    renderer.render(scene, camera);
  }
  function loop(now: number) {
    time += Math.min((now - last) / 1000, 0.05);
    last = now;
    draw();
    frame = requestAnimationFrame(loop);
  }
  function update() { // Runs only while it can be seen.
    cancelAnimationFrame(frame);
    if (still) return draw();
    if (onScreen && !document.hidden) { last = performance.now(); frame = requestAnimationFrame(loop); }
  }
  const resize = new ResizeObserver(() => {
    const { clientWidth: w, clientHeight: h } = host;
    if (!w || !h) return;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    draw();
  });
  const visible = new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; update(); });
  const follow = (e: PointerEvent) => { mouse.x = (e.clientX / innerWidth) * 2 - 1; mouse.y = (e.clientY / innerHeight) * 2 - 1; };
  resize.observe(host); visible.observe(host);
  document.addEventListener("visibilitychange", update);
  window.addEventListener("pointermove", follow);

  return () => {
    cancelAnimationFrame(frame);
    resize.disconnect(); visible.disconnect();
    document.removeEventListener("visibilitychange", update);
    window.removeEventListener("pointermove", follow);
    for (const part of [scene, room]) part.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      object.geometry.dispose();
      [object.material].flat().forEach((material: THREE.Material) => material.dispose());
    });
    texture.dispose(); environment.dispose(); pmrem.dispose(); renderer.dispose();
    renderer.domElement.remove();
  };
}

/** The 3D heart and stethoscope. Shows the flat green heart when the browser has no WebGL. */
export default function HeartScene() {
  const host = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    try { return startScene(host.current!); } catch { setFailed(true); }
  }, []);
  return <div className="heart-scene" ref={host} aria-hidden>{failed && <HeartMark className="heart-flat" size={300} />}</div>;
}
