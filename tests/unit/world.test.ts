import { test, expect } from "vitest";
import {
  reduce,
  bench,
  start,
  polar,
  points,
  index,
  mass,
  avg,
  height,
  sum,
  outlet,
} from "../../src/core/world";
import { initial, parse, Undo } from "../../src/game/save";
import { replay } from "../fixtures/replay";
import { Path } from "../../src/input/path";
for (const order of [0, 1, 2])
  test("replay " + order, () => {
    for (const good of [true, false]) {
      const w = replay(order, good),
        r = w.results[0];
      console.log(order, good, r.score, r.metrics, r.mean);
      expect(r).toEqual(replay(order, good).results[0]);
      expect(good ? r.score! >= 85 : r.score! <= 59).toBe(true);
      expect(parse(JSON.stringify({ ...initial(), game: w })).game).toEqual(w);
    }
  });
test("geometry and apertures", () => {
  points.forEach((p, i) => expect(index(p)).toBe(i));
  expect(index({ x: 0, z: 0 })).toBe(0);
  expect(index(polar(1.001, 0))).toBe(-1);
  expect(outlet(30, true)).toBe(true);
  expect(outlet(30, false)).toBe(false);
  const w = start(1);
  expect(
    reduce(w, { type: "add", p: points[0], tick: 0, strength: 1 }).world,
  ).toBe(w);
  expect(reduce(w, { type: "cover", tick: 0 }).error).toBeTruthy();
  expect(reduce(w, { type: "test", tick: 0 }).error).toBeTruthy();
  expect(bench(w).score!).toBeLessThan(60);
});
test("conservation, seam, local press, undo", () => {
  let w = start(3),
    p = polar(0.64, 0);
  const u = new Undo();
  for (const type of [
    "add",
    "mix",
    "add",
    "move",
    "press",
    "remove",
  ] as const) {
    const prev = w;
    u.push(w);
    w = reduce(
      w,
      type === "mix"
        ? { type, id: 1, zone: 0, tick: 1 }
        : { type, p, to: polar(0.66, 1), strength: 1, tick: 2 },
    ).world;
    if (type === "add")
      expect(mass(w.grid[71]) * mass(w.grid[48])).toBeGreaterThan(0);
    if (type === "press")
      expect(avg(w.grid.map(height))).toBeLessThan(avg(prev.grid.map(height)));
    expect(sum(w.grid.map((v) => v.a)) + w.stock[0]).toBeCloseTo(160, 8);
    expect(sum(w.grid.map((v) => v.b)) + w.stock[1]).toBeCloseTo(160, 8);
    if (type === "remove") expect(u.pop(w)).toEqual(prev);
  }
});
test("path independent of sample rate", () => {
  const run = (n: number) => {
    let w = start();
    const path = new Path({ x: -0.8, z: 0 });
    for (let i = 1; i <= n; i++)
      path.line({ x: -0.8 + (1.6 * i) / n, z: 0 }, (p) => {
        w = reduce(w, { type: "add", p, tick: i, strength: 1 }).world;
      });
    return w.stock[0];
  };
  expect(run(30)).toBeCloseTo(run(120), 7);
  expect(run(60)).toBeCloseTo(run(30), 7);
});
test("placement and restart", () => {
  const w = replay(2, true),
    l = reduce(w, { type: "layout", tick: 51 }).world;
  expect(reduce(l, { type: "block", id: 0, zone: 2, tick: 52 }).world).toBe(l);
  const m = reduce(l, { type: "block", id: 0, zone: 1, tick: 52 }).world;
  expect(bench(m).metrics[2]).toBeLessThan(bench(l).metrics[2]);
  expect(bench(m).history[179].spread).toBeGreaterThan(
    bench(l).history[179].spread,
  );
  expect(
    parse(
      JSON.stringify({
        ...initial(),
        game: reduce(l, { type: "test", tick: 53 }).world,
      }),
    ).game?.stage,
  ).toBe("HEAT_LAYOUT");
  for (const x of [
    "{",
    "{}",
    JSON.stringify({ ...initial(), game: { ...w, stock: [-1, 2] } }),
  ])
    expect(() => parse(x)).toThrow();
});
