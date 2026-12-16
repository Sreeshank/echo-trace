import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useMemo, useRef, useEffect } from "react";
import * as T from "three";
import { build, lanes, positions } from "./geometry";
import type { FloorProps } from "./Floor";
const clamp = (n: number, l: number, h: number) => Math.max(l, Math.min(n, h));
function World(p: FloorProps) {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    invalidate();
  }, [p, invalidate]);
  const { idx, rows, t, angle, tilt, zoom, hover, prior } = p,
    film = t !== undefined;
  const focus = film
    ? idx
    : Math.max(
        0,
        rows.findIndex((r) => r.transfer),
      );
  const m = useMemo(() => build(focus), [focus]);
  const state = useRef({ idx, x: 0, z: 0, progress: 1, zoom: 1 });
  useEffect(
    () => () => {
      m.world.traverse((o) => {
        if (o instanceof T.Mesh) {
          o.geometry.dispose();
          o.material.map?.dispose();
          o.material.dispose();
          if (o instanceof T.InstancedMesh) o.dispose();
        }
      });
    },
    [m],
  );
  useFrame(({ gl, size: { width: w, height: h }, invalidate }, delta) => {
    const { world, packages, tracks, dash, sky, key, rim } = m;
    const root = gl.domElement.closest<HTMLElement>(".surface");
    if (!root || !w || !h) return;
    const s = state.current;
    if (s.idx !== idx) {
      s.idx = idx;
      s.progress = 0;
      delta = 0.01;
    }
    const speed = matchMedia("(prefers-reduced-motion:reduce)").matches
      ? 1
      : Math.min(1, delta * 11);
    let moving = false;
    const ease = (x: number, y: number, rate = 1) => {
      if (Math.abs(x - y) < 0.003) return y;
      moving = true;
      return x + (y - x) * Math.min(1, speed * rate);
    };
    s.x = ease(
      s.x,
      p.fit ? 0 : (positions[idx] - 10) * (zoom === 1 ? 0.06 : 0.44),
    );
    s.z = ease(s.z, p.fit ? 0 : (lanes[idx] - 8) * (zoom === 1 ? 0.06 : 0.44));
    s.zoom = ease(s.zoom, zoom);
    s.progress = ease(s.progress, 1, 1.45);
    packages.forEach(({ forms, group }, j) => {
      const color = film
        ? j === idx
          ? 1
          : 0
        : rows[j].observed
          ? rows[j].observed === "Earbuds"
            ? 2
            : 3
          : j === idx
            ? 1
            : 0;
      forms.forEach((f, k) => (f.visible = k === color));
      group.position.y = ease(
        group.position.y,
        1.29 + (hover === j ? 0.25 : j === idx ? 0.055 : 0),
        1.85,
      );
      tracks[j].visible = j === idx;
      tracks[j].scale.x = film ? clamp(t * 2.5 - 0.15, 0.01, 1) : s.progress;
    });
    dash.visible = prior >= 0;
    dash.position.z = lanes[prior] ?? 0;
    sky.intensity = film ? 1.04 : 1.59;
    key.intensity = film ? 2.12 : 2.38;
    rim.intensity = film ? 2.91 : 1.01;
    m.beacon.intensity = film ? Math.max(0, 1 - t * 2) * 7 : 0;
    m.fill.intensity = film ? t * 5 : 0;
    let cam: T.Camera;
    const x = positions[idx],
      z = lanes[idx];
    if (!film) {
      const span = Math.max(28.5, (16.1 * w) / h) / s.zoom;
      cam = new T.OrthographicCamera(
        -span / 2,
        span / 2,
        (span * h) / w / 2,
        (-span * h) / w / 2,
        0.1,
        120,
      );
      const target = new T.Vector3(10 + s.x, 1.12, 8 + s.z);
      cam.position
        .copy(target)
        .add(
          new T.Vector3(
            Math.sin(angle) * Math.cos(tilt),
            Math.sin(tilt),
            Math.cos(angle) * Math.cos(tilt),
          ).multiplyScalar(52),
        );
      cam.lookAt(target);
    } else {
      const small = w < 760;
      cam = new T.PerspectiveCamera(small ? 43 : 34, w / h, 0.1, 105);
      const u = t * t * (3 - 2 * t),
        a = 1.08 - u * 1.7,
        dist = (small ? 10 : 10.4) + Math.sin(u * Math.PI) * 6.4 - u * 3.8;
      const target = new T.Vector3(
        4.05 + (x - 4.05) * (u + 0.13 * Math.sin(Math.PI * u)),
        1.7,
        z,
      );
      target.addScaledVector(
        new T.Vector3(Math.cos(a), 0, -Math.sin(a)),
        small ? 0 : -dist * Math.min(0.31, (0.125 * w) / h),
      );
      cam.position
        .copy(target)
        .add(
          new T.Vector3(
            Math.sin(a) * 0.91,
            0.43 + Math.sin(u * Math.PI) * 0.29,
            Math.cos(a) * 0.91,
          ).multiplyScalar(dist),
        );
      cam.lookAt(target);
    }
    cam.updateMatrixWorld();
    gl.render(world, cam);
    const point = (a: number, b: number, c: number) => {
      const v = new T.Vector3(a, b, c).project(cam);
      return [((v.x + 1) * w) / 2, ((1 - v.y) * h) / 2];
    };
    const place = (el: HTMLElement, [x, y]: number[]) => {
      el.style.left = x + "px";
      el.style.top = y + "px";
    };
    const label = root.querySelector<HTMLElement>(".tag")!;
    if (film) {
      const [a, b] =
        t < 0.27
          ? point(3.47, 2.76, z + 0.6)
          : t < 0.73
            ? point((4 + x) / 2, 1.6, z)
            : point(x, 2.5, z);
      place(label, [clamp(a, 72, w - 72), clamp(b, 65, h - 22)]);
    } else {
      const pts = lanes.map((l, j) => point(positions[j], 1.9, l));
      root
        .querySelectorAll<HTMLElement>(".hotspot")
        .forEach((el, j) => place(el, pts[j]));
      const [a, b] = point(x, 2.48, z),
        [c, d] = point(3.47, 2.72, lanes[focus] + 0.6);
      const near = (x: number, y: number) =>
        pts.some(
          ([u, v], j) =>
            j !== idx && Math.abs(u - x) < 97 && Math.abs(v - y) < 44,
        );
      const down = b < 90 || (near(a, b - 40) && b < h - 110);
      label.classList.toggle("down", down);
      place(label, [
        clamp(a, 55, w - 55),
        clamp(down ? pts[idx][1] + 19 : b, 60, h - (down ? 62 : 5)),
      ]);
      const pin = root.querySelector<HTMLElement>(".pin")!;
      place(pin, [c, d]);
      pin.hidden =
        w < 650 ||
        near(c - 50, d + 45) ||
        (Math.abs(a - c) < 94 && Math.abs(b - d) < 88);
    }
    if (moving && !film) invalidate();
    p.ready();
  }, 1);
  return null;
}
export default function Scene(p: FloorProps) {
  return (
    <Canvas
      frameloop="demand"
      dpr={[1, 1.5]}
      gl={{ antialias: true, alpha: true, toneMapping: T.NoToneMapping }}
      onCreated={({ gl }) =>
        gl.domElement.addEventListener("webglcontextlost", p.fail, {
          once: true,
        })
      }
    >
      <World {...p} />
    </Canvas>
  );
}
