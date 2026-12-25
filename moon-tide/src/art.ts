// Every symbol is drawn here, on a 100 by 100 cell, then kept as a texture.
import { Graphics, type Renderer, type Texture, Rectangle } from "pixi.js";
import type { Sym } from "./math";

const TAU = Math.PI * 2;
const draw: Record<Sym, (g: Graphics) => void> = {
  pebble: (g) => {
    g.ellipse(52, 56, 33, 25).fill(0x7f8f9a);
    g.ellipse(46, 49, 22, 13).fill(0x9fafb8);
    g.moveTo(24, 62).quadraticCurveTo(50, 74, 82, 58).stroke({ width: 4, color: 0xdfe6e8, cap: "round" });
  },
  kelp: (g) => {
    g.moveTo(50, 90).bezierCurveTo(34, 66, 66, 44, 50, 12).stroke({ width: 6, color: 0x4f8f4a, cap: "round" });
    for (const [x, y, side] of [[47, 72, -1], [51, 60, 1], [55, 46, -1], [55, 34, 1]] as const)
      g.moveTo(x, y).quadraticCurveTo(x + side * 14, y - 20, x + side * 33, y - 13).quadraticCurveTo(x + side * 18, y + 4, x, y).fill(side > 0 ? 0x78b562 : 0x5fa257);
  },
  shell: (g) => {
    g.moveTo(50, 86).bezierCurveTo(8, 74, 4, 22, 50, 16).bezierCurveTo(96, 22, 92, 74, 50, 86).fill(0xf0a58f);
    for (const x of [22, 36, 50, 64, 78]) g.moveTo(50, 82).lineTo(x, x === 50 ? 22 : x === 36 || x === 64 ? 25 : 36).stroke({ width: 3, color: 0xc96f62, cap: "round" });
    g.roundRect(36, 78, 28, 11, 4).fill(0xc96f62);
  },
  starfish: (g) => {
    const pts: number[] = [];
    for (let i = 1; i < 11; i++) { const r = i % 2 ? 18 : 42, a = (i / 10) * TAU - TAU / 4; pts.push(50 + r * Math.cos(a), 53 + r * Math.sin(a)); }
    g.poly(pts).fill(0xf2752f).stroke({ width: 9, color: 0xf2752f, join: "round" });
    for (let i = 0; i < 5; i++) for (const r of [10, 20, 30]) { const a = (i / 5) * TAU - TAU / 4; g.circle(50 + r * Math.cos(a), 53 + r * Math.sin(a), 3.4 - r / 20).fill(0xffd0a0); }
  },
  crab: (g) => {
    for (const s of [-1, 1]) {
      for (const [dy, len] of [[4, 33], [13, 32], [22, 28]] as const) g.moveTo(50 + s * 22, 56 + dy / 2).lineTo(50 + s * (len + 5), 52 + dy).lineTo(50 + s * (len + 9), 62 + dy).stroke({ width: 5, color: 0xa92632, cap: "round", join: "round" });
      g.moveTo(50 + s * 22, 48).quadraticCurveTo(50 + s * 40, 46, 50 + s * 34, 30).stroke({ width: 7, color: 0xa92632, cap: "round" });
      g.moveTo(50 + s * 33, 25).arc(50 + s * 33, 23, 12, -TAU / 4 + 0.5, TAU * 0.75 - 0.5).fill(0xd93a45);
      g.moveTo(50 + s * 9, 44).lineTo(50 + s * 11, 32).stroke({ width: 4, color: 0xd93a45 });
      g.circle(50 + s * 11, 31, 5).fill(0xffffff).circle(50 + s * 11, 31, 2.4).fill(0x1b1020);
    }
    g.ellipse(50, 58, 29, 20).fill(0xd93a45).ellipse(50, 52, 20, 9).fill(0xec6a68);
  },
  fish: (g) => {
    g.poly([70, 50, 95, 28, 90, 50, 95, 74]).fill(0xe5a81f);
    g.ellipse(45, 51, 36, 24).fill(0xffcc3d);
    g.moveTo(38, 29).quadraticCurveTo(52, 10, 64, 32).fill(0xe5a81f);
    for (const x of [40, 56]) g.moveTo(x, 30).quadraticCurveTo(x + 12, 51, x, 72).stroke({ width: 6, color: 0x1b6fa8, cap: "round" });
    g.circle(24, 45, 6.5).fill(0xffffff).circle(23, 45, 3.2).fill(0x1b1020);
    g.moveTo(13, 59).quadraticCurveTo(20, 63, 25, 58).stroke({ width: 3, color: 0x9a6a00, cap: "round" });
  },
  pearl: (g) => {
    g.moveTo(8, 58).bezierCurveTo(12, 92, 88, 92, 92, 58).fill(0x7d5ba6);
    g.moveTo(8, 50).bezierCurveTo(14, 4, 86, 4, 92, 50).fill(0x9d7cc6);
    g.ellipse(50, 55, 42, 13).fill(0x3a2456);
    g.circle(50, 51, 20).fill(0xf7f1ff).circle(43, 44, 6).fill(0xffffff).circle(56, 58, 7).fill({ color: 0xd8c5ef, alpha: 0.8 });
  },
  moon: (g) => {
    g.circle(50, 50, 40).fill({ color: 0xfff0b8, alpha: 0.22 });
    g.circle(50, 50, 32).fill(0xfff0b8);
    for (const [x, y, r] of [[40, 40, 7], [61, 56, 9], [43, 64, 4], [62, 34, 4]] as const) g.circle(x, y, r).fill(0xe9cf80);
  },
};

export function textures(renderer: Renderer): Record<Sym, Texture> {
  const frame = new Rectangle(0, 0, 100, 100);
  return Object.fromEntries(Object.entries(draw).map(([name, paint]) => {
    const g = new Graphics();
    paint(g);
    const texture = renderer.generateTexture({ target: g, frame, resolution: 2, antialias: true });
    g.destroy();
    return [name, texture];
  })) as Record<Sym, Texture>;
}
