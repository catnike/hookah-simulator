import * as T from "three";
import {
  height,
  points,
  mass,
  series,
  polar,
  type World,
  type Point,
} from "../core/world";
import { random } from "./materials";
export const floorY = 1.07,
  depth = 0.46,
  rimY = floorY + depth;
export const surfaceY = (h: number) => floorY + depth * h;
const palette = [
  "#40170c",
  "#8c3414",
  "#b9571f",
  "#e8943d",
  "#642309",
  "#45192a",
  "#792940",
  "#b55860",
  "#d88076",
  "#814663",
].map((x) => new T.Color(x));
export function fibers(n: number) {
  const geo = new T.BufferGeometry();
  for (const name of ["position", "color"])
    geo.setAttribute(name, new T.BufferAttribute(new Float32Array(n * 18), 3));
  const obj = new T.Mesh(
    geo,
    new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true }),
  );
  obj.frustumCulled = false;
  return obj;
}
export function tuft(
  geo: T.BufferGeometry,
  i: number,
  x: number,
  y: number,
  z: number,
  angle: number,
  l: number,
  b: boolean,
  tint: number,
) {
  const dx = Math.cos(angle) * l,
    dz = Math.sin(angle) * l,
    r = b ? 0.5 : 0.19;
  const c = palette[Math.floor(tint * 5) + (b ? 5 : 0)];
  const pos = geo.attributes.position,
    col = geo.attributes.color;
  for (let j = 0; j < 6; j++) {
    const a = [-1, 0, 1, -1, 1, 0][j],
      w = [0, 1, 0, 0, 0, -1][j] * r;
    pos.setXYZ(
      i * 6 + j,
      x + a * dx + w * dz,
      y + (w ? 0.017 : a * l * 0.32),
      z + a * dz - w * dx,
    );
    col.setXYZ(i * 6 + j, c.r, c.g, c.b);
  }
}
export const refresh = (g: T.BufferGeometry) => {
  g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true;
  g.computeVertexNormals();
};
export class Layer {
  geometry = new T.BufferGeometry();
  surface = new T.Mesh(
    this.geometry,
    new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.92,
      side: T.DoubleSide,
    }),
  );
  strands = fibers(144 * 26);
  prev: World | null = null;
  vertices: { q: Point; near: number[]; jitter: number }[] = [];
  constructor(group: T.Group) {
    const rand = random();
    const indices: number[] = [];
    const add = (q: Point) =>
      this.vertices.push({
        q,
        near: points.flatMap((p, i) =>
          Math.hypot(q.x - p.x, q.z - p.z) < 0.33 ? [i] : [],
        ),
        jitter: rand() * 0.026,
      });
    add({ x: 0, z: 0 });
    for (let r = 1; r <= 18; r++)
      for (let a = 0; a < 72; a++) {
        const i = 1 + (r - 1) * 72 + a,
          j = a === 71 ? i - 71 : i + 1;
        add(polar(Math.sqrt(r / 18) * 0.995, a / 3));
        if (r === 1) indices.push(0, j, i);
        else indices.push(i - 72, j, i, i - 72, j - 72, j);
      }
    this.geometry.setIndex(indices);
    for (const name of ["position", "color"])
      this.geometry.setAttribute(
        name,
        new T.BufferAttribute(new Float32Array(this.vertices.length * 3), 3),
      );
    this.surface.frustumCulled = false;
    group.add(this.surface, this.strands);
  }
  update(w: World) {
    const old = this.prev;
    if (old?.grid === w.grid) return;
    this.prev = w;
    const dirty = w.grid.map((v, i) => {
      const a = old?.grid[i];
      return (
        !a || v.a !== a.a || v.b !== a.b || v.c !== a.c || v.depth !== a.depth
      );
    });
    const pos = this.geometry.attributes.position,
      col = this.geometry.attributes.color;
    this.vertices.forEach(({ q, near, jitter }, i) => {
      if (!near.some((j) => dirty[j])) return;
      let h = 0,
        b = 0,
        t = 0;
      for (const j of near) {
        const v = w.grid[j];
        if (!v.depth) continue;
        const d = Math.hypot(q.x - points[j].x, q.z - points[j].z);
        const f = 1 / (d ** 2 + 0.00085) ** 1.62;
        t += f;
        h += height(v) * f;
        b += (v.b / (mass(v) || 1)) * f;
      }
      b /= t || 1;
      h /= t || 1;
      pos.setXYZ(
        i,
        q.x,
        h < 0.025 ? floorY - 0.034 : surfaceY(h) + jitter,
        q.z,
      );
      col.setXYZ(i, 0.105 + jitter * 1.6, 0.019 + b * 0.009, 0.005 + b * 0.038);
    });
    refresh(this.geometry);
    w.grid.forEach((v, i) => {
      if (!dirty[i]) return;
      const rand = random(w.seed + i * 7919),
        ring = Math.floor(i / 24),
        h = height(v);
      for (let j = 0; j < 26; j++) {
        const q = polar(
          Math.sqrt((ring + 0.002 + 0.94 * rand()) / 6) * 0.972,
          (i % 24) + rand(),
        );
        const b = rand() < v.b / (mass(v) || 1);
        tuft(
          this.strands.geometry,
          26 * i + j,
          q.x,
          h > 0.015 ? surfaceY(h) + rand() * 0.035 : floorY - 0.09,
          q.z,
          rand() * 6.28,
          (b ? 0.027 : 0.04) + rand() * 0.041,
          b,
          rand(),
        );
      }
    });
    refresh(this.strands.geometry);
  }
}
