const paths: Record<string, string> = {
  flame:
    "M12 2c1 6-7 7-7 13a7 7 0 0 0 14 0c0-3-1-6-3-8l-1 4c0-4-1-7-3-9ZM12 13q-6 7 0 8 6-1 0-8",
  arrow: "M4 12h16m-6-6 6 6-6 6",
  back: "M20 12H4m6-6-6 6 6 6",
  down: "m6 9 6 6 6-6",
  left: "m15 6-6 6 6 6",
  right: "m9 6 6 6-6 6",
  up: "m6 15 6-6 6 6",
  pause: "M8 5v14m8-14v14",
  camera: "M3 7h4l2-3h6l2 3h4v13H3z M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
  settings: "M3 7h6m4 0h8M3 17h10m4 0h4M9 4h4v6H9zM13 14h4v6h-4z",
  audio: "M3 9v6h4l5 4V5L7 9H3M16 8q4 4 0 8m3-11q7 7 0 14",
  mute: "M3 9v6h4l5 4V5L7 9H3m13 0 6 6m0-6-6 6",
  add: "m3 9 4-4q1-1 4 0l8 3q3 1 1 3l-2 1-7-2-2 1 5 2q2 2 0 3l-8-2-3-2m13 5v.5m-4 2v.5m7-5v.5m1 4v.5",
  move: "m14 10-10 10m10-14 3-3m-6 6 4 4 6-6m-8 4 6-6",
  press: "M5 20h14M12 3v11m-5-5 5 5 5-5M4 17h16",
  remove: "m14 12 7-7M4 13q-3 9 5 7 8-2 5-8-4-5-10 1z",
  undo: "M8 4 3 9l5 5M4 9h10a6 6 0 0 1 0 12h-4",
  aim: "M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 2v5m0 10v5M2 12h5m10 0h5",
  bowl: "M2 6h20q-1 7-8 9l2 5H8l2-5Q3 13 2 6zM4 10h16",
  spire: "M2 6h6l2 4 2-5 2 5 2-4h6q-1 7-8 9l2 5H8l2-5Q3 13 2 6z",
  lid: "M2 15h20v3H2zM4 15q1-8 8-8t8 8M10 7V4h4v3",
  tongs: "M3 18 16 4q4-3 5 2L8 21M3 18l3 1m2 2v-3",
  more: "M5 12h1m5 0h1m5 0h1",
  close: "m6 6 12 12m0-12L6 18",
  pulse: "M2 12h5l3-8 4 16 3-8h5",
  check: "m4 12 5 5L20 6",
};
export const icon = (id: string) =>
  '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' +
  paths[id] +
  '"/></svg>';
export const crest =
  '<svg viewBox="0 0 116 78" class="crest" aria-hidden="true"><g stroke-width="1.4"><path d="M1 54h26m62 0h26M17 47l8 2m66 0 8-2M29 40l-8-5m66 5 8-5M34 33l-6-8m54 8 6-8M40 26l-3-9m39 9 3-9M34 44h48l-2 6H36zM37 51q4 9 17 11l-3 9h14l-3-9q13-2 17-11M44 55h28M50 75h16M57 38c-15-14 15-14 2-36M49 38c-9-10 4-13 1-22M66 38c-6-7 8-11 3-23"/><path d="m10 51 3 3-3 3-3-3zm96 0 3 3-3 3-3-3z"/></g></svg>';
