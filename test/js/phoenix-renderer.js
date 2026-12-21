import * as THREE from "./vendor/three.module.min.js";
import { mergeGeometries } from "./vendor/BufferGeometryUtils.js";
import { createPhoenix } from "./phoenix-model.js?v=7.11";

// A single transparent WebGL surface is shared across the stage and the
// two full-screen presentations. Only the active view submits geometry.
export function makeRenderer() {
  const renderer = new THREE.WebGLRenderer({
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  const scene = new THREE.Scene();
  const { root, pose } = createPhoenix(THREE, mergeGeometries);
  const camera = new THREE.OrthographicCamera(-2, 2, 2, -2, 0.05, 50);
  scene.add(root, new THREE.HemisphereLight(0xffeee3, 0x626080, 1.65));
  function light(col, power, x, y, z) {
    const sun = new THREE.DirectionalLight(col, power);
    sun.position.set(x, y, z);
    scene.add(sun);
  }
  light(0xffe4bd, 2.2, 4, 6, 5);
  light(0xff8b32, 3.9, -2, 3, -4);
  light(0x8ccfff, 1.15, -4, 1, 2);
  const prop = new THREE.Group();
  root.add(prop);
  function box(x, y, z, w, h, d, color) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshStandardMaterial({ color }),
    );
    mesh.position.set(x, y, z);
    prop.add(mesh);
  }
  box(0, 1.28, 0.69, 0.77, 0.52, 0.5, 0xc48146);
  box(0, 1.28, 0.69, 0.09, 0.525, 0.505, 0xffce83);
  const bar = new THREE.Group();
  root.add(bar);
  const steel = new THREE.MeshStandardMaterial({
    color: 0x52677b,
    metalness: 0.4,
    roughness: 0.32,
  });
  function rail(x, y, z, height, r, horizontal = false) {
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(r, r, height, 12),
      steel,
    );
    mesh.position.set(x, y, z);
    if (horizontal) mesh.rotation.z = Math.PI / 2;
    bar.add(mesh);
  }
  rail(0, 2.68, 0.31, 2.8, 0.035, true);
  for (const d of [-1, 1]) rail(1.25 * d, 1.34, 0.31, 2.68, 0.044);
  const surface = renderer.domElement;
  let lost = false;
  surface.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    lost = true;
  });
  surface.addEventListener("webglcontextrestored", () => {
    lost = false;
  });
  return function frame(k, p, t, yaw, pitch, width, height, span, focus) {
    if (lost) return null;
    if (width !== surface.width || height !== surface.height)
      renderer.setSize(width, height, false);
    const half = span / 2;
    camera.left = (-half * width) / height;
    camera.right = -camera.left;
    camera.top = half;
    camera.bottom = -half;
    camera.updateProjectionMatrix();
    camera.position.set(0, focus + 9 * Math.sin(pitch), 9 * Math.cos(pitch));
    camera.lookAt(0, focus, 0);
    pose(k, p, t);
    root.rotation.y = yaw;
    prop.visible = k === "work";
    bar.visible = k === "pull";
    renderer.render(scene, camera);
    return surface;
  };
}
