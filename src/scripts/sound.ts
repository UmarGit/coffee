/**
 * Tiny 8-bit sounds and the soundtrack, made on the spot with Web Audio (no files).
 * Off until she turns them on (browsers don't let a page start sound by itself).
 */
import { music, type Scene } from "./music";

let ctx: AudioContext | null = null;
let on = false;

function tone(freq: number, dur: number, opts: { type?: OscillatorType; gain?: number; at?: number; to?: number } = {}) {
  if (!on || !ctx) return;
  const t0 = ctx.currentTime + (opts.at ?? 0);
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = opts.type ?? "square";
  osc.frequency.setValueAtTime(freq, t0);
  if (opts.to) osc.frequency.exponentialRampToValueAtTime(opts.to, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(opts.gain ?? 0.05, t0 + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur: number, gain = 0.04) {
  if (!on || !ctx) return;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  const g = ctx.createGain();
  g.gain.value = gain;
  src.buffer = buf;
  src.connect(g).connect(ctx.destination);
  src.start();
}

let lastTick = 0;
export const sound = {
  get on() { return on; },
  toggle() {
    on = !on;
    if (on) {
      ctx ??= new AudioContext();
      void ctx.resume();
      tone(660, 0.08, { type: "triangle" }); tone(990, 0.1, { type: "triangle", at: 0.07 });
      music.start(ctx);
    } else music.stop();
    return on;
  },
  /** Which part of the story we're in, for the music. */
  scene(sc: Scene) { music.set(sc); },
  /** Pause everything while the tab is hidden. */
  pause(hidden: boolean) { if (on && ctx) void (hidden ? ctx.suspend() : ctx.resume()); },
  /** A word lights up. */
  tick() {
    const now = performance.now();
    if (now - lastTick < 55) return;
    lastTick = now;
    tone(1200 + Math.random() * 300, 0.03, { type: "triangle", gain: 0.025 });
  },
  boop(who: "frog" | "sparrow") {
    if (who === "frog") { tone(180, 0.09, { to: 120 }); tone(200, 0.12, { at: 0.11, to: 130 }); }
    else { tone(1800, 0.06, { type: "triangle", to: 2600 }); tone(2000, 0.07, { type: "triangle", at: 0.08, to: 2900 }); }
  },
  click() { noise(0.06, 0.06); tone(90, 0.05, { gain: 0.03 }); },
  count() { tone(500 + Math.random() * 400, 0.02, { type: "triangle", gain: 0.015 }); },
  yay() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.14, { type: "square", gain: 0.04, at: i * 0.09 })); },
  aww() { tone(392, 0.25, { type: "triangle", to: 330 }); tone(330, 0.35, { type: "triangle", at: 0.24, to: 262 }); },
  pick() { tone(880, 0.06, { type: "triangle" }); },
};
