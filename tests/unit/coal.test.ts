import { test, expect } from "vitest";
import {
  fresh,
  flip,
  contact,
  topFace,
  reading,
  cool,
  status,
  valid,
  FixedClock,
  type Coal,
} from "../../src/core/coal";
import { reduce, start, bench } from "../../src/core/world";
import { Undo, initial, parse } from "../../src/game/save";
import { replay } from "../fixtures/replay";
const at = (b: Coal, u = 0.25, v = 0.25, face = topFace(b)) =>
  contact(b, { id: b.id, face, u, v });
const finish = (b: Coal) => {
  for (const x of [0.25, 0.75])
    for (const y of [0.25, 0.75]) for (let i = 0; i < 8; i++) b = at(b, x, y);
  return b;
};
test("C01–04 independent masks, cooling and invalid contacts", () => {
  const b = fresh(0),
    a = at(b);
  expect(status(b).state).toBe("cold");
  expect(a.faces[2].heat[0]).toBeGreaterThan(0);
  expect(a.faces[2].heat[15]).toBe(0);
  expect(at(b, 0.5, 0.5, 3)).toBe(b);
  expect(at(b, 0.5, 0.5, 0).faces[0].heat[5]).toBeGreaterThan(0);
  expect(at(b, NaN)).toBe(b);
  expect(at(b, -1)).toBe(b);
  expect(at(b, Infinity)).toBe(b);
  expect(cool(a).faces[2].heat[0]).toBeLessThan(a.faces[2].heat[0]);
  expect(cool(a).faces[2].progress).toEqual(a.faces[2].progress);
  expect(a.faces[3]).toEqual(b.faces[3]);
});
test("C05–09 rotations preserve identity and require coverage", () => {
  const b = fresh(2),
    a = finish(b),
    d = flip(a);
  expect(flip(flip(b))).toEqual(b);
  expect(flip(d)).toEqual(a);
  expect(d.faces).toBe(a.faces);
  expect(topFace(d)).toBe(3);
  expect(status(d).state).toBe("partial");
  expect(reading(d.faces[3])).toBe(0);
  expect(status(finish(d)).ready).toBe(true);
  for (let i = 0; i <= 12; i++)
    for (let j = 0; j <= 12; j++) {
      let q = b;
      for (let t = 0; t < 80; t++) q = at(q, i / 12, j / 12);
      expect(reading(q.faces[2])).toBeLessThan(1);
      expect(valid(q, 2)).toBe(true);
    }
});
test("C10–14 preparation, movement and undo", () => {
  const w = replay(0, true);
  w.stage = "HEAT_LAYOUT";
  const undo = new Undo();
  const tray = reduce(w, { type: "block", id: 1, zone: -1, tick: 301 }).world;
  undo.push(w, "block");
  expect(tray.coals).toBe(w.coals);
  const flipped = reduce(tray, { type: "flip", id: 1, tick: 302 }).world;
  undo.push(tray, "coal");
  const next = reduce(flipped, {
    type: "heat",
    target: { id: 1, face: 2, u: 0.3, v: 0.4 },
    tick: 303,
  }).world;
  undo.push(flipped, "coal");
  expect(undo.pop(next).coals).toEqual(flipped.coals);
  expect(undo.pop(flipped).coals).toEqual(tray.coals);
  expect(undo.pop(tray).blocks).toEqual(w.blocks);
  expect(
    reduce(w, {
      type: "heat",
      target: { id: 1, face: 2, u: 0.3, v: 0.4 },
      tick: 304,
    }).world,
  ).toBe(w);
  const partial = { ...w, coals: [finish(fresh(0)), ...w.coals.slice(1)] };
  expect(reduce(partial, { type: "test", tick: 300 }).error).toContain("B");
  expect(bench(partial).mean).toBeLessThan(bench(w).mean);
  expect(bench(w).history).toHaveLength(180);
});
test("C16 migration from v1 and rejection of corrupt data", () => {
  const w = replay(1, true);
  w.stage = "HEAT_LAYOUT";
  w.blocks[0] = -1;
  const legacy = { ...initial(), version: 1, game: { ...w, coals: undefined } };
  const s = parse(JSON.stringify(legacy));
  expect(s.game?.grid).toEqual(w.grid);
  expect(s.game?.coals.map((b) => status(b).ready)).toEqual([
    false,
    true,
    true,
  ]);
  expect(s.version).toBe(2);
  s.game!.coals[0].faces[0].heat[1] = -1;
  expect(() => parse(JSON.stringify(s))).toThrow();
});
test("C20 fixed clock is independent of render rate", () => {
  const run = (fps: number) => {
    const clock = new FixedClock();
    let b = fresh(0),
      ticks = 0;
    for (let i = 0; i < fps; i++)
      for (let n = clock.advance(1000 / fps); n > 0; n--) {
        b = at(b);
        ticks++;
      }
    expect(ticks).toBe(30);
    return b;
  };
  expect(run(30)).toEqual(run(60));
  expect(run(120)).toEqual(run(30));
});
