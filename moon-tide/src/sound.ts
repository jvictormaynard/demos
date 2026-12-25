// Short tones made on the spot. Nothing plays until the player spins, and the switch turns all of it off.
let ctx: AudioContext | null = null;
export const sound = { on: true };
function tone(hz: number, at: number, length: number, type: OscillatorType, volume: number) {
  const o = ctx!.createOscillator(), g = ctx!.createGain(), t = ctx!.currentTime + at;
  o.type = type; o.frequency.value = hz;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(volume, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + length);
  o.connect(g).connect(ctx!.destination); o.start(t); o.stop(t + length + 0.02);
}
export function play(what: "stop" | "win" | "big" | "moon") {
  if (!sound.on) return;
  try { ctx ??= new AudioContext(); void ctx.resume(); } catch { return; }
  if (what === "stop") tone(130, 0, 0.09, "triangle", 0.16);
  if (what === "win") [523, 659, 784].forEach((f, i) => tone(f, i * 0.07, 0.22, "sine", 0.1));
  if (what === "big") [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.09, 0.4, "sine", 0.12));
  if (what === "moon") [392, 494, 587, 740].forEach((f, i) => tone(f, i * 0.16, 0.8, "sine", 0.1));
}
