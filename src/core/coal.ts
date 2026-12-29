export const balance = {
  threshold: 0.72,
  coverage: 14 / 16,
  evenness: 0.86,
  radius: 1.9,
  rate: 0.16,
};
export type Face = { heat: number[]; progress: number[] };
export type Coal = { id: number; orientation: 0 | 1; faces: Face[] };
export type Contact = { id: number; face: number; u: number; v: number };
export const topFace = (b: Coal) => (b.orientation ? 3 : 2);
export const bottomFace = (b: Coal) => (b.orientation ? 2 : 3);
export function fresh(id: number, legacy = false): Coal {
  return {
    id,
    orientation: 0,
    faces: Array.from({ length: 6 }, (_, i) => ({
      heat: Array(16).fill(0),
      progress: Array(16).fill(legacy && (i === 2 || i === 3) ? 1 : 0),
    })),
  };
}
export function valid(b: Coal, id: number) {
  return (
    b &&
    b.id === id &&
    [0, 1].includes(b.orientation) &&
    Array.isArray(b.faces) &&
    b.faces.length === 6 &&
    b.faces.every((f) =>
      [f.heat, f.progress].every(
        (a) =>
          Array.isArray(a) &&
          a.length === 16 &&
          a.every((x) => Number.isFinite(x) && x >= 0 && x <= 1),
      ),
    )
  );
}
export function reading(f: Face) {
  const a = f.progress,
    coverage = a.filter((n) => n >= balance.threshold).length / a.length;
  // Capping each contribution prevents hotspots from compensating for gaps.
  const evenness =
    a.reduce((s, n) => s + Math.min(1, n / balance.threshold), 0) / a.length;
  const done = coverage >= balance.coverage && evenness >= balance.evenness;
  return done ? 1 : Math.min(0.99, evenness);
}
export function status(b: Coal) {
  const a = reading(b.faces[2]),
    d = reading(b.faces[3]),
    ready = a === 1 && d === 1;
  const warm = b.faces.some((f) => f.heat.some((n) => n > 0));
  const state = ready
    ? "ready"
    : a === 1 || d === 1
      ? "partial"
      : warm
        ? "warming"
        : b.faces.some((f) => f.progress.some((n) => n > 0))
          ? "cooled"
          : "cold";
  return { a, d, ready, state, power: ready ? 1 : 0.4 * (a + d) };
}
export function missing(b: Coal) {
  const { a, d } = status(b);
  return (
    "Блок " +
    (b.id + 1) +
    " · " +
    (a < 1 && d < 1
      ? "обработайте обе стороны"
      : "сторона " + (a < 1 ? "A" : "B") + " ещё не готова")
  );
}
export const flip = (b: Coal): Coal => ({
  ...b,
  orientation: b.orientation ? 0 : 1,
});
export function contact(b: Coal, p: Contact): Coal {
  if (
    !p ||
    p.id !== b.id ||
    !Number.isInteger(p.face) ||
    !b.faces[p.face] ||
    p.face === bottomFace(b) ||
    ![p.u, p.v].every((n) => Number.isFinite(n) && n >= 0 && n <= 1)
  )
    return b;
  const faces = b.faces.slice(),
    f = faces[p.face];
  const heat = f.heat.slice(),
    progress = f.progress.slice();
  for (let i = 0; i < 16; i++) {
    const r = Math.hypot(
      (i % 4) + 0.5 - p.u * 4,
      Math.floor(i / 4) + 0.5 - p.v * 4,
    );
    const amount = balance.rate * Math.max(0, 1 - (r / balance.radius) ** 2);
    progress[i] = Math.min(1, progress[i] + amount);
    heat[i] = Math.min(1, heat[i] + amount * 1.52);
  }
  faces[p.face] = { heat, progress };
  return { ...b, faces };
}
export function cool(b: Coal) {
  let changed = false;
  const faces = b.faces.map((f) => {
    if (!f.heat.some((n) => n > 0)) return f;
    changed = true;
    return { ...f, heat: f.heat.map((n) => Math.max(0, n - 0.008)) };
  });
  return changed ? { ...b, faces } : b;
}
export class FixedClock {
  private rest = 0;
  advance(ms: number) {
    if (!Number.isFinite(ms) || ms < 0 || ms > Number.MAX_SAFE_INTEGER / 60)
      return 0;
    this.rest += ms * 30;
    const steps = Math.floor((this.rest + 1e-6) / 1000);
    this.rest -= steps * 1000;
    return steps;
  }
  reset() {
    this.rest = 0;
  }
}
