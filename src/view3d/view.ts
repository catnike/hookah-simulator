import { trayX, trayZ, lane, baseY } from "./coals";
import * as T from "three";
import { workshop } from "./workshop";
import {
  clamp,
  TAU,
  height,
  index,
  polar,
  type Point,
  type World,
} from "../core/world";
import { floorY, rimY, surfaceY } from "./layer";
export type Shot =
  | "coal"
  | "entry"
  | "order"
  | "top"
  | "side"
  | "work"
  | "wide"
  | "test"
  | "report";
const v = new T.Vector3(),
  vec = new T.Vector2(),
  ray = new T.Raycaster(),
  flat = new T.Plane(new T.Vector3(0, 1, 0), 0),
  dummy = new T.Object3D();
export class View {
  scene = new T.Scene();
  camera = new T.PerspectiveCamera(33, 1, 0.04, 65);
  renderer: T.WebGLRenderer;
  obj: ReturnType<typeof workshop>;
  shot: Shot = "entry";
  target = [0, 0, 0, 0, 0, 0];
  pose: number[] = [];
  zoom = 1;
  moving = false;
  low = false;
  auto = true;
  reduced = false;
  dirty = true;
  world!: World;
  stamp = 0;
  samples: number[] = [];
  slow = 0;
  flight = 0;
  spin = 0;
  landing = new T.Vector3();
  fly(p: Point) {
    if (this.reduced) return;
    const o = this.obj;
    this.flight = 235;
    this.landing.set(
      p.x,
      surfaceY(height(this.world.grid[index(p)])) + 0.05,
      p.z,
    );
    o.pinch.visible = true;
    o.pinch.position.copy(o.jars[this.world.mix].g.position);
    this.dirty = true;
  }
  turn() {
    if (!this.reduced) {
      this.spin = 320;
      this.dirty = true;
    }
  }
  constructor(public el: HTMLCanvasElement) {
    this.renderer = new T.WebGLRenderer({
      canvas: el,
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
    });
    this.renderer.toneMapping = T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.renderer.shadowMap.type = T.PCFSoftShadowMap;
    this.obj = workshop(this.scene);
    // Materials on the cutaway shell must not clip other props sharing the finish.
    for (const child of this.obj.bowl.children) {
      if (
        child instanceof T.Mesh &&
        child.material instanceof T.MeshStandardMaterial &&
        child !== this.obj.layer.surface
      ) {
        child.material = child.material.clone();
        child.material.clipIntersection = true;
      }
    }
    this.configure(0, false);
  }
  configure(quality: number, reduced: boolean) {
    this.reduced = reduced;
    this.auto = !quality;
    this.low = quality === 1 || (!quality && innerWidth < 700);
    this.renderer.shadowMap.enabled = !this.low;
    this.resize();
  }
  resize() {
    this.renderer.setPixelRatio(
      Math.min(devicePixelRatio, this.low ? 1.12 : 1.55),
    );
    this.renderer.setSize(innerWidth, innerHeight, false);
    this.camera.aspect = innerWidth / innerHeight;
    this.aim(this.shot, true);
  }
  aim(s: Shot, instant = false) {
    this.shot = s;
    this.zoom = 1;
    const aspect = this.camera.aspect,
      portrait = aspect < 0.83,
      short = innerHeight <= 510 && !portrait;
    const review = this.world?.stage === "REPORT";
    const hero = s === "entry" || s === "order";
    const x = hero
      ? portrait
        ? 0.5
        : 0.68
      : review
        ? portrait
          ? 0.5
          : 0.695
        : short
          ? 0.414
          : 0.5;
    const y = hero
      ? portrait
        ? 0.352
        : 0.5
      : review
        ? portrait
          ? 0.213
          : 0.48
        : short
          ? 0.55
          : portrait
            ? 0.445
            : 0.475;
    // elevation, distance, target height, optical centre and azimuth
    let d = hero
      ? 6.33
      : s === "wide"
        ? 11
        : s === "test"
          ? 10
          : s === "report"
            ? 6.45
            : s === "top"
              ? 6.24
              : s === "side"
                ? 6.7
                : 6.16;
    if (review && portrait) d = Math.max(d, 10.9, 6.3 / aspect);
    else if (portrait)
      d = Math.max(
        d,
        (hero ? 7.3 : s === "test" ? 8.1 : s === "wide" ? 11 : 5.48) / aspect,
      );
    else if (short) d *= 1.11;
    if (s === "report" && !portrait && aspect < 1.43) d *= 1.35;
    this.obj.bowl.children.forEach((m) => {
      if (
        m instanceof T.Mesh &&
        m.material instanceof T.MeshStandardMaterial &&
        m !== this.obj.layer.surface
      ) {
        m.material.clippingPlanes =
          s === "side"
            ? [
                new T.Plane(new T.Vector3(0, 0, -1), 0.04),
                new T.Plane(new T.Vector3(0, -1, 0), floorY + 0.006),
              ]
            : null;
      }
    });
    this.renderer.localClippingEnabled = s === "side";
    const e = hero
      ? 0.51
      : s === "wide"
        ? 0.8
        : s === "test"
          ? 0.62
          : s === "top" || s === "report"
            ? 1.569
            : s === "side"
              ? 0.248
              : 1.014;
    this.target = [
      e,
      d,
      hero
        ? 0.898
        : s === "wide" || s === "test"
          ? 0.93
          : s === "side"
            ? 1.23
            : s === "top" || s === "report"
              ? floorY
              : 1.27,
      x,
      y,
      hero ? -0.075 : 0,
    ];
    if (s === "coal") {
      const compact = innerWidth < 740 && innerHeight > 510;
      this.target = [
        0.99,
        Math.max(
          short ? 2.54 : compact ? 2.86 : 3.18,
          (short ? 5.45 : 4.08) / aspect,
        ),
        baseY,
        short ? 0.337 : 0.5,
        short ? 0.501 : compact ? 0.404 : 0.435,
        Math.PI / 2,
        trayX,
        trayZ,
      ];
    } else this.target.push(0, 0);
    this.el.dataset.ready = "moving";
    this.moving = true;
    if (instant || !this.pose.length || this.reduced) {
      this.pose = this.target.slice();
      this.moving = false;
      this.project();
    }
    this.dirty = true;
  }
  project() {
    const [e, d, h, x, y, a] = this.pose,
      cam = this.camera;
    cam.position.set(
      d * Math.sin(a) * Math.cos(e),
      h + d * Math.sin(e),
      d * Math.cos(a) * Math.cos(e),
    );
    cam.position.x += this.pose[6];
    cam.position.z += this.pose[7];
    cam.lookAt(this.pose[6], h, this.pose[7]);
    cam.zoom = this.zoom;
    cam.setViewOffset(
      innerWidth,
      innerHeight,
      innerWidth * (0.5 - x),
      innerHeight * (0.5 - y),
      innerWidth,
      innerHeight,
    );
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    this.dirty = true;
  }
  stop() {
    this.moving = false;
    this.spin = 0;
    this.obj.bowl.rotation.y = 0;
    this.obj.bowl.updateMatrixWorld(true);
  }
  orbit(dx: number, dy: number, factor = 1) {
    this.stop();
    this.pose[5] -= dx * 0.008;
    this.pose[0] = 0.2 + clamp(this.pose[0] - 0.2 + dy * 0.007, 1.369);
    this.zoom = Math.min(1.63, Math.max(0.63, this.zoom * factor));
    this.project();
  }
  set(w: World, sector = -1, selected = -1) {
    this.world = w;
    const o = this.obj,
      s = w.stage;
    o.spire.visible = w.spire;
    o.hollow.visible = !w.spire;
    o.layer.update(w);
    o.jars.forEach(({ cap }, i) => (cap.visible = w.mix !== i));
    const mounted = s === "HEAT_LAYOUT" || s === "BENCH_TEST";
    o.lid.position.set(
      mounted ? 0 : -0.58,
      mounted ? rimY + 0.015 : 0.14,
      mounted ? 0 : -3.32,
    );
    o.zones.forEach((v, i) => {
      v.scale.setScalar(1);
      v.visible = s === "HEAT_LAYOUT" && !w.blocks.includes(i);
      v.material instanceof T.MeshBasicMaterial &&
        v.material.color.set(selected < 0 ? "#d8c09b" : "#ffb542");
    });
    o.tools.sync(w);
    o.blocks.forEach((b, i) => {
      if (!b.visible) return;
      const z = mounted ? w.blocks[i] : -1,
        p = polar(0.699, z * 4);
      b.position.set(
        z < 0 ? trayX : p.x,
        (z < 0 ? baseY : 1.97) + (selected === i ? 0.225 : 0),
        z < 0 ? lane(i, w.blocks.length) : p.z,
      );
    });
    o.sector.visible = sector >= 0;
    o.sector.rotation.y = (-sector * TAU) / 24;
    o.map.visible = s === "REPORT";
    if (o.map.visible) o.heat(w.results[0].map);

    o.bubbles.visible = false;
    this.dirty = true;
  }
  cast(x: number, y: number) {
    vec.set((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2);
    ray.setFromCamera(vec, this.camera);
  }
  local(x: number, y: number, high?: number) {
    this.cast(x, y);
    const o = this.obj;
    flat.constant = -(high ?? floorY);
    if (!ray.ray.intersectPlane(flat, v)) return { x: 4, z: 4 };
    if (!high) {
      const surface = ray.intersectObject(o.layer.surface, false)[0];
      if (o.spire.visible) {
        const peak = ray.intersectObject(o.spire, true)[0];
        if (peak && (!surface || peak.distance < surface.distance))
          return { x: 0, z: 0 };
      }
      if (surface && surface.point.y > floorY + 0.001) v.copy(surface.point);
      const rim = ray.intersectObjects(
        o.bowl.children.filter(
          (a) =>
            a instanceof T.Mesh &&
            a !== o.layer.surface &&
            a !== o.layer.strands &&
            a.visible &&
            a !== o.marker &&
            a !== o.plane &&
            a !== o.map,
        ),
        false,
      )[0];
      if (
        this.shot !== "side" &&
        rim &&
        rim.distance < ray.ray.origin.distanceTo(v) - 0.012 &&
        Math.hypot(rim.point.x, rim.point.z) > 0.968
      )
        return { x: 1.07, z: 0 };
    }
    o.bowl.worldToLocal(v);
    return { x: v.x, z: v.z };
  }
  pick(x: number, y: number) {
    this.cast(x, y);
    for (const hit of ray.intersectObjects(this.obj.targets, true)) {
      let a: T.Object3D | null = hit.object;
      while (a && !a.userData.pick && a.visible) a = a.parent;
      if (a?.visible && a.userData.pick) return String(a.userData.pick);
    }
    return "";
  }
  zone(x: number, y: number) {
    const p = this.local(x, y, 1.79);
    const tray = this.local(x, y, 0.17);
    if (Math.hypot(tray.x - 2.72, (tray.z - 0.33) / 1.42) < 1.18) return -1;
    for (let i = 0; i < 6; i++) {
      const q = polar(0.699, i * 4);
      if (Math.hypot(p.x - q.x, p.z - q.z) < 0.376) return i;
    }
    return -2;
  }
  drag(x: number, y: number, id: number) {
    const p = this.local(x, y, id < 0 ? 1.66 : 2.08);
    if (id < 0) this.obj.lid.position.set(p.x, 1.66, p.z);
    else this.obj.blocks[id].position.set(p.x, 2.08, p.z);
    this.obj.zones.forEach((z, i) =>
      z.scale.setScalar(this.zone(x, y) === i ? 1.23 : 1),
    );
    this.dirty = true;
  }
  indicate(p?: Point, tool = false) {
    const o = this.obj;
    o.contact.visible = !!p && tool;
    o.marker.visible = !!p;
    o.tool.visible = !!p && tool;
    if (p) {
      const h = surfaceY(height(this.world.grid[index(p)])) + 0.026;
      o.marker.position.set(p.x, h, p.z);
      o.contact.position.set(p.x, h + 0.042, p.z);
      o.tool.position.copy(o.marker.position);
      o.tool.rotation.y = 1.04;
    }
    this.dirty = true;
  }
  draw(dt: number, t = -1) {
    const o = this.obj;
    if (this.flight > 0) {
      this.flight = Math.max(0, this.flight - dt);
      const f = 1 - this.flight / 235;
      o.pinch.position
        .copy(o.jars[this.world.mix].g.position)
        .addScaledVector(o.bowl.up, 1.19)
        .lerp(this.landing, f);
      o.pinch.position.y += 0.94 * Math.sin(f * Math.PI);
      o.pinch.visible = !!this.flight;
      this.dirty = true;
    }
    if (this.spin > 0) {
      this.spin = Math.max(0, this.spin - dt);
      o.bowl.rotation.y = -0.43 * (this.spin / 320) ** 2;
      this.dirty = true;
    }
    if (this.moving) {
      let diff = 0;
      this.pose.forEach((p, i) => {
        this.pose[i] += (this.target[i] - p) * (1 - Math.exp(-dt * 0.015));
        diff += Math.abs(this.target[i] - p);
      });
      if (diff < 0.001) {
        this.pose = this.target.slice();
        this.moving = false;
      }
      this.project();
    }
    if (t >= 0) {
      o.bubbles.visible = !this.reduced;
      for (let i = 0; i < 22; i++) {
        const a = (t * 4.3 + i * 0.374) % 1;
        dummy.position.set(
          0.42 * Math.cos(i * 13.4),
          0.24 + 0.56 * a,
          0.53 + 0.11 * Math.sin(i * 28 + a * 3),
        );
        dummy.scale.setScalar(0.3 + a * 0.91);
        dummy.updateMatrix();
        o.bubbles.setMatrixAt(i, dummy.matrix);
      }
      o.bubbles.instanceMatrix.needsUpdate = true;
      o.blocks.forEach(
        (b, i) =>
          (b.material.uniforms.power.value = this.world.blocks[i] >= 0 ? t : 0),
      );
      this.dirty = true;
    }
    if (!this.dirty) return;
    this.dirty = false;
    if (this.auto && dt > 0 && dt < 300) {
      this.samples.push(dt);
      if (this.samples.length === 55) {
        const mid = this.samples.sort((a, b) => a - b)[27];
        this.samples = [];
        this.slow =
          mid > 32
            ? Math.max(1, this.slow + 1)
            : mid < 18
              ? Math.min(-1, this.slow - 1)
              : 0;
        if (
          (!this.low && this.slow >= 2) ||
          (this.low && this.slow <= -5 && innerWidth >= 700)
        ) {
          this.configure(this.low ? 2 : 1, this.reduced);
          this.auto = true;
          this.slow = 0;
        }
      }
    }
    this.renderer.render(this.scene, this.camera);
    this.el.dataset.ready = this.moving ? "moving" : "still";
    const stats = this.renderer.info;
    this.el.dataset.stats = [
      stats.render.calls,
      stats.render.triangles,
      stats.memory.geometries,
      stats.memory.textures,
    ].join(",");
  }
}
