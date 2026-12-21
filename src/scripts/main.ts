/**
 * The scroll story. Scrolling is story time: t = chapter + progress through it.
 * The 3D café follows t (camera, frog, sparrow, machine); the speech bubbles follow the
 * characters around the screen; the question waits in the foam at the bottom of the cup.
 */
import { createWorld, type Mode, type Who } from "./voxel/world";
import { CHAPTERS, LINES, BOOPS, SHARE, GADGET, YES, NO } from "../content/story";
import { CONFIG } from "../config";
import { ticketBlob } from "./ticket-image";
import { sound } from "./sound";

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector(s) as T;
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const clamp = (t: number) => Math.min(1, Math.max(0, t));
const smooth = (a: number, b: number, t: number) => { const x = clamp((t - a) / (b - a)); return x * x * (3 - 2 * x); };

/* ---------------- loading ---------------- */
const loading = $("#loading");
const tips: string[] = JSON.parse(loading.dataset.tips || "[]");
$("#tip").textContent = tips[Math.floor(Math.random() * tips.length)] ?? "";
const started = performance.now();

/* ---------------- the question's state ---------------- */
type State = "ask" | "when" | "done" | "aww";
const card = $("#card");
const KEY = "cafe-frog";
let state: State = "ask";
let answeredAt = 0;
let when = "";
function remember(v: { answer: "yes" | "no"; when?: string } | null) {
  try { v ? localStorage.setItem(KEY, JSON.stringify(v)) : localStorage.removeItem(KEY); } catch { /* private mode: fine */ }
}
function recall(): { answer?: string; when?: string } {
  try { return JSON.parse(localStorage.getItem(KEY) || "{}"); } catch { return {}; }
}

/* ---------------- speech bubbles ---------------- */
const bubbles: Record<Who, HTMLElement> = { frog: $("#b-frog"), sparrow: $("#b-sparrow"), machine: $("#b-machine") };
const said: Record<Who, string> = { frog: "", sparrow: "", machine: "" };
let t = 0;
let foamLevel = 0;
function linesNow(): Record<Who, string> {
  const out: Record<Who, string> = { frog: "", sparrow: "", machine: "" };
  if (t >= 4.72 && state !== "ask") {
    const s = (performance.now() - answeredAt) / 1000;
    if (state === "aww") { if (s > 5) out.frog = NO.frog; if (s > 1 && s < 4.5) out.sparrow = NO.sparrow; }
    else { if (s > 0.3 && s < 3.5) out.frog = YES.frog; if (s > 1.6 && s < 5) out.sparrow = YES.sparrow; }
    return out;
  }
  const ch = Math.floor(t), u = t - ch;
  for (const l of LINES) if (l.ch === ch && u >= l.from && u < l.to) out[l.who] = l.text; // later lines win
  return out;
}
let ready = false;
function placeBubbles() {
  if (!ready) return; // the first frame is drawn before the world is handed back
  const now = linesNow();
  const hidden = foamLevel > 0.4 || world.cardUp();
  for (const who of ["frog", "sparrow", "machine"] as Who[]) {
    const el = bubbles[who];
    const text = hidden ? "" : now[who];
    if (text !== said[who]) {
      said[who] = text;
      el.textContent = text;
      el.classList.toggle("on", !!text);
      if (text) { el.classList.remove("pop"); void el.offsetWidth; el.classList.add("pop"); }
    }
    if (!text) continue;
    const a = world.anchor(who);
    const w = el.offsetWidth, h = el.offsetHeight;
    // frog's bubbles sit up and to the left of him, sparrow's up and to the right
    let x = who === "frog" ? a.x - w + 26 : who === "sparrow" ? a.x - 26 : a.x - w / 2;
    let y = a.y - h - 8;
    x = Math.min(innerWidth - w - 10, Math.max(10, x));
    y = Math.min(innerHeight - h - 130, Math.max(10, y));
    el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
    el.style.setProperty("--tail", `${Math.round(Math.min(w - 18, Math.max(18, a.x - x)))}px`);
  }
}

/* ---------------- the 3D café ---------------- */
const boopN: Record<Who, number> = { frog: 0, sparrow: 0, machine: 0 };
let lastPointer = { x: innerWidth / 2, y: innerHeight / 2 };
addEventListener("pointerdown", (e) => (lastPointer = { x: e.clientX, y: e.clientY }), { capture: true, passive: true });
const boopEl = $("#boop");
let boopTimer = 0;
const world = createWorld($<HTMLCanvasElement>("#world"), {
  onBoop(who) {
    const lines = BOOPS[who];
    boopEl.textContent = lines[boopN[who]++ % lines.length];
    boopEl.style.left = `${Math.min(innerWidth - 90, Math.max(90, lastPointer.x))}px`;
    boopEl.style.top = `${Math.max(56, lastPointer.y - 18)}px`;
    boopEl.classList.remove("on"); void boopEl.offsetWidth; boopEl.classList.add("on");
    clearTimeout(boopTimer);
    boopTimer = window.setTimeout(() => boopEl.classList.remove("on"), 1500);
    if (who !== "machine") sound.boop(who);
  },
  onFrame: placeBubbles,
});
ready = true;

/* ---------------- phones: browser bars and controls ---------------- */
const themeMeta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
let barColor = "";
function paintBars(c: string) {
  if (c === barColor) return;
  barColor = c;
  themeMeta?.setAttribute("content", c);
  document.documentElement.style.backgroundColor = c;
}
// how much of the bottom the browser's toolbar hides: the gap between where fixed things end
// (the layout viewport; a full 100lvh layer) and the bottom of what's actually visible
const probe = (css: string) => { const d = document.createElement("div"); d.style.cssText = `position:fixed;visibility:hidden;pointer-events:none;left:0;width:1px;${css}`; document.body.append(d); return d; };
const probeFx = probe("top:0;bottom:0"), probeLv = probe("top:0;height:100lvh");
function measureGaps() {
  const vv = window.visualViewport;
  if (vv && vv.scale > 1.01) return; // pinch-zoomed: leave it
  const seen = vv ? vv.offsetTop + vv.height : innerHeight;
  const gap = (el: HTMLElement) => `${Math.max(0, Math.round(el.getBoundingClientRect().bottom - seen))}px`;
  document.documentElement.style.setProperty("--gap-fx", gap(probeFx));
  document.documentElement.style.setProperty("--gap-lv", gap(probeLv));
}
measureGaps();
window.visualViewport?.addEventListener("resize", measureGaps);
window.visualViewport?.addEventListener("scroll", measureGaps);
addEventListener("resize", measureGaps);

/* ---------------- scroll → story time ---------------- */
// every section, in reading order (the gadget walks these); the 3D world skips the pitch,
// which is drawn in the latte foam over it
const sections = CHAPTERS.map((c) => document.getElementById(c.id)!);
const order = sections.filter((el) => el.id !== "pitch");
const pitchEl = $("#pitch"), latte = $("#latte"), pitchText = $(".pitch");
const words = Array.from(document.querySelectorAll<HTMLElement>(".pitch .w"));
let lit = -1;
const hero = $(".hero"), hint = $(".scroll-hint"), foam = $("#foam");
const lcdN = $("#lcd-n"), lcdLabel = $("#lcd-label"), fill = $("#fill");
let chapter = -1, lastSaid = "";
const modeFor = (s: State): Mode => (s === "aww" ? "aww" : "yay");

function update() {
  let story = 0;
  order.forEach((el, i) => {
    const r = el.getBoundingClientRect();
    // the hero is pinned: its dive has to finish before the pin lets go
    const span = i === 0 ? r.height - innerHeight : r.height;
    if (r.top <= 0) story = i + clamp(-r.top / span);
  });
  t = story;
  world.setAnswered(state !== "ask");
  const atEnd = t >= 4.72; // answered once the question was up: frog and sparrow react
  world.setMode(state !== "ask" && atEnd ? modeFor(state) : t >= 4.15 && state === "ask" ? "ask" : "idle");
  world.setStory(t);
  world.setActive(!document.hidden);

  hero.style.opacity = String(1 - smooth(0, 0.35, t));
  hero.style.visibility = t > 0.36 ? "hidden" : "visible"; // (so its music button can't be pressed unseen)
  // the foam: fills the screen as the camera dives into frog's latte, stays for the text screen,
  // drains as the text leaves; and flashes up again as the film ends and the lights come up
  const pr = pitchEl.getBoundingClientRect();
  const inFoam = pr.top > 0 ? smooth(0.72, 0.96, t) : clamp(pr.bottom / innerHeight);
  const lightsUp = t < 4 ? smooth(3.9, 3.99, t) : 1 - smooth(4.01, 4.12, t);
  latte.style.setProperty("--on", Math.max(inFoam, lightsUp).toFixed(3));
  pitchText.style.opacity = pr.top > 0 ? "1" : inFoam.toFixed(3); // the words drain with the foam

  // the music follows the story: café, the film, the question, the answer
  sound.scene(
    state !== "ask" && atEnd ? (state === "aww" ? "aww" : "yay")
    : state === "ask" && t >= 4.72 ? "ask"
    : t >= 1 && t < 4 && inFoam < 0.6 ? "film"
    : "cafe");
  sound.pause(document.hidden);

  // the text screen: words light up one by one
  const n = Math.round(clamp(-pr.top / (pr.height - innerHeight) / 0.8) * words.length);
  if (n !== lit) {
    if (n > lit && lit >= 0) sound.tick();
    words.forEach((w, i) => w.classList.toggle("on", i < n));
    lit = n;
  }
  hint.style.opacity = String(0.6 * (1 - smooth(0, 0.12, t)));

  // the foam: fills the screen as the camera reaches the bottom of the cup
  foamLevel = state === "ask" ? smooth(4.72, 4.9, t) : 0;
  // the browser's bars (top and bottom on phones) wear the scene's colour, so there are no stripes
  paintBars(t >= 1 && t < 4 && inFoam < 0.6 ? "#24170f" : foamLevel > 0.5 ? "#4a2a1b" : "#efe2cb");
  foam.style.setProperty("--foam", foamLevel.toFixed(3));
  foam.classList.toggle("is-on", foamLevel > 0.9);
  foam.style.visibility = foamLevel > 0.01 ? "visible" : "hidden";

  // a little blip when someone starts talking
  const talk = Object.values(linesNow()).join("|");
  if (talk !== lastSaid) { if (talk.replace(/\|/g, "")) sound.tick(); lastSaid = talk; }

  let c = 0;
  sections.forEach((el, i) => { if (el.getBoundingClientRect().top <= innerHeight * 0.4) c = i; });
  if (c !== chapter) { chapter = c; lcdN.textContent = CHAPTERS[c].n; lcdLabel.textContent = CHAPTERS[c].label; }
  const max = document.documentElement.scrollHeight - innerHeight;
  fill.style.setProperty("--fill", String(max > 0 ? clamp(scrollY / max) : 0));
}
let queued = false;
const schedule = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; update(); }); } };
addEventListener("scroll", schedule, { passive: true });
addEventListener("resize", schedule);
document.addEventListener("visibilitychange", schedule);

/* ---------------- the gadget ---------------- */
$("#lcd").addEventListener("click", () => {
  const next = (chapter + 1) % CHAPTERS.length;
  const el = sections[next];
  scrollTo({ top: next === 0 ? 0 : el.offsetTop + (el.id === "pitch" ? innerHeight * 0.2 : el.offsetHeight * 0.3), behavior: still ? "auto" : "smooth" });
});
const soundBtn = $("#sound"), musicCta = $("#music-cta");
function toggleSound() {
  const on = sound.toggle();
  soundBtn.textContent = on ? GADGET.on : GADGET.off;
  soundBtn.setAttribute("aria-pressed", String(on));
  musicCta.setAttribute("aria-pressed", String(on));
  update();
}
musicCta.addEventListener("click", toggleSound);
soundBtn.addEventListener("click", () => {
  toggleSound();
});

/* ---------------- answers ---------------- */
function setState(s: State, focus = true) {
  state = s;
  card.dataset.state = s;
  answeredAt = performance.now();
  update();
  if (!focus) return;
  card.querySelector<HTMLElement>(`.s-${s} button`)?.focus({ preventScroll: true });
  requestAnimationFrame(() => {
    // keep it clear of the gadget and the browser's toolbar (its scroll-margin says how much)
    const room = parseFloat(getComputedStyle(card).scrollMarginBottom) || 8;
    if (card.getBoundingClientRect().bottom > innerHeight - room) card.scrollIntoView({ block: "end", behavior: still ? "auto" : "smooth" });
  });
}
function download(blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = CONFIG.fileName;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
const saveTicket = async () => download(await ticketBlob(when, world.snapshot(1080, 760)));
async function shareText(text: string) {
  if (navigator.share) { try { await navigator.share({ text }); return; } catch (e) { if ((e as Error).name === "AbortError") return; } }
  try { await navigator.clipboard.writeText(text); } catch { /* fine */ }
}

/* ---------------- her answer, sent to the Google Form ---------------- */
// No reply is readable (Google doesn't allow it from another site), so this is fire-and-forget.
const F = CONFIG.form;
function sendAnswer(answer: string, whenText = "") {
  if (!F.id) return;
  const url = `https://docs.google.com/forms/d/e/${F.id}/formResponse`;
  const body = new URLSearchParams({ [F.answer]: answer, [F.where]: CONFIG.where, [F.when]: whenText });
  // a beacon still goes out if the page is closing; otherwise a plain no-cors post
  if (!(navigator.sendBeacon && navigator.sendBeacon(url, body))) {
    fetch(url, { method: "POST", mode: "no-cors", body, keepalive: true }).catch(() => {});
  }
}
// a yes is sent once she picks a time; if she leaves before picking, it's sent as she goes
let yesPending = false;
addEventListener("pagehide", () => { if (yesPending) { yesPending = false; sendAnswer(F.yes, F.noTimeYet); } });

async function act(btn: HTMLButtonElement) {
  const a = btn.dataset.act;
  if (a === "yes") { $("#again").hidden = true; yesPending = true; setState("when"); sound.yay(); }
  else if (a === "no") { $("#again").hidden = true; remember({ answer: "no" }); sendAnswer(F.no); setState("aww"); sound.aww(); }
  else if (a === "when") {
    when = btn.dataset.when || "";
    $("#ticket-when").textContent = when;
    $("#done-line").textContent = YES.ticket;
    remember({ answer: "yes", when });
    yesPending = false;
    sendAnswer(F.yes, when);
    setState("done"); sound.pick();
    void saveTicket(); // the ticket saves itself
  } else if (a === "save" || a === "tell") {
    btn.disabled = true;
    try { if (a === "save") await saveTicket(); else await shareText(SHARE.no); } finally { btn.disabled = false; }
  } else if (a === "again") {
    remember(null); when = "";
    if (yesPending) { yesPending = false; sendAnswer(F.yes, F.noTimeYet); }
    setState("ask", false);
    scrollTo({ top: 0, behavior: still ? "auto" : "smooth" });
  }
}
for (const el of [card, foam]) el.addEventListener("click", (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLButtonElement>("button[data-act]");
  if (btn) void act(btn);
});

/* ---------------- coming back ---------------- */
const memory = recall();
if (memory.answer === "yes" && memory.when) {
  when = memory.when;
  $("#ticket-when").textContent = when;
  $("#done-line").textContent = YES.back;
  setState("done", false);
} else if (memory.answer === "no") {
  $("#again").hidden = false;
}

/* ---------------- go ---------------- */
update();
Promise.all([document.fonts?.ready, new Promise((r) => setTimeout(r, Math.max(0, (still ? 300 : 1300) - (performance.now() - started))))])
  .finally(() => { document.body.classList.remove("is-loading"); update(); });
