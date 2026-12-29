import { orders } from "../game/orders";
export const TAU = Math.PI * 2;
export const clamp = (n: number, max = 1) => Math.min(max, Math.max(0, n));
export const series = <T>(n: number, f: (i: number) => T) =>
  Array.from({ length: n }, (_, i) => f(i));
export const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
export const avg = (xs: number[]) => sum(xs) / Math.max(xs.length, 1);
export const polar = (r: number, a: number) => ({
  x: r * Math.cos((a * TAU) / 24),
  z: r * Math.sin((a * TAU) / 24),
});
export const points = series(144, (i) =>
  polar(Math.sqrt((Math.floor(i / 24) + 0.5) / 6), (i % 24) + 0.5),
);
export type Point = { x: number; z: number };
export function index({ x, z }: Point) {
  const d = x * x + z * z;
  if (d > 1 + 1e-8) return -1;
  return (
    Math.min(5, Math.floor(d * 6 + 1e-10)) * 24 +
    (d < 1e-14 ? 0 : Math.floor((Math.atan2(z, x) * 24) / TAU + 24) % 24)
  );
}
export const capacity = (i: number, spire: boolean) =>
  spire && i < 24 ? 0 : 1 - 0.035 * Math.floor(i / 24);
export const outlet = (i: number, spire: boolean) =>
  spire ? i >= 24 && i < 48 : i < 24 || (Math.floor(i / 24) === 2 && i % 4 < 2);
export type Cell = { a: number; b: number; c: number; depth: number };
export const mass = (v: Cell) => v.a + v.b;
export const height = (v: Cell) =>
  v.depth ? (mass(v) / v.depth) * (1 - 0.35 * v.c) : 0;
export type Frame = {
  flow: number;
  mean: number;
  spread: number;
  peak: number;
};
export type Result = {
  metrics: number[];
  score: number | null;
  mean: number;
  hot: number;
  map: number[];
  reason: string;
  next: string;
  history: Frame[];
};
import {
  fresh,
  flip,
  contact,
  cool,
  status,
  missing,
  type Contact,
} from "./coal";
export type Stage = "PACK" | "COVER" | "HEAT_LAYOUT" | "BENCH_TEST" | "REPORT";
export function start(order = 0, spire = order === 1, seed = 217) {
  return {
    order,
    spire: order === 3 ? spire : order === 1,
    seed,
    stage: "PACK" as Stage,
    grid: series(144, (i) => ({
      a: 0,
      b: 0,
      c: 0,
      depth: capacity(i, order === 3 ? spire : order === 1),
    })),
    stock: [160, 160],
    mix: 0,
    blocks: series(orders[order].blocks, () => -1),
    coals: series(orders[order].blocks, (i) => fresh(i)),
    results: [] as Result[],
    tick: 0,
  };
}
export type World = ReturnType<typeof start>;
export const fill = (w: World) =>
  avg(w.grid.filter((v) => v.depth).map(height));
export type Tool = "add" | "move" | "press" | "remove";
export type Stroke = {
  type: Tool;
  p: Point;
  to?: Point;
  strength: number;
  tick: number;
};
export type Command =
  | Stroke
  | { type: "heat"; target: Contact | null; tick: number }
  | { type: "flip"; id: number; tick: number }
  | {
      type:
        | "cover"
        | "install"
        | "test"
        | "stop"
        | "edit"
        | "layout"
        | "finish";
      tick: number;
    }
  | { type: "block" | "mix"; id: number; zone: number; tick: number };
export const invalid = "Коснитесь внутренней части чаши";
export function hit(w: World, p: Point) {
  const i = index(p);
  return i < 0
    ? invalid
    : !w.grid[i].depth
      ? "В центре выступ. Выберите участок вокруг него."
      : "";
}
function apply(w: World, c: Stroke) {
  const { p, type, strength: k } = c,
    err = hit(w, p);
  if (err) return err;
  const key = w.mix ? "b" : "a";
  const src = w.grid.map((v) => ({ ...v }));
  const order = points.map((_, i) => i);
  const dir = c.to ? Math.atan2(c.to.z - p.z, c.to.x - p.x) : 0;
  if (type === "move")
    order.sort(
      (a, b) =>
        (points[b].x - points[a].x) * Math.cos(dir) +
        (points[b].z - points[a].z) * Math.sin(dir),
    );
  let changed = false;
  for (const i of order) {
    const v = w.grid[i],
      q = points[i],
      m = mass(v);
    if (!v.depth) continue;
    const d = Math.hypot(q.x - p.x, q.z - p.z);
    const radius = type === "add" ? 0.435 : 0.335;
    const f = k * clamp(1 - (d / radius) ** 2);
    if (!f) continue;
    if (type === "add") {
      const n = Math.min(0.27 * f, w.stock[w.mix], 1.4 * v.depth - m);
      if (n <= 1e-9) continue;
      v[key] += n;
      v.c *= m / (m + n);
      w.stock[w.mix] -= n;
    } else if (!m) continue;
    else if (type === "press") {
      if (v.c === 1) continue;
      v.c = clamp(v.c + 0.24 * f);
    } else if (type === "remove") {
      const n = Math.min(1, (0.38 * f) / m);
      w.stock[0] += v.a * n;
      w.stock[1] += v.b * n;
      v.a *= 1 - n;
      v.b *= 1 - n;
      if (n === 1) v.c = 0;
    } else {
      const j = index({
        x: q.x + 0.17 * Math.cos(dir),
        z: q.z + 0.17 * Math.sin(dir),
      });
      const u = w.grid[j];
      if (!u?.depth || j === i) continue;
      const n = Math.min(0.42 * f * mass(src[i]), m, 1.4 * u.depth - mass(u));
      if (n <= 1e-9) continue;
      u.c = (u.c * mass(u) + v.c * n) / (mass(u) + n);
      for (const color of ["a", "b"] as const) {
        const s = (v[color] * n) / m;
        u[color] += s;
        v[color] -= s;
      }
      if (!mass(v)) v.c = 0;
    }
    changed = true;
  }
  return changed
    ? ""
    : type === "add"
      ? w.stock[w.mix] < 0.001
        ? "Банка пуста"
        : "Здесь уже достаточно волокон"
      : "Выберите участок со смесью";
}
export function reduce(
  world: World,
  c: Command,
): { world: World; error: string; sector?: number } {
  const fail = (error: string, sector?: number) => ({ world, error, sector });
  const w = { ...world, tick: c.tick },
    s = w.stage,
    t = c.type;
  if (c.type === "flip" || c.type === "heat") {
    if (s !== "PACK" && s !== "HEAT_LAYOUT") return fail("Поднос недоступен");
    const id = c.type === "flip" ? c.id : c.target?.id;
    if (id !== undefined && (!Number.isInteger(id) || w.blocks[id] !== -1))
      return fail("Верните блок на поднос");
    if (c.type === "flip")
      w.coals = w.coals.map((b) => (b.id === id ? flip(b) : b));
    else
      w.coals = w.coals.map((b) =>
        c.target && b.id === id ? contact(cool(b), c.target) : cool(b),
      );
    return { world: w, error: "" };
  }
  if ("p" in c && s === "PACK") {
    w.grid = world.grid.map((v) => ({ ...v }));
    w.stock = [...world.stock];
    const e = apply(w, c);
    if (e) return fail(e);
  } else if (
    t === "mix" &&
    s === "PACK" &&
    "id" in c &&
    [0, 1].includes(c.id)
  ) {
    if (!w.order && c.id) return fail("Для этого заказа нужен «Янтарь»");
    w.mix = c.id;
  } else if (t === "cover" && s === "PACK") {
    if (!fill(w)) return fail("Чаша пуста. Добавьте щепоть.", 0);
    const max = Math.max(...w.grid.map(height));
    if (max > 1.13)
      return fail(
        "Гребень мешает крышке. Прижмите выделенное место.",
        w.grid.findIndex((v) => height(v) === max) % 24,
      );
    w.stage = "COVER";
  } else if (t === "install" && s === "COVER") w.stage = "HEAT_LAYOUT";
  else if (
    t === "block" &&
    "zone" in c &&
    s === "HEAT_LAYOUT" &&
    Number.isInteger(c.id) &&
    !!w.coals[c.id] &&
    Number.isInteger(c.zone) &&
    c.zone >= -1 &&
    c.zone < 6
  ) {
    if (c.zone !== -1 && w.order !== 3 && !status(w.coals[c.id]).ready)
      return fail(missing(w.coals[c.id]));
    if (c.zone !== -1 && w.blocks.includes(c.zone))
      return fail("Место занято. Выберите свободный круг.");
    w.blocks = [...w.blocks];
    w.blocks[c.id] = c.zone;
  } else if (t === "test" && s === "HEAT_LAYOUT") {
    if (!w.blocks.some((i) => i >= 0))
      return fail("Перенесите блок с подноса на крышку");
    const bad = w.coals.find((b) => w.blocks[b.id] >= 0 && !status(b).ready);
    if (w.order !== 3 && bad) return fail(missing(bad));
    w.stage = "BENCH_TEST";
  } else if (t === "finish" && s === "BENCH_TEST") {
    w.results = [bench(w), ...w.results.slice(0, 1)];
    w.stage = "REPORT";
  } else if (
    (t === "stop" && s === "BENCH_TEST") ||
    (t === "layout" && s === "REPORT")
  )
    w.stage = "HEAT_LAYOUT";
  else if (t === "edit" && ["REPORT", "COVER", "HEAT_LAYOUT"].includes(s)) {
    w.blocks = w.blocks.map(() => -1);
    w.stage = "PACK";
  } else return fail("Завершите текущий этап");
  return { world: w, error: "" };
}
export const side = (i: number) =>
  [
    "справа",
    "спереди справа",
    "спереди",
    "спереди слева",
    "слева",
    "сзади слева",
    "сзади",
    "сзади справа",
  ][Math.round((i + 0.5) / 3) % 8];
export const highest = (a: number[]) => a.indexOf(Math.max(...a));
export function bench(w: World): Result {
  const spec = orders[w.order],
    p = fill(w),
    sources = w.blocks
      .map((z, id) => ({ z, strength: status(w.coals[id]).power }))
      .filter((s) => s.z >= 0);
  const sectors = series(24, (i) =>
    series(6, (j) => w.grid[i + 24 * j]).filter((v) => v.depth),
  );
  const levels = sectors.map((v) => avg(v.map(height)));
  const resistance = sectors.map((a, i) =>
    avg(
      a.map(
        (v) =>
          (mass(v) / v.depth) *
          (1 + 1.6 * v.c) *
          (outlet(w.grid.indexOf(v), w.spire) ? 1.55 : 1),
      ),
    ),
  );
  const power = sectors.map((a, i) => {
    const flux = sum(
      sources.map(
        ({ z, strength }) =>
          strength *
          Math.exp(2.2 * (Math.cos(((i + 0.5 - z * 4) * TAU) / 24) - 1)),
      ),
    );
    const contact = Math.max(0, ...a.map((v) => height(v) - 0.85));
    return (
      flux *
      (0.56 +
        0.64 * levels[i] +
        1.8 * contact +
        0.29 * avg(a.map((v) => v.b)) +
        0.09 * resistance[i])
    );
  });
  const flow = avg(resistance.map((r) => 1 / (1 + 0.88 * r)));
  let temp = series(24, () => 0);
  const history = series(180, (t) => {
    const load = 0.8 + 0.2 * Math.min(1, t / 80);
    temp = temp.map((v, i) =>
      clamp(
        v +
          (0.34 * power[i] * (1 - v) * load +
            0.95 * ((temp[(i + 23) % 24] + temp[(i + 1) % 24]) / 2 - v) -
            0.19 * v) /
            30,
      ),
    );
    const a = [...temp].sort((a, b) => a - b);
    return {
      flow: flow * load * (1 - 0.06 * avg(temp)),
      mean: avg(temp),
      spread: a[21] - a[2],
      peak: highest(temp),
    };
  });
  const plateau = history.slice(120),
    mean = avg(plateau.map((f) => f.mean));
  const metrics = [
    p,
    avg(plateau.map((f) => f.flow)),
    1 - clamp(avg(plateau.map((f) => f.spread)) / 0.66),
  ];
  const losses = spec.ranges.map(
    ([l, h], i) =>
      spec.weights[i] * clamp(Math.max(l - metrics[i], metrics[i] - h) / 0.25),
  );
  const weak = mean < spec.min || p < 0.1;
  const score =
    w.order === 3
      ? null
      : Math.min(weak ? 59 : 100, Math.round(100 * clamp(1 - sum(losses))));
  const worst = highest(losses);
  let hot = highest(temp),
    reason = "Самый сильный отклик",
    next = "Переставьте блок и сравните отклик.";
  if (w.order === 3 && sources.some((s) => s.strength < 1)) {
    reason = "Неполная подготовка. Пик";
    next = "Верните блок на поднос и проверьте обе стороны.";
  } else if (weak && w.order !== 3) {
    reason = "Слабый отклик. Пик";
    next =
      p < 0.1
        ? "Добавьте волокна на пустые участки."
        : "Добавьте блок в свободную зону.";
  } else if (
    sources.length > 1 &&
    metrics[2] < 0.49 &&
    Math.max(...power) > avg(power) * 1.65
  ) {
    reason = "Блоки сосредоточены рядом. Пик";
    next = "Перенесите блок к холодному сектору.";
  } else if (losses[worst] > 0 && worst !== 2) {
    const low = metrics[worst] < spec.ranges[worst][0];
    const thin = worst === 0 ? low : !low;
    hot = highest(
      (worst === 0 ? levels : resistance).map((v) => (thin ? -v : v)),
    );
    reason = thin ? "Слишком тонкий слой" : "Плотный гребень";
    next = thin
      ? "Добавьте щепоть в отмеченный сектор."
      : "Распределите волокна вилкой.";
  } else if (losses[2] > 0 || metrics[2] < 0.65) {
    reason = "Локальный перегрев";
    next = "Перенесите блок к холодному сектору.";
  } else if (score === 100) next = "Все параметры в пределах заказа.";
  return {
    metrics,
    score,
    mean,
    hot,
    map: temp,
    history,
    reason: reason + " " + side(hot) + ".",
    next,
  };
}
