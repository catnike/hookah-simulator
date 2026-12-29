import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { type Coal, type Contact, topFace, bottomFace } from "../core/coal";
import { orders } from "../game/orders";
import { texture, random } from "./materials";
import type { World } from "../core/world";
const size = 0.39,
  half = size / 2;
export const trayX = 2.99,
  trayZ = 0.33,
  baseY = 0.113 + half;
export const lane = (i: number, n: number) => trayZ + ((n - 1) / 2 - i) * 0.705;
const normals = [
  new T.Vector3(1, 0, 0),
  new T.Vector3(-1, 0, 0),
  new T.Vector3(0, 1, 0),
  new T.Vector3(0, -1, 0),
  new T.Vector3(0, 0, 1),
  new T.Vector3(0, 0, -1),
];
function coords(p: T.Vector3, f: number) {
  return [
    0.5 + (f < 2 ? p.z : p.x) / size,
    0.5 + (f === 2 ? -p.z : f === 3 ? p.z : p.y) / size,
  ];
}
function geometry() {
  const g = new RoundedBoxGeometry(size, size, size, 3, 0.035);
  const p = g.attributes.position;
  const layer = new Float32Array(p.count);
  for (const [f, group] of g.groups.entries()) {
    for (let i = group.start; i < group.start + group.count; i++) {
      const [u, v] = coords(new T.Vector3().fromBufferAttribute(p, i), f);
      g.attributes.uv.setXY(i, u, v);
      layer[i] = f;
    }
  }
  g.setAttribute("layer", new T.BufferAttribute(layer, 1));
  return g;
}
function pores() {
  const r = random(612);
  return texture((c, s) => {
    c.fillStyle = "#696969";
    c.fillRect(0, 0, s, s);
    for (let i = 0; i < 18000; i++) {
      const x = s * r(),
        y = s * r(),
        w = 0.4 + 6 * r() ** 5;
      c.fillStyle = "#cccccc88";
      c.beginPath();
      c.arc(x, y + 1, w, 0, 7);
      c.fill();
      c.fillStyle = i % 3 ? "#131313aa" : "#373737bb";
      c.beginPath();
      c.arc(x, y, w, 0, 7);
      c.fill();
    }
    for (let i = 0; i < 53; i++) {
      let x = r() * s,
        y = r() * s;
      c.beginPath();
      c.moveTo(x, y);
      for (let j = 0; j < 12; j++) {
        x += r() * 13 - 5;
        y += r() * 24 - 9;
        c.lineTo(x, y);
      }
      c.strokeStyle = "#050000";
      c.lineWidth = 2 + r() * 4;
      c.stroke();
      c.strokeStyle = "#ff0000";
      c.lineWidth = 1 + r();
      c.stroke();
    }
  }, 512);
}
function material(rock: T.Texture) {
  const mask = new T.DataTexture(new Uint8Array(24 * 4 * 4), 24, 4);
  mask.magFilter = mask.minFilter = T.LinearFilter;
  mask.needsUpdate = true;
  return new T.ShaderMaterial({
    uniforms: {
      rock: { value: rock },
      mask: { value: mask },
      chosen: { value: -1 },
      power: { value: 0 },
      cursor: { value: new T.Vector2(-2, -2) },
    },
    vertexShader: `attribute float layer; varying vec2 st;varying float face; varying vec3 n;
void main(){face=layer;st=uv;n=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform sampler2D rock,mask;uniform float chosen,power;uniform vec2 cursor;
varying vec2 st;varying float face;varying vec3 n;
void main(){
vec2 local=clamp(st*4.,.5,3.5);
vec2 state=texture2D(mask,vec2((face*4.+local.x)/24.,local.y*.25)).rg;
vec3 tex=texture2D(rock,st).rgb;
float crack=max(tex.r-tex.g,0.);
float detail=texture2D(rock,fract(st*3.76)).g;
float rough=texture2D(rock,fract(st*1.93)).g;
float lit=.45+.55*max(0.,dot(normalize(n),normalize(vec3(-.25,1.,.55))));
float glow=max(state.r,state.g*.53)*(1.+power*.23);
float grain=tex.g*.8+detail*.44;
float edge=max(abs(st.x-.5),abs(st.y-.5))*2.;
float heat=glow*(.29+grain*1.59+2.55*crack+.30*pow(edge,7.)+rough*.5);
heat*=.76+.24*smoothstep(.03,.105,tex.g+crack);
vec3 base=vec3(.041,.039,.037)*lit*(.31+grain*4.8);
vec3 ember=vec3(1.7*heat*heat,.19*pow(heat,3.),.012*pow(heat,4.));
gl_FragColor=vec4(base+ember,1.);
if(abs(face-chosen)<.1){
float line=smoothstep(.84,.868,edge)*(1.-smoothstep(.874,.91,edge));
float d=length(st-cursor);
gl_FragColor.rgb+=vec3(1.,.64,.27)*max(line,.88*(1.-smoothstep(.012,.031,abs(d-.102))));
}
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
  });
}
type Block = T.Mesh<RoundedBoxGeometry, T.ShaderMaterial>;
function upload(mesh: Block, b: Coal) {
  if (mesh.userData.state === b) return;
  mesh.userData.state = b;
  const tex = mesh.material.uniforms.mask.value as T.DataTexture;
  const data = tex.image.data;
  b.faces.forEach((f, j) => {
    for (let i = 0; i < 16; i++) {
      const at = (Math.floor(i / 4) * 24 + j * 4 + (i % 4)) * 4;
      data[at] = Math.round(255 * f.heat[i]);
      data[at + 1] = Math.round(255 * f.progress[i]);
    }
  });
  tex.needsUpdate = true;
}
const smooth = (t: number) => {
  const a = T.MathUtils.clamp(t, 0, 1);
  return a * a * (3 - 2 * a);
};
export class Tools {
  blocks: Block[] = [];
  torch = new T.Group();
  flame = new T.Group();
  pincers = new T.Group();
  arms: T.Group[] = [];
  spark = new T.PointLight(0xff6524, 0, 1.14, 2);
  ray = new T.Raycaster();
  aim = new T.Vector3();
  dir = new T.Vector3(0.7, 1, 0.62).normalize();
  normal = new T.Vector3();
  private goal = new T.Vector3();
  private temp = new T.Vector3();
  private zAxis = new T.Vector3(0, 1, 0);
  constructor(scene: T.Scene) {
    const g = geometry(),
      rock = pores(),
      count = Math.max(...orders.map((o) => o.blocks));
    for (let i = 0; i < count; i++) {
      const b = new T.Mesh(g, material(rock));
      b.castShadow = true;
      b.userData.pick = "block" + i;
      this.blocks.push(b);
      scene.add(b);
    }
    const steel = new T.MeshStandardMaterial({
        color: "#adb6be",
        roughness: 0.27,
        metalness: 0.78,
      }),
      gold = new T.MeshStandardMaterial({
        color: "#d69245",
        roughness: 0.28,
        metalness: 0.76,
      }),
      body = new T.MeshStandardMaterial({
        color: "#202b2b",
        roughness: 0.53,
        metalness: 0.35,
      });
    const make = (
      parent: T.Group,
      geom: T.BufferGeometry,
      mat: T.Material,
      x: number,
      y: number,
      z: number,
    ) => {
      const a = new T.Mesh(geom, mat);
      a.position.set(x, y, z);
      parent.add(a);
      return a;
    };
    const part = (r: number, h: number, y: number, m: T.Material, r2 = r) =>
      make(this.torch, new T.CylinderGeometry(r, r2, h, 24), m, 0, y, 0);
    part(0.055, 0.185, 0.092, steel, 0.037);
    part(0.06, 0.018, 0.02, gold);
    part(0.042, 0.23, 0.269, body);
    part(0.08, 0.13, 0.43, gold, 0.045);
    part(0.098, 0.33, 0.655, body);
    part(0.101, 0.024, 0.512, steel);
    for (let i = 0; i < 5; i++) part(0.1, 0.013, 0.59 + i * 0.04, steel);
    part(0.102, 0.039, 0.84, gold);
    make(
      this.torch,
      new T.BoxGeometry(0.05, 0.074, 0.097),
      gold,
      0,
      0.54,
      0.097,
    );
    for (const [r, len, color] of [
      [0.046, 1, 0x498aff],
      [0.026, 0.86, 0x9beaff],
      [0.013, 0.61, 0xffbd4c],
    ]) {
      const a = make(
        this.flame,
        new T.CylinderGeometry(r, 0.004, 1, 16),
        new T.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 0.64,
          blending: T.AdditiveBlending,
          depthWrite: false,
        }),
        0,
        -len / 2,
        0,
      );
      a.scale.y = len;
    }
    this.torch.add(this.flame);
    for (const k of [-1, 1]) {
      const arm = new T.Group();
      this.pincers.add(arm);
      this.arms.push(arm);
      make(arm, new T.BoxGeometry(0.65, 0.067, 0.028), steel, -0.304, 0, 0);
      make(arm, new T.BoxGeometry(0.165, 0.102, 0.039), body, -0.026, 0, 0);
      make(arm, new T.BoxGeometry(0.26, 0.084, 0.046), gold, -0.57, 0, 0);
    }
    make(
      this.pincers,
      new T.BoxGeometry(0.075, 0.085, 0.59),
      steel,
      -0.685,
      0,
      0,
    );
    this.pincers.visible = this.torch.visible = false;
    scene.add(this.torch, this.pincers, this.spark);
  }
  sync(w: World) {
    this.blocks.forEach((b, id) => {
      b.visible = id < w.coals.length;
      if (!b.visible) return;
      upload(b, w.coals[id]);
      b.rotation.set(w.coals[id].orientation * Math.PI, 0, 0);
      b.material.uniforms.power.value = 0;
    });
  }
  pick(
    x: number,
    y: number,
    camera: T.Camera,
    w: World,
    scene: T.Scene,
  ): Contact | null {
    this.ray.setFromCamera(
      new T.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2),
      camera,
    );
    const h = this.ray
      .intersectObjects(this.blocks, false)
      .find((a) => a.object.visible);
    if (!h) return null;
    const b = h.object as Block,
      id = this.blocks.indexOf(b);
    if (w.blocks[id] !== -1) return null;
    const f = Math.floor(((h.faceIndex ?? 0) * 3) / b.geometry.groups[0].count);
    if (f === bottomFace(w.coals[id])) return null;
    const worldNormal = this.normal
      .copy(normals[f])
      .applyQuaternion(b.quaternion);
    if (worldNormal.dot(this.ray.ray.direction) > -0.04) return null;
    // Reject occlusion by solid workshop props. Tool overlays are not pick targets.
    this.ray.far = h.distance - 0.002;
    const blocked = this.ray
      .intersectObjects(
        scene.children.filter((o) => o !== this.torch && o !== this.pincers),
        true,
      )
      .some((i) => {
        let o: T.Object3D | null = i.object;
        while (o) {
          if (!o.visible) return false;
          o = o.parent;
        }
        return i.object instanceof T.Mesh && !i.object.material.transparent;
      });
    this.ray.far = Infinity;
    if (blocked) return null;
    const [u, v] = coords(b.worldToLocal(h.point.clone()), f);
    return {
      id,
      face: f,
      u: Math.min(1, Math.max(0, u)),
      v: Math.min(1, Math.max(0, v)),
    };
  }
  point(p: Contact) {
    const { face: f, u, v } = p,
      x = (u - 0.5) * size,
      y = (v - 0.5) * size;
    if (f < 2) this.aim.set(f === 0 ? half : -half, y, x);
    else if (f < 4) this.aim.set(x, f === 2 ? half : -half, f === 2 ? -y : y);
    else this.aim.set(x, y, f === 4 ? half : -half);
    const b = this.blocks[p.id];
    this.aim.applyQuaternion(b.quaternion).add(b.position);
    this.normal.copy(normals[f]).applyQuaternion(b.quaternion);
  }
  paint(
    w: World,
    visible: boolean,
    id: number,
    grip: boolean,
    p: Contact | null,
    on: boolean,
    turn: number,
    dt: number,
    low: boolean,
  ) {
    const active = this.blocks[id];
    this.blocks.forEach((b, i) => {
      if (!b.visible) return;
      upload(b, w.coals[i]);
      const m = b.material.uniforms;
      m.chosen.value =
        visible && turn < 0 && i === id && w.blocks[i] === -1
          ? (p?.face ?? topFace(w.coals[id]))
          : -1;
      m.cursor.value.set(p?.u ?? -1, p?.v ?? -1);
    });
    this.spark.intensity = 0;
    this.torch.visible =
      visible && !grip && !!p && turn < 0 && w.blocks[id] === -1;
    this.flame.visible = on && !!p;
    this.pincers.visible = visible && turn >= 0;
    if (!visible) return;
    if (turn >= 0) {
      const lift = smooth((turn - 0.17) / 0.2) - smooth((turn - 0.63) / 0.2);
      const angle = Math.PI * smooth((turn - 0.34) / 0.32);
      active.position.y = baseY + 0.32 * lift;
      active.rotation.x = w.coals[id].orientation * Math.PI + angle;
      this.pincers.position.copy(active.position);
      this.pincers.rotation.x = angle;
      const close = smooth(turn / 0.17) - smooth((turn - 0.83) / 0.17);
      this.arms.forEach(
        (a, i) => (a.position.z = (i ? 1 : -1) * (0.278 - 0.064 * close)),
      );
      this.pincers.position.y += 0.53 * (1 - close);
    }
    if (this.torch.visible && p) {
      this.point(p);
      this.goal
        .copy(this.normal)
        .multiplyScalar(0.92)
        .add(this.temp.set(-0.98, 0.52, -0.72));
      if (this.goal.dot(this.normal) < 0.47)
        this.goal.addScaledVector(this.normal, 1.1);
      this.dir
        .lerp(this.goal.normalize(), 1 - Math.exp(-dt * 0.024))
        .normalize();
      if (this.dir.dot(this.normal) < 0.23) this.dir.copy(this.goal);
      this.torch.position.copy(this.aim).addScaledVector(this.dir, 0.46);
      this.torch.quaternion.setFromUnitVectors(this.zAxis, this.dir);
      this.flame.scale.set(
        1 + 0.1 * Math.sin(performance.now() * 0.035),
        0.46,
        1,
      );
      if (on) {
        this.spark.position.copy(this.aim).addScaledVector(this.normal, 0.125);
        this.spark.intensity = low ? 0.048 : 0.145;
      }
    }
  }
}
