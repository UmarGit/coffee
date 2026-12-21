/**
 * The soundtrack, composed in code and played with Web Audio (no files, all original).
 * Five moods that follow the story, crossfading as she scrolls:
 *   cafe  lo-fi café groove: electric piano, warm bass, brushed drums, vinyl crackle
 *   film  silent-movie ragtime on an old honky-tonk piano, like a gramophone, projector clatter
 *   ask   the question: rolled chords and a music box, no drums
 *   yay   the café groove, brighter, with bells
 *   aww   soft and slow, just the chords
 */
export type Scene = "cafe" | "film" | "ask" | "yay" | "aww";

const mtof = (m: number) => 440 * 2 ** ((m - 69) / 12);

let ctx: AudioContext;
let master: GainNode, reverb: ConvolverNode, verbSend: GainNode;
let noiseBuf: AudioBuffer;

/* ---------------- the room ---------------- */
function setup(c: AudioContext) {
  ctx = c;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -16; comp.ratio.value = 3; comp.attack.value = 0.01; comp.release.value = 0.25;
  master = ctx.createGain();
  master.gain.value = 0;
  master.connect(comp).connect(ctx.destination);

  // a warm small room
  const len = Math.floor(ctx.sampleRate * 2.4);
  const ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3.2;
  }
  reverb = ctx.createConvolver();
  reverb.buffer = ir;
  verbSend = ctx.createGain();
  verbSend.gain.value = 0.28;
  verbSend.connect(reverb).connect(master);

  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const n = noiseBuf.getChannelData(0);
  for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;
}

/** A bus per mood: its own tone colour, faded in and out. */
type Bus = { input: GainNode; out: GainNode };
function bus(lowpass: number, highpass = 30): Bus {
  const input = ctx.createGain();
  const hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = highpass;
  const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = lowpass; lp.Q.value = 0.4;
  const out = ctx.createGain(); out.gain.value = 0;
  input.connect(hp).connect(lp).connect(out);
  out.connect(master);
  out.connect(verbSend);
  return { input, out };
}

/* ---------------- instruments ---------------- */
const warm = () => (Math.random() - 0.5) * 8; // a few cents out, like a real instrument

function env(g: GainNode, t: number, peak: number, attack: number, decay: number) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
}
function panner(p: number, dest: AudioNode) {
  const s = ctx.createStereoPanner();
  s.pan.value = p;
  s.connect(dest);
  return s;
}

/** Electric piano: a sine tine with a little FM bark at the start. */
function epiano(dest: AudioNode, midi: number, t: number, dur: number, vel: number, pan = 0) {
  const f = mtof(midi);
  const car = ctx.createOscillator(), mod = ctx.createOscillator(), modG = ctx.createGain();
  car.frequency.value = f; car.detune.value = warm();
  mod.frequency.value = f; modG.gain.setValueAtTime(f * 1.6 * vel, t);
  modG.gain.exponentialRampToValueAtTime(f * 0.08, t + 0.35);
  mod.connect(modG).connect(car.frequency);
  const tine = ctx.createOscillator(), tg = ctx.createGain();
  tine.frequency.value = f * 7; env(tg, t, 0.025 * vel, 0.002, 0.12);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.2 * vel, t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.07 * vel, t + 0.5);
  g.gain.setValueAtTime(0.07 * vel, t + Math.max(0.5, dur));
  g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.5, dur) + 0.7);
  const out = panner(pan, dest);
  car.connect(g).connect(out);
  tine.connect(tg).connect(out);
  const end = t + Math.max(0.5, dur) + 0.8;
  [car, mod, tine].forEach((o) => { o.start(t); o.stop(end); });
}

/** Honky-tonk upright: two slightly out-of-tune strings and a quick bright attack. */
function upright(dest: AudioNode, midi: number, t: number, dur: number, vel: number, pan = 0) {
  const f = mtof(midi);
  const lp = ctx.createBiquadFilter(); lp.type = "lowpass";
  lp.frequency.setValueAtTime(5200, t); lp.frequency.exponentialRampToValueAtTime(1300, t + 0.4);
  const g = ctx.createGain();
  const decay = Math.min(1.6, 0.35 + dur * 1.2);
  env(g, t, 0.34 * vel, 0.003, decay);
  const out = panner(pan, dest);
  lp.connect(g).connect(out);
  const oscs = [[-9, "triangle", 1], [9, "triangle", 1], [4, "sine", 0.5]].map(([det, type, mul]) => {
    const o = ctx.createOscillator();
    o.type = type as OscillatorType; o.frequency.value = f * (mul === 0.5 ? 2 : 1); o.detune.value = (det as number) + warm();
    const og = ctx.createGain(); og.gain.value = mul === 0.5 ? 0.35 : 0.5;
    o.connect(og).connect(lp);
    return o;
  });
  oscs.forEach((o) => { o.start(t); o.stop(t + decay + 0.1); });
}

function bass(dest: AudioNode, midi: number, t: number, dur: number, vel: number) {
  const f = mtof(midi);
  const o = ctx.createOscillator(), o2 = ctx.createOscillator();
  o.frequency.value = f; o2.type = "triangle"; o2.frequency.value = f * 2;
  const g2 = ctx.createGain(); g2.gain.value = 0.15;
  const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 520;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.36 * vel, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.18 * vel, t + 0.25);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.12);
  o.connect(lp); o2.connect(g2).connect(lp);
  lp.connect(g).connect(dest);
  [o, o2].forEach((x) => { x.start(t); x.stop(t + dur + 0.2); });
}

/** Music box / glockenspiel. */
function bell(dest: AudioNode, midi: number, t: number, vel: number, pan = 0) {
  const f = mtof(midi);
  const out = panner(pan, dest);
  [[1, 0.12, 1.6], [2.76, 0.035, 0.5], [5.4, 0.015, 0.2]].forEach(([mul, amp, dec]) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = f * mul;
    env(g, t, amp * vel, 0.002, dec);
    o.connect(g).connect(out);
    o.start(t); o.stop(t + dec + 0.05);
  });
}

function pad(dest: AudioNode, notes: number[], t: number, dur: number, vel: number) {
  const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 900;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.03 * vel, t + 1.2);
  g.gain.setValueAtTime(0.03 * vel, t + dur);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 1.6);
  lp.connect(g).connect(dest);
  notes.forEach((m) => [-7, 7].forEach((det) => {
    const o = ctx.createOscillator();
    o.type = "sawtooth"; o.frequency.value = mtof(m); o.detune.value = det;
    o.connect(lp); o.start(t); o.stop(t + dur + 1.7);
  }));
}

function noiseHit(dest: AudioNode, t: number, type: BiquadFilterType, freq: number, gain: number, decay: number, q = 0.7) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain();
  env(g, t, gain, 0.002, decay);
  src.connect(f).connect(g).connect(dest);
  src.start(t, Math.random() * 1.5); src.stop(t + decay + 0.05);
}
function kick(dest: AudioNode, t: number, vel: number) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.setValueAtTime(115, t); o.frequency.exponentialRampToValueAtTime(46, t + 0.12);
  env(g, t, 0.5 * vel, 0.003, 0.32);
  o.connect(g).connect(dest);
  o.start(t); o.stop(t + 0.4);
}
const brush = (d: AudioNode, t: number, v: number) => noiseHit(d, t, "bandpass", 2400, 0.12 * v, 0.2, 0.6);
const hat = (d: AudioNode, t: number, v: number) => noiseHit(d, t, "highpass", 7500, 0.05 * v, 0.045);

/** Loops of noise: vinyl crackle, and the projector's whirr fluttering at 24 frames a second. */
function crackle(dest: AudioNode) {
  const len = ctx.sampleRate * 3;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * 0.02 + (Math.random() < 0.0004 ? (Math.random() - 0.5) * 1.2 : 0);
  const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
  const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 4200;
  const g = ctx.createGain(); g.gain.value = 0.22;
  src.connect(lp).connect(g).connect(dest);
  src.start();
}
function whirr(dest: AudioNode) {
  const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
  const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 1100; bp.Q.value = 1.4;
  const flutter = ctx.createGain(); flutter.gain.value = 0.012;
  const lfo = ctx.createOscillator(); lfo.type = "square"; lfo.frequency.value = 24;
  const depth = ctx.createGain(); depth.gain.value = 0.009;
  lfo.connect(depth).connect(flutter.gain);
  src.connect(bp).connect(flutter).connect(dest);
  src.start(); lfo.start();
}

/* ---------------- the score ---------------- */
type Chord = { bass: number; notes: number[] };
const ch = (bass: number, ...notes: number[]): Chord => ({ bass, notes });

/** Café: F major, 78 bpm, swung. Two chords a bar where there are two. */
const CAFE: Chord[][] = [
  [ch(41, 57, 60, 64, 67)], // Fmaj9
  [ch(40, 55, 58, 62, 64), ch(45, 55, 58, 61, 64)], // Em7b5, A7
  [ch(38, 53, 57, 60, 64)], // Dm9
  [ch(43, 58, 62, 65, 69), ch(36, 58, 64, 69)], // Gm9, C13
];
// [bar, 16th, midi, length in 16ths]; eight bars, over the four chords twice
const CAFE_TUNE: [number, number, number, number][] = [
  [0, 4, 72, 2], [0, 6, 69, 2], [0, 8, 67, 2], [0, 10, 69, 6],
  [1, 4, 67, 2], [1, 6, 70, 2], [1, 8, 69, 2], [1, 10, 67, 2], [1, 12, 64, 4],
  [2, 0, 65, 3], [2, 3, 69, 3], [2, 6, 72, 4], [2, 10, 76, 6],
  [3, 0, 74, 4], [3, 4, 72, 2], [3, 6, 70, 2], [3, 8, 69, 4], [3, 12, 67, 4],
  [4, 2, 69, 2], [4, 4, 72, 2], [4, 6, 77, 4], [4, 10, 76, 2], [4, 12, 72, 4],
  [5, 0, 74, 2], [5, 2, 70, 2], [5, 4, 67, 4], [5, 8, 73, 2], [5, 10, 76, 2], [5, 12, 79, 4],
  [6, 0, 77, 6], [6, 6, 76, 2], [6, 8, 74, 2], [6, 10, 72, 2], [6, 12, 69, 4],
  [7, 0, 70, 4], [7, 4, 69, 2], [7, 6, 67, 2], [7, 8, 64, 4], [7, 12, 67, 2],
];

/** The film: C major ragtime, 104 bpm, in eighths. Stride left hand, syncopated right. */
const RAG: { lo: [number, number]; chord: number[] }[] = [
  { lo: [36, 43], chord: [60, 64, 67] }, // C
  { lo: [36, 43], chord: [60, 64, 67] }, // C
  { lo: [41, 36], chord: [60, 65, 69] }, // F
  { lo: [42, 45], chord: [60, 63, 66, 69] }, // F#dim7
  { lo: [43, 36], chord: [60, 64, 67] }, // C/G
  { lo: [45, 40], chord: [61, 64, 67] }, // A7
  { lo: [38, 45], chord: [60, 62, 66] }, // D7
  { lo: [43, 38], chord: [59, 62, 65, 67] }, // G7
];
const RAG_TUNE: [number, number, number, number][] = [
  [0, 0, 76, 1], [0, 1, 79, 1], [0, 3, 84, 2], [0, 5, 83, 1], [0, 6, 81, 1], [0, 7, 79, 1],
  [1, 0, 76, 2], [1, 2, 74, 1], [1, 3, 76, 1], [1, 4, 79, 3],
  [2, 0, 81, 1], [2, 1, 84, 1], [2, 2, 81, 1], [2, 3, 77, 2], [2, 5, 81, 1], [2, 6, 79, 2],
  [3, 0, 81, 1], [3, 1, 84, 1], [3, 2, 87, 2], [3, 4, 84, 1], [3, 5, 81, 1], [3, 6, 78, 2],
  [4, 0, 79, 3], [4, 3, 76, 1], [4, 4, 79, 1], [4, 5, 84, 3],
  [5, 0, 81, 1], [5, 1, 85, 1], [5, 2, 88, 2], [5, 4, 86, 1], [5, 5, 85, 1], [5, 6, 81, 2],
  [6, 0, 78, 1], [6, 1, 81, 1], [6, 2, 84, 2], [6, 4, 81, 1], [6, 5, 78, 1], [6, 6, 74, 2],
  [7, 0, 71, 1], [7, 1, 74, 1], [7, 2, 77, 1], [7, 3, 79, 2], [7, 5, 77, 1], [7, 6, 74, 1], [7, 7, 71, 1],
];

/** The question: F major, 66 bpm, rolled chords and a music box. */
const ASK: Chord[] = [ch(41, 53, 57, 60, 64), ch(45, 57, 60, 64, 67), ch(46, 58, 62, 65, 69), ch(48, 55, 60, 64, 69)];
const ASK_TUNE: [number, number, number][] = [[0, 0, 84], [0, 8, 81], [1, 0, 79], [1, 4, 76], [2, 0, 77], [2, 6, 79], [2, 8, 81], [3, 0, 79], [3, 10, 72]];

type Player = {
  bpm: number; steps: number; swing: number;
  bus: Bus; step: number; next: number;
  play: (step: number, bar: number, s: number, t: number, sd: number) => void;
};

function cafePlayer(bright: boolean, soft: boolean): Player {
  const b = bus(soft ? 1800 : bright ? 7000 : 3400);
  const drums = ctx.createGain(); drums.gain.value = bright ? 0.85 : 0.7; drums.connect(b.input);
  return {
    bpm: soft ? 64 : bright ? 86 : 78, steps: 16, swing: soft ? 0.2 : 0.42, bus: b, step: 0, next: 0,
    play(_n, bar, s, t, sd) {
      const chords = CAFE[bar % 4];
      const half = chords.length > 1 && s >= 8 ? 1 : 0;
      const c = chords[half];
      const chordAt = chords.length > 1 ? [0, 8] : soft ? [0] : [0, 6];
      if (chordAt.includes(s)) {
        const vel = s === 0 || s === 8 ? 0.85 : 0.55;
        const len = (chords.length > 1 ? 8 : s === 0 ? (soft ? 16 : 6) : 10) * sd;
        c.notes.forEach((m, i) => epiano(b.input, m, t + i * (soft ? 0.05 : 0.012), len, vel * (0.85 + Math.random() * 0.2), (i - 1.5) * 0.18));
      }
      // bass: root, a fifth, and a little walk into the next chord
      const nextRoot = (CAFE[(bar + 1) % 4][0]).bass;
      if (s === 0) bass(b.input, c.bass, t, (chords.length > 1 ? 6 : 9) * sd, 1);
      if (s === 8 && chords.length > 1) bass(b.input, c.bass, t, 5 * sd, 0.9);
      if (s === 10 && chords.length === 1 && !soft) bass(b.input, c.bass + 7, t, 3 * sd, 0.75);
      if (s === 14 && !soft) bass(b.input, nextRoot + (Math.random() < 0.5 ? -1 : 2), t, 2 * sd, 0.7);
      // drums come in after two bars
      if (!soft && bar >= 2) {
        if (s === 0 || s === 10 || (s === 7 && bar % 2)) kick(drums, t, s === 0 ? 1 : 0.7);
        if (s === 4 || s === 12) brush(drums, t, 1);
        if (s % 2 === 0) hat(drums, t, s % 4 === 0 ? 1 : 0.6);
        if (bright && s % 2) hat(drums, t, 0.35);
      }
      // the tune, from the third bar
      if (!soft && bar >= 2) for (const [nb, ns, m, len] of CAFE_TUNE) if (nb === bar % 8 && ns === s) {
        epiano(b.input, m + 12, t, len * sd, 0.7, 0.2);
        if (bright) bell(b.input, m + 24, t, 0.8, -0.25);
      }
    },
  };
}

function filmPlayer(): Player {
  const b = bus(3600, 220); // a gramophone: no deep bass, no shine
  whirr(b.input);
  return {
    bpm: 104, steps: 8, swing: 0.08, bus: b, step: 0, next: 0,
    play(_n, bar, s, t, sd) {
      const r = RAG[bar % 8];
      if (s === 0 || s === 4) upright(b.input, r.lo[s === 0 ? 0 : 1], t, sd * 1.6, 0.9, -0.2);
      if (s === 0 || s === 4) upright(b.input, r.lo[s === 0 ? 0 : 1] + 12, t, sd * 1.6, 0.5, -0.2);
      if (s === 2 || s === 6) r.chord.forEach((m) => upright(b.input, m, t, sd * 0.9, 0.55, -0.05));
      for (const [nb, ns, m, len] of RAG_TUNE) if (nb === bar % 8 && ns === s) {
        upright(b.input, m, t, len * sd, 0.9, 0.2);
        if (bar % 16 >= 8) upright(b.input, m - 12, t, len * sd, 0.4, 0.2); // second time round, in octaves
      }
      noiseHit(b.input, t, "bandpass", 3200, 0.03, 0.02, 2); // the projector's tick
    },
  };
}

function askPlayer(withTune: boolean): Player {
  const b = bus(withTune ? 4200 : 2000);
  return {
    bpm: withTune ? 66 : 58, steps: 16, swing: 0, bus: b, step: 0, next: 0,
    play(_n, bar, s, t, sd) {
      const c = ASK[bar % 4];
      if (s === 0) {
        c.notes.forEach((m, i) => epiano(b.input, m, t + i * 0.07, 14 * sd, 0.6, (i - 1.5) * 0.2));
        bass(b.input, c.bass, t, 14 * sd, 0.6);
        pad(b.input, c.notes, t, 15 * sd, 1);
      }
      if (withTune) for (const [nb, ns, m] of ASK_TUNE) if (nb === bar % 4 && ns === s) bell(b.input, m, t, 0.9, 0.15);
    },
  };
}

/* ---------------- the conductor ---------------- */
let players: Partial<Record<Scene, Player>> = {};
let current: Scene | null = null;
let want: Scene = "cafe";
let timer = 0;
let playing = false;
let started = false;

function make(sc: Scene): Player {
  if (sc === "film") return filmPlayer();
  if (sc === "ask") return askPlayer(true);
  if (sc === "aww") return askPlayer(false);
  return cafePlayer(sc === "yay", false);
}

function switchTo(sc: Scene) {
  const now = ctx.currentTime;
  if (current && players[current]) {
    const old = players[current]!;
    old.bus.out.gain.cancelScheduledValues(now);
    old.bus.out.gain.setValueAtTime(old.bus.out.gain.value, now);
    old.bus.out.gain.linearRampToValueAtTime(0, now + 1.4);
  }
  const p = players[sc] ?? (players[sc] = make(sc));
  p.step = 0; p.next = now + 0.08; // every mood starts from its top
  p.bus.out.gain.cancelScheduledValues(now);
  p.bus.out.gain.setValueAtTime(p.bus.out.gain.value, now);
  p.bus.out.gain.linearRampToValueAtTime(1, now + 1.2);
  current = sc;
}

function tick() {
  if (!playing) return;
  if (want !== current) switchTo(want);
  const p = players[current!]!;
  const sd = 60 / p.bpm / (p.steps / 4);
  while (p.next < ctx.currentTime + 0.15) {
    const s = p.step % p.steps, bar = Math.floor(p.step / p.steps);
    // swing: the off-beat eighth comes a touch late
    const swung = (p.steps === 16 ? s % 4 === 2 : s % 2 === 1) ? p.swing * sd : 0;
    p.play(p.step, bar, s, p.next + swung, sd);
    p.next += sd;
    p.step++;
  }
}

export const music = {
  /** Start (or resume) the soundtrack on this audio context. */
  start(c: AudioContext) {
    if (!started) { setup(c); crackle(master); started = true; }
    playing = true;
    const now = ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(master.gain.value, now);
    master.gain.linearRampToValueAtTime(0.55, now + 1.5);
    clearInterval(timer);
    timer = window.setInterval(tick, 40);
    tick();
  },
  stop() {
    if (!started) return;
    playing = false;
    clearInterval(timer);
    const now = ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(master.gain.value, now);
    master.gain.linearRampToValueAtTime(0, now + 0.6);
    current = null;
    // silence the old buses (the projector's whirr loops forever) and start fresh next time
    Object.values(players).forEach((p) => { p.bus.out.gain.cancelScheduledValues(now); p.bus.out.gain.setValueAtTime(0, now + 0.6); });
    players = {};
  },
  /** Which mood the story is in. */
  set(sc: Scene) { want = sc; },
};
