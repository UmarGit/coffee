/**
 * Every word on the page lives here.
 *
 * The story: frog wants the question to arrive in the perfect cup, so he makes one from
 * scratch, with help from sparrow (management). Frog is earnest and very proud of
 * everything. Sparrow is tiny, tired and honest.
 */
import { CONFIG } from "../config";

export const CHAPTERS = [
  { id: "hello", n: "01", label: "hello" },
  { id: "pitch", n: "02", label: "the pitch" },
  { id: "beans", n: "03", label: "the beans" },
  { id: "brew", n: "04", label: "the brew" },
  { id: "art", n: "05", label: "the art" },
  { id: "cup", n: "06", label: "the cup" },
] as const;

export const HERO = {
  kicker: "a very official coffee proposal",
  title: "Café Frog",
  cast: "frog: barista · sparrow: management",
  hint: "scroll gently · frog is holding hot coffee",
  music: "♪ music, maestro",
};

/**
 * The text screen, written in the latte foam. Words light up as you scroll.
 *   [frog]  a pixel icon (frog, sparrow, cup, chat, feather, leaf, puddle)
 *   *word*  serif italic · `word` a little chip · ~word~ a warm glow
 */
export const PITCH =
  "hi. we're frog [frog] and sparrow [sparrow], and we've been sent here, ~very officially~, with *one question* [cup]. it involves good coffee, a proper conversation [chat], *zero agenda*, and absolutely no pressure [feather]. frog has been practising his `latte art` [leaf] all week. it is *mostly puddles* [puddle].";

/**
 * The coffee-making chapters play as a little film on a projector. Title cards between parts
 * (icon: latte art drawn on the card, seen from above).
 */
export const FILM = {
  beans: { top: "frog & sparrow present", big: "The Perfect Cup", bottom: "part one: the beans", icon: "frog" },
  brew: { top: "part two", big: "The Brew", bottom: "no machines were harmed. probably.", icon: "" },
  art: { top: "part three", big: "Latte Art", bottom: "based on true puddles", icon: "puddle" },
  end: { top: "and now", big: "the real one.", bottom: "", icon: "leaf" },
} as const;
export type FilmCard = keyof typeof FILM;

/**
 * Speech bubbles. ch = chapter (1 beans, 2 brew, 3 art, 4 the cup); from/to = how far
 * through the chapter (0 to 1) the line shows. who = frog, sparrow or machine.
 */
export type Line = { ch: number; from: number; to: number; who: "frog" | "sparrow" | "machine"; text: string };
export const LINES: Line[] = [
  // 02 the beans
  { ch: 1, from: 0.2, to: 0.34, who: "frog", text: "The perfect cup starts with the perfect bean." },
  { ch: 1, from: 0.27, to: 0.38, who: "sparrow", text: "On it." },
  { ch: 1, from: 0.38, to: 0.47, who: "sparrow", text: "One bean." },
  { ch: 1, from: 0.47, to: 0.58, who: "frog", text: "How many do we need?" },
  { ch: 1, from: 0.6, to: 0.72, who: "frog", text: "Roughly two thousand." },
  { ch: 1, from: 0.66, to: 0.78, who: "sparrow", text: "…two. thousand." },
  { ch: 1, from: 0.86, to: 1.01, who: "sparrow", text: "I brought six. I'm going to lie down." },
  { ch: 1, from: 0.92, to: 1.01, who: "frog", text: "Six is plenty." },
  // 03 the brew
  { ch: 2, from: 0.2, to: 0.34, who: "frog", text: "Stand back. Professional at work." },
  { ch: 2, from: 0.36, to: 0.48, who: "sparrow", text: "Is it meant to shake like that?" },
  { ch: 2, from: 0.48, to: 0.58, who: "frog", text: "Yes." },
  { ch: 2, from: 0.62, to: 0.72, who: "frog", text: "No." },
  { ch: 2, from: 0.7, to: 0.8, who: "sparrow", text: "Frog." },
  { ch: 2, from: 0.8, to: 0.88, who: "machine", text: "ding!" },
  { ch: 2, from: 0.88, to: 1.01, who: "frog", text: "One perfect drop." },
  { ch: 2, from: 0.93, to: 1.01, who: "sparrow", text: "We'll need more drops." },
  // 04 latte art: five cups, looked at one after another
  { ch: 3, from: 0.1, to: 0.215, who: "frog", text: "A leaf." },
  { ch: 3, from: 0.15, to: 0.215, who: "sparrow", text: "A puddle." },
  { ch: 3, from: 0.26, to: 0.38, who: "frog", text: "A bigger leaf." },
  { ch: 3, from: 0.31, to: 0.38, who: "sparrow", text: "A bigger puddle." },
  { ch: 3, from: 0.43, to: 0.49, who: "frog", text: "…" },
  { ch: 3, from: 0.47, to: 0.55, who: "sparrow", text: "Is that me? Frame it." },
  { ch: 3, from: 0.6, to: 0.72, who: "frog", text: "A LEAF!" },
  { ch: 3, from: 0.63, to: 0.72, who: "sparrow", text: "It's very small." },
  { ch: 3, from: 0.665, to: 0.72, who: "frog", text: "It's a baby leaf." },
  { ch: 3, from: 0.77, to: 0.9, who: "frog", text: "Self portrait." },
  { ch: 3, from: 0.82, to: 0.92, who: "sparrow", text: "Honestly? The best one." },
  // 05 the cup
  { ch: 4, from: 0.18, to: 0.3, who: "frog", text: "Okay. The real one." },
  { ch: 4, from: 0.26, to: 0.38, who: "sparrow", text: "You've got this." },
  { ch: 4, from: 0.36, to: 0.48, who: "frog", text: "This one's for you." },
];

/** Shown in the foam, at the bottom of frog's cup. */
export const ASK = {
  label: "the foam says",
  question: "coffee with me sometime?",
  yes: "Yes, let's",
  no: "Maybe another time",
  /** Shown if she said no before and came back. */
  again: "oh, hello again. the offer still keeps.",
};

export const WHEN = ["A weekend morning", "After work, midweek", "Whenever suits you"];

export const YES = {
  line: "When suits you?",
  ticket: "Your ticket. Approved by frog.",
  back: "Welcome back. Your ticket is still valid.",
  save: "Download the ticket",
  again: "Start over",
  /** What they say, in their bubbles. */
  frog: "!!!",
  sparrow: "Told you.",
};

export const NO = {
  line: "Totally fair. The offer keeps, and this link still works, whenever.",
  tell: "Let them know",
  again: "Start over",
  frog: "Still a good cup.",
  sparrow: "It was a very good cup.",
};

export const TICKET = {
  title: "Coffee ticket",
  number: `No. ${CONFIG.ticketNumber}`,
  items: ["1 × coffee", "1 × conversation", "0 × agenda"],
  whenLabel: "When",
  whereLabel: "Where",
  where: CONFIG.where,
  stamp: "Approved by frog",
};

export const SHARE = {
  no: "Not right now, but thank you for asking.",
};

/** What they say when tapped. */
export const BOOPS = {
  frog: ["Ribbit.", "Hello.", "Careful, hot coffee.", "That tickles.", "Please do not tap the barista."],
  sparrow: ["Chirp.", "I'm management.", "Four coffees today. So far.", "I can see my house from here."],
  machine: ["*hiss*", "*gurgle*", "*ominous rumble*"],
};

export const LOADING = {
  title: "Brewing…",
  tips: [
    "tip: frog can hear you tapping.",
    "tip: sparrow has already had a coffee.",
    "tip: there is no wrong answer here.",
    "tip: drag frog sideways. he spins back.",
  ],
};

export const GADGET = { on: "music on", off: "music off", next: "next chapter" };

export const FOOTER = "made with good coffee by frog & sparrow";
