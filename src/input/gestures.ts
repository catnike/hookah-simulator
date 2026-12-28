import type { View } from "../view3d/view";
import { hit, type Point, type World } from "../core/world";
import type { UI } from "../ui/hud";
import { Path } from "./path";
type XY = { x: number; y: number };
export function gestures(
  view: View,
  ui: UI,
  world: () => World | undefined,
  action: (id: string) => void,
  notify: (text: string) => void,
  stroke: (p: Point, to?: Point, k?: number) => void,
  end: () => void,
) {
  const canvas = view.el;
  let mode = "",
    item = -1,
    path: Path | undefined,
    last = { x: 0, y: 0 },
    start = last,
    hold = 0,
    drag = false,
    lid = false;
  const fingers = new Map<number, XY>();
  const xy = (e: PointerEvent) => ({ x: e.clientX, y: e.clientY });
  function finish() {
    clearInterval(hold);
    canvas.classList.remove("contact");
    path = undefined;
    if (mode === "stroke") end();
    view.indicate();
    if (mode === "object" && world()) view.set(world()!, -1, ui.selected);
    mode = "";
  }
  function cancel() {
    finish();
    fingers.clear();
    lid = false;
  }
  canvas.oncontextmenu = (e) => e.preventDefault();
  canvas.onwheel = (e) => {
    if (!fingers.size && world() && world()?.stage !== "REPORT") {
      view.orbit(0, 0, Math.exp(-e.deltaY * 0.001));
      e.preventDefault();
    }
  };
  canvas.onpointerdown = (e) => {
    const w = world();
    if (!w || w.stage === "REPORT" || w.stage === "BENCH_TEST") return;
    view.stop();
    canvas.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, xy(e));
    if (fingers.size > 1) {
      finish();
      mode = "pinch";
      return;
    }
    last = start = xy(e);
    drag = false;
    const { x, y } = last,
      p = view.local(x, y),
      pick = view.pick(x, y);
    mode = "orbit";
    if (e.button === 2) return;
    if (w.stage === "PACK") {
      if (
        Math.hypot(p.x, p.z) > 1.12 &&
        (pick.startsWith("mix") || pick === "fork")
      ) {
        action(pick === "fork" ? "move" : pick);
        mode = "";
        return;
      }
      const error = hit(w, p);
      if (error) {
        notify(error);
        return;
      }
      mode = "stroke";
      path = new Path(p);
      view.indicate(p, ui.tool === "move" || ui.tool === "press");
      if (ui.tool !== "move") stroke(p);
      if (e.pointerType === "touch") canvas.classList.add("contact");
      if (ui.tool === "press")
        hold = window.setInterval(() => {
          if (path && mode === "stroke") stroke(path.last, undefined, 0.36);
        }, 120);
    } else if (w.stage === "COVER") {
      if (pick === "lid") {
        mode = "object";
        item = -1;
        lid = true;
      } else if (lid && Math.hypot(p.x, p.z) < 1.05) {
        action("install");
        lid = false;
        mode = "";
      }
    } else {
      const z = view.zone(x, y);
      if (pick.startsWith("block")) {
        item = +pick.slice(-1);
        mode = "object";
      } else if (ui.selected >= 0 && z !== -2) {
        action(z === -1 ? "park" : "zone" + z);
        mode = "";
      } else if (pick === "tongs") {
        action("blocks");
        mode = "";
      } else if (z >= 0) notify("Сначала выберите блок щипцами");
    }
  };
  canvas.onpointermove = (e) => {
    const w = world();
    if (!w) return;
    const { x, y } = xy(e);
    if (!fingers.has(e.pointerId)) {
      if (w.stage === "PACK" && e.pointerType === "mouse" && !ui.precise) {
        const p = view.local(x, y);
        view.indicate(
          hit(w, p) ? undefined : p,
          ui.tool === "move" || ui.tool === "press",
        );
      }
      return;
    }
    if (mode === "pinch") {
      const other = [...fingers.entries()].find(
        ([id]) => id !== e.pointerId,
      )?.[1];
      const prev = fingers.get(e.pointerId)!;
      if (other) {
        const dist = (a: XY) =>
          Math.max(10, Math.hypot(a.x - other.x, a.y - other.y));
        view.orbit(
          (x - prev.x) * 0.5,
          (y - prev.y) * 0.5,
          dist({ x, y }) / dist(prev),
        );
      }
      fingers.set(e.pointerId, { x, y });
      return;
    }
    fingers.set(e.pointerId, { x, y });
    if (Math.hypot(x - start.x, y - start.y) > 5) drag = true;
    if (mode === "stroke") {
      const p = view.local(x, y);
      if (hit(w, p)) {
        path = undefined;
        view.indicate();
      } else {
        if (!path) path = new Path(p);
        path.line(p, (q, a) => {
          if (!hit(w, q))
            ui.tool === "move"
              ? stroke(q, { x: q.x + q.x - a.x, z: q.z + q.z - a.z })
              : stroke(q, undefined, 0.56);
        });
        view.indicate(p, ui.tool === "press" || ui.tool === "move");
      }
    } else if (mode === "orbit" && drag) view.orbit(x - last.x, y - last.y);
    else if (mode === "object" && drag) view.drag(x, y, item);
    last = { x, y };
  };
  canvas.onpointerup = (e) => {
    if (!fingers.delete(e.pointerId) || fingers.size) return;
    const was = mode;
    finish();
    if (was !== "object" || !world()) return;
    const { x, y } = xy(e);
    if (item < 0) {
      const p = view.local(x, y, 1.52);
      if (drag && Math.hypot(p.x, p.z) < 1.32) {
        action("install");
        lid = false;
      } else notify("Выберите чашу для установки");
    } else if (drag) {
      const z = view.zone(x, y);
      if (z !== -2) {
        ui.selected = item;
        action(z === -1 ? "park" : "zone" + z);
      } else notify("Блок вернулся на прежнее место");
    } else action("block" + item);
  };
  canvas.onpointercancel = canvas.onlostpointercapture = (e) => {
    if (fingers.has(e.pointerId)) cancel();
  };
  canvas.onpointerleave = () => {
    if (!fingers.size && !ui.precise) view.indicate();
  };
  window.addEventListener("blur", cancel);
  return cancel;
}
