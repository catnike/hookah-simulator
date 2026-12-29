import { reduce, start, polar, type Command } from "../../src/core/world";
export function replay(order: number, good: boolean) {
  let w = start(order),
    tick = 0;
  const run = (c: Command) => {
    const r = reduce(w, c);
    if (r.error) throw Error(r.error);
    w = r.world;
  };
  if (good) {
    for (const [r, n] of w.spire
      ? [
          [0.58, 10],
          [0.86, 14],
        ]
      : [
          [0.22, 4],
          [0.57, 10],
          [0.86, 14],
        ])
      for (let j = 0; j < n; j++)
        run({
          type: "add",
          p: polar(r, (j * 24) / n),
          strength: 1,
          tick: tick++,
        });
  } else run({ type: "add", p: polar(0.7, 1), strength: 1, tick: tick++ });
  run({ type: "cover", tick: tick++ });
  run({ type: "install", tick: tick++ });
  for (const [id, zone] of (good ? [0, 2, 4] : [0]).entries()) {
    for (const face of [2, 3]) {
      for (const u of [0.25, 0.75])
        for (const v of [0.25, 0.75])
          for (let i = 0; i < 8; i++)
            run({ type: "heat", target: { id, face, u, v }, tick: tick++ });
      if (face === 2) run({ type: "flip", id, tick: tick++ });
    }
    run({ type: "block", id, zone, tick: tick++ });
  }
  run({ type: "test", tick: tick++ });
  run({ type: "finish", tick: tick++ });
  return w;
}
