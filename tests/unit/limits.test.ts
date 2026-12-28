import { test, expect } from "vitest";
import {
  reduce,
  start,
  points,
  mass,
  height,
  bench,
  polar,
  type World,
} from "../../src/core/world";
import { Undo, initial, parse } from "../../src/game/save";
import { replay } from "../fixtures/replay";
test("local overflow, invalid miss, removal and reseating", () => {
  let w = start();
  for (let tick = 1; tick <= 12; tick++)
    w = reduce(w, { type: "add", p: points[76], tick, strength: 1 }).world;
  expect(w.grid.every((v) => mass(v) <= 1.4 * v.depth + 1e-9)).toBe(true);
  expect(reduce(w, { type: "cover", tick: 14 }).sector).toBeDefined();
  expect(
    reduce(w, { type: "add", p: polar(1.1, 0), tick: 15, strength: 1 }).world,
  ).toBe(w);
  for (let tick = 16; tick <= 20; tick++)
    w = reduce(w, { type: "press", p: points[76], tick, strength: 1 }).world;
  expect(height(w.grid[76])).toBeLessThan(1);
  for (const p of points)
    if (height(w.grid[points.indexOf(p)]) > 1.12)
      w = reduce(w, { type: "press", p, tick: 21, strength: 4 }).world;
  expect(reduce(w, { type: "cover", tick: 22 }).world.stage).toBe("COVER");
});
test("history capped at twenty, invalid states rejected", () => {
  const undo = new Undo();
  let w = start(3, true);
  for (let i = 0; i < 33; i++) {
    undo.push(w);
    w = reduce(w, {
      type: "add",
      p: points[30 + i],
      tick: i,
      strength: 0.2,
    }).world;
  }
  expect(undo.stack).toHaveLength(20);
  const bad = (world: World) => () =>
    parse(JSON.stringify({ ...initial(), game: world }));
  expect(bad({ ...w, tick: -1 })).toThrow();
  expect(bad({ ...w, grid: [] })).toThrow();
  expect(bad({ ...w, blocks: [0, 0, 1] })).toThrow();
  expect(() => parse('{"version":0}')).toThrow();
});
test("relayout preserves sample and detects directional changes", () => {
  const w = replay(0, true);
  const l = reduce(w, { type: "layout", tick: 40 }).world;
  const x = reduce(l, { type: "test", tick: 41 }).world;
  expect(reduce(x, { type: "block", id: 0, zone: 3, tick: 42 }).world).toBe(x);
  expect(reduce(x, { type: "stop", tick: 42 }).world.results).toEqual(
    w.results,
  );
  expect(reduce(x, { type: "finish", tick: 43 }).world.results).toEqual([
    w.results[0],
    w.results[0],
  ]);
  const c = bench({ ...l, blocks: [5, 0, 1] });
  expect([0, 23]).toContain(c.hot);
  expect(c.metrics[2]).toBeLessThan(w.results[0].metrics[2]);
  const open = reduce(l, { type: "edit", tick: 44 }).world;
  expect(open.blocks).toEqual([-1, -1, -1]);
  expect(open.grid).toEqual(w.grid);
});
