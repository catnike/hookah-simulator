import "./ui/style.css";
import {
  bench,
  fill,
  hit,
  points,
  polar,
  reduce,
  start,
  type World,
  type Point,
  type Command,
  type Result,
} from "./core/world";
import { KEY, initial, parse, Undo } from "./game/save";
import { View, type Shot } from "./view3d/view";
import {
  entry,
  order,
  panel,
  reading,
  popup,
  percent,
  tools,
  type UI,
} from "./ui/hud";
import { gestures } from "./input/gestures";
import { Sound } from "./audio/sound";
const el = <E extends HTMLElement = HTMLElement>(s: string) =>
  document.querySelector<E>(s)!;
const canvas = el<HTMLCanvasElement>("canvas"),
  hud = el("main"),
  modal = el<HTMLDialogElement>("dialog"),
  load = el("#load");
function error(text: string) {
  load.innerHTML = `<b>ЧАША</b><p>${text}</p><button onclick="location.reload()">Повторить</button>`;
  document.body.append(load);
}
function boot() {
  let save = initial(),
    broken = false;
  save.reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const warn = () => {
    el("#warning").innerText =
      "Прогресс сохранится только до закрытия страницы";
  };
  try {
    const data = localStorage.getItem(KEY);
    if (data) save = parse(data);
  } catch {
    broken = true;
  }
  let timeout = 0,
    notice = 0;
  function flush() {
    clearTimeout(timeout);
    try {
      localStorage.setItem(KEY, JSON.stringify(save));
    } catch {
      warn();
    }
  }
  function persist() {
    clearTimeout(timeout);
    timeout = window.setTimeout(flush, 170);
  }
  const audio = new Sound(),
    view = new View(canvas);
  const sync = () => {
    audio.volume = save.mute ? 0 : save.volume;
    view.configure(save.quality, save.reduced);
  };
  sync();
  let screen = "entry",
    dialog = "",
    id = 0,
    spire = false,
    w = save.game ?? start(),
    undo = new Undo(),
    snapshot: World | undefined,
    elapsed = 0,
    trace: Result | undefined,
    lastFrame = performance.now(),
    lastPump = 0,
    planeTimer = 0;
  const ui: UI = {
    tool: "add",
    precise: false,
    cell: 48,
    selected: -1,
    goal: false,
    lesson: -1,
  };
  function notify(msg: string) {
    const n = el(dialog ? "#message" : "#notice");
    n.textContent = msg;
    clearTimeout(notice);
    notice = window.setTimeout(() => (n.textContent = ""), 3200);
  }
  function close() {
    if (modal.open) modal.close();
    dialog = "";
    lastFrame = performance.now();
  }
  function show(key: string) {
    dialog = key;
    modal.innerHTML = popup(key, w, ui, save);
    if (!modal.open) modal.showModal();
    else modal.querySelector("button")?.focus();
  }
  function update() {
    save.game = w;
    persist();
  }
  function highlight() {
    if (ui.precise && w.stage === "PACK" && screen === "game")
      view.indicate(points[ui.cell], ui.tool === "move" || ui.tool === "press");
    else view.indicate();
  }
  function render(shot?: Shot) {
    const focus =
      document.activeElement instanceof HTMLButtonElement
        ? document.activeElement.dataset.act
        : "";
    const playing = screen === "game",
      report = playing && w.stage === "REPORT";
    document.body.className = report ? "report" : screen;
    hud.innerHTML =
      screen === "entry"
        ? entry(save)
        : screen === "order"
          ? order(id, spire, save)
          : panel(w, ui);
    view.set(
      playing ? w : start(id, spire),
      report ? w.results[0].hot : -1,
      ui.selected,
    );
    if (shot) view.aim(shot);
    highlight();
    if (focus)
      hud
        .querySelector<HTMLButtonElement>('[data-act="' + focus + '"]')
        ?.focus({ preventScroll: true });
  }
  function play(resume = false) {
    close();
    screen = "game";
    if (!resume) {
      w = start(id, spire);
      undo = new Undo();
    }
    Object.assign(ui, {
      goal: false,
      precise: false,
      selected: -1,
      cell: 48,
      tool: "add",
      lesson: !w.order && save.tutorial && w.stage === "PACK" ? 0 : -1,
    });
    if (!resume) view.turn();
    update();
    render(
      w.stage === "REPORT" ? "report" : w.stage === "COVER" ? "wide" : "work",
    );
  }
  function end() {
    if (snapshot) {
      undo.push(snapshot);
      snapshot = undefined;
      if (ui.lesson === 0) ui.lesson = 1;
      if (ui.lesson === 1 && fill(w) > 0.4) ui.lesson = 2;
      update();
      render();
    }
  }
  function stroke(p: Point, to?: Point, strength = 1) {
    if (w.stage !== "PACK" || dialog) return;
    const r = reduce(w, { type: ui.tool, p, to, strength, tick: w.tick + 1 });
    if (r.error) {
      if (!snapshot) notify(r.error);
      return;
    }
    el("#notice").textContent = "";
    const first = !snapshot;
    snapshot ??= w;
    w = r.world;
    view.set(w);
    if (first && ui.tool === "add") view.fly(p);
    audio.play(ui.tool === "add" ? "add" : "metal");
    el("#stock").innerHTML = reading(w);
  }
  function dispatch(c: Command) {
    const r = reduce(w, c);
    if (r.error) {
      notify(r.error);
      if (r.sector !== undefined) view.set(w, r.sector);
      return;
    }
    const old = w.stage;
    w = r.world;
    close();
    if (c.type === "block") {
      ui.selected = -1;
      if (ui.lesson >= 0) ui.lesson = 5;
    }
    if (c.type === "mix") ui.tool = "add";
    let shot: Shot | undefined;
    if (old !== w.stage) {
      ui.precise = ui.goal = false;
      ui.selected = -1;
      view.obj.plane.visible = false;
      shot = "work";
      switch (w.stage) {
        case "COVER":
          shot = "wide";
          if (ui.lesson >= 0) ui.lesson = 3;
          break;
        case "HEAT_LAYOUT":
          if (ui.lesson >= 0) ui.lesson = 4;
          break;
        case "PACK":
          ui.lesson = -1;
          break;
        case "BENCH_TEST":
          shot = "test";
          elapsed = 0;
          lastPump = -1;
          trace = bench(w);
          lastFrame = performance.now();
          ui.lesson = -1;
          break;
        case "REPORT":
          shot = "report";
          trace = undefined;
          save.tutorial = false;
          if (w.order !== 3)
            save.best[w.order] = Math.max(
              save.best[w.order],
              w.results[0].score!,
            );
          break;
      }
    }
    update();
    render(shot);
    if (c.type === "test" && save.reduced) action("finish");
  }
  function action(a: string) {
    if (!a) return;
    audio.unlock();
    if (a !== "test")
      audio.play(
        ["install", "block", "finish"].includes(a) ? "metal" : "click",
      );
    el("#notice").textContent = "";
    const n = Number(a.slice(-1)),
      tick = w.tick + 1;
    if (a === "close") {
      close();
      return;
    }
    if (
      ["camera", "items", "pause", "settings", "blocks", "confirm"].includes(a)
    ) {
      show(a);
      return;
    }
    if (a === "mute" || a === "motion" || a.startsWith("quality")) {
      if (a === "mute") save.mute = !save.mute;
      else if (a === "motion") save.reduced = !save.reduced;
      else save.quality = n;
      sync();
      persist();
      if (dialog) show("settings");
      else render();
      return;
    }
    if (a === "entry") {
      if (w.stage === "BENCH_TEST") dispatch({ type: "stop", tick });
      close();
      screen = "entry";
      render("entry");
      return;
    }
    if (a === "new") {
      if (save.game?.stage !== "REPORT") {
        show("confirm");
        return;
      }
      a = "orders";
    }
    if (a === "orders") {
      close();
      screen = "order";
      id = w.order;
      spire = w.spire;
      render("order");
      return;
    }
    if (a === "resume") {
      w = save.game!;
      play(true);
      return;
    }
    if (a === "begin" || a === "reset" || a === "confirmProfile") {
      if (a === "reset") {
        id = w.order;
        spire = w.spire;
      }
      if (a === "confirmProfile") {
        id = 3;
        spire = !w.spire;
      }
      play();
      return;
    }
    if (screen === "order") {
      if (a.startsWith("profile")) spire = !!n;
      else {
        id = a === "prev" ? (id + 3) % 4 : a === "next" ? (id + 1) % 4 : n;
        spire = id === 1;
      }
      render();
      return;
    }
    if (["top", "work", "wide", "side"].includes(a)) {
      close();
      view.aim(a as Shot);
      if (w.stage === "PACK") {
        view.obj.plane.visible = true;
        clearTimeout(planeTimer);
        planeTimer = window.setTimeout(() => {
          view.obj.plane.visible = false;
          view.dirty = true;
        }, 950);
      }
      return;
    }
    if (a === "goal") ui.goal = !ui.goal;
    else if (a === "skip") {
      ui.lesson = -1;
      save.tutorial = false;
      persist();
    } else if (a === "undo" && w.stage === "PACK") {
      if (!undo.stack.length) notify("Нет завершённых штрихов");
      else {
        w = undo.pop(w);
        update();
      }
    } else if (a.startsWith("change")) {
      if (w.order !== 3) {
        notify("Профиль выбран в заказе");
        return;
      }
      if (w.spire !== !!n) {
        if (fill(w)) show("resetProfile");
        else action("confirmProfile");
      } else close();
      return;
    } else if (a.startsWith("mix")) {
      dispatch({ type: "mix", id: n, zone: 0, tick });
      return;
    } else if (a.startsWith("block")) {
      ui.selected = ui.selected === n ? -1 : n;
      render();
      if (dialog) show("blocks");
      else if (ui.selected >= 0) notify("Выберите свободный круг или поднос");
      return;
    } else if (a.startsWith("zone") || a === "park") {
      dispatch({
        type: "block",
        id: ui.selected,
        zone: a === "park" ? -1 : n,
        tick,
      });
      return;
    } else if (tools.some((v) => v === a) && w.stage === "PACK") {
      ui.tool = tools.find((t) => t === a)!;
      if (ui.lesson === 2 && a === "move") ui.lesson = -1;
    } else if (a === "aim") {
      ui.precise = !ui.precise;
      if (ui.precise) view.aim("top");
    } else if (
      ["up", "down", "left", "right", "apply"].includes(a) &&
      w.stage === "PACK"
    ) {
      ui.precise = true;
      const row = Math.floor(ui.cell / 24),
        col = ui.cell % 24;
      if (a === "apply") {
        stroke(points[ui.cell], polar(Math.sqrt((row + 0.5) / 6), col + 1.5));
        end();
        return;
      }
      if (a === "up" || a === "down")
        ui.cell =
          Math.max(+w.spire, Math.min(5, row + (a === "up" ? -1 : 1))) * 24 +
          col;
      else ui.cell = row * 24 + ((col + (a === "left" ? 23 : 1)) % 24);
    } else if (
      a === "cover" ||
      a === "install" ||
      a === "edit" ||
      a === "test" ||
      a === "stop" ||
      a === "finish" ||
      a === "layout"
    ) {
      dispatch({ type: a, tick });
      return;
    }
    render();
  }
  const cancel = gestures(
    view,
    ui,
    () => (screen === "game" && !dialog ? w : undefined),
    action,
    notify,
    stroke,
    end,
  );
  document.addEventListener(
    "pointerdown",
    (e) => {
      audio.unlock();
      if (e.target !== canvas && snapshot) cancel();
    },
    { capture: true },
  );
  document.addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest("button");
    if (b?.dataset.act) action(b.dataset.act);
  });
  modal.oninput = (e) => {
    save.volume = Number((e.target as HTMLInputElement).value) / 100;
    audio.volume = save.mute ? 0 : save.volume;
    persist();
  };
  modal.oncancel = (e) => {
    e.preventDefault();
    close();
  };
  const kbdEnter = (e: KeyboardEvent) => e.key === "Enter";
  window.addEventListener("keydown", (e) => {
    if (dialog || e.target instanceof HTMLInputElement) return;
    if (kbdEnter(e) && document.activeElement === document.body) {
      const step =
        screen === "entry"
          ? save.game
            ? "resume"
            : "orders"
          : screen === "order"
            ? "begin"
            : w.stage === "COVER"
              ? "install"
              : w.stage === "HEAT_LAYOUT"
                ? "test"
                : w.stage === "PACK" && !ui.precise
                  ? "cover"
                  : "";
      if (step) {
        e.preventDefault();
        action(step);
        return;
      }
    }
    const k = e.key;
    if (k === "Escape") {
      if (screen === "order") action("entry");
      else if (screen === "game") {
        cancel();
        if (ui.precise) action("aim");
        else if (ui.selected >= 0) {
          ui.selected = -1;
          render();
        } else action("pause");
      }
      return;
    }
    if (screen !== "game" || w.stage !== "PACK") return;
    if ((e.ctrlKey || e.metaKey) && e.code === "KeyZ") {
      e.preventDefault();
      action("undo");
      return;
    }
    if (["1", "2", "3", "4"].includes(k)) action(tools[+k - 1]);
    if (k.startsWith("Arrow")) {
      e.preventDefault();
      action(k.slice(5).toLowerCase());
    }
    if (
      ui.precise &&
      (k === " " || k === "Enter") &&
      (document.activeElement === document.body ||
        ["aim", "apply", "left", "right", "up", "down"].includes(
          (e.target as HTMLElement).dataset.act || "",
        ))
    ) {
      e.preventDefault();
      action("apply");
    }
  });
  window.addEventListener("resize", () => {
    cancel();
    view.resize();
    highlight();
  });
  document.addEventListener("visibilitychange", () => {
    cancel();
    flush();
    lastFrame = performance.now();
    if (document.hidden) {
      if (screen === "game" && !dialog) show("pause");
      void audio.ctx?.suspend();
    } else view.dirty = true;
  });
  window.addEventListener("pagehide", () => {
    cancel();
    flush();
  });
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    cancel();
    flush();
    close();
    error("Связь с графикой потеряна. Перезагрузите стол, чтобы продолжить.");
  });
  canvas.addEventListener("webglcontextrestored", () => location.reload());
  function frame(now: number) {
    const dt = Math.max(0, now - lastFrame);
    lastFrame = now;
    if (!document.hidden && !dialog && !load.isConnected) {
      let t = -1;
      if (screen === "game" && w.stage === "BENCH_TEST" && trace) {
        elapsed += Math.min(dt, 250);
        const i = Math.min(179, Math.floor(elapsed * 0.03));
        const f = trace.history[i];
        if (Math.floor(i / 17) !== lastPump) {
          audio.play("pump");
          lastPump = Math.floor(i / 17);
        }
        el("#flow").textContent = percent(f.flow);
        el(".bench .meter b").style.width = percent(f.flow);
        el<HTMLProgressElement>("progress").value = i + 1;
        if (elapsed >= 6000 || save.reduced) action("finish");
        else t = elapsed / 6000;
      }
      view.draw(dt, t);
    }
    requestAnimationFrame(frame);
  }
  render("entry");
  view.draw(16);
  load.remove();
  if (broken) {
    notify("Сохранение недоступно. Можно начать новую сборку.");
    flush();
  }
  requestAnimationFrame(frame);
}
if (
  !canvas.getContext("webgl2", {
    antialias: true,
    powerPreference: "high-performance",
  })
)
  error(
    "Для мастерской нужен WebGL 2. Включите аппаратное ускорение или обновите браузер.",
  );
else
  try {
    boot();
  } catch (e) {
    console.error(e);
    error("Не удалось подготовить стол. Попробуйте обновить браузер.");
  }
