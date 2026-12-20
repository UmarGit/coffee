import type { Art, FrogMood, SparrowMood } from "../pixel/art";
import { CONFIG } from "../config";

export type Who = "sparrow" | "frog" | "you";
export type Choice =
  | { label: string; go: string; when?: string }
  | { label: string; action: "send" | "save" | "tellNo" | "restart" | "credits" };

export type Line = {
  who: Who;
  text: string;
  sparrow?: SparrowMood;
  frog?: FrogMood;
  /** Latte art shown in the bubble from this line on (null hides it). */
  art?: Art | null;
  /** Sparrow has another sip: the caffeine jitter goes up a notch. */
  sip?: true;
  choices?: Choice[];
  /** After this line, show the ticket. */
  ticket?: true;
  /** Frog flips the café sign to "Reserved". */
  flip?: true;
  /** Only shown late at night (her local time). */
  night?: true;
};

export const NAMES: Record<Who, string> = { sparrow: "Sparrow", frog: "Frog", you: "The question" };

export const WHEN = ["A weekend morning", "After work, midweek", "Whenever suits you"];

const ASK: Line = {
  who: "you",
  text: "So… coffee with me sometime?",
  choices: [
    { label: "Yes, let's", go: "yes" },
    { label: "Maybe another time", go: "no" },
  ],
};
const SEND: Choice[] = [
  { label: "Send it back", action: "send" },
  { label: "Save the ticket", action: "save" },
  { label: "Roll the credits", action: "credits" },
];

/**
 * The whole conversation. Each list plays in order; choices jump to another list.
 * "intro" is a first visit. "back_yes" / "back_no" greet her if she comes back after answering.
 */
export const STORY: Record<string, Line[]> = {
  intro: [
    { who: "frog", text: "Oh! We're open. Very open. Hello.", frog: "talk" },
    { who: "sparrow", text: "It's late. Coffee is more of a morning question, but here we are.", night: true },
    { who: "sparrow", text: "Hi. I've been sent here with a question." },
    { who: "frog", text: "And I'm here to make sure it's asked properly." },
    { who: "frog", text: "First: latte art. For atmosphere.", frog: "pour" },
    { who: "frog", text: "Behold. A leaf.", frog: "proud", art: "puddle" },
    { who: "sparrow", text: "That's a puddle." },
    { who: "frog", text: "It's a leaf.", art: null },
    { who: "sparrow", text: "Anyway. The question involves coffee. Nothing fancy.", sparrow: "sip", sip: true },
    { who: "frog", text: "Good coffee. A proper conversation. Zero agenda.", frog: "pour", art: "leaf" },
    { who: "sparrow", text: "And someone would really like it to be with you.", sparrow: "sip", sip: true },
    ASK,
  ],
  yes: [
    { who: "frog", text: "Excellent. I've been practising.", frog: "proud", art: "frog" },
    { who: "sparrow", text: "It's a frog. He is unbearably proud of it.", sparrow: "happy", sip: true },
    { who: "frog", text: "When suits you?", choices: WHEN.map((w) => ({ label: w, go: "ticket", when: w })) },
  ],
  ticket: [
    { who: "sparrow", text: "Noted. Writing it down. I've had four coffees.", sparrow: "talk", sip: true },
    { who: "frog", text: "One moment.", frog: "happy", art: null, flip: true },
    { who: "sparrow", text: "He flipped the sign. He has never flipped the sign.", sparrow: "happy" },
    { who: "sparrow", text: "Fifth coffee. For the occasion.", sparrow: "sip", sip: true },
    { who: "frog", text: "Your ticket. Approved by me, personally.", frog: "proud", ticket: true },
    { who: "sparrow", text: "Send it back, so they know.", choices: SEND },
  ],
  no: [
    { who: "frog", text: "…", frog: "fumble", art: null },
    { who: "frog", text: "Totally fair." },
    { who: "sparrow", text: "The offer keeps. This link still works, whenever.", sparrow: "sip", sip: true },
    { who: "frog", text: "I will be fine." },
    {
      who: "sparrow",
      text: "He'll be fine.",
      sparrow: "shrug",
      choices: [
        { label: "Let them know", action: "tellNo" },
        { label: "Start over", action: "restart" },
        { label: "Roll the credits", action: "credits" },
      ],
    },
  ],

  /* she's been here before */
  back_yes: [
    { who: "frog", text: "Oh! It's you. Welcome back.", frog: "happy" },
    { who: "sparrow", text: "Your ticket is still valid. We checked. Twice.", sparrow: "sip", sip: true },
    {
      who: "frog",
      text: "Anything else?",
      choices: [
        { label: "See my ticket", go: "ticket_again" },
        { label: "Roll the credits", action: "credits" },
        { label: "Start over", action: "restart" },
      ],
    },
  ],
  ticket_again: [
    { who: "frog", text: "Here. Still approved.", frog: "proud", ticket: true },
    { who: "sparrow", text: "Send it back, if you haven't.", choices: SEND },
  ],
  back_no: [
    { who: "frog", text: "Oh. Hello again.", frog: "polish" },
    { who: "sparrow", text: "The offer still keeps. No pressure at all.", sparrow: "sip", sip: true },
    {
      who: "frog",
      text: "What brings you in?",
      choices: [
        { label: "Ask me again", go: "ask" },
        { label: "Just visiting", go: "visiting" },
      ],
    },
  ],
  ask: [ASK],
  visiting: [
    { who: "frog", text: "Then make yourself at home.", frog: "polish" },
    {
      who: "sparrow",
      text: "I'll have a coffee, then.",
      sparrow: "sip",
      sip: true,
      choices: [
        { label: "Ask me again", go: "ask" },
        { label: "Roll the credits", action: "credits" },
      ],
    },
  ],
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
  yes: (when: string) => `Yes to coffee. ${when}. (Approved by frog.)`,
  no: "Not right now, but thank you for asking.",
};

/** Small lines that answer a choice, shown in the dialogue box. */
export const REPLIES = {
  sent: { who: "frog" as Who, text: "Sent. I'm going to need a moment." },
  saved: { who: "sparrow" as Who, text: "Saved. Now send it over to them." },
  told: { who: "frog" as Who, text: "Sent. Very kind. Still fine." },
  copied: { who: "sparrow" as Who, text: "Copied. Paste it to them whenever." },
  cancelled: { who: "sparrow" as Who, text: "No rush." },
};

export const EGGS = {
  slurp: "*slurp*",
  frogTaps: "Please do not tap the barista.",
};

export const UI = {
  sign: "Café Frog",
  signSmall: "est. just now",
  reserved: "Reserved",
  reservedSmall: "for you",
  hint: "tap to continue",
  next: "Continue",
  closed: "Closed",
  knock: "tap to open",
  ding: "ding!",
  brewing: "Brewing…",
};

/** One of these shows on the loading screen. */
export const TIPS = [
  "Tip: frog can hear you tapping.",
  "Tip: the latte art is a leaf. Allegedly.",
  "Tip: sparrow has already had a coffee.",
  "Tip: there is no wrong answer here.",
  "Tip: if you wait, things happen.",
];

/** End credits: [role, who]. */
export const CREDITS: Array<[string, string]> = [
  ["Coffee", "Frog"],
  ["Latte art", "Frog (contested)"],
  ["Delivery", "Sparrow"],
  ["Caffeine", "Also sparrow"],
  ["Sign flipping", "Frog, for the first time"],
  ["Agenda", "None"],
  ["The question", "You know who"],
  ["Special thanks", "You, for playing along"],
];
export const CREDITS_END = {
  title: "The end",
  note: "No puddles were harmed in the making of this coffee.",
  again: "Start over",
  close: "Back to the café",
};
