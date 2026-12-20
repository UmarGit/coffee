import { backdrop, counter, frog, sparrow, latte, artCells, windowFx, PAL, type Cell, type Sky } from "../pixel/art";
import { TICKET } from "../content/story";

/**
 * The image she sends back: the café (drawn from the same pixel art) with her ticket
 * on the counter. 1080 × 1350 (4:5), the shape chats show best.
 */
const CW = 1080, CH = 1350, S = 16, OX = (CW - 64 * S) / 2, OY = 0;
const INK = PAL.O, PAPER = PAL.K, SAGE_DARK = "#5f8a73";

function pixelFont() {
  const v = getComputedStyle(document.documentElement).getPropertyValue("--font-pixel").trim();
  return v || "monospace";
}

function drawRects(c: CanvasRenderingContext2D, rects: Array<[number, number, number, number, string]>) {
  for (const [x, y, w, h, col] of rects) { c.fillStyle = col; c.fillRect(OX + x * S, OY + y * S, w * S, h * S); }
}
function drawCells(c: CanvasRenderingContext2D, cells: Cell[], ox = OX, oy = OY, s = S) {
  for (const [x, y, col] of cells) { c.fillStyle = col; c.fillRect(ox + x * s, oy + y * s, s, s); }
}

/** A box with stepped (pixel) corners. */
function pixelBox(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill: string, line: string, p = 8) {
  c.fillStyle = line;
  c.fillRect(x + p, y, w - 2 * p, h); c.fillRect(x, y + p, w, h - 2 * p);
  c.fillStyle = fill;
  c.fillRect(x + p, y + p, w - 2 * p, h - 2 * p);
}
function dashes(c: CanvasRenderingContext2D, x1: number, x2: number, y: number) {
  c.fillStyle = "rgba(43,29,22,.45)";
  for (let x = x1; x < x2; x += 24) c.fillRect(x, y, 12, 4);
}

export async function ticketBlob(when: string, sky: Sky = "day", snow = false): Promise<Blob> {
  const font = pixelFont();
  await document.fonts?.ready;
  await Promise.all([document.fonts.load(`600 56px ${font}`), document.fonts.load(`400 40px ${font}`)]).catch(() => {});

  const cv = document.createElement("canvas");
  cv.width = CW; cv.height = CH;
  const c = cv.getContext("2d")!;
  c.imageSmoothingEnabled = false;

  // the café, everyone in a good mood
  c.fillStyle = "#ecdcc0"; c.fillRect(0, 0, CW, CH);
  drawRects(c, backdrop(sky, snow));
  drawCells(c, windowFx(0, sky, snow, true));
  drawCells(c, frog("happy", 2));
  drawRects(c, counter());
  drawCells(c, latte(0, null, true));
  drawCells(c, sparrow("happy", 2, 0));

  // the ticket, lying on the counter
  const x = 120, y = 700, w = CW - 240, h = 600, pad = 56;
  c.fillStyle = "rgba(0,0,0,.22)"; c.fillRect(x + 16, y + 16, w, h);
  pixelBox(c, x, y, w, h, PAPER, INK);
  c.fillStyle = INK; c.textBaseline = "alphabetic";

  c.font = `600 56px ${font}`; c.textAlign = "left";
  c.fillText(TICKET.title.toUpperCase(), x + pad, y + 96);
  c.font = `400 34px ${font}`; c.textAlign = "right"; c.fillStyle = INK;
  c.fillText(TICKET.number, x + w - pad, y + 96);
  dashes(c, x + pad, x + w - pad, y + 128);

  c.font = `400 40px ${font}`; c.textAlign = "left"; c.fillStyle = INK;
  TICKET.items.forEach((it, i) => c.fillText(it.toUpperCase(), x + pad, y + 190 + i * 52));
  dashes(c, x + pad, x + w - pad, y + 330);

  const field = (label: string, value: string, yy: number) => {
    c.font = `400 28px ${font}`; c.fillStyle = "rgba(43,29,22,.6)";
    c.fillText(label.toUpperCase(), x + pad, yy);
    c.font = `600 42px ${font}`; c.fillStyle = INK;
    c.fillText(value, x + pad, yy + 48);
  };
  field(TICKET.whenLabel, when, y + 384);
  field(TICKET.whereLabel, TICKET.where, y + 486);

  // the stamp: frog's latte art, approved
  c.save();
  c.translate(x + w - pad - 150, y + 230); c.rotate(-0.1);
  c.strokeStyle = SAGE_DARK; c.lineWidth = 8;
  c.strokeRect(-130, -95, 260, 190);
  c.fillStyle = "#5a3725"; c.fillRect(-56, -80, 112, 112);
  drawCells(c, artCells("frog"), -56 + 8, -80 + 8, 14);
  c.fillStyle = SAGE_DARK; c.font = `600 26px ${font}`; c.textAlign = "center";
  c.fillText(TICKET.stamp.toUpperCase(), 0, 74);
  c.restore();

  return new Promise((res, rej) => cv.toBlob((b) => (b ? res(b) : rej(new Error("toBlob failed"))), "image/png"));
}
