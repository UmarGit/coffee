/**
 * The voxel cast: frog, sparrow, the turntable and a coffee bean.
 * Everything is sculpted in code from simple shapes on a voxel grid, then drawn as
 * instanced rounded cubes. Shapes are written in "design units"; RES cubes per unit.
 */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

export const RES = 1.6;
/** World size of one design unit. The frog is about 2 world units tall. */
export const DU = 0.1;
export const UNIT = DU / RES;
/** Design units → whole cubes. */
export const v = (n: number) => Math.round(n * RES);

export const C = {
  green: "#7da25a",
  greenDark: "#5f8443",
  chin: "#a9c77f",
  white: "#fbf5ea",
  eye: "#1c1410",
  mouth: "#4a2418",
  cheek: "#ec9a6a",
  apron: "#e2a93a",
  apronDark: "#b9852a",
  cup: "#8db09b",
  cupDark: "#6f9682",
  coffee: "#5a3725",
  brown: "#9b5b33",
  brownLight: "#c78550",
  brownDark: "#7a4526",
  cream: "#f0ddbb",
  beak: "#e59a3a",
  legs: "#d77c45",
  wood: "#a8683f",
  woodDark: "#8a5230",
  woodRim: "#6e3f24",
  bean: "#4a2c1c",
};

/* ---------------- sculpting kit ---------------- */
type Vox = { x: number; y: number; z: number; c: string };
export class Grid {
  m = new Map<string, Vox>();
  private k = (x: number, y: number, z: number) => `${x},${y},${z}`;
  set(x: number, y: number, z: number, c: string) { this.m.set(this.k(x, y, z), { x, y, z, c }); }
  get(x: number, y: number, z: number) { return this.m.get(this.k(x, y, z)); }
  ell(cx: number, cy: number, cz: number, rx: number, ry: number, rz: number, c: string) {
    this.each(cx, cy, cz, rx, ry, rz, (x, y, z) => this.set(x, y, z, c));
  }
  /** Recolour cubes by rule (the rule sees design units). */
  where(test: (x: number, y: number, z: number, v: Vox) => boolean, c: string) {
    for (const q of this.m.values()) if (test(q.x / RES, q.y / RES, q.z / RES, q)) q.c = c;
  }
  /** Paint onto the front surface only (nearest cube to the viewer in each column). */
  face(test: (x: number, y: number) => boolean, c: string, minZ = -Infinity) {
    const front = new Map<string, Vox>();
    for (const q of this.m.values()) {
      const k = `${q.x},${q.y}`;
      const f = front.get(k);
      if (!f || q.z > f.z) front.set(k, q);
    }
    for (const q of front.values()) if (q.z / RES >= minZ && test(q.x / RES, q.y / RES)) q.c = c;
  }
  /** Remove cubes by rule (design units). */
  cut(test: (x: number, y: number, z: number) => boolean) {
    for (const [k, q] of this.m) if (test(q.x / RES, q.y / RES, q.z / RES)) this.m.delete(k);
  }
  /** A box, corners in design units. */
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, c: string) {
    for (let x = Math.round(x0 * RES); x < Math.round(x1 * RES); x++)
      for (let y = Math.round(y0 * RES); y < Math.round(y1 * RES); y++)
        for (let z = Math.round(z0 * RES); z < Math.round(z1 * RES); z++) this.set(x, y, z, c);
  }
  cyl(cx: number, cz: number, y0: number, y1: number, r: number, c: string) {
    for (let y = Math.round(y0 * RES); y <= Math.round(y1 * RES); y++)
      for (let x = Math.floor((cx - r) * RES); x <= Math.ceil((cx + r) * RES); x++)
        for (let z = Math.floor((cz - r) * RES); z <= Math.ceil((cz + r) * RES); z++)
          if ((x / RES - cx) ** 2 + (z / RES - cz) ** 2 <= r * r) this.set(x, y, z, c);
  }
  limb(a: number[], b: number[], r: number, c: string) {
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      this.ell(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, r, r, r, c);
    }
  }
  private each(cx: number, cy: number, cz: number, rx: number, ry: number, rz: number, f: (x: number, y: number, z: number) => void) {
    for (let x = Math.floor((cx - rx) * RES); x <= Math.ceil((cx + rx) * RES); x++)
      for (let y = Math.floor((cy - ry) * RES); y <= Math.ceil((cy + ry) * RES); y++)
        for (let z = Math.floor((cz - rz) * RES); z <= Math.ceil((cz + rz) * RES); z++)
          if (((x / RES - cx) / rx) ** 2 + ((y / RES - cy) / ry) ** 2 + ((z / RES - cz) / rz) ** 2 <= 1) f(x, y, z);
  }
}

/* ---------------- grid → instanced rounded cubes ---------------- */
export const CUBE = new RoundedBoxGeometry(0.95, 0.95, 0.95, 2, 0.17);
const MATERIAL = new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0 });

/**
 * One mesh per grid, wrapped in a group whose origin is the pivot (in cubes).
 * Parts that sit on top of another part (eyes, the cup) are drawn a touch bigger (inflate),
 * so where cubes overlap the top one always wins instead of flickering against the other.
 */
export function meshOf(g: Grid, pivot: number[] = [0, 0, 0], inflate = 1) {
  const shown = [...g.m.values()].filter((q) =>
    [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].some(([a, b, c]) => !g.get(q.x + a, q.y + b, q.z + c)));
  const mesh = new THREE.InstancedMesh(CUBE, MATERIAL, shown.length);
  const m = new THREE.Matrix4();
  const col = new THREE.Color();
  shown.forEach((q, i) => {
    m.makeScale(inflate, inflate, inflate).setPosition(q.x - pivot[0], q.y - pivot[1], q.z - pivot[2]);
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, col.set(q.c));
  });
  mesh.castShadow = mesh.receiveShadow = true;
  const holder = new THREE.Group();
  holder.position.set(pivot[0], pivot[1], pivot[2]);
  holder.add(mesh);
  return holder;
}

/* ---------------- frog ---------------- */
export const EYE = { x: 4.3, y: 17.4, z: 2.2 };
export const CUP = { y: 6.2, z: 5.6 };
export const NECK = 10.4;

export function sculptFrog() {
  const body = new Grid();
  for (const s of [-1, 1]) body.ell(s * 3.4, 0.7, 1.5, 2.3, 0.95, 3, C.green); // feet
  body.ell(0, 6, 0, 5.4, 5.2, 4.4, C.green);
  body.where((x, y, z) => y <= 2.2 && z <= -1.5, C.greenDark);
  // apron, straps, pocket
  body.where((x, y, z) => z >= 1.2 && y >= 1.6 && y <= 8.4 && Math.abs(x) <= 4.1, C.apron);
  body.where((x, y, z) => z >= 1.5 && y > 8.4 && y <= 10.4 && Math.abs(Math.abs(x) - 3) < 0.7, C.apron);
  body.where((x, y, z, q) => z >= 2.5 && y >= 2.6 && y <= 4.2 && Math.abs(x) <= 2.2 && q.c === C.apron, C.apronDark);
  for (const s of [-1, 1]) body.limb([s * 4.8, 8.2, 0.4], [s * 2.6, CUP.y - 0.2, CUP.z + 0.2], 1.15, C.green); // arms

  const cup = new Grid();
  cup.cyl(0, CUP.z, CUP.y - 1.6, CUP.y + 1.4, 1.75, C.cup);
  cup.where((x, y) => y <= CUP.y - 1.3, C.cupDark);
  cup.cyl(0, CUP.z, CUP.y + 1.4, CUP.y + 1.4, 1.3, C.coffee);
  cup.where((x, y, z) => y >= CUP.y + 1.3 && x * x + (z - CUP.z) ** 2 <= 0.7, C.white);
  cup.ell(2, CUP.y, CUP.z, 0.6, 0.9, 0.35, C.cup);
  for (const s of [-1, 1]) cup.ell(s * 1.9, CUP.y - 0.3, CUP.z + 0.3, 0.95, 0.95, 0.95, C.green); // hands

  const head = new Grid();
  head.ell(0, 13.4, 0.2, 7.8, 4.8, 5.8, C.green);
  head.where((x, y, z) => y <= 12 && z >= 2.6, C.chin);
  for (const s of [-1, 1]) head.ell(s * EYE.x, EYE.y - 0.2, EYE.z - 1.6, 2.7, 2.6, 2.4, C.green);
  head.face((x, y) => (Math.abs(x) - 5.2) ** 2 / 1.7 + (y - 12.9) ** 2 / 0.5 <= 1, C.cheek, 2);
  head.face((x, y) => y <= 12.5 && (x / 1.7) ** 2 + ((y - 12.5) / 1.25) ** 2 <= 1, C.mouth, 2);
  head.face((x, y) => y <= 11.75 && x * x + ((y - 11.2) / 0.55) ** 2 <= 1, C.cheek, 2);

  const eyes = [-1, 1].map((s) => {
    const e = new Grid();
    const ex = s * EYE.x;
    e.ell(ex, EYE.y, EYE.z, 2.25, 2.3, 1.7, C.white);
    const px = ex - s * 0.3;
    e.face((x, y) => ((x - px) / 1.3) ** 2 + ((y - EYE.y + 0.1) / 1.55) ** 2 <= 1, C.eye);
    e.face((x, y) => ((x - (px + 0.45)) / 0.5) ** 2 + ((y - EYE.y - 0.5) / 0.5) ** 2 <= 1, C.white);
    return e;
  });
  return { body, cup, head, eyes };
}

/* ---------------- sparrow (management) ---------------- */
export const SPARROW_EYE = { x: 1.05, y: 3.9, z: 2.05 };
export function sculptSparrow() {
  const body = new Grid();
  body.ell(0, 3, 0, 2.9, 2.75, 2.6, C.brown);
  body.where((x, y, z) => z >= 0.7 && y < 4.5, C.cream); // face and belly
  body.where((x, y, z) => z >= 0.7 && y < 4.5 && y < 1.6, C.cream);
  for (const s of [-1, 1]) body.ell(s * 2.6, 2.7, -0.4, 0.75, 1.6, 1.7, C.brownDark); // wings
  body.ell(0, 3.4, -2.9, 1.3, 0.5, 1.2, C.brownDark); // tail, sticking out the back
  body.ell(0, 3.35, 2.75, 0.6, 0.45, 0.7, C.beak);
  for (const s of [-1, 1]) body.face((x, y) => (Math.abs(x) - 1.75) ** 2 / 0.4 + (y - 3.0) ** 2 / 0.12 <= 1, C.cheek, 1.2);
  for (const s of [-1, 1]) body.ell(s * 0.9, 0.2, 0.7, 0.35, 0.4, 0.35, C.legs);
  body.where((x, y, z) => y >= 5 && z < 1, C.brownLight); // a lighter cap

  const eyes = [-1, 1].map((s) => {
    const e = new Grid();
    e.ell(s * SPARROW_EYE.x, SPARROW_EYE.y, SPARROW_EYE.z, 0.5, 0.62, 0.45, C.eye);
    return e;
  });
  return { body, eyes };
}

/* ---------------- turntable ---------------- */
export function sculptDisc(radius = 11) {
  const disc = new Grid();
  const R = radius * RES;
  for (let x = -Math.ceil(R); x <= Math.ceil(R); x++)
    for (let z = -Math.ceil(R); z <= Math.ceil(R); z++) {
      const d = Math.hypot(x, z);
      if (d > R) continue;
      const rim = d > R - 1.5;
      disc.set(x, -1, z, rim ? C.woodRim : Math.floor((x + R) / (3 * RES)) % 2 ? C.wood : C.woodDark);
      if (rim) disc.set(x, -2, z, C.woodRim);
    }
  return disc;
}

/* ---------------- props for the story ---------------- */
const P = {
  burlap: "#c49a64", burlapDark: "#a37c4b", burlapLight: "#dcb984",
  metal: "#bfbdb6", metalDark: "#8f8d87", body: "#f1e6d2", tray: "#4c4744",
  saucer: "#f6ecdc", milk: "#fbf3e4",
};

/** A rectangular wooden board (design units), for the row of cups. */
export function sculptBoard(halfX: number, halfZ: number) {
  const g = new Grid();
  const X = Math.round(halfX * RES), Z = Math.round(halfZ * RES);
  for (let x = -X; x <= X; x++)
    for (let z = -Z; z <= Z; z++) {
      const rim = Math.abs(x) >= X - 1 || Math.abs(z) >= Z - 1;
      g.set(x, -1, z, rim ? C.woodRim : Math.floor((z + Z) / (3 * RES)) % 2 ? C.wood : C.woodDark);
      if (rim) g.set(x, -2, z, C.woodRim);
    }
  return g;
}

/** An open sack of coffee beans. */
export function sculptSack() {
  const g = new Grid();
  g.ell(0, 3.2, 0, 3.1, 3.4, 2.7, P.burlap);
  g.cut((x, y) => y > 5.6);
  g.where((x, y) => y >= 1.4 && y <= 2.0, P.burlapDark); // a band
  g.cyl(0, 0, 5.6, 6.2, 2.5, P.burlapLight); // the folded rim
  g.cut((x, y, z) => y > 5.5 && x * x + z * z < 1.8 * 1.8);
  g.cyl(0, 0, 5, 5, 1.8, C.bean); // beans inside
  g.where((x, y, z, q) => q.y === Math.round(5 * RES) && (q.x + q.z) % 2 === 0, "#6b4129");
  return g;
}

/** A small bowl for the beans. */
export function sculptBowl() {
  const g = new Grid();
  g.cyl(0, 0, 0, 1.4, 2.4, C.cup);
  g.cut((x, y, z) => y > 0.5 && x * x + z * z < 1.8 * 1.8);
  g.where((x, y) => y <= 0.4, C.cupDark);
  return g;
}

/** The espresso machine: chunky, mustard, with a little face. A bit dramatic. */
export function sculptMachine() {
  const g = new Grid();
  g.box(-5, 0.6, -3, 5, 12, 3, C.apron); // body
  g.where((x, y, z) => z < -1.5 || Math.abs(x) > 4.4, C.apronDark); // shading on the sides and back
  g.box(-5.4, 12, -3.4, 5.4, 12.8, 3.4, P.metal); // top
  g.where((x, y, z) => z > 2 && y >= 0.6 && y < 1.6, P.body); // cream skirting
  g.box(-1.6, 6.4, 3, 1.6, 8, 4.4, P.metal); // group head
  g.box(1.6, 6.6, 3.4, 6, 7.4, 4.2, C.eye); // portafilter handle
  g.box(-4.4, 0, 3, 4.4, 1, 6, P.tray); // drip tray
  g.where((x, y, z, q) => q.y === Math.round(0.6 * RES) && q.z > 3 * RES && q.x % 2 === 0, P.metalDark);
  g.box(-5.2, 0, -3.2, 5.2, 0.6, 3.2, P.metalDark); // base
  // its face: two dot eyes, rosy cheeks, a small smile
  g.face((x, y) => ((Math.abs(x) - 1.9) / 0.55) ** 2 + ((y - 10.3) / 0.75) ** 2 <= 1, C.eye, 2.5);
  g.face((x, y) => ((Math.abs(x) - 3.3) / 0.7) ** 2 + ((y - 9.3) / 0.4) ** 2 <= 1, C.cheek, 2.5);
  g.face((x, y) => Math.abs(x) <= 0.9 && Math.abs(y - (9.1 + 0.25 * x * x)) <= 0.32, C.eye, 2.5);
  // a pressure gauge
  g.face((x, y) => (x + 3) ** 2 + (y - 4.4) ** 2 <= 1.4, C.white, 2.5);
  g.face((x, y) => Math.abs(x + 3 - (y - 4.4) * 0.6) < 0.35 && y >= 4.4 && y <= 5.4, C.eye, 2.5);
  // lever and knob, steam wand
  g.limb([3.6, 12.8, 0], [3.6, 15.4, 1.4], 0.4, P.metal);
  g.ell(3.6, 15.8, 1.6, 0.9, 0.9, 0.9, C.cheek);
  g.limb([-5.4, 9, 1.6], [-6.2, 4.4, 2.4], 0.4, P.metal);
  // the little cup under the spout
  g.cyl(0, 4.6, 1, 2.6, 1.1, C.white);
  g.cyl(0, 4.6, 2.6, 2.6, 0.7, C.coffee);
  return g;
}
export const MACHINE_SPOUT = { y: 6.4, z: 3.7 };
export const MACHINE_CUP = { y: 2.7, z: 4.6 };

/** Latte art, seen from above (K milk, E dark, Y beak). Row 0 is the far side. */
export const LATTE_ART = {
  puddle: [".......", "...KK..", "..KKKK.", ".KKKKK.", "..KKK..", "...K...", "......."],
  blob: [".KKK...", "KKKKKK.", "KKKKKKK", ".KKKKKK", "..KKKK.", "KKK....", "KK....."],
  sparrow: ["..KKK..", ".KKEKKY", "KKKKKK.", "KKKKKK.", ".KKKKK.", "..K.K..", "......."],
  tiny: [".......", ".......", "...K...", "..KKK..", "...K...", ".......", "......."],
  frog: [".KK.KK.", "KEKKKEK", "KKKKKKK", "KKKKKKK", "KEKKKEK", ".KEEEK.", "..KKK.."],
} as const;
export type LatteArt = keyof typeof LATTE_ART;

/** A big latte bowl on a saucer, art on top (each art pixel is 2 × 2 cubes, so it reads from afar). */
export function sculptArtCup(art: LatteArt, cupColor: string = C.cup) {
  const g = new Grid();
  g.cyl(0, 0, 0, 0.4, 5.6, P.saucer);
  g.cyl(0, 0, 0.4, 2.8, 4.9, cupColor);
  g.ell(5.3, 1.8, 0, 0.7, 0.9, 0.4, cupColor); // handle
  const top = Math.round(2.8 * RES);
  for (let x = -7; x <= 6; x++)
    for (let z = -7; z <= 6; z++)
      if ((x + 0.5) ** 2 + (z + 0.5) ** 2 <= 6.6 ** 2) {
        const ch = LATTE_ART[art][Math.floor((z + 7) / 2)]?.[Math.floor((x + 7) / 2)] ?? ".";
        g.set(x, top, z, ch === "K" ? P.milk : ch === "E" ? C.eye : ch === "Y" ? C.beak : C.coffee);
      }
  return g;
}

/* ---------------- the little cinema ---------------- */
const PR = { body: "#5f8a73", dark: "#4b705d", glass: "#fff3d6" };

/** A film projector (lens towards +z), sage, on four little legs. Reels are separate (they spin). */
export function sculptProjector() {
  const g = new Grid();
  g.box(-3.2, 2.4, -4.6, 3.2, 8, 4.6, PR.body);
  g.where((x, y) => Math.abs(x) > 2.7 || y > 7.4, PR.dark);
  g.limb([0, 5, 4.6], [0, 5, 7.4], 1.6, P.metalDark); // lens barrel
  g.ell(0, 5, 7.9, 1.2, 1.2, 0.5, PR.glass);
  g.limb([0, 8, -1.2], [0, 10.6, -3.6], 0.4, P.metal); // reel arms
  g.limb([0, 8, 1.2], [0, 10.6, 3.2], 0.4, P.metal);
  for (const [x, z] of [[-2.4, -3.6], [2.4, -3.6], [-2.4, 3.6], [2.4, 3.6]]) g.limb([x, 2.4, z], [x * 1.15, 0, z * 1.1], 0.45, P.metalDark);
  // a crank on the side, and a little sticker of a cup
  g.limb([3.2, 4.4, -1.6], [4.4, 4.4, -1.6], 0.35, P.metal);
  g.limb([4.4, 4.4, -1.6], [4.4, 2.8, -1.6], 0.35, P.metal);
  g.where((x, y, z) => x < -3 && ((z + 1) / 1.1) ** 2 + ((y - 5.2) / 1.1) ** 2 <= 1, P.saucer);
  return g;
}
export const PROJECTOR_LENS = { y: 5, z: 8.2 };
export const REELS = [{ y: 10.6, z: -3.6 }, { y: 10.6, z: 3.2 }];

/** A film reel, lying flat (turn it on its side to mount it). */
export function sculptReel() {
  const g = new Grid();
  g.cyl(0, 0, -0.3, 0.3, 3.4, P.metal);
  g.cut((x, _y, z) => { const r = Math.hypot(x, z); return r > 0.9 && r < 2.7 && Math.cos(Math.atan2(z, x) * 3) > 0.35; });
  g.cyl(0, 0, -0.6, 0.6, 0.6, P.metalDark);
  return g;
}

/** A stage curtain: soft folds, mustard. */
export function sculptCurtain(halfW: number, h: number) {
  const g = new Grid();
  const X = Math.round(halfW * RES), Y = Math.round(h * RES);
  for (let x = -X; x <= X; x++) {
    const fold = Math.sin(x * 0.75);
    const z0 = Math.round(fold * 1.3);
    for (let y = 0; y < Y; y++) for (let z = z0; z < z0 + 2; z++) g.set(x, y, z, fold > 0.2 ? C.apron : C.apronDark);
  }
  return g;
}

/** The projector's tall stool. */
export const STOOL_TOP = 15;
export function sculptStool() {
  const g = new Grid();
  g.box(-4.5, STOOL_TOP - 1, -5.5, 4.5, STOOL_TOP, 5.5, C.wood);
  for (const [x, z] of [[-3.6, -4.6], [3.6, -4.6], [-3.6, 4.6], [3.6, 4.6]]) g.box(x - 0.5, 0, z - 0.5, x + 0.5, STOOL_TOP - 1, z + 0.5, C.woodDark);
  g.box(-3.6, 5, -4.6, 3.6, 5.6, 4.6, C.woodDark); // a shelf
  return g;
}

/** A cinema seat, seen from behind: a sage cushioned back on a wooden frame. */
export function sculptSeat() {
  const g = new Grid();
  g.box(-4.2, 0, -0.8, 4.2, 12, 0.8, C.cupDark);
  g.where((x, y) => y > 10.6 || Math.abs(x) > 3.6, C.cup);
  g.box(-4.8, 0, -1, -4.2, 8, 1, C.woodDark); // arms
  g.box(4.2, 0, -1, 4.8, 8, 1, C.woodDark);
  return g;
}
