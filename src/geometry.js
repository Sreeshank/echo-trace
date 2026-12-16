import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
const clamp = (v, l = 0, h = 1) => Math.max(l, Math.min(h, v)),
  V = T.Vector3;
export const lanes = [4.7, 12.8, 10.1, 7.4],
  positions = [15.8, 9.8, 15.3, 11.35];
const ink = 0x24374f,
  steel = 0x637b94,
  frost = 0xd1e2ef,
  bright = 0xf9fcff,
  blue = 0x1a54ff,
  gold = 0xff9a31;
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
export function build(focus = 3) {
  const world = new T.Scene(),
    geo = new T.BoxGeometry(),
    rounds = new RoundedBoxGeometry(1, 1, 1, 1, 0.045);
  const cyl = new T.CylinderGeometry(0.5, 0.5, 1, 10).rotateX(Math.PI / 2);
  const mat = new T.MeshPhongMaterial({ shininess: 21, specular: 0x151b22 }),
    batches = new Map(),
    shadowbatch = [];
  let obj = new T.Object3D();
  function box(x, y, z, w, h, d, col, g = geo, angle = 0) {
    obj.position.set(x, y, z);
    obj.scale.set(w, h, d);
    obj.rotation.y = angle;
    obj.updateMatrix();
    if (!batches.has(g)) batches.set(g, []);
    batches.get(g).push([obj.matrix.clone(), col]);
  }
  function shadow(x, y, z, w, d) {
    shadowbatch.push([x, y + 0.009, z, w, d]);
  }
  function flush(parent) {
    for (let [g, parts] of batches) {
      const m = new T.InstancedMesh(g, mat, parts.length);
      parts.forEach(([mx, c], i) => {
        m.setMatrixAt(i, mx);
        m.setColorAt(i, new T.Color(c));
      });
      parent.add(m);
    }
    batches.clear();
  }
  function carton(x, y, z, w, h, d, col, detail = false) {
    box(x, y + h / 2, z, w, h, d, col, rounds);
    const c = col === blue ? 0x8eb6ff : 0xffdfa4;
    box(x, y + h + 0.004, z, w * 0.21, 0.013, d * 0.97, c);
    box(x, y + h * 0.86, z + d / 2, w * 0.21, h * 0.23, 0.012, c);
    box(
      x + 0.21 * w,
      y + h * 0.51,
      z + d / 2 + 0.008,
      w * 0.34,
      h * 0.39,
      0.016,
      bright,
    );
    if (detail) {
      box(
        x - 0.26 * w,
        y + h + 0.012,
        z + 0.07,
        w * 0.27,
        0.018,
        d * 0.46,
        bright,
      );
      for (let i = 0; i < 9; i++) {
        let thick = i % 3 === 0 ? 0.025 : 0.013;
        box(
          x + w * 0.09 + i * w * 0.029,
          y + h * 0.52,
          z + d / 2 + 0.019,
          thick,
          h * 0.17,
          0.006,
          ink,
        );
        box(
          x - w * 0.26,
          y + h + 0.023,
          z - 0.065 + 0.027 * i,
          w * 0.17,
          0.005,
          thick,
          ink,
        );
      }
      box(
        x + w / 2,
        y + h * 0.54,
        z - 0.23,
        0.01,
        h * 0.29,
        w * 0.25,
        0xf0f3f7,
      );
      box(
        x + w / 2 + 0.01,
        y + h * 0.54,
        z - 0.23,
        0.012,
        0.037,
        w * 0.19,
        ink,
      );
    }
  }
  box(10, -0.34, 8, 20.1, 0.3, 16.1, 0x96a9c2, rounds);
  box(10, -0.11, 8, 20, 0.22, 16, 0xdbe5ef, rounds);
  for (let i = 1; i < 20; i++) box(i, 0.002, 8, 0.018, 0.005, 15.95, 0xb6c8d9);
  for (let i = 1; i < 16; i++) box(10, 0.002, i, 19.95, 0.005, 0.018, 0xb6c8d9);
  for (let i = 1; i < 19; i++) box(i, 0.008, 15.55, 0.59, 0.01, 0.105, bright);
  for (let i = 1; i < 16; i++) box(19.47, 0.008, i, 0.105, 0.01, 0.59, bright);
  for (let i = 0; i < 2; i++)
    box(2.46 + i * 0.12, 0.012, 8.62, 0.066, 0.018, 12.6, 0xffb447);
  function rack(x, z, side) {
    const b = (u, h, v, w, y, d, c) =>
      side
        ? box(x + v, h, z + u, d, y, w, c)
        : box(x + u, h, z + v, w, y, d, c);
    shadow(x, 0, z, side ? 2.8 : 5, side ? 5 : 2.8);
    for (let i of [-1.68, 1.68])
      for (let j of [-0.61, 0.61]) {
        b(i, 1.69, j, 0.108, 3.38, 0.108, ink);
        b(i, 0.16, j, 0.16, 0.32, 0.16, gold);
      }
    for (let k = 0; k < 3; k++) {
      let h = 0.21 + 1.038 * k;
      b(0, h, 0, 3.4, 0.12, 1.28, steel);
      b(0, h, 0.641, 3.4, 0.146, 0.08, 0xf69a30);
      b(0.86, h, 0.69, 0.36, 0.083, 0.012, bright);
      for (let j = -1; j < 2; j++) {
        const n = Math.floor((x + z) * 3 + j + 3 * k);
        if (n % 13 === 0) continue;
        let a = j * 1.04;
        carton(
          x + (side ? 0 : a),
          h + 0.065,
          z + (side ? a : 0),
          0.92,
          0.59 + 0.095 * (n % 4),
          0.94,
          [0xe2a361, 0xd29350, 0xf1bc7a, 0xcf854f][n % 4],
        );
      }
    }
  }
  for (let i = 0; i < 4; i++) rack(2.28 + i * 3.75, 1.15, false);
  for (let i = 0; i < 3; i++) rack(1.05, 4.51 + i * 3.92, true);
  for (let z of [1.26, 2.62])
    for (let x of [16.73, 18.14]) {
      shadow(x, 0, z, 2.1, 2.1);
      for (let j = 0; j < 1 + (z < 2 || x > 18); j++)
        carton(x, j * 0.92, z, 1.3, 0.91, 1.23, 0xe3a566, true);
    }
  for (let z of lanes) {
    shadow(11.72, 0, z, 17.6, 2.8);
    for (let x of [5.83, 11.2, 17.6]) {
      for (let a of [-0.61, 0.61]) {
        box(x, 0.52, z + a, 0.148, 1.04, 0.148, steel);
        box(x, 0.075, z + a, 0.24, 0.15, 0.24, ink);
      }
      box(x, 0.38, z, 0.12, 0.1, 1.26, steel);
    }
    box(11.72, 1.03, z, 13.48, 0.24, 1.55, ink);
    for (let x = 5.12; x < 18.44; x += 0.212)
      box(x, 1.19, z, 0.17, 0.17, 1.42, 0x9fb5c9, cyl);
    for (let a of [-0.76, 0.76]) {
      box(11.73, 1.205, z + a, 13.54, 0.2, 0.095, steel);
      box(11.73, 1.31, z + a, 13.54, 0.035, 0.105, frost);
      for (let x = 5.4; x < 18.4; x += 1.03)
        box(x, 1.09, z + a, 0.068, 0.07, 0.13, 0xa6b3c9);
    }
    for (let j = 0; j < 5; j++)
      box(18.22 - j * 0.17, 0.98, z + 0.784, 0.098, 0.092, 0.02, 0xffb645);
    shadow(4.02, 0, z, 3.1, 2.84);
    box(4.06, 0.62, z, 1.62, 1.24, 1.68, 0xa4b8cd, rounds);
    box(4.06, 1.28, z, 1.86, 0.18, 1.84, ink);
    box(4.04, 1.66, z - 0.16, 1.04, 0.58, 0.96, 0xe9f1fa, rounds);
    box(4.04, 1.64, z + 0.322, 0.8, 0.127, 0.036, ink);
    box(4.08, 1.59, z + 0.46, 0.53, 0.039, 0.33, bright);
    box(4.06, 2.025, z - 0.21, 0.83, 0.15, 0.55, steel, rounds);
    box(3.47, 1.94, z + 0.6, 0.085, 1.19, 0.085, steel);
    box(
      3.47,
      2.58,
      z + 0.6,
      0.18,
      0.25,
      0.18,
      z === lanes[focus] ? gold : 0x36c7ad,
      rounds,
    );
    box(4.48, 1.83, z + 0.58, 0.71, 0.5, 0.105, ink, rounds);
    box(4.48, 1.83, z + 0.646, 0.59, 0.38, 0.035, 0x408be9);
    for (let j = 0; j < 3; j++)
      box(
        4.41,
        1.93 - j * 0.09,
        z + 0.67,
        0.33 - j * 0.04,
        0.026,
        0.015,
        bright,
      );
    box(4.48, 1.51, z + 0.58, 0.091, 0.37, 0.095, ink);
    shadow(positions[lanes.indexOf(z)], 1.285, z, 2.14, 1.73);
  }
  flush(world);
  const tex = document.createElement("canvas");
  tex.width = tex.height = 128;
  let c = tex.getContext("2d"),
    gr = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, "#0b2149a0");
  gr.addColorStop(0.55, "#132d5259");
  gr.addColorStop(1, "#20345100");
  c.fillStyle = gr;
  c.fillRect(0, 0, 128, 128);
  let shade = new T.InstancedMesh(
    new T.PlaneGeometry().rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(tex),
      transparent: true,
      depthWrite: false,
    }),
    shadowbatch.length,
  );
  shadowbatch.forEach(([x, y, z, w, d], i) => {
    obj.position.set(x, y, z);
    obj.scale.set(w, 1, d);
    obj.rotation.set(0, 0, 0);
    obj.updateMatrix();
    shade.setMatrixAt(i, obj.matrix);
  });
  world.add(shade);
  let packages = lanes.map((z, i) => {
    let group = new T.Group();
    group.position.set(positions[i], 1.29, z);
    world.add(group);
    let forms = [0xefad65, blue, 0x22b796, 0xed8b37].map((col) => {
      let f = new T.Group();
      carton(0, 0, 0, 1.49, 1.1, 1.21, col, true);
      flush(f);
      group.add(f);
      return f;
    });
    return { group, forms };
  });
  let beacon = new T.PointLight(0xff9832, 0, 4);
  beacon.position.set(3.57, 2.9, lanes[focus] + 0.74);
  world.add(beacon);
  let fill = new T.PointLight(0x508eff, 0, 5);
  fill.position.set(positions[focus], 3.55, lanes[focus]);
  world.add(fill);
  const tracks = lanes.map((z, i) => {
    const group = new T.Group();
    world.add(group);
    for (let a of [-0.729, 0.729]) box(6.76, 0.0, a, 13.51, 0.108, 0.12, blue);
    for (let x = 0.46; x < positions[i] - 5.68; x += 1.23) {
      for (let a of [-1, 1])
        box(x, 0.06, a * 0.121, 0.417, 0.043, 0.103, blue, geo, a * 0.64);
    }
    flush(group);
    group.position.set(5, 1.366, z);
    return group;
  });
  let dash = new T.Group();
  for (let x = 5.2; x < 18.4; x += 0.65)
    box(x, 1.396, 0.72, 0.39, 0.07, 0.122, gold);
  flush(dash);
  world.add(dash);
  const key = new T.DirectionalLight(0xfff2dc, 2.22);
  key.position.set(-5, 12, 6);
  const rim = new T.DirectionalLight(0xd5eaff, 1.24);
  rim.position.set(6, 5, -7);
  const sky = new T.HemisphereLight(0xf0f7ff, 0xb3c4de, 1.73);
  world.add(key, rim, sky);
  return { beacon, fill, world, packages, tracks, dash, sky, key, rim };
}
