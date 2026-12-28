import * as T from "three";
export function random(seed = 37) {
  return () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
const rng = random();
export function texture(
  draw: (c: CanvasRenderingContext2D, s: number) => void,
  s = 512,
  h = s,
) {
  const canvas = document.createElement("canvas");
  canvas.width = s;
  canvas.height = h;
  const c = canvas.getContext("2d")!;
  draw(c, s);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}
export function grain(c: CanvasRenderingContext2D, amount: number) {
  const { width: w, height: h } = c.canvas,
    img = c.getImageData(0, 0, w, h);
  for (let i = 0; i < img.data.length; i += 4) {
    const d = (rng() - 0.5) * amount;
    for (let j = 0; j < 3; j++) img.data[i + j] += d;
  }
  c.putImageData(img, 0, 0);
}
export const wood = () =>
  texture((c, s) => {
    c.fillStyle = "#644431";
    c.fillRect(0, 0, s, s);
    for (let j = 0; j < 6; j++) {
      const y = (j * s) / 6;
      c.fillStyle = ["#865a3d", "#55372b", "#714933"][j % 3];
      c.fillRect(0, y, s, s / 6);
      for (let i = 0; i < 1700; i++) {
        const x = rng() * s * 1.6 - s * 0.6,
          h = y + (rng() * s) / 6,
          d = rng() * 650;
        c.strokeStyle = rng() > 0.55 ? "#ffcd8830" : "#170f0b50";
        c.lineWidth = 0.2 + rng() ** 5 * 3;
        c.beginPath();
        for (let k = x; k < x + d; k += 12)
          c.lineTo(
            k,
            h +
              Math.sin(k / 83 + h * 0.036) * 2 +
              Math.sin(k / 37 + h * 0.06) +
              3 * Math.cos(k / 208 + h * 0.018),
          );
        c.stroke();
      }
      c.fillStyle = "#20120cad";
      c.fillRect(0, y, s, 2);
      c.fillStyle = "#daa67a70";
      c.fillRect(0, y + 2, s, 1);
    }
    grain(c, 23);
  }, 1024);
export const noise = () =>
  texture((c, s) => {
    c.fillStyle = "#ddd0be";
    c.fillRect(0, 0, s, s);
    for (let i = 0; i < 2600; i++) {
      c.fillStyle = rng() < 0.5 ? "#52331c88" : "#fff9";
      const r = rng() ** 4 * 1.45;
      c.beginPath();
      c.arc(s * rng(), s * rng(), r, 0, 7);
      c.fill();
    }
    grain(c, 54);
  });
export const scratches = () =>
  texture((c, s) => {
    c.fillStyle = "#ac9f8b";
    c.fillRect(0, 0, s, s);
    for (let j = 0; j < 2600; j++) {
      c.fillStyle = j % 2 ? "#14141022" : "#fff3";
      c.fillRect(rng() * s, rng() * s, 1, rng() * 240);
    }
    grain(c, 38);
  });
export const band = () =>
  texture(
    (c, s) => {
      c.fillStyle = "#27322f";
      c.fillRect(0, 0, s, 128);
      c.strokeStyle = "#eab573";
      c.lineWidth = 4;
      for (const y of [5, 14, 114, 123]) c.strokeRect(0, y, s, 1);
      for (let i = 0; i <= s; i += 128) {
        c.beginPath();
        for (const x of [-1, 1]) {
          c.moveTo(i + x * 64, 64);
          c.lineTo(i, 23);
          c.lineTo(i - x * 64, 64);
          c.lineTo(i, 105);
          c.lineTo(i + x * 64, 64);
        }
        c.stroke();
        for (const [x, y, r] of [
          [0, 64, 18],
          [64, 29, 6],
          [64, 99, 6],
        ]) {
          c.fillStyle = "#f8c882";
          c.beginPath();
          c.moveTo(i + x - r, y);
          c.lineTo(i + x, y - r);
          c.lineTo(i + x + r, y);
          c.lineTo(i + x, y + r);
          c.fill();
        }
      }
      grain(c, 43);
    },
    1024,
    128,
  );
export const mat = () =>
  texture((c, s) => {
    c.fillStyle = "#352b24";
    c.fillRect(0, 0, s, s);
    c.translate(s / 2, s / 2);
    for (let i = 0; i < 12000; i++) {
      c.fillStyle = rng() < 0.5 ? "#160e0a55" : "#edc78933";
      c.fillRect(rng() * s - s / 2, rng() * s - s / 2, 1, 2);
    }
    for (const r of [236, 228, 205, 201, 138, 132, 108]) {
      c.strokeStyle = "#b48c56";
      c.beginPath();
      c.arc(0, 0, r, 0, 7);
      c.stroke();
    }
    for (let i = 0; i < 96; i++) {
      c.rotate(Math.PI / 48);
      c.fillStyle = "#dfa964";
      c.fillRect(-2, 244, 4, 1.8);
      c.beginPath();
      c.moveTo(0, 225);
      c.lineTo(5, 216);
      c.lineTo(0, 208);
      c.lineTo(-5, 216);
      c.closePath();
      c.stroke();
    }
    grain(c, 32);
  });
export const ember = () =>
  texture((c, s) => {
    c.fillStyle = "#161514";
    c.fillRect(0, 0, s, s);
    for (let i = 0; i < 2700; i++) {
      c.fillStyle = rng() < 0.4 ? "#05030299" : "#8c81796b";
      c.beginPath();
      c.arc(rng() * s, rng() * s, rng() ** 3 * 6, 0, 7);
      c.fill();
    }
    c.shadowColor = "#ff3600";
    c.shadowBlur = 14;
    for (let i = 0; i < 50; i++) {
      let x = rng() * s,
        y = rng() * s;
      c.lineWidth = rng() * 3;
      c.strokeStyle = i % 3 ? "#fb4a04" : "#ffb634";
      c.beginPath();
      for (let k = 0; k < rng() * 14; k++) {
        c.lineTo(x, y);
        x += rng() * 36 - 17;
        y += rng() * 28 - 7;
      }
      c.stroke();
    }
    grain(c, 36);
  }, 256);
export const shadowMap = () =>
  texture((c, s) => {
    const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, "#000");
    g.addColorStop(0.48, "#000c");
    g.addColorStop(0.75, "#0005");
    g.addColorStop(1, "#0000");
    c.fillStyle = g;
    c.fillRect(0, 0, s, s);
  }, 128);
export const environment = () => {
  const t = texture(
    (c, s) => {
      c.fillStyle = "#252324";
      c.fillRect(0, 0, s, s / 2);
      for (const [x, w, h] of [
        [70, 15, 230],
        [90, 88, 214],
        [185, 30, 225],
        [345, 12, 175],
        [490, 75, 160],
        [780, 9, 180],
        [835, 57, 195],
        [897, 12, 189],
      ]) {
        c.fillStyle = x < 450 ? "#ffdfae" : "#c7e3ff";
        c.fillRect(x, 75, w, h);
      }
      c.fillStyle = "#694735";
      c.fillRect(0, 320, s, 192);
    },
    1024,
    512,
  );
  t.mapping = T.EquirectangularReflectionMapping;
  return t;
};
export const paper = () =>
  texture((c, s) => {
    c.fillStyle = "#dbc59f";
    c.fillRect(0, 0, s, s);
    c.strokeStyle = "#926540";
    c.strokeRect(15, 15, 482, 482);
    c.fillStyle = "#55351c";
    c.font = "bold 30px Georgia";
    c.fillText("Ч А Ш А", 44, 75);
    c.font = "21px monospace";
    c.fillText("№  0 1", 365, 75);
    c.font = "italic 52px Georgia";
    c.fillText("Тихая смена", 44, 172);
    for (let i = 0; i < 3; i++) {
      c.strokeRect(44, 240 + 54 * i, 19, 19);
      c.fillRect(89, 250 + 54 * i, 300 - i * 43, 2);
    }
    c.font = "italic 36px Georgia";
    c.fillText("✧", 405, 444);
    grain(c, 26);
  });
