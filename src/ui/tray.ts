import { status, topFace } from "../core/coal";
import type { World } from "../core/world";
import { btn, small, percent } from "./hud";
import "./tray.css";
export type Tray = { id: number; grip: boolean; area: number; turn: number };
export function trayPanel(w: World, t: Tray) {
  const wall = w.blocks[t.id] >= 0;
  return `<div class="trayHeader">
${btn("leave", w.stage === "PACK" ? "К чаше" : "К крышке", "back")}
<div class="flex">${small("undo", "Отменить", "undo") + small("camera", "Камера", "camera") + small("pause", "Пауза", "pause")}</div>
</div>
<div class="readout dark"><div class="spread"><strong>Уголь ${t.id + 1} / ${w.coals.length}</strong><b id="condition" aria-live="polite"></b></div>
${["A", "B"].map((n, i) => `<div class="faceRow ${topFace(w.coals[t.id]) === i + 2 ? "upper" : ""}"><span>Сторона ${n}</span><div><i id="bar${i}"></i></div><code id="pct${i}"></code></div>`).join("")}</div>
<div id="touchPoint"></div>
<div class="trayDock dark">
<div class="trayCount"><span id="readyCount"></span><div class="flex">${w.coals.map((b) => btn("pick" + b.id, "" + (b.id + 1), "", b.id === t.id ? "active" : "")).join("")}</div></div>
<p id="guide"></p>
<div class="trayControls">
<div class="flex">${btn("burner", "Горелка", "flame", !t.grip ? "active" : "") + btn("grip", "Щипцы", "tongs", t.grip ? "active" : "")}</div>
${
  wall
    ? btn("returnTray", "На поднос", "back", "full")
    : t.grip
      ? `<div class="flex">${btn("flip", "Перевернуть", "undo", "gold") + btn("transfer", "Перенести", "arrow")}</div>`
      : `<div class="focusHeat"><div class="quadrants">${["↖", "↗", "↙", "↘"].map((s, i) => btn("area" + i, s, "", i === t.area ? "active" : "")).join("")}</div>${btn("hold", "Удерживать для нагрева", "flame", "gold")}</div>`
}
</div></div>`;
}
export function refreshTray(w: World, t: Tray) {
  const items = w.coals.map(status),
    s = items[t.id],
    a = topFace(w.coals[t.id]) === 2;
  function set(id: string, txt: string) {
    const e = document.getElementById(id);
    if (e && e.textContent !== txt) e.textContent = txt;
  }
  const mounted = w.blocks[t.id] >= 0;
  set(
    "condition",
    mounted
      ? "На крышке"
      : t.turn >= 0
        ? "Переворот…"
        : {
            cold: "Холодный",
            partial: "Одна сторона готова",
            ready: "Готов",
            warming: "В процессе",
            cooled: "Остыл",
          }[s.state]!,
  );
  set(
    "readyCount",
    "Готовых блоков " +
      items.filter((i) => i.ready).length +
      "/" +
      items.length,
  );
  items.forEach((v, i) => {
    const e = document.querySelector("[data-act=pick" + i + "] span");
    const mark =
      w.blocks[i] >= 0
        ? "▣"
        : v.ready
          ? "✓"
          : v.state === "partial"
            ? "◐"
            : v.state === "cold"
              ? "○"
              : "◔";
    const label = mark + " " + (i + 1);
    if (e && e.textContent !== label) e.textContent = label;
  });
  [s.a, s.d].forEach((value, i) => {
    const bar = document.getElementById("bar" + i);
    if (bar) bar.style.width = percent(value);
    set("pct" + i, percent(value));
  });
  const exposed = a ? s.a : s.d;
  set(
    "guide",
    mounted
      ? "Верните блок на поднос для обработки."
      : t.turn >= 0
        ? "Щипцы переворачивают блок."
        : s.ready
          ? w.stage === "PACK"
            ? "Блок готов. Вернитесь к чаше и установите крышку."
            : t.grip
              ? "Перенесите блок в свободную зону."
              : "Блок готов. Выберите щипцы для переноса."
          : exposed === 1
            ? "Переверните блок щипцами. Другая сторона ещё не готова."
            : t.grip
              ? "Выберите горелку для обработки стороны " + (a ? "A." : "B.")
              : "Сверху " +
                (a ? "A" : "B") +
                ". Ведите по грани или выберите участок стрелкой и удерживайте кнопку.",
  );
}
