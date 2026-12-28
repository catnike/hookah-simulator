import type { Point } from "../core/world";
export class Path {
  left = 0;
  constructor(
    public last: Point,
    public step = 0.14,
  ) {}
  line(p: Point, visit: (p: Point, from: Point) => void) {
    const from = this.last,
      dx = p.x - from.x,
      dz = p.z - from.z,
      d = Math.hypot(dx, dz);
    if (!d) return;
    let a = this.step - this.left;
    for (; a <= d + 1e-9; a += this.step)
      visit({ x: from.x + (dx * a) / d, z: from.z + (dz * a) / d }, from);
    this.left = d - a + this.step;
    this.last = p;
  }
}
