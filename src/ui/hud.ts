import { orders, names, mixes, profiles, type Range } from "../game/orders";
import type { Save } from "../game/save";
import { fill, type World, type Tool } from "../core/world";
import { icon, crest } from "./icons";
export const btn = (
  id: string,
  title: string,
  symbol = "",
  style = "",
  hide = false,
) =>
  `<button type="button" data-act="${id}" class="${style}" aria-label="${title}" title="${title}">${symbol ? icon(symbol) : ""}${hide ? "" : "<span>" + title + "</span>"}</button>`;
export const small = (id: string, title: string, symbol: string, style = "") =>
  btn(id, title, symbol, "square " + style, true);
export const percent = (x: number) => Math.round(x * 100) + "%";
const range = (r?: Range) =>
  r ? Math.round(r[0] * 100) + "–" + percent(r[1]) : "—";
const bar = (r?: Range, n = 0) =>
  `<div class="meter">${r ? `<i style="left:${percent(r[0])};width:${percent(r[1] - r[0])}"></i>` : ""}<b style="width:${percent(Math.min(1, n))}"></b></div>`;
export const tools: Tool[] = ["add", "move", "press", "remove"];
export const labels = ["Щепоть", "Вилка", "Прижать", "Снять"];
const step = {
  PACK: "01  /  Укладка",
  COVER: "02  /  Крышка",
  HEAT_LAYOUT: "03  /  Блоки",
  BENCH_TEST: "04  /  Стенд",
  REPORT: "05  /  Разбор",
};
export function entry(save: Save) {
  return `<div class="controls">${small("mute", save.mute ? "Включить звук" : "Выключить звук", save.mute ? "mute" : "audio") + small("settings", "Настройки", "settings")}</div>
<section class="title">${crest}<h1>ЧАША</h1><div class="subtitle"><i></i>Тихая смена<i></i></div>
<p>Собери чашу руками. Проверь, как она<br>ведёт себя под нагрузкой.</p>
${btn(save.game ? "resume" : "orders", save.game ? "Продолжить" : "К столу", "arrow", "gold start")}
${save.game ? btn("new", "Новая сборка", "", "link") : ""}</section>
<footer><b>18+</b><div>Виртуальный симулятор 18+.<br>Игровая модель не предназначена для реального использования.</div></footer>`;
}
export function order(id: number, spire: boolean, save: Save) {
  const o = orders[id];
  return `<section class="sheet"><div class="spread">${small("entry", "Назад", "back")}<strong>ВЫБОР ЗАКАЗА</strong><span class="number">0${id + 1} / 04</span></div>
<div class="spread pick">${small("prev", "Предыдущий заказ", "left")}<h2>${o.name}</h2>${small("next", "Следующий заказ", "right")}</div>
<p>${o.goal}</p><div class="tabs">${orders.map((o, i) => btn("order" + i, i === 3 ? "Свободный" : "0" + (i + 1), "", id === i ? "active" : "")).join("")}</div>
<div class="line"></div>
<div class="spread">${id === 3 ? profiles.map((n, i) => btn("profile" + i, n, i ? "spire" : "bowl", i === +spire ? "active" : "")).join("") : `<span class="flex">${icon(spire ? "spire" : "bowl")}${profiles[+spire]}</span><span>${id ? "Любая смесь" : "Янтарь"}</span>`}</div>
${o.ranges.map((r, i) => `<div class="row"><span>${names[i]}</span>${bar(r)}<code>${range(r)}</code></div>`).join("")}
${save.best[id] ? `<p>Лучший результат · ${save.best[id]}</p>` : ""}
${btn("begin", "Начать", "arrow", "gold full")}</section>`;
}
export type UI = {
  tool: Tool;
  goal: boolean;
  precise: boolean;
  cell: number;
  selected: number;
  lesson: number;
};
export function reading(w: World) {
  return `Заполнение <b>${percent(fill(w))}</b> &nbsp;·&nbsp; ${mixes[w.mix]} <b>${Math.round(w.stock[w.mix])}</b>`;
}
import { status } from "../core/coal";
const choices = (
  w: World,
  u: UI,
) => `<div class="blocks"><div class="flex">${w.blocks.map((z, i) => btn("block" + i, `Блок ${i + 1} · ${z < 0 ? (status(w.coals[i]).ready ? "готов" : "поднос") : z + 1}`, "", u.selected === i ? "active" : "")).join("")}</div>
${u.selected >= 0 ? `<div class="flex slots">${Array.from({ length: 6 }, (_, i) => btn("zone" + i, "" + (i + 1), "", w.blocks.includes(i) ? "taken" : "")).join("")}</div>${btn("park", "На поднос", "back", "link")}` : ""}</div>`;
export function panel(w: World, u: UI) {
  const o = orders[w.order],
    s = w.stage;
  const top = `<header><div class="target">${btn("goal", o.name, "down")}<small>${step[s]}</small>
${u.goal ? `<div class="goal">${o.goal}${o.ranges.map((r, i) => `<div class="spread"><span>${names[i]}</span><code>${range(r)}</code></div>`).join("")}${btn("goal", "Свернуть", "up", "link")}</div>` : ""}</div>
<div class="flex">${small("camera", "Камера", "camera") + small("pause", "Пауза", "pause")}</div></header>`;
  const lesson = [
    "Коснитесь чаши, чтобы положить щепоть.",
    "Проведите по дну. Цель заполнения 45–72%.",
    "Поправьте слой вилкой или переходите к крышке.",
    "Установите крышку на венчик.",
    "Откройте горелку и подготовьте обе стороны блока.",
    "Запустите импульс, когда закончите.",
  ][u.lesson];
  if (s === "REPORT") return report(w);
  if (s === "BENCH_TEST")
    return (
      top +
      `<div class="bench dark"><div class="spread"><b>Поток</b><code id="flow"></code></div>${bar(o.ranges[1])}<small>Цель ${range(o.ranges[1])} · Факт по нижней полосе</small><progress max="180" value="0"></progress>${btn("stop", "Остановить")}</div>`
    );
  const exact = `<div class="exact dark"><small>Сектор ${(u.cell % 24) + 1} · Кольцо ${1 + Math.floor(u.cell / 24)}</small><div class="flex">${small("left", "Предыдущий сектор", "left") + small("right", "Следующий сектор", "right") + small("up", "К центру", "up") + small("down", "К краю", "down") + small("apply", "Применить", "check", "gold")}</div></div>`;
  let deck = "";
  if (s === "PACK")
    deck = `<div class="supply"><div id="stock">${reading(w)}</div><div class="flex">${btn("items", "Предметы", "bowl") + small("aim", "Точное управление", "aim", u.precise ? "active" : "")}</div></div>
<div class="tools">${tools.map((t, i) => btn(t, labels[i], t, t === u.tool ? "active" : "")).join("")}${small("undo", "Отменить", "undo")}</div>${btn("cover", "Крышка", "lid", "gold")}`;
  if (s === "COVER")
    deck =
      btn("edit", "К укладке", "back") +
      btn("install", "Установить", "lid", "gold");
  if (s === "HEAT_LAYOUT")
    deck =
      small("undo", "Отменить", "undo") +
      btn("edit", "Снять крышку", "back") +
      btn(
        "blocks",
        u.selected < 0
          ? "Щипцы · " +
              w.blocks.filter((z) => z >= 0).length +
              "/" +
              w.blocks.length
          : "Блок " + (u.selected + 1),
        "tongs",
        u.selected >= 0 ? "active" : "",
      ) +
      btn("test", "Импульс стенда", "pulse", "gold");
  return (
    top +
    (s === "PACK" || s === "HEAT_LAYOUT"
      ? btn("entryTorch", "Горелка", "flame")
      : "") +
    `<aside>${u.precise && s === "PACK" ? exact : lesson ? `<div class="lesson dark">${lesson}${btn("skip", "Пропустить", "", "link")}</div>` : ""}<div class="deck dark">${deck}</div></aside>`
  );
}
export function report(w: World) {
  const [r, old] = w.results,
    o = orders[w.order];
  const score = r.score;
  return `<section class="sheet result"><div class="spread"><strong>${o.name}</strong>${small("camera", "Камера", "camera")}</div>
<h2>${score === null ? "Испытание" : score < 60 ? "Нужна правка" : score < 85 ? "Заказ принят" : "Точная работа"} ${score === null ? "" : `<b id="score">${score}</b>`}</h2>
<div class="spread"><small>Показатель</small><small>Заказ &nbsp; / &nbsp; ${old ? "Было &nbsp; / &nbsp; Стало" : "Факт"}</small></div>
${r.metrics.map((x, i) => `<div class="spread"><span>${names[i]}</span><code>${range(o.ranges[i])} ${old ? " / " + percent(old.metrics[i]) : ""} / <b>${percent(x)}</b></code></div>`).join("")}
${old && score !== null ? `<small>Баллы · было ${old.score} → стало ${score}</small>` : ""}
<svg class="plot" viewBox="0 0 360 38" preserveAspectRatio="none" aria-label="Отклик стенда"><polyline points="${r.history.map((f, i) => i * 2 + "," + (37 - 36 * f.mean)).join(" ")}"/></svg>
<small>Отклик · холоднее <i class="scale"></i> теплее</small>
<p><b>${r.reason}</b> ${r.next}</p><small>Сектор ${r.hot + 1} · Направления для вида сверху</small>
${btn("edit", "Исправить эту сборку", "move", "gold full") + btn("layout", "Переставить блоки", "tongs", "full")}
<div class="flex">${btn("reset", "Повторить с нуля") + btn("orders", "Выбрать другой")}</div></section>`;
}
export function popup(id: string, w: World, u: UI, s: Save) {
  const data: Record<string, string> = {
    pause: `<h2>Пауза</h2>${btn("close", "Продолжить", "arrow", "gold full") + btn("settings", "Настройки", "settings", "full") + btn("new", "Новая сборка", "bowl", "full") + btn("entry", "На заставку", "back", "full")}<small>После перезагрузки история отмены очищается.</small>`,
    settings: `<h2>Настройки</h2><label class="spread">Громкость <input type="range" min="0" max="100" value="${s.volume * 100}"></label>
${btn("mute", s.mute ? "Включить звук" : "Выключить звук", s.mute ? "mute" : "audio", "full") + btn("motion", s.reduced ? "Анимация отключена" : "Анимация включена", "pulse", "full")}
<p>Качество графики</p><div class="flex">${["Авто", "Экономный", "Обычный"].map((n, i) => btn("quality" + i, n, "", i === s.quality ? "active" : "")).join("")}</div>`,
    items: `<h2>Предметы</h2><p>Смесь · Остаток</p><div class="flex">${mixes.map((n, i) => btn("mix" + i, n + " · " + Math.round(w.stock[i]), "", i === w.mix ? "active" : "")).join("")}</div>
<p>Чаша</p><div class="flex">${profiles.map((n, i) => btn("change" + i, n, i ? "spire" : "bowl", i === +w.spire ? "active" : "")).join("")}</div>${w.order !== 3 ? "<p>Профиль задан заказом.</p>" : ""}`,
    camera: `<h2>Камера</h2>${["PACK", "HEAT_LAYOUT"].includes(w.stage) ? btn("entryTorch", "Уголь / розжиг", "flame", "full") : ""}${["Рабочий вид", "Сверху", "Сбоку", "Общий"].map((n, i) => btn(["work", "top", "side", "wide"][i], n, "camera", "full")).join("")}<p>Вращайте сцену за фон. Для масштаба используйте два пальца или колесо.</p>`,
    blocks: `<h2>Щипцы</h2>${btn("entryTorch", "К горелке", "flame", "full")}<p>${u.selected < 0 ? "Выберите блок на подносе или крышке." : "Выберите зону. Нумерация по часовой стрелке от правого края на виде сверху."}</p>${choices(w, u)}`,
    resetProfile:
      "<h2>Сменить чашу?</h2><p>Текущая укладка будет сброшена.</p>" +
      btn("confirmProfile", "Сменить чашу", "", "gold full"),
    confirm:
      "<h2>Новая сборка?</h2><p>При начале новой сборки текущий прогресс будет потерян.</p>" +
      btn("orders", "Выбрать заказ", "", "gold full"),
  };
  return (
    data[id] +
    btn("close", "Назад", "back", "link full") +
    '<div id="message" role="status"></div>'
  );
}
