/** Small pixel pictures (same palette and grid style as art.ts). */
import { PAL, artCells, type Cell, type Paint, type Art } from "./art";

function cells(rows: string[], x0 = 0, y0 = 0, out: Cell[] = []) {
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const ch = row[x] as Paint | ".";
      if (ch !== ".") out.push([x0 + x, y0 + y, PAL[ch]]);
    }
  });
  return out;
}

/** Cells → a complete, crisp <svg>, cropped to what's drawn. */
export function svgOf(list: Cell[], label = "") {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const by = new Map<string, string[]>();
  for (const [x, y, c] of list) {
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
    const a = by.get(c) ?? []; a.push(`M${x} ${y}h1v1h-1z`); by.set(c, a);
  }
  const paths = [...by].map(([c, d]) => `<path fill="${c}" d="${d.join("")}"/>`).join("");
  const w = x1 - x0 + 1, h = y1 - y0 + 1;
  const a11y = label ? `role="img" aria-label="${label}"` : `aria-hidden="true"`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x0} ${y0} ${w} ${h}" width="${w}" height="${h}" shape-rendering="crispEdges" ${a11y}>${paths}</svg>`;
}

/** The frog's face, for the tab icon. */
export const FROG_ICON = svgOf(cells([".OO....OO.", "OKEO..OKEO", "OGGOOOOGGO", "OGGGGGGGGO", "OPGGGGGGPO", "OGGOOOOGGO", ".OGGGGGGO.", "..OOOOOO.."]));

/* ---------------- inline icons for the pitch ---------------- */

/** A cup seen from above with latte art in it. */
function cupTop(art: Art) {
  const out = cells([
    "...OOOOO...",
    "..OKKKKKO..",
    ".OKCCCCCKO.",
    "OKCCCCCCCKO",
    "OKCCCCCCCKO",
    "OKCCCCCCCKO",
    "OKCCCCCCCKO",
    "OKCCCCCCCKO",
    ".OKCCCCCKO.",
    "..OKKKKKO..",
    "...OOOOO...",
  ]);
  artCells(art, 2, 2).forEach((c) => out.push(c));
  return out;
}

const ICON_ROWS: Record<string, string[]> = {
  frog: [".OO....OO.", "OKEO..OKEO", "OGGOOOOGGO", "OGGGGGGGGO", "OPGGGGGGPO", "OGGOOOOGGO", ".OGGGGGGO.", "..OOOOOO.."],
  sparrow: ["..OOOO..", ".OBBBBO.", "OBBBBBBO", "OWEWWEWO", "OWWYYWWO", "OPWWWWPO", ".OWWWWO.", "..OOOO.."],
  cup: ["..w..w...", "...w..w..", "OOOOOOO..", "OCCCCCO..", "OKKKKKOOO", "OKKKKKO.O", "OKKKKKOOO", ".OOOOO..."],
  chat: [".OOOOOOO.", "OKKKKKKKO", "OKEKEKEKO", "OKKKKKKKO", ".OOOOOOO.", "..OKO....", "..OO....."],
  feather: ["......OO", ".....OSO", "....OSSO", "...OSSO.", "..OSSO..", ".OSSO...", ".OOO....", "O......."],
};

export function icon(name: string) {
  if (name === "leaf" || name === "puddle") return svgOf(cupTop(name));
  const rows = ICON_ROWS[name];
  return rows ? svgOf(cells(rows)) : "";
}
