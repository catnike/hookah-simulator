import { type World, reduce } from "../core/world";
import {
  FixedClock,
  type Contact,
  topFace,
  status,
  missing,
} from "../core/coal";
import type { View } from "../view3d/view";
import type { Sound } from "../audio/sound";
import { refreshTray, type Tray } from "../ui/tray";
import type { Undo } from "../game/save";

export class Preparation implements Tray {
  open = false;
  id = 0;
  grip = false;
  area = 0;
  turn = -1;
  private elapsed = 0;
  private clock = new FixedClock();
  private active = "";
  private point: Contact | null = null;
  private before?: World;
  private fingers = new Map<number, { x: number; y: number }>();
  private mode = "";
  private stamp = 0;
  private cooling = false;
  private key = false;
  private lastState = "";
  private target() {
    const b = this.world().coals[this.id];
    return {
      id: this.id,
      face: topFace(b),
      // The tray camera looks along -X. Both top faces use screen-right +V.
      u: this.area > 1 ? 0.75 : 0.25,
      v: this.area % 2 ? 0.75 : 0.25,
    };
  }
  constructor(
    private view: View,
    private sound: Sound,
    private world: () => World,
    private set: (w: World) => void,
    private history: () => Undo,
    private render: () => void,
    private notify: (msg: string) => void,
  ) {
    const canvas = view.el;
    document.addEventListener(
      "pointerdown",
      (e) => {
        if (!this.open || document.querySelector("dialog[open]")) return;
        const hit = (e.target as HTMLElement).closest("[data-act=hold]");
        if (!hit && e.target !== canvas) {
          this.release();
          return;
        }
        if (this.turn >= 0) return;
        this.sound.unlock();
        const { clientX: x, clientY: y, pointerId: id } = e;
        this.fingers.set(id, { x, y });
        (hit || canvas).setPointerCapture(id);
        if (this.fingers.size > 1) {
          this.release();
          this.mode = "multi";
          return;
        }
        if (hit) {
          this.mode = "hold";
          this.start("hold", this.target());
          return;
        }
        if (view.moving) {
          view.aim("coal", true);
        }
        const p = this.pick(x, y);
        if (!p || e.button !== 0) {
          this.point = null;
          view.dirty = true;
          this.mode = "orbit";
          return;
        }
        this.id = p.id;
        this.point = p;
        if (this.grip) {
          this.mode = "pick";
          this.render();
          return;
        }
        this.mode = "surface";
        this.start("surface", p);
        this.indicator(e);
      },
      true,
    );
    document.addEventListener(
      "pointermove",
      (e) => {
        if (
          !this.open ||
          this.turn >= 0 ||
          document.querySelector("dialog[open]")
        )
          return;
        const { clientX: x, clientY: y, pointerId: id } = e;
        const prev = this.fingers.get(id);
        if (!prev) {
          if (
            !this.active &&
            e.pointerType === "mouse" &&
            e.target === canvas &&
            !this.grip
          ) {
            const p = this.pick(x, y);
            this.point = p;
            view.dirty = true;
          }
          return;
        }
        if (this.mode === "orbit") view.orbit(x - prev.x, y - prev.y);
        if (this.mode === "multi") {
          const other = [...this.fingers].find(([k]) => k !== id)?.[1];
          if (other)
            view.orbit(
              (x - prev.x) / 2,
              (y - prev.y) / 2,
              Math.max(14, Math.hypot(x - other.x, y - other.y)) /
                Math.max(14, Math.hypot(prev.x - other.x, prev.y - other.y)),
            );
        }
        this.fingers.set(id, { x, y });
        if (this.active === "surface") {
          this.advance(performance.now());
          const p = this.pick(x, y);
          this.point = p?.id === this.id ? p : null;
          this.indicator(e);
          if (!!this.point !== !!this.sound.air) this.sound.jet(!!this.point);
        }
      },
      true,
    );
    const stop = (e: PointerEvent) => {
      if (!this.fingers.delete(e.pointerId)) return;
      if (e.type === "pointerup" && this.active)
        this.advance(performance.now());
      this.release();
      if (!this.fingers.size) this.mode = "";
    };
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
      document.addEventListener(type, stop as EventListener, true);
    window.addEventListener("keyup", (e) => {
      if (e.code === "Space") {
        this.key = false;
        if (this.active === "key") {
          // A whole press can fall between animation frames on a slow GPU.
          this.advance(performance.now());
          this.release();
        }
      }
    });
    canvas.addEventListener(
      "wheel",
      (e) => {
        if (this.open) {
          e.preventDefault();
          if (!this.active && this.turn < 0)
            view.orbit(0, 0, Math.exp(-e.deltaY * 0.001));
        }
      },
      { passive: false },
    );
  }
  private indicator(e: PointerEvent) {
    const marker = document.getElementById("touchPoint");
    if (!marker) return;
    marker.style.display =
      e.pointerType === "touch" && this.point ? "block" : "none";
    marker.style.left = e.clientX + "px";
    marker.style.top = e.clientY - 45 + "px";
  }
  private pick(x: number, y: number) {
    return this.view.obj.tools.pick(
      x,
      y,
      this.view.camera,
      this.world(),
      this.view.scene,
    );
  }
  private start(kind: string, p: Contact) {
    if (
      this.active ||
      this.turn >= 0 ||
      this.grip ||
      this.world().blocks[this.id] >= 0
    )
      return;
    this.notify("");
    this.point = p;
    this.active = kind;
    this.before = this.world();
    this.sound.unlock();
    this.sound.jet(true);
    this.stamp = performance.now();
    this.clock.reset();
    document.body.classList.add("firing");
  }
  release() {
    if (!this.active) return;
    this.active = "";
    this.sound.jet(false);
    if (this.before && this.before.coals !== this.world().coals)
      this.history().push(this.before, "coal");
    this.before = undefined;
    document.body.classList.remove("firing");
    const marker = document.getElementById("touchPoint");
    if (marker) marker.style.display = "none";
    this.point = null;
    this.view.dirty = true;
  }
  cancel() {
    this.release();
    this.point = null;
    this.key = false;
    this.fingers.clear();
    this.mode = "";
    if (this.turn >= 0) {
      this.turn = -1;
      this.view.set(this.world());
    }
    this.stamp = 0;
    this.view.obj.tools.torch.visible =
      this.view.obj.tools.pincers.visible = false;
    this.view.obj.tools.spark.intensity = 0;
    this.view.obj.tongs.visible = true;
    this.view.dirty = true;
  }
  private advance(now: number) {
    if (!this.stamp) this.stamp = now;
    const n = this.clock.advance(Math.min(500, Math.max(0, now - this.stamp)));
    this.stamp = Math.max(this.stamp, now);
    if (!n || this.turn >= 0) return;
    let w = this.world();
    const target = this.active ? this.point : null;
    if (!target && !this.cooling) return;
    for (let k = 0; k < n; k++) {
      const next = reduce(w, { type: "heat", target, tick: w.tick + 1 }).world;
      if (next.coals.every((b, i) => b === w.coals[i])) {
        this.cooling = false;
        break;
      }
      this.cooling = true;
      w = next;
    }
    if (w !== this.world()) {
      this.set(w);
      this.view.dirty = true;
    }
  }
  enter(id = this.id, grip = false) {
    this.notify("");
    this.cancel();
    this.id = id;
    this.grip = grip;
    this.area = 0;
    this.open = true;
    this.point = grip ? null : this.target();
    this.view.aim("coal");
    this.render();
  }
  leave() {
    this.cancel();
    this.open = false;
    this.view.aim("work");
    this.render();
  }
  restore() {
    this.cooling = true;
  }
  frame(dt: number) {
    const w = this.world();
    if (this.open || w.stage === "PACK" || w.stage === "HEAT_LAYOUT")
      this.advance(performance.now());
    if (this.turn >= 0) {
      this.elapsed += Math.min(dt, 100);
      this.turn = Math.min(1, this.elapsed / (this.view.reduced ? 210 : 1030));
      this.view.dirty = true;
      if (this.turn >= 1) {
        const r = reduce(w, { type: "flip", id: this.id, tick: w.tick + 1 });
        if (!r.error) {
          this.history().push(w, "coal");
          this.set(r.world);
        }
        this.turn = -1;
        this.sound.play("metal");
        this.render();
      }
    }
    if (this.open) {
      const b = this.world().coals[this.id];
      refreshTray(this.world(), this);
      const key = b.id + status(b).state;
      if (this.lastState !== key) {
        this.lastState = key;
        const n = document.getElementById("condition");
        if (n) n.setAttribute("aria-live", "polite");
      }
      if (this.active || this.point) this.view.dirty = true;
    }
    if (this.view.dirty || this.open) {
      this.view.obj.tongs.visible = this.turn < 0;
      this.view.obj.tools.paint(
        this.world(),
        this.open,
        this.point?.id ?? this.id,
        this.grip,
        this.point,
        !!this.active,
        this.turn,
        dt,
        this.view.low,
      );
    }
  }
  keyDown(e: KeyboardEvent, action: (id: string) => void) {
    if (!this.open) return false;
    if (this.turn >= 0 && e.key !== "Escape" && e.key !== "Tab") {
      e.preventDefault();
      return true;
    }
    const act = (e.target as HTMLElement)?.dataset?.act;
    if (e.code === "Space") {
      e.preventDefault();
      if (!e.repeat && !this.key) {
        this.key = true;
        this.start("key", this.target());
      }
      return true;
    }
    let a = "";
    if (e.key === "Escape") a = "leave";
    if (e.code === "KeyZ" && (e.ctrlKey || e.metaKey)) a = "undo";
    if (e.code === "KeyF") a = "flip";
    if (e.code === "KeyT") a = this.grip ? "burner" : "grip";
    if (e.key === "Enter" && (!act || act === "hold")) a = "flip";
    if (e.key === "Enter" && e.repeat) {
      e.preventDefault();
      return true;
    }
    if (/^[1-9]$/.test(e.key) && +e.key <= this.world().blocks.length)
      a = "pick" + (+e.key - 1);
    if (e.key.startsWith("Arrow")) {
      if (this.active === "key") this.advance(performance.now());
      const step = e.key === "ArrowRight" || e.key === "ArrowLeft" ? 1 : 2;
      this.area ^= step;
      this.point = this.target();
      if (!this.active) this.render();
      else
        document
          .querySelectorAll(".quadrants button")
          .forEach((b, i) => b.classList.toggle("active", i === this.area));
      e.preventDefault();
      return true;
    }
    if (a) {
      e.preventDefault();
      if (!e.repeat) action(a);
    }
    return true;
  }
  handle(a: string) {
    if (a === "hold") return true;
    if (!this.open) return false;
    this.notify("");
    if (a === "leave") {
      this.leave();
      return true;
    }
    if (a === "pause" || a === "camera") {
      this.cancel();
      return false;
    }
    if (this.turn >= 0) return true;
    this.release();
    const w = this.world(),
      id = this.id;
    if (a === "flip") {
      if (w.blocks[id] >= 0) {
        this.notify("Сначала верните блок на поднос");
        return true;
      }
      this.grip = true;
      this.point = null;
      this.elapsed = 0;
      this.turn = 0;
      this.sound.play("metal");
    } else if (a === "burner" || a === "grip") this.grip = a === "grip";
    else if (a.startsWith("area")) this.area = +a.slice(-1);
    else if (a.startsWith("pick")) this.id = +a.slice(-1);
    else if (a === "transfer") {
      if (w.stage !== "HEAT_LAYOUT") {
        this.notify("Сначала установите крышку");
        return true;
      }
      if (w.order !== 3 && !status(w.coals[id]).ready) {
        this.notify(missing(w.coals[id]));
        return true;
      }
      this.leave();
      return false;
    } else if (a === "undo") {
      const old = this.history().stack.at(-1);
      if (!old || old.kind === "pack") {
        this.notify("Для отмены укладки вернитесь к чаше");
        return true;
      }
      this.set(this.history().pop(w));
      this.restore();
    } else return false;
    this.point = this.grip ? null : this.target();
    this.render();
    return true;
  }
}
