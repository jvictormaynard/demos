// Shows a result that is already decided. Nothing in this file can change what a spin pays.
import { Application, Container, Graphics, Sprite, type Texture } from "pixi.js";
import { LINES, REELS, ROWS, type Result, type Sym } from "./math";
import { textures } from "./art";

const CELL = 116, GAP = 8, PAD = 12;
export const WIDTH = PAD * 2 + CELL * 5 + GAP * 4, HEIGHT = PAD * 2 + CELL * ROWS;
const x0 = (reel: number) => PAD + reel * (CELL + GAP);

class Reel {
  readonly box = new Container();
  private cells: Sprite[] = [];
  private at: number; // position on the strip; whole numbers are stops
  private from = 0; private distance = 0; private started = 0; private length = 0;
  moving = false;
  constructor(private strip: Sym[], private art: Record<Sym, Texture>, x: number, stop: number) {
    this.at = stop;
    this.box.position.set(x, PAD);
    for (let i = 0; i <= ROWS + 1; i++) { const s = new Sprite(); s.anchor.set(0.5); s.x = CELL / 2; this.cells.push(s); this.box.addChild(s); }
    this.place();
  }
  private place() {
    const n = this.strip.length, whole = Math.floor(this.at), part = this.at - whole;
    this.cells.forEach((s, i) => {
      s.texture = this.art[this.strip[(((whole + i - 1) % n) + n) % n]!];
      s.y = (i - 1 - part + 0.5) * CELL;
    });
  }
  spin(stop: number, now: number, length: number) {
    const n = this.strip.length, start = ((this.at % n) + n) % n;
    const turns = Math.max(1, Math.round(length / 900));
    this.from = start; this.distance = turns * n + ((start - stop) % n + n) % n; // backwards, so symbols fall
    this.started = now; this.length = length; this.moving = true;
  }
  hurry(now: number) {
    if (!this.moving) return;
    const left = this.started + this.length - now;
    if (left > 160) this.started -= left - 160;
  }
  /** True on the frame where the reel comes to rest. */
  tick(now: number): boolean {
    if (!this.moving) return false;
    const t = Math.min(1, (now - this.started) / this.length), bounce = 0.9;
    const eased = 1 + (bounce / 10 + 1) * (t - 1) ** 3 + (bounce / 10) * (t - 1) ** 2;
    this.at = this.from - this.distance * eased;
    if (t === 1) { this.at = Math.round(this.at); this.moving = false; }
    this.place();
    return !this.moving;
  }
  show(row: number, alpha: number, scale: number) { const s = this.cells[row + 1]!; s.alpha = alpha; s.scale.set(scale); }
  reset() { for (const s of this.cells) { s.alpha = 1; s.scale.set(1); } }
}

export class Machine {
  private reels: Reel[] = [];
  private water = new Graphics();
  private path = new Graphics();
  private tide = 0.12; private wanted = 0.12;
  private landed: (() => void) | null = null;
  private wins: { rows: (number | null)[]; line: number | null }[] = [];
  private winsFrom = 0;
  onStop: (reel: number) => void = () => {};

  static async create(host: HTMLElement, stops: number[], calm: boolean) {
    const app = new Application();
    await app.init({ width: WIDTH, height: HEIGHT, backgroundAlpha: 0, antialias: true, resolution: Math.min(2, window.devicePixelRatio || 1), autoDensity: true });
    host.append(app.canvas);
    app.canvas.setAttribute("aria-hidden", "true");
    return new Machine(app, stops, calm);
  }
  private constructor(app: Application, stops: number[], private calm: boolean) {
    const art = textures(app.renderer), mask = new Graphics(), slots = new Graphics(), holder = new Container();
    for (let i = 0; i < 5; i++) {
      slots.roundRect(x0(i), PAD, CELL, CELL * ROWS, 10).fill({ color: 0xffffff, alpha: 0.07 });
      mask.roundRect(x0(i), PAD, CELL, CELL * ROWS, 10).fill(0xffffff);
      const reel = new Reel(REELS[i]!, art, x0(i), stops[i]!);
      this.reels.push(reel);
      holder.addChild(reel.box);
    }
    holder.mask = mask;
    app.stage.addChild(this.water, slots, mask, holder, this.path);
    app.ticker.add(() => this.frame(performance.now()));
  }
  /** Resolves when the last reel has stopped. */
  spin(stops: number[], tense: boolean): Promise<void> {
    this.clear();
    const now = performance.now();
    this.reels.forEach((r, i) => r.spin(stops[i]!, now, this.calm ? 200 : 900 + i * 190 + (tense && i > 2 ? (i - 2) * 550 : 0)));
    return new Promise((done) => (this.landed = done));
  }
  hurry() { const now = performance.now(); this.reels.forEach((r) => r.hurry(now)); }
  setTide(level: number) { this.wanted = level; }
  showWins(r: Result) {
    this.wins = r.lines.map((w) => ({ line: w.line, rows: LINES[w.line]!.map((row, reel) => (reel < w.count ? row : null)) }));
    if (r.moons >= 3) this.wins.unshift({ line: null, rows: r.window.map((col) => (col.includes("moon") ? col.indexOf("moon") : null)) });
    this.winsFrom = performance.now();
  }
  clear() { this.wins = []; this.path.clear(); this.reels.forEach((r) => r.reset()); }

  private frame(now: number) {
    this.reels.forEach((r, i) => { if (r.tick(now)) this.onStop(i); });
    if (this.landed && this.reels.every((r) => !r.moving)) { const done = this.landed; this.landed = null; done(); }
    this.tide += (this.wanted - this.tide) * (this.calm ? 1 : 0.02);
    this.drawWater(this.calm ? 0 : now);
    if (this.wins.length) this.drawWin(now);
  }
  private drawWater(now: number) {
    const g = this.water.clear();
    for (const [lift, speed, size, color] of [[0, 1500, 70, 0x0f6170], [-9, 1100, 95, 0x138596]] as const) {
      const top = HEIGHT * (1 - this.tide) + lift;
      g.moveTo(0, HEIGHT);
      for (let x = 0; x < WIDTH + 20; x += 20) g.lineTo(x, top + Math.sin(x / size + now / speed) * 6);
      g.lineTo(WIDTH + 20, HEIGHT).fill({ color, alpha: 0.55 });
    }
  }
  private drawWin(now: number) {
    const t = now - this.winsFrom, win = this.wins[Math.floor(t / 1100) % this.wins.length]!;
    const beat = this.calm ? 1.06 : 1.05 + 0.06 * Math.sin(t / 110);
    this.reels.forEach((r, reel) => { for (let row = 0; row < ROWS; row++) { const on = win.rows[reel] === row; r.show(row, on ? 1 : 0.35, on ? beat : 1); } });
    const g = this.path.clear();
    if (win.line === null) return;
    LINES[win.line]!.forEach((row, reel) => { const x = x0(reel) + CELL / 2, y = PAD + (row + 0.5) * CELL; if (reel) g.lineTo(x, y); else g.moveTo(x, y); });
    g.stroke({ width: 4, color: 0xfff0b8, alpha: 0.75, cap: "round", join: "round" });
  }
}
