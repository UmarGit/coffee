/**
 * All pixel art lives here, as text grids. One grid character = one pixel; "." is empty.
 * The scene is 64 × 44 pixels (the counter keeps going below it). Everything is drawn from these functions, on the server
 * (first paint), in the browser (animation at 8 fps) and on the canvas (the ticket image).
 */

export const W = 64;
export const H = 44;
export const COUNTER_Y = 40; // top of the counter: sparrow stands on it, frog stands behind it

export const PAL = {
  O: "#2b1d16", // outline
  E: "#1c1410", // eye
  K: "#fbf5ea", // white
  k: "#ddd2c0", // white shadow
  B: "#9b5b33", // sparrow brown
  b: "#c78550", // sparrow light brown
  W: "#f0ddbb", // sparrow cream
  w: "#d9c19a", // cream shadow
  Y: "#e59a3a", // beak
  L: "#d77c45", // legs
  G: "#7da25a", // frog green
  g: "#5f8443", // frog shadow
  P: "#ec9a6a", // cheeks (peach)
  M: "#e2a93a", // apron
  m: "#b9852a", // apron shadow
  S: "#8db09b", // sage cup
  C: "#5a3725", // coffee
  c: "#8a5a3c", // crema
  F: "#f2c14e", // sparkle
} as const;
export type Paint = keyof typeof PAL;
export type Cell = [x: number, y: number, color: string];

/* ---------------- grids ---------------- */

const SPARROW = [
  "................",
  ".....OOOOOO.....",
  "...OOBBBBBBOO...",
  "..OBBBBBBBBBBO..",
  ".OBBBBBBBBBBBBO.",
  ".OBBOOWBBWOOBBO.",
  "OBBWKEWYYWKEWBBO",
  "OBbWWWWYYWWWWbBO",
  "ObbWWWWWWWWWWbbO",
  "ObbWWWWWWWWWWbbO",
  "ObbWWWWWWWWWWbbO",
  ".ObbWWWWWWWWbbO.",
  ".OBbwWWWWWWwbBO.",
  "..OOwwWWWWwwOO..",
  "....OOOOOOOO....",
  ".....LL..LL.....",
];

const CUP = ["OOOO.", "OCCO.", "OSSOO", "OSSO.", ".OO.."]; // sparrow's little sage cup

const FROG = [
  "..OOOO....OOOO..",
  ".OGGGGO..OGGGGO.",
  ".OGGEGOOOOGEGGO.",
  "OGGGGGGGGGGGGGGO",
  "OGGGGGGGGGGGGGGO",
  "OGPPGGGGGGGGPPGO",
  "OGGGGGGOOGGGGGGO",
  ".OGGGGGGGGGGGGO.",
  "..OOGGGGGGGGOO..",
  ".OGGOMMMMMMOGGO.",
  "OGGOMMMMMMMMOGGO",
  "OGGOMMMMMMMMOGGO",
  "OGGOMMMmmMMMOGGO",
  "OGGOMMMMMMMMOGGO",
  "OGGOMMMMMMMMOGGO",
];

const JUG_TILT = ["..OOOO..", ".OKKKKOO", "OKKKKkO.O", "OKKkkOOO.", ".OOOOO..."];
const LATTE = [".OOOOO.", "OKKKKKOO", "OKKKKKO.O", "OKKKKKOO", ".OKKKO.", "OOOOOOOO"];

/** Latte art, seen from above (cream on coffee), shown in a bubble. */
const ART: Record<string, string[]> = {
  puddle: [
    ".......",
    "...KK..",
    "..KKKK.",
    ".KKKKK.",
    "..KKK..",
    "...K...",
    ".......",
  ],
  leaf: [
    "...K...",
    "..KKK..",
    ".KK.KK.",
    "..KKK..",
    ".KK.KK.",
    "..KKK..",
    "...K...",
  ],
  frog: [
    ".KK.KK.",
    "KEKKKEK",
    "KKKKKKK",
    "KKKKKKK",
    "KEKKKEK",
    ".KEEEK.",
    "..KKK..",
  ],
};
export type Art = keyof typeof ART;

/* ---------------- helpers ---------------- */

function grid(rows: string[], x0: number, y0: number, out: Cell[], flip = false) {
  rows.forEach((row, y) => {
    const n = row.length;
    for (let i = 0; i < n; i++) {
      const ch = row[flip ? n - 1 - i : i] as Paint | ".";
      if (ch !== "." && ch !== " ") out.push([x0 + i, y0 + y, PAL[ch]]);
    }
  });
}
const put = (rows: string[], x: number, y: number, ch: string) => {
  const r = rows[y];
  if (r && x >= 0 && x < r.length) rows[y] = r.slice(0, x) + ch + r.slice(x + 1);
};

/* ---------------- characters ---------------- */

export type SparrowMood = "idle" | "talk" | "sip" | "happy" | "shrug" | "sleep" | "startle";
export type FrogMood = "idle" | "talk" | "pour" | "happy" | "fumble" | "proud" | "polish";

const Z = ["OOO", "..O", ".O.", "OOO"];
const CLOTH_CUP = ["OOOO", "OKKO", "OKKO", ".OO."];

/** frame counter t ticks at 8 fps */
const blinking = (t: number, every: number, offset = 0) => (t + offset) % every >= every - 2;

export function sparrow(mood: SparrowMood, t: number, caffeine = 0, still = false): Cell[] {
  const rows = [...SPARROW];
  const f = still ? 0 : t;
  const closed = mood === "sip" || mood === "happy" || mood === "sleep" || (!still && mood !== "startle" && blinking(f, 30));
  if (closed) {
    // content: eyes become little arcs
    for (const x of [4, 5, 10, 11]) put(rows, x, 6, "W");
    for (const x of [4, 5, 10, 11]) put(rows, x, 5, "B");
    put(rows, 4, 6, "O"); put(rows, 5, 6, "O"); put(rows, 10, 6, "O"); put(rows, 11, 6, "O");
  }
  if (mood === "talk" && Math.floor(f / 2) % 2 === 0) { put(rows, 7, 8, "Y"); put(rows, 8, 8, "Y"); } // beak opens
  if (mood === "startle") for (const x of [4, 5, 10, 11]) put(rows, x, 5, "W"); // lids fly open

  let dx = 0, dy = 0;
  if (!still) {
    if (mood === "talk") dy = Math.floor(f / 2) % 2 ? -1 : 0;
    if (mood === "happy") dy = [0, -1, -2, -1, 0, 0][f % 6] ?? 0;
    if (mood === "idle" && f % 48 >= 44) dy = -1;
    if (mood === "startle") dy = -2;
    if (mood === "sleep") dy = f % 32 < 16 ? 0 : 1; // slow, heavy breathing
    // caffeine: a little vibration that gets busier with every coffee (asleep, it stops)
    if (caffeine > 0 && mood !== "sleep") {
      const busy = [0, 9, 5, 3, 2, 1][Math.min(caffeine, 5)];
      if (f % busy === 0) dx += f % (busy * 2) === 0 ? 1 : -1;
    }
  }
  const x0 = 6 + dx, y0 = COUNTER_Y - 16 + dy;
  const out: Cell[] = [];
  grid(rows, x0, y0, out);
  // the cup: held at the side, raised to the beak to sip
  const sip = mood === "sip";
  grid(CUP, x0 + (sip ? 6 : 0), y0 + (sip ? 6 : 8), out);
  if (mood === "shrug" && !still && f % 16 < 8) { out.push([x0 - 2, y0 + 2, PAL.O], [x0 + 17, y0 + 2, PAL.O]); }
  if (mood === "sleep") {
    const k = still ? 6 : f % 24;
    grid(Z, x0 + 20 + Math.floor(k / 8), y0 - 1 - Math.floor(k / 4), out); // clear of the window frame
  }
  if (mood === "startle") out.push([x0 + 8, y0 - 6, PAL.O], [x0 + 8, y0 - 5, PAL.O], [x0 + 8, y0 - 3, PAL.O]); // !
  if (mood === "happy" && !still && f % 8 < 5) sparkle(x0 - 3, y0 - 1, out), sparkle(x0 + 16, y0 + 1, out);
  return out;
}

export function frog(mood: FrogMood, t: number, still = false): Cell[] {
  const rows = [...FROG];
  const f = still ? 0 : t;
  const closed = mood === "proud" || (!still && blinking(f, 36, 11));
  if (closed) { put(rows, 4, 2, "O"); put(rows, 11, 2, "O"); put(rows, 4, 1, "G"); put(rows, 11, 1, "G"); }
  if (mood === "talk" && Math.floor(f / 2) % 2 === 0) { put(rows, 7, 7, "O"); put(rows, 8, 7, "O"); }
  if (mood === "happy" || mood === "proud") { put(rows, 6, 6, "O"); put(rows, 9, 6, "O"); put(rows, 7, 6, "G"); put(rows, 8, 6, "G"); put(rows, 7, 7, "O"); put(rows, 8, 7, "O"); }
  if (mood === "fumble") { put(rows, 4, 2, "K"); put(rows, 11, 2, "K"); put(rows, 4, 1, "E"); put(rows, 11, 1, "E"); put(rows, 7, 6, "O"); put(rows, 8, 6, "O"); put(rows, 7, 7, "O"); put(rows, 8, 7, "O"); }

  let dy = 0;
  if (!still) {
    if (mood === "talk") dy = Math.floor(f / 2) % 2 ? -1 : 0;
    if (mood === "happy") dy = [0, -1, -2, -1, 0, 0][f % 6] ?? 0;
    if (mood === "idle" && (f + 20) % 56 >= 52) dy = -1;
  }
  const x0 = 43, y0 = COUNTER_Y - 13 + dy;
  const out: Cell[] = [];
  grid(rows, x0, y0, out);
  if (mood === "pour") {
    // jug tilted over the cup, a thin stream of milk
    grid(JUG_TILT, x0 - 13, y0 - 2, out);
    const drip = f % 3;
    for (let y = y0 + 1; y < COUNTER_Y - 5; y++) if ((y + drip) % 3 !== 0) out.push([x0 - 13, y, PAL.K]);
  } else if (mood === "polish") {
    // polishing a cup that is already, very clearly, clean
    grid(CLOTH_CUP, x0 + 6, y0 + 9, out);
    const rub = still ? 0 : Math.floor(f / 2) % 2;
    out.push([x0 + 5 + rub * 3, y0 + 10, PAL.S], [x0 + 6 + rub * 3, y0 + 10, PAL.S], [x0 + 5 + rub * 3, y0 + 11, PAL.S]);
  } else if (mood === "fumble") {
    // the jug, mid-air, very much not where it should be
    grid(JUG_TILT, x0 - 11, y0 - 7 - (f % 2), out);
    out.push([x0 - 11, y0 - 9, PAL.K], [x0 - 6, y0 - 11, PAL.K], [x0 - 12, y0 - 5, PAL.K]);
  }
  if (mood === "happy" && !still && f % 8 < 5) sparkle(x0 - 3, y0 - 2, out), sparkle(x0 + 16, y0 - 1, out);
  return out;
}

function sparkle(x: number, y: number, out: Cell[]) {
  out.push([x, y - 1, PAL.F], [x - 1, y, PAL.F], [x, y, PAL.F], [x + 1, y, PAL.F], [x, y + 1, PAL.F]);
}

/** The latte on the counter, its steam, and (optionally) a bubble showing the art. */
export function latte(t: number, art: Art | null, still = false): Cell[] {
  const out: Cell[] = [];
  const x0 = 27, y0 = COUNTER_Y - 6;
  grid(LATTE, x0, y0, out);
  if (!still) {
    // steam: three wisps drifting up, one pixel at a time
    for (let i = 0; i < 3; i++) {
      const p = (t + i * 5) % 15;
      const y = y0 - 2 - Math.floor(p / 2);
      const x = x0 + 2 + i + (Math.floor(p / 3) % 2);
      if (p < 12) out.push([x, y, "rgba(251,245,234,0.75)"]);
    }
  }
  if (art) {
    // bubble: a round cup seen from above, art in the middle
    const bx = 24, by = 5;
    const R = [
      "...OOOOOOO...",
      "..OKKKKKKKO..",
      ".OKccccccckO.",
      "OKcCCCCCCCckO",
      "OKcCCCCCCCckO",
      "OKcCCCCCCCckO",
      "OKcCCCCCCCckO",
      "OKcCCCCCCCckO",
      "OKcCCCCCCCckO",
      "OKcCCCCCCCckO",
      ".OKccccccckO.",
      "..OKkkkkkkO..",
      "...OOOOOOO...",
    ];
    grid(R, bx, by, out);
    grid(ART[art], bx + 3, by + 3, out);
    // tail pointing at the cup
    for (let i = 0; i < 4; i++) out.push([bx + 7 - (i >> 1), by + 13 + i, PAL.O]);
  }
  return out;
}

/* ---------------- time of day ---------------- */

export type Sky = "morning" | "day" | "evening" | "night";
/** Her local time decides the sky. */
export function skyAt(d = new Date()): Sky {
  const h = d.getHours();
  if (h >= 5 && h < 10) return "morning";
  if (h >= 10 && h < 17) return "day";
  if (h >= 17 && h < 20) return "evening";
  return "night";
}
/** December to February: snow outside. */
export const snowyAt = (d = new Date()) => [11, 0, 1].includes(d.getMonth());

const SKIES: Record<Sky, [string, string]> = {
  morning: ["#bcd8e4", "#f3e3c4"],
  day: ["#a8c8d6", "#c3dbe4"],
  evening: ["#e98f55", "#f4c07e"],
  night: ["#2c3a5a", "#3b4b6e"],
};

/** Things that move in the window: stars at night, falling snow in winter. */
export function windowFx(t: number, sky: Sky, snow: boolean, still = false): Cell[] {
  const out: Cell[] = [];
  const glass = (x: number, y: number) => x >= 3 && x <= 20 && y >= 5 && y <= 19 && x !== 11 && x !== 12 && y !== 12;
  if (sky === "night") {
    [[5, 7], [9, 9], [15, 6], [19, 9], [7, 15], [17, 14]].forEach(([x, y], i) => {
      if (still || (t + i * 3) % 11 < 9) out.push([x, y, "#f3ecd2"]);
    });
  }
  if (snow) {
    for (let i = 0; i < 8; i++) {
      const fall = still ? i * 5 : Math.floor(t / 2) + i * 5;
      const y = 5 + (fall % 15);
      const x = 3 + ((i * 7 + Math.floor(fall / 15) * 3 + (Math.floor((t + i) / 6) % 2)) % 18);
      if (glass(x, y)) out.push([x, y, "#fbf5ea"]);
    }
  }
  return out;
}

/* ---------------- the café (static) ---------------- */

type Rect = [x: number, y: number, w: number, h: number, color: string];
export const SCENE_COLORS = { wall: "#ecdcc0", wallDark: "#e0cba8", counter: "#8a5a3a" };

export function backdrop(sky: Sky = "day", snow = false): Rect[] {
  const r: Rect[] = [];
  const [skyTop, skyLow] = SKIES[sky];
  const R = (x: number, y: number, w: number, h: number, c: string) => r.push([x, y, w, h, c]);
  // wall (wider than the scene so wide screens never see an edge)
  R(-200, -60, 464, 140, SCENE_COLORS.wall);
  for (let x = -200; x < 264; x += 5) R(x, -60, 1, 100, "#e6d4b4"); // faint wallpaper stripes
  // window
  R(2, 4, 20, 18, "#7a5236");
  R(3, 5, 18, 16, skyTop);
  R(3, 15, 18, 6, skyLow);
  if (sky === "day" || sky === "morning") { R(5, 7, 5, 1, "#fbf5ea"); R(4, 8, 8, 1, "#fbf5ea"); } // a cloud
  if (sky === "morning") { R(16, 7, 3, 3, "#f2c14e"); R(17, 6, 1, 5, "#f2c14e"); R(15, 8, 5, 1, "#f2c14e"); } // sun
  if (sky === "evening") { R(14, 17, 5, 3, "#f6d98b"); R(15, 16, 3, 1, "#f6d98b"); } // sun going down
  if (sky === "night") { R(16, 6, 3, 3, "#f3ecd2"); R(17, 6, 2, 1, skyTop); } // moon
  if (snow) R(3, 20, 18, 1, "#fbf5ea"); // snow piled against the glass
  R(11, 5, 2, 16, "#7a5236"); R(3, 12, 18, 1, "#7a5236");
  R(1, 22, 22, 2, "#6a452c"); // sill
  R(3, 19, 3, 3, "#b46a3c"); R(4, 16, 1, 3, "#7da25a"); R(3, 17, 1, 2, "#5f8443"); R(5, 17, 1, 2, "#5f8443"); // plant
  // lamp
  R(46, -60, 1, 66, "#2b1d16");
  R(43, 6, 7, 3, "#3e5b4f"); R(42, 9, 9, 1, "#2b1d16"); R(44, 10, 5, 1, "#f6d98b");
  if (sky === "night" || sky === "evening") {
    // the lamp's warm pool of light
    for (let i = 0; i < 6; i++) R(44 - i * 2, 11 + i * 5, 5 + i * 4, 5, "rgba(246,217,139,0.13)");
  }
  // shelf with jars
  R(52, 20, 13, 1, "#6a452c");
  R(53, 15, 3, 5, "#c78550"); R(53, 14, 3, 1, "#2b1d16");
  R(57, 16, 3, 4, "#8db09b"); R(57, 15, 3, 1, "#2b1d16");
  R(61, 13, 3, 7, "#5a3725"); R(61, 12, 3, 1, "#2b1d16"); R(62, 15, 1, 2, "#f0ddbb");
  return r;
}

/** Counter: drawn over the frog's legs, under the sparrow. */
export function counter(): Rect[] {
  return [
    [-200, COUNTER_Y, 464, 2, "#a87048"],
    [-200, COUNTER_Y + 2, 464, 1, "#6e452d"],
    [-200, COUNTER_Y + 3, 464, 80, "#7a4e33"],
    ...Array.from({ length: 48 }, (_, i): Rect => [-200 + i * 10, COUNTER_Y + 3, 1, 80, "#653f28"]),
    [-200, COUNTER_Y + 9, 464, 1, "#6e452d"],
  ];
}

/* ---------------- output ---------------- */

/** Cells → one SVG path per colour (crisp, cheap to redraw). */
export function cellsToSvg(cells: Cell[]): string {
  // the last pixel drawn at a spot wins (so later layers sit on top), then group by colour
  const top = new Map<number, Cell>();
  for (const cell of cells) top.set(cell[0] * 4096 + cell[1], cell);
  const by = new Map<string, string[]>();
  for (const [x, y, c] of top.values()) {
    const a = by.get(c) ?? [];
    a.push(`M${x} ${y}h1v1h-1z`);
    by.set(c, a);
  }
  return [...by].map(([c, d]) => `<path fill="${c}" d="${d.join("")}"/>`).join("");
}
export function rectsToSvg(rects: Rect[]): string {
  return rects.map(([x, y, w, h, c]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`).join("");
}
/** A little shop bell, for the shutter. */
export function bellCells(): Cell[] {
  const out: Cell[] = [];
  grid(["...O...", "..OMO..", ".OMMMO.", ".OMMMO.", ".OMMmO.", "OMMMMmO", "OOOOOOO", "...O..."], 0, 0, out);
  return out;
}
export function artCells(art: Art, x0 = 0, y0 = 0): Cell[] {
  const out: Cell[] = [];
  grid(ART[art], x0, y0, out);
  return out;
}
