import { capacity, mass, start, sum, type World } from "../core/world";
import { fresh, valid, status } from "../core/coal";
import { orders } from "./orders";
export const KEY = "chasha:v2";
export const initial = () => ({
  version: 2,
  tray: false,
  coalId: 0,
  grip: false,
  game: null as World | null,
  best: [0, 0, 0],
  volume: 0.55,
  mute: false,
  reduced: false,
  quality: 0,
  tutorial: true,
});
export type Save = ReturnType<typeof initial>;
const range = (n: number, max = 1) => Number.isFinite(n) && n >= 0 && n <= max;
const int = (n: number, max: number) => Number.isInteger(n) && range(n, max);
const vector = (v: number[], n: number, max = 1) =>
  Array.isArray(v) && v.length === n && v.every((x) => range(x, max));
export function parse(json: string) {
  const s: Save = JSON.parse(json),
    w = s.game;
  if (s.version === 1) {
    s.version = 2;
    s.tray = false;
    s.coalId = 0;
    s.grip = false;
    if (w) w.coals = w.blocks.map((z, i) => fresh(i, z >= 0));
  }
  if (
    s.version !== 2 ||
    typeof s.tray !== "boolean" ||
    typeof s.grip !== "boolean" ||
    !int(s.coalId, Math.max(...orders.map((o) => o.blocks)) - 1) ||
    !vector(s.best, 3, 100) ||
    !range(s.volume) ||
    ![s.tutorial, s.mute, s.reduced].every((v) => typeof v === "boolean") ||
    !int(s.quality, 2)
  )
    throw Error();
  if (w === null) return s;
  if (
    !int(w.order, 3) ||
    typeof w.spire !== "boolean" ||
    (w.order !== 3 && w.spire !== start(w.order).spire) ||
    !int(w.mix, w.order ? 1 : 0) ||
    !int(w.seed, 4294967295) ||
    !int(w.tick, Number.MAX_SAFE_INTEGER) ||
    !["PACK", "COVER", "HEAT_LAYOUT", "BENCH_TEST", "REPORT"].includes(w.stage)
  )
    throw Error();
  if (
    !vector(w.stock, 2, 160.001) ||
    !Array.isArray(w.grid) ||
    w.grid.length !== 144 ||
    !w.grid.every(
      (v, i) =>
        v.depth === capacity(i, w.spire) &&
        range(v.a, 1.41) &&
        range(v.b, w.order ? 1.41 : 0) &&
        mass(v) <= 1.4 * v.depth + 1e-8 &&
        range(v.c) &&
        (mass(v) > 0 || !v.c),
    )
  )
    throw Error();
  for (const [i, k] of (["a", "b"] as const).entries())
    if (Math.abs(w.stock[i] + sum(w.grid.map((v) => v[k])) - 160) > 1e-5)
      throw Error();
  if (
    !Array.isArray(w.blocks) ||
    w.blocks.length !== orders[w.order].blocks ||
    !Array.isArray(w.coals) ||
    w.coals.length !== w.blocks.length ||
    !w.coals.every(
      (b, i) =>
        valid(b, i) && (w.order === 3 || w.blocks[i] < 0 || status(b).ready),
    ) ||
    !w.blocks.every(
      (n, i) =>
        n === -1 ||
        (int(n, 5) &&
          w.blocks.indexOf(n) === i &&
          !["PACK", "COVER"].includes(w.stage)),
    )
  )
    throw Error();
  if (
    (w.stage !== "PACK" && !w.grid.some((v) => mass(v))) ||
    (["BENCH_TEST", "REPORT"].includes(w.stage) && w.blocks.every((z) => z < 0))
  )
    throw Error();
  if (
    !Array.isArray(w.results) ||
    w.results.length > 2 ||
    (w.stage === "REPORT" && !w.results.length) ||
    !w.results.every(
      (r) =>
        vector(r.metrics, 3, 1.41) &&
        vector(r.map, 24) &&
        int(r.hot, 23) &&
        range(r.mean) &&
        (w.order === 3 ? r.score === null : int(r.score!, 100)) &&
        [r.reason, r.next].every(
          (t) => typeof t === "string" && !/[<>&]/.test(t),
        ) &&
        Array.isArray(r.history) &&
        r.history.length === 180 &&
        r.history.every(
          (f) =>
            range(f.flow) &&
            range(f.mean) &&
            int(f.peak, 23) &&
            range(f.spread),
        ),
    )
  )
    throw Error();
  if (w.stage === "BENCH_TEST") w.stage = "HEAT_LAYOUT";
  return s;
}
export class Undo {
  stack: { w: World; kind: "pack" | "coal" | "block" }[] = [];
  push(w: World, kind: "pack" | "coal" | "block" = "pack") {
    this.stack.push({ w, kind });
    if (this.stack.length > 20) this.stack.shift();
  }
  pop(w: World) {
    while (this.stack.length) {
      const { w: v, kind } = this.stack[this.stack.length - 1];
      if (kind === "pack" && w.stage !== "PACK") return w;
      this.stack.pop();
      if (kind === "block" && w.stage !== "HEAT_LAYOUT") continue;
      return kind === "pack"
        ? { ...w, grid: v.grid, stock: v.stock }
        : kind === "block"
          ? { ...w, blocks: v.blocks }
          : { ...w, coals: v.coals };
    }
    return w;
  }
}
