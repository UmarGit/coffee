import {
  W, H, sparrow, frog, latte, windowFx, backdrop, skyAt, snowyAt, cellsToSvg, rectsToSvg,
  type Art, type FrogMood, type SparrowMood,
} from "../pixel/art";
import { STORY, NAMES, REPLIES, EGGS, SHARE, UI, type Choice, type Line, type Who } from "../content/story";
import { CONFIG } from "../config";
import { ticketBlob } from "./ticket-image";

const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector(s) as T;
const svgEl = (id: string) => document.getElementById(id) as unknown as SVGGElement;

const el = {
  card: $("#card"),
  stage: $("#stage"),
  scene: document.getElementById("scene") as unknown as SVGSVGElement,
  bg: svgEl("g-bg"),
  win: svgEl("g-window"),
  sparrow: svgEl("g-sparrow"),
  frog: svgEl("g-frog"),
  latte: svgEl("g-latte"),
  dialog: $("#dialog"),
  tag: $("#tag"),
  typed: $("#typed"),
  said: $("#said"),
  choices: $("#choices"),
  next: $<HTMLButtonElement>("#next"),
  hint: $("#hint"),
  ticket: $("#ticket"),
  ticketWhen: $("#ticket-when"),
  floats: $("#floats"),
  sign: $("#sign"),
  signName: $("#sign-name"),
  signSmall: $("#sign-small"),
  shutter: $<HTMLButtonElement>("#shutter"),
  loading: $("#loading"),
  tip: $("#tip"),
  credits: $("#credits"),
  roll: $("#roll"),
};

/* ---------------- her time of day ---------------- */
const now = new Date();
const sky = skyAt(now);
const snow = snowyAt(now);
el.bg.innerHTML = rectsToSvg(backdrop(sky, snow));

/* ---------------- what we remember (on her phone only) ---------------- */
type Memory = { answer: "yes" | "no"; when?: string };
const KEY = "cafe-frog";
const recall = (): Memory | null => { try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch { return null; } };
const remember = (m: Memory) => { try { localStorage.setItem(KEY, JSON.stringify(m)); } catch { /* private mode: fine */ } };

const st = {
  phase: "loading" as "loading" | "closed" | "open",
  node: "intro",
  i: 0,
  line: null as Line | null,
  text: "",
  typing: false,
  busy: false,
  when: "",
  caffeine: 0,
  art: null as Art | null,
  asleep: false,
  egg: { sp: null as SparrowMood | null, fr: null as FrogMood | null, until: 0 },
};

/** A node's lines, minus the night-only ones when it isn't night. */
const linesOf = (node: string) => STORY[node].filter((l) => !l.night || sky === "night");

/* ---------------- drawing: 8 frames a second ---------------- */
let t = 0;
function moodOf(who: Who, explicit: SparrowMood | FrogMood | undefined): string {
  if (explicit) return explicit;
  return st.line?.who === who && st.typing ? "talk" : "idle";
}
function draw() {
  const egg = t < st.egg.until;
  let sp = (egg && st.egg.sp) || (moodOf("sparrow", st.line?.sparrow) as SparrowMood);
  let fr = (egg && st.egg.fr) || (moodOf("frog", st.line?.frog) as FrogMood);
  if (!st.line) fr = "polish"; // before opening: frog pretends he wasn't waiting
  if (st.asleep) { sp = "sleep"; fr = "polish"; }
  el.sparrow.innerHTML = cellsToSvg(sparrow(sp, t, st.caffeine, RM));
  el.frog.innerHTML = cellsToSvg(frog(fr, t, RM));
  el.latte.innerHTML = cellsToSvg(latte(t, st.art, RM));
  el.win.innerHTML = cellsToSvg(windowFx(t, sky, snow, RM));
}

/* ---------------- waiting: after a while, sparrow nods off ---------------- */
const NAP_AFTER = 20000;
let lastInput = performance.now();
let justWoke = false;
function wake() {
  st.asleep = false;
  st.egg = { sp: "startle", fr: null, until: t + 6 };
  justWoke = true;
  setTimeout(() => (justWoke = false), 400);
  draw();
}

setInterval(() => {
  if (document.hidden) return;
  t++;
  const idle = st.phase === "open" && !st.typing && !st.busy && el.credits.hidden;
  if (idle && !st.asleep && performance.now() - lastInput > NAP_AFTER) st.asleep = true;
  if (!RM || t < st.egg.until + 2 || st.asleep) draw();
}, 125);

/* ---------------- fitting the scene: whole-pixel scaling keeps it crisp ---------------- */
function fit() {
  const r = el.stage.getBoundingClientRect();
  const room = r.height - $("#apron").offsetHeight; // the counter front below the scene is reserved for the choice window
  const raw = Math.min(r.width / W, room / H);
  const s = raw >= 2 ? Math.floor(raw) : raw;
  el.scene.style.width = `${W * s}px`;
  el.scene.style.height = `${H * s}px`;
  el.stage.style.setProperty("--px", `${s}px`);
  // the café sign only hangs when there's wall to spare above the scene
  el.stage.classList.toggle("has-room", room - H * s >= 84);
}
new ResizeObserver(fit).observe(el.stage);

/* ---------------- the dialogue ---------------- */
let timer = 0;
let afterTyping: () => void = () => {};

function type(text: string, done: () => void) {
  clearTimeout(timer);
  st.text = text;
  el.said.textContent = text; // screen readers get the whole line at once
  afterTyping = done;
  if (RM) { el.typed.textContent = text; st.typing = false; done(); return; }
  st.typing = true;
  let n = 0;
  const step = () => {
    n++;
    el.typed.textContent = text.slice(0, n);
    if (n >= text.length) { st.typing = false; done(); return; }
    const ch = text[n - 1];
    timer = window.setTimeout(step, ".!?…".includes(ch) ? 260 : ch === "," || ch === ":" ? 140 : 30);
  };
  step();
}
function finishTyping() {
  clearTimeout(timer);
  el.typed.textContent = st.text;
  st.typing = false;
  afterTyping();
}

function show(line: Line) {
  st.line = line;
  if (line.art !== undefined) st.art = line.art;
  if (line.sip) st.caffeine = Math.min(5, st.caffeine + 1);
  if (line.flip) flipSign(true);
  el.dialog.dataset.who = line.who;
  el.tag.textContent = NAMES[line.who];
  el.choices.hidden = true;
  el.choices.replaceChildren();
  el.next.hidden = true;
  draw();
  type(line.text.replace("{when}", st.when), () => {
    draw();
    if (line.ticket) showTicket();
    if (line.choices) renderChoices(line.choices);
    else el.next.hidden = false;
  });
}

let shownAt = 0;
function renderChoices(choices: Choice[]) {
  el.choices.replaceChildren(
    ...choices.map((c) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "choice";
      b.textContent = c.label;
      b.addEventListener("click", (e) => {
        e.stopPropagation();
        // a tap meant to skip the typing shouldn't land on an answer
        if (performance.now() - shownAt < 450) return;
        choose(c);
      });
      return b;
    }),
  );
  el.choices.hidden = false;
  shownAt = performance.now();
  // no auto-focus: a Space meant to skip the typing must never pick an answer (arrow keys or Tab reach them)
}

function go(node: string, from = 0) {
  st.node = node;
  st.i = from;
  if (node === "ticket") remember({ answer: "yes", when: st.when });
  if (node === "no") remember({ answer: "no" });
  show(linesOf(node)[from]);
}

function advance() {
  if (st.busy || !st.line || st.phase !== "open") return;
  el.hint.classList.add("is-gone");
  if (st.typing) { finishTyping(); return; }
  if (st.line.choices) return; // she has to pick one
  const list = linesOf(st.node);
  if (st.i + 1 < list.length) { st.i++; show(list[st.i]); }
}

async function choose(c: Choice) {
  if (st.busy) return;
  if ("go" in c) {
    if (c.when) st.when = c.when;
    go(c.go);
    return;
  }
  if (c.action === "restart") { restart(); return; }
  if (c.action === "credits") { openCredits(); return; }
  const keep = st.line!; // after an action, stay on this line with the same choices
  const reply = (r: { who: Who; text: string }, mood?: Partial<Line>) =>
    show({ ...keep, ...mood, who: r.who, text: r.text, sip: undefined, ticket: undefined, flip: undefined });
  st.busy = true;
  try {
    if (c.action === "send") {
      const res = await sendTicket();
      reply(res === "shared" ? REPLIES.sent : res === "saved" ? REPLIES.saved : REPLIES.cancelled, res === "shared" ? { frog: "happy", sparrow: "happy" } : {});
    } else if (c.action === "save") {
      download(await ticketBlob(st.when, sky, snow));
      reply(REPLIES.saved);
    } else if (c.action === "tellNo") {
      const res = await shareText(SHARE.no);
      reply(res === "shared" ? REPLIES.told : res === "copied" ? REPLIES.copied : REPLIES.cancelled);
    }
  } finally {
    st.busy = false;
  }
}

/* ---------------- the sign: frog flips it to "Reserved" ---------------- */
function flipSign(reserved: boolean) {
  const swap = () => {
    el.signName.textContent = reserved ? UI.reserved : UI.sign;
    el.signSmall.textContent = reserved ? UI.reservedSmall : UI.signSmall;
    el.sign.classList.toggle("is-reserved", reserved);
  };
  el.stage.classList.toggle("force-sign", reserved); // hang it even on small screens, for the moment
  if (RM) { swap(); return; }
  el.sign.classList.remove("is-flipping"); void el.sign.offsetWidth;
  el.sign.classList.add("is-flipping");
  setTimeout(swap, 300);
}

/* ---------------- the ticket ---------------- */
function showTicket() {
  el.ticketWhen.textContent = st.when;
  el.ticket.hidden = false;
  requestAnimationFrame(() => el.ticket.classList.add("is-in"));
}
function hideTicket() {
  el.ticket.classList.remove("is-in");
  el.ticket.hidden = true;
}

type Result = "shared" | "saved" | "copied" | "cancelled";

function download(blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = CONFIG.fileName;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

async function sendTicket(): Promise<Result> {
  const blob = await ticketBlob(st.when, sky, snow);
  const file = new File([blob], CONFIG.fileName, { type: "image/png" });
  const text = SHARE.yes(st.when);
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], text }); return "shared"; }
    catch (e) { if ((e as Error).name === "AbortError") return "cancelled"; }
  }
  download(blob);
  try { await navigator.clipboard.writeText(text); } catch { /* fine */ }
  return "saved";
}

async function shareText(text: string): Promise<Result> {
  if (navigator.share) {
    try { await navigator.share({ text }); return "shared"; }
    catch (e) { if ((e as Error).name === "AbortError") return "cancelled"; }
  }
  try { await navigator.clipboard.writeText(text); return "copied"; } catch { return "cancelled"; }
}

function restart() {
  hideTicket();
  closeCredits(false);
  flipSign(false);
  st.caffeine = 0;
  st.art = null;
  st.when = "";
  st.asleep = false;
  go("intro", 1); // the café is already open: skip frog's "we're open"
}

/* ---------------- end credits ---------------- */
let rollAnim: Animation | null = null;
function openCredits() {
  el.credits.hidden = false;
  el.credits.classList.remove("is-done");
  const h = el.credits.clientHeight, r = el.roll.scrollHeight;
  const end = r < h ? (h - r) / 2 : h - r - 24; // finish with "The end" in view
  const done = () => { el.credits.classList.add("is-done"); $("#c-again").focus({ preventScroll: true }); };
  if (RM) { el.roll.style.transform = `translateY(${end}px)`; done(); return; }
  rollAnim = el.roll.animate(
    [{ transform: `translateY(${h}px)` }, { transform: `translateY(${end}px)` }],
    { duration: Math.max(9000, (h + r) * 9), easing: "linear", fill: "forwards" },
  );
  rollAnim.onfinish = done;
}
function closeCredits(focus = true) {
  if (el.credits.hidden) return;
  rollAnim?.cancel();
  rollAnim = null;
  el.credits.hidden = true;
  if (focus) el.next.hidden ? (el.choices.querySelector("button") as HTMLElement | null)?.focus() : el.next.focus();
}
el.credits.addEventListener("click", (e) => {
  e.stopPropagation();
  if (!el.credits.classList.contains("is-done")) rollAnim?.finish(); // tap skips to the end
});
$("#c-again").addEventListener("click", (e) => { e.stopPropagation(); restart(); });
$("#c-close").addEventListener("click", (e) => { e.stopPropagation(); closeCredits(); });

/* ---------------- loading, then the shutter ---------------- */
async function boot() {
  const tips = JSON.parse(el.tip.dataset.tips || "[]") as string[];
  if (tips.length) el.tip.textContent = tips[Math.floor(Math.random() * tips.length)];
  const minimum = new Promise((r) => setTimeout(r, RM ? 300 : 1400));
  await Promise.all([minimum, document.fonts?.ready]);
  el.card.classList.remove("is-loading");
  el.loading.classList.add("is-gone");
  setTimeout(() => el.loading.remove(), 400);
  st.phase = "closed";
  draw();
}

function openShutter() {
  if (st.phase !== "closed") return;
  st.phase = "open";
  lastInput = performance.now();
  floatText(UI.ding, 32, 6);
  const opened = () => {
    el.shutter.hidden = true;
    el.card.classList.remove("is-closed");
    el.hint.textContent = UI.hint;
    const mem = recall();
    if (mem?.answer === "yes") { st.when = mem.when || ""; go("back_yes"); }
    else if (mem?.answer === "no") go("back_no");
    else go("intro");
    el.next.focus({ preventScroll: true });
  };
  if (RM) { opened(); return; }
  el.shutter.classList.add("is-up");
  setTimeout(opened, 1050);
}
el.shutter.addEventListener("click", (e) => { e.stopPropagation(); openShutter(); });

/* ---------------- small surprises ---------------- */
let frogTaps: number[] = [];
function floatText(text: string, px: number, py: number) {
  const s = document.createElement("span");
  s.className = "float";
  s.textContent = text;
  const r = el.scene.getBoundingClientRect(), sr = el.stage.getBoundingClientRect();
  s.style.top = `${r.top - sr.top + (py / H) * r.height}px`;
  el.floats.append(s);
  // centred on the character, but never past the edge of the screen
  const half = s.offsetWidth / 2, x = r.left - sr.left + (px / W) * r.width;
  s.style.left = `${Math.min(sr.width - half - 8, Math.max(half + 8, x))}px`;
  setTimeout(() => s.remove(), 1800);
}
/** Returns true when the tap landed on a character (and so shouldn't advance the dialogue). */
function poke(e: MouseEvent): boolean {
  const r = el.scene.getBoundingClientRect();
  const x = ((e.clientX - r.left) / r.width) * W, y = ((e.clientY - r.top) / r.height) * H;
  if (x >= 5 && x <= 23 && y >= 23 && y <= 41) {
    st.egg = { sp: "sip", fr: null, until: t + 10 };
    floatText(EGGS.slurp, 14, 22);
    draw();
    return true;
  }
  if (x >= 42 && x <= 60 && y >= 26 && y <= 41) {
    const n = performance.now();
    frogTaps = frogTaps.filter((x) => n - x < 2500).concat(n);
    if (frogTaps.length >= 3) {
      frogTaps = [];
      st.egg = { sp: null, fr: "fumble", until: t + 8 };
      floatText(EGGS.frogTaps, 51, 24);
    } else {
      st.egg = { sp: null, fr: "talk", until: t + 3 };
    }
    draw();
    return true;
  }
  return false;
}

/* ---------------- input ---------------- */
// any touch or key counts as "she's here"; it also wakes a sleeping sparrow (and that tap does nothing else)
document.addEventListener("pointerdown", () => {
  lastInput = performance.now();
  if (st.asleep) wake();
}, true);

el.card.addEventListener("click", (e) => {
  if (justWoke) { justWoke = false; return; }
  const target = e.target as HTMLElement;
  if (st.phase === "closed") { openShutter(); return; }
  if (target.closest("button, a, .ticket")) return;
  if (target.closest("#stage") && poke(e)) return;
  advance();
});
el.next.addEventListener("click", (e) => { e.stopPropagation(); if (!justWoke) advance(); });

document.addEventListener("keydown", (e) => {
  lastInput = performance.now();
  if (st.asleep) { e.preventDefault(); wake(); return; }
  if (e.key === "Escape" && !el.credits.hidden) { closeCredits(); return; }
  const onButton = (e.target as HTMLElement).closest("button");
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    const list = [...el.choices.querySelectorAll<HTMLButtonElement>(".choice")];
    const i = list.indexOf(document.activeElement as HTMLButtonElement);
    if (!list.length || el.choices.hidden) return;
    e.preventDefault();
    const n = e.key === "ArrowDown" ? (i + 1) % list.length : (i - 1 + list.length) % list.length;
    list[n].focus();
    return;
  }
  if ((e.key === " " || e.key === "Enter" || e.key === "ArrowRight") && !onButton) {
    e.preventDefault();
    if (st.phase === "closed") openShutter();
    else advance();
  }
});

/* ---------------- go ---------------- */
fit();
draw();
boot();
