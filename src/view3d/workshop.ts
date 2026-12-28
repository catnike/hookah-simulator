import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import * as M from "./materials";
import { fibers, refresh, tuft, rimY, floorY, Layer } from "./layer";
import { polar, series, TAU } from "../core/world";
const rng = M.random(34);
type Parent = T.Object3D;
function put<A extends T.Object3D>(group: Parent, o: A, x = 0, y = 0, z = 0) {
  o.position.set(x, y, z);
  group.add(o);
  return o;
}
const group = (g: Parent, x = 0, y = 0, z = 0) =>
  put(g, new T.Group(), x, y, z);
const std = (
  color: string,
  roughness = 0.65,
  metalness = 0,
  map: T.Texture | null = null,
) => new T.MeshStandardMaterial({ color, roughness, metalness, map });
function mesh(
  g: Parent,
  geo: T.BufferGeometry,
  m: T.Material,
  x = 0,
  y = 0,
  z = 0,
) {
  const a = put(g, new T.Mesh(geo, m), x, y, z);
  a.castShadow = a.receiveShadow = true;
  return a;
}
function lathe(g: Parent, m: T.Material, p: number[][], n = 64) {
  return mesh(
    g,
    new T.LatheGeometry(
      p.map(([r, y]) => new T.Vector2(r, y)),
      n,
    ),
    m,
  );
}
function cyl(
  g: Parent,
  m: T.Material,
  r: number,
  h: number,
  y: number,
  x = 0,
  z = 0,
  n = 48,
) {
  return mesh(g, new T.CylinderGeometry(r, r, h, n), m, x, y, z);
}
function ring(
  g: Parent,
  m: T.Material,
  r: number,
  h: number,
  y: number,
  x = 0,
  z = 0,
  n = 64,
) {
  const t = mesh(g, new T.TorusGeometry(r, h, 6, n), m, x, y, z);
  t.rotation.x = Math.PI / 2;
  return t;
}
function box(
  g: Parent,
  m: T.Material,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
) {
  return mesh(g, new T.BoxGeometry(w, h, d), m, x, y, z);
}
function tube(
  g: Parent,
  m: T.Material,
  points: number[][],
  width: number,
  n = 32,
) {
  return mesh(
    g,
    new T.TubeGeometry(
      new T.CatmullRomCurve3(points.map(([x, y, z]) => new T.Vector3(x, y, z))),
      n,
      width,
      10,
    ),
    m,
  );
}
function merge(g: T.Group) {
  g.updateMatrixWorld();
  const byMat = new Map<T.Material, T.BufferGeometry[]>();
  for (const a of [...g.children]) {
    if (
      !(a instanceof T.Mesh) ||
      a.material.transparent ||
      a.material.vertexColors
    )
      continue;
    const list = byMat.get(a.material) || [];
    const geom = a.geometry.index
      ? a.geometry.toNonIndexed()
      : a.geometry.clone();
    geom.applyMatrix4(a.matrix);
    list.push(geom);
    byMat.set(a.material, list);
    g.remove(a);
    a.geometry.dispose();
  }
  byMat.forEach((v, m) => {
    mesh(g, mergeGeometries(v), m);
    v.forEach((z) => z.dispose());
  });
}
export function workshop(scene: T.Scene) {
  scene.background = new T.Color("#211911");
  scene.fog = new T.FogExp2("#1b1616", 0.042);
  scene.environment = M.environment();
  scene.environmentIntensity = 0.76;
  const main = put(
    scene,
    new T.DirectionalLight("#ffdfb6", 2.04),
    -4.8,
    6,
    1.4,
  );
  main.castShadow = true;
  main.shadow.mapSize.set(1024, 1024);
  Object.assign(main.shadow.camera, {
    left: -5,
    right: 5,
    bottom: -5,
    top: 5,
    near: 0.1,
    far: 16,
  });
  main.shadow.normalBias = 0.012;
  main.shadow.bias = -0.0003;
  main.shadow.radius = 3;
  put(scene, new T.DirectionalLight("#c4defd", 1.2), 3.7, 3, -4);
  put(scene, new T.HemisphereLight("#ffe3c3", "#644034", 0.58));
  put(scene, new T.PointLight("#ffae52", 19, 7, 2), -1.6, 2.9, -2.8);
  const brass = std("#d9a25c", 0.29, 0.83),
    steel = std("#d1d1cb", 0.31, 0.78, M.scratches()),
    bronze = std("#624631", 0.39, 0.7),
    dark = std("#222427", 0.42, 0.27),
    black = std("#160e0a"),
    clay = std("#bc6740", 0.83, 0, M.noise()),
    glaze = std("#76371e", 0.27, 0.1, M.noise());
  clay.bumpMap = clay.map;
  clay.bumpScale = 0.016;
  const pattern = M.band();
  pattern.wrapS = T.RepeatWrapping;
  pattern.repeat.x = 4;
  const trim = std("#fff6de", 0.45, 0.18, pattern);
  const base = group(scene),
    table = std("#b4977a", 0.59, 0, M.wood());
  table.map!.wrapS = table.map!.wrapT = T.RepeatWrapping;
  table.map!.repeat.set(3.3, 4.3);
  table.bumpMap = table.map;
  table.bumpScale = 0.014;
  const top = mesh(base, new T.PlaneGeometry(42, 36), table);
  top.rotation.x = -Math.PI / 2;
  top.castShadow = false;
  const shade = new T.MeshBasicMaterial({
    transparent: true,
    map: M.shadowMap(),
    depthWrite: false,
    opacity: 0.87,
  });
  function shadow(
    g: Parent,
    x: number,
    z: number,
    r: number,
    d = r,
    y = 0.009,
  ) {
    const v = mesh(g, new T.PlaneGeometry(r * 2, d * 2), shade, x, y, z);
    v.rotation.x = -Math.PI / 2;
    v.castShadow = false;
    return v;
  }
  shadow(base, 0.08, 0.04, 2.28);
  cyl(base, bronze, 1.58, 0.058, 0.039);
  ring(base, brass, 1.565, 0.014, 0.063);
  const pad = mesh(
    base,
    new T.CircleGeometry(1.56, 96),
    std("#fff", 0.92, 0, M.mat()),
    0,
    0.073,
  );
  pad.rotation.x = -Math.PI / 2;
  shadow(base, 0.1, 0.04, 1.21, 1, 0.079);
  const bowl = group(scene);
  lathe(
    bowl,
    clay,
    [
      [0.02, 0.08],
      [0.63, 0.08],
      [0.676, 0.105],
      [0.68, 0.17],
      [0.63, 0.205],
      [0.52, 0.23],
      [0.455, 0.29],
      [0.409, 0.42],
      [0.4, 0.56],
      [0.46, 0.68],
      [0.635, 0.753],
      [0.81, 0.812],
      [0.97, 0.91],
      [1.055, 1],
      [1.104, 1.13],
      [1.115, 1.34],
      [1.157, 1.406],
      [1.173, 1.47],
      [1.159, 1.513],
      [1.13, 1.537],
      [1.047, 1.541],
      [1.016, 1.524],
      [1, 1.493],
      [0.998, 1.14],
      [0.97, 1.09],
      [0.92, 1.07],
      [0, 1.07],
    ],
    96,
  );
  lathe(bowl, glaze, [
    [0.677, 0.104],
    [0.689, 0.122],
    [0.688, 0.176],
    [0.657, 0.207],
    [0.59, 0.222],
  ]);
  lathe(
    bowl,
    trim,
    [
      [1.108, 1.146],
      [1.12, 1.324],
    ],
    96,
  );
  for (const [r, y, t] of [
    [1.104, 1.14, 0.014],
    [1.12, 1.327, 0.015],
    [0.414, 0.45, 0.019],
    [0.412, 0.53, 0.012],
    [0.64, 0.211, 0.009],
    [1.162, 1.436, 0.009],
  ])
    ring(bowl, brass, r, t, y);
  for (const [r, y] of [
    [1.075, 1.043],
    [1.092, 1.09],
    [0.426, 0.38],
    [0.427, 0.61],
    [0.455, 0.655],
  ])
    ring(bowl, glaze, r, 0.016, y);
  merge(bowl);
  const hollow = group(bowl),
    spire = group(bowl);
  for (let i = 0; i < 7; i++) {
    const { x, z } = polar(i ? 0.635 : 0, i * 4 + 1);
    cyl(hollow, black, 0.098, 0.005, floorY + 0.002, x, z, 24);
    ring(hollow, glaze, 0.104, 0.012, floorY + 0.006, x, z, 24);
  }
  lathe(spire, clay, [
    [0.423, 1.065],
    [0.408, 1.14],
    [0.382, 1.42],
    [0.35, 1.475],
    [0.26, 1.48],
    [0.237, 1.46],
    [0.215, 1.08],
  ]);
  ring(spire, glaze, 0.285, 0.022, 1.47);
  cyl(spire, black, 0.235, 0.01, 1.15);
  merge(hollow);
  merge(spire);
  const bottom = mesh(
    bowl,
    new T.CircleGeometry(0.965, 80),
    clay,
    0,
    floorY + 0.001,
    0,
  );
  bottom.rotation.x = -Math.PI / 2;
  const layer = new Layer(bowl);
  const pinch = put(scene, fibers(56));
  pinch.visible = false;
  for (let i = 0; i < 56; i++)
    tuft(
      pinch.geometry,
      i,
      rng() * 0.18 - 0.09,
      rng() * 0.08,
      rng() * 0.18 - 0.09,
      rng() * TAU,
      0.056,
      false,
      rng(),
    );
  refresh(pinch.geometry);
  const contact = shadow(bowl, 0, 0, 0.17, 0.17, 1.15);
  contact.visible = false;
  contact.renderOrder = 4;
  const plane = mesh(
    bowl,
    new T.CircleGeometry(1, 64),
    new T.MeshBasicMaterial({
      transparent: true,
      opacity: 0.18,
      color: "#ffdb9a",
      side: T.DoubleSide,
    }),
    0,
    rimY + 0.02,
  );
  plane.rotation.x = -Math.PI / 2;
  plane.visible = false;
  const outline = new T.MeshBasicMaterial({
    color: "#ffda7c",
    depthTest: false,
    transparent: true,
  });
  const marker = ring(bowl, outline, 0.132, 0.007, 0, 0, 0, 32);
  marker.renderOrder = 12;
  marker.visible = false;
  const tool = group(bowl);
  tool.visible = false;
  for (let i = -1; i <= 1; i++)
    tube(
      tool,
      steel,
      [
        [i * 0.041, 0, 0],
        [i * 0.041, 0.074, 0.1],
        [i * 0.045, 0.166, 0.22],
        [0, 0.192, 0.25],
      ],
      0.011,
      8,
    );
  tube(
    tool,
    brass,
    [
      [0, 0.165, 0.22],
      [0, 0.35, 0.42],
      [0, 0.52, 0.62],
      [0, 0.65, 0.82],
    ],
    0.036,
    12,
  );
  tube(
    tool,
    dark,
    [
      [0, 0.4, 0.48],
      [0, 0.65, 0.82],
      [0, 0.99, 1.25],
    ],
    0.055,
    10,
  );
  merge(tool);
  const sectorMat = new T.MeshBasicMaterial({
    color: "#ffdb8d",
    depthTest: false,
    transparent: true,
  });
  const sector = group(bowl);
  sector.visible = false;
  for (const edge of [0, 1]) {
    const p = polar(0.67, edge);
    box(sector, sectorMat, 0.91, 0.012, 0.014, p.x, 1.76, p.z).rotation.y =
      (-TAU / 24) * edge;
  }
  for (const r of [0.22, 1.125]) {
    const arc = mesh(
      sector,
      new T.TorusGeometry(r, 0.012, 5, 16, TAU / 24),
      sectorMat,
      0,
      1.76,
    );
    arc.rotation.x = Math.PI / 2;
  }
  for (let j = 0; j < 7; j++) {
    const r = 0.38 + 0.105 * j,
      p = polar(r, 0.5);
    box(sector, sectorMat, 0.008, 0.006, r * 0.24, p.x, 1.76, p.z).rotation.y =
      -TAU / 48 + 0.23;
  }
  sector.children.forEach((c) => (c.renderOrder = 13));
  const heatColors = series(24, () => new T.Color());
  const heatGeo = new T.RingGeometry(0.42, 0.99, 24, 1, 0, TAU);
  heatGeo.rotateX(Math.PI / 2);
  const geo = heatGeo.toNonIndexed();
  geo.setAttribute(
    "color",
    new T.BufferAttribute(new Float32Array(24 * 18), 3),
  );
  const map = mesh(
    bowl,
    geo,
    new T.MeshBasicMaterial({
      transparent: true,
      opacity: 0.36,
      vertexColors: true,
      side: T.DoubleSide,
      depthTest: false,
    }),
    0,
    1.73,
  );
  map.renderOrder = 9;
  map.visible = false;
  function heat(data: number[]) {
    for (let i = 0; i < 24; i++) {
      const col = heatColors[i]
        .set("#428baf")
        .lerp(new T.Color("#ff9a37"), Math.min(1, data[i] * 1.55));
      for (let k = 0; k < 6; k++)
        geo.attributes.color.setXYZ(i * 6 + k, col.r, col.g, col.b);
    }
    geo.attributes.color.needsUpdate = true;
  }
  // Glazed jars and dry fibres
  const jars = series(2, (i) => {
    const g = group(scene, i ? -3.24 : -2.15, 0, i ? -0.19 : -1.84);
    shadow(g, 0, 0, 1.37);
    const enamel = std(i ? "#693639" : "#304a46", 0.34, 0.22);
    lathe(g, enamel, [
      [0, 0.03],
      [0.695, 0.03],
      [0.78, 0.09],
      [0.785, 0.89],
      [0.72, 1.015],
      [0.72, 1.12],
      [0.657, 1.12],
      [0.65, 0.91],
      [0, 0.91],
    ]);
    for (const y of [0.12, 0.2, 0.79, 0.87, 1.06, 1.123])
      ring(g, brass, y > 1 ? 0.717 : 0.781, 0.012, y);
    cyl(g, black, 0.66, 0.065, 1.02);
    const f = put(g, fibers(940), 0, 1.09);
    for (let k = 0; k < 940; k++) {
      const p = polar(0.62 * Math.sqrt(rng()), rng() * 24);
      tuft(
        f.geometry,
        k,
        p.x,
        rng() * 0.084 - 0.08 * (p.x ** 2 + p.z ** 2),
        p.z,
        rng() * TAU,
        0.035 + 0.059 * rng(),
        !!i,
        rng(),
      );
    }
    refresh(f.geometry);
    const label = M.texture(
      (c, s) => {
        c.fillStyle = "#ffdc96";
        c.textAlign = "center";
        c.font = "42px Georgia";
        c.fillText(i ? "В Е Р Е С К" : "Я Н Т А Р Ь", s / 2, 115);
        c.font = "54px Georgia";
        c.fillText("✧", s / 2, 65);
      },
      320,
      144,
    );
    mesh(
      g,
      new T.CylinderGeometry(0.789, 0.789, 0.51, 32, 1, true, -0.73, 1.46),
      new T.MeshBasicMaterial({ map: label, transparent: true }),
      0,
      0.504,
    );
    const cap = group(g, 0, 1.17);
    cyl(cap, bronze, 0.746, 0.12, 0);
    ring(cap, brass, 0.698, 0.016, 0.06);
    cyl(cap, trim, 0.748, 0.064, 0);
    merge(cap);
    merge(g);
    g.rotation.y = 0.19;
    g.userData.pick = "mix" + i;
    return { g, cap };
  });
  // Water vessel, neck, polished collars and hose
  const bottle = group(scene, 1.58, 0, -3.04);
  shadow(bottle, 0, 0, 1.53);
  const glass = std("#619197", 0.118, 0.36);
  glass.transparent = true;
  glass.opacity = 0.48;
  glass.depthWrite = false;
  glass.envMapIntensity = 2.4;
  glass.side = T.DoubleSide;
  lathe(bottle, glass, [
    [0.05, 0.05],
    [0.91, 0.05],
    [1, 0.145],
    [0.997, 0.39],
    [0.933, 0.66],
    [0.736, 0.98],
    [0.44, 1.26],
    [0.357, 1.48],
    [0.354, 1.8],
    [0.31, 1.8],
    [0.31, 1.47],
    [0.409, 1.23],
    [0.7, 0.93],
    [0.885, 0.63],
    [0.945, 0.33],
    [0.93, 0.16],
    [0, 0.16],
  ]);
  const liquid = std("#16424a", 0.17, 0.37);
  liquid.transparent = true;
  liquid.opacity = 0.88;
  lathe(bottle, liquid, [
    [0, 0.16],
    [0.93, 0.16],
    [0.947, 0.32],
    [0.884, 0.623],
    [0.767, 0.82],
    [0, 0.82],
  ]);
  ring(bottle, std("#598e8c", 0.2, 0.39), 0.786, 0.012, 0.82);
  lathe(bottle, brass, [
    [0.36, 1.55],
    [0.413, 1.62],
    [0.412, 1.76],
    [0.32, 1.84],
    [0.266, 2],
    [0.285, 2.23],
    [0.19, 2.35],
    [0.19, 2.76],
    [0.27, 2.89],
    [0.14, 3.05],
    [0.14, 4.8],
    [0.25, 4.9],
    [0.16, 5.25],
  ]);
  cyl(bottle, dark, 0.15, 3.9, 2.32);
  for (const [r, y] of [
    [0.98, 0.135],
    [0.98, 0.21],
    [0.37, 1.53],
    [0.409, 1.76],
    [0.31, 1.84],
    [0.29, 2.18],
    [0.28, 2.28],
    [0.22, 2.39],
    [0.21, 2.68],
    [0.274, 2.88],
    [0.19, 3.28],
    [0.19, 3.45],
  ])
    ring(bottle, brass, r, 0.023, y);
  const bubbles = put(
    bottle,
    new T.InstancedMesh(
      new T.SphereGeometry(0.034, 7, 5),
      new T.MeshBasicMaterial({
        color: "#c6ecdc",
        transparent: true,
        opacity: 0.56,
      }),
      22,
    ),
  );
  bubbles.frustumCulled = false;
  const hose = [
    [1.78, 2, -3.04],
    [2.65, 2.14, -3.05],
    [3.64, 1.32, -3.29],
    [4.5, 0.17, -2.02],
    [4.6, 0.139, 0.41],
    [4.35, 0.135, 2],
    [2, 0.138, 3.49],
    [-0.8, 0.14, 3.1],
    [-1.88, 0.14, 2.77],
  ];
  tube(base, dark, hose, 0.118, 78);
  tube(
    base,
    brass,
    [
      [1.8, 2, -3.04],
      [2.07, 2.09, -3.04],
      [2.32, 2.132, -3.04],
    ],
    0.166,
    12,
  );
  tube(
    base,
    brass,
    [
      [-1.8, 0.14, 2.79],
      [-2.26, 0.14, 2.69],
      [-3.4, 0.14, 2.46],
    ],
    0.125,
  );
  tube(
    base,
    dark,
    [
      [-2.2, 0.14, 2.7],
      [-2.68, 0.14, 2.6],
      [-3.32, 0.14, 2.48],
    ],
    0.136,
  );
  merge(bottle);
  // Rest for the cover
  const rest = group(scene, -0.58, 0, -3.32);
  shadow(rest, 0, 0, 1.48);
  cyl(rest, dark, 1.1, 0.12, 0.07);
  ring(rest, brass, 1.075, 0.022, 0.13);
  const lid = group(scene);
  lid.userData.pick = "lid";
  lathe(lid, steel, [
    [0, 0],
    [1.075, 0],
    [1.115, 0.044],
    [1.115, 0.155],
    [1.06, 0.206],
    [0, 0.206],
  ]);
  ring(lid, brass, 1.102, 0.021, 0.12);
  ring(lid, bronze, 0.994, 0.016, 0.208);
  for (let i = 0; i < 12; i++) {
    const q = polar(0.25, i * 2);
    cyl(lid, black, 0.041, 0.01, 0.207, q.x, q.z, 12);
  }
  ring(lid, brass, 0.34, 0.018, 0.213);
  merge(lid);
  const zones = series(6, (i) => {
    const p = polar(0.699, i * 4);
    const a = ring(
      lid,
      new T.MeshBasicMaterial({ color: "#f9c77c" }),
      0.252,
      0.014,
      0.226,
      p.x,
      p.z,
      32,
    );
    a.userData.pick = "zone" + i;
    return a;
  });
  const tray = group(scene, 2.72, 0, 0.33);
  shadow(tray, 0.07, 0.07, 1.63, 2.15);
  lathe(tray, steel, [
    [0, 0.025],
    [1, 0.025],
    [1.092, 0.11],
    [1.12, 0.18],
    [1.092, 0.208],
    [1.03, 0.14],
    [0.96, 0.098],
    [0, 0.098],
  ]).scale.z = 1.42;
  ring(tray, brass, 1.112, 0.014, 0.193).scale.y = 1.42;
  for (const r of [0.87, 0.9, 0.935])
    ring(tray, bronze, r, 0.006, 0.102).scale.y = 1.42;
  const coalTex = M.ember(),
    coal = std("#b8a69c", 0.87, 0, coalTex);
  coal.emissiveMap = coalTex;
  coal.emissive.set("#ff591d");
  coal.bumpMap = coalTex;
  coal.bumpScale = 0.032;
  const blocks = series(3, (i) => {
    const b = mesh(
      scene,
      new RoundedBoxGeometry(0.397, 0.385, 0.391, 2, 0.042),
      coal,
    );
    b.rotation.y = 0.25 + i * 0.85;
    b.userData.pick = "block" + i;
    return b;
  });
  const glow = put(
    tray,
    new T.PointLight("#ff550d", 2.2, 1.89, 2),
    0.2,
    0.48,
    -0.41,
  );
  const tongs = group(tray, -0.19, 0.208, 0.22);
  tongs.rotation.y = 0.32;
  tongs.userData.pick = "tongs";
  for (const k of [-1, 1]) {
    const arm = box(tongs, steel, 0.047, 0.155, 2.09, k * 0.144, 0, 0);
    arm.rotation.y = -k * 0.108;
    box(tongs, brass, 0.083, 0.176, 0.47, k * 0.067, 0, 0.702).rotation.y =
      -k * 0.108;
    for (let a = 0; a < 5; a++)
      box(tongs, bronze, 0.09, 0.08, 0.031, k * 0.199, 0, -0.8 - 0.065 * a);
  }
  cyl(tongs, brass, 0.07, 0.193, 0, 0, 0.99);
  merge(tongs);
  merge(tray);
  const page = group(scene, -2.23, 0.019, 1.42);
  page.rotation.y = -0.31;
  shadow(page, 0, 0.04, 1.3, 1.53, -0.01);
  box(page, std("#fff", 0.98, 0, M.paper()), 1.54, 0.021, 1.87, 0, 0.002, 0);
  const fork = group(page, 0.31, 0.088, 0.05);
  fork.rotation.y = -0.31;
  fork.userData.pick = "fork";
  box(fork, brass, 0.058, 0.042, 1.73, 0, 0, 0);
  box(fork, dark, 0.115, 0.076, 0.73, 0, 0, 0.515);
  for (let i = -1; i <= 1; i++)
    box(fork, steel, 0.026, 0.038, 0.39, i * 0.069, 0, -0.89);
  box(fork, brass, 0.19, 0.04, 0.067, 0, 0, -0.734);
  merge(fork);
  const litter = put(base, fibers(175));
  for (let i = 0; i < 175; i++) {
    const a = rng(),
      x = -1.52 - rng() * 0.65,
      z = -1.82 + 3.12 * a;
    tuft(
      litter.geometry,
      i,
      x,
      0.031,
      z,
      rng() * TAU,
      0.025 + rng() * 0.064,
      i % 4 === 0,
      rng(),
    );
  }
  refresh(litter.geometry);
  merge(base);
  return {
    main,
    bowl,
    pinch,
    contact,
    jars,
    layer,
    spire,
    hollow,
    lid,
    zones,
    blocks,
    coal,
    glow,
    bubbles,
    tool,
    marker,
    plane,
    sector,
    map,
    heat,
    rest,
    targets: [fork, tongs, lid, ...blocks, ...jars.map((j) => j.g)],
  };
}
