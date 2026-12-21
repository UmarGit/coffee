/**
 * The 3D café. One continuous world laid out left to right, one station per chapter.
 * Chapters 1–3 (making the coffee) aren't shown directly: they play as a film, projected onto a
 * screen in a little cinema where frog and sparrow sit in the front row watching themselves.
 *   0 hello   (frog on his turntable)
 *   1 beans   (a sack, a bowl, a sparrow doing the fetching)
 *   2 brew    (an espresso machine with opinions)
 *   3 art     (a row of latte art attempts)
 *   4 the cup (frog offers his cup; the camera dives into it)
 * The page calls setStory(t), t = chapter + progress through it, and everything follows.
 */
import * as THREE from "three";
import {
  sculptFrog, sculptSparrow, sculptDisc, sculptBoard, sculptSack, sculptBowl, sculptMachine, sculptArtCup,
  meshOf, CUBE, UNIT, RES, v, EYE, CUP, NECK, SPARROW_EYE, C, MACHINE_SPOUT, MACHINE_CUP, type LatteArt,
  sculptProjector, sculptReel, sculptCurtain, sculptStool, sculptSeat, PROJECTOR_LENS, REELS, STOOL_TOP,
} from "./models";
import { FILM, type FilmCard } from "../../content/story";
import { artCells } from "../../pixel/art";

export type Mode = "idle" | "ask" | "yay" | "aww";
export type Who = "frog" | "sparrow" | "machine";
type V3 = [number, number, number];
type Shot = { pos: V3; look: V3; shift: [number, number] };

/** Where each station is, along x (world units). */
export const STATION = { hero: 0, beans: 4.8, brew: 9.6, art: 15.4, cup: 21.2 };
export const ART: LatteArt[] = ["puddle", "blob", "sparrow", "tiny", "frog"];
const ART_X = ART.map((_, i) => STATION.art - 2.6 + i * 1.3);
const ART_Z = 0.35;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const smooth = (a: number, b: number, t: number) => { const x = clamp01((t - a) / (b - a)); return x * x * (3 - 2 * x); };
const mixV = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const mixShot = (a: Shot, b: Shot, t: number): Shot => ({ pos: mixV(a.pos, b.pos, t), look: mixV(a.look, b.look, t), shift: [lerp(a.shift[0], b.shift[0], t), lerp(a.shift[1], b.shift[1], t)] });

/** Art chapter: which cup is in focus (i), how far through it (frac), and the smooth position (at). */
export function artFocus(u: number) {
  const s = clamp01((u - 0.08) / 0.84) * ART.length;
  const i = Math.min(ART.length - 1, Math.floor(s));
  const frac = s - i;
  const move = i < ART.length - 1 ? smooth(0.8, 1, frac) : 0;
  return { i, frac, at: i + move, moving: move > 0 && move < 1 };
}

export function createWorld(canvas: HTMLCanvasElement, opts: { onBoop?: (who: Who) => void; onFrame?: () => void } = {}) {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.02, 80);

  scene.add(new THREE.HemisphereLight("#fff4e2", "#7a5236", 1.25));
  const key = new THREE.DirectionalLight("#fff1dc", 2.4);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = key.shadow.camera.bottom = -3;
  key.shadow.camera.right = key.shadow.camera.top = 3;
  key.shadow.bias = -0.0008;
  scene.add(key, key.target);
  const rim = new THREE.DirectionalLight("#ffd29a", 1.1);
  rim.position.set(4, 3, -4);
  scene.add(rim);

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 30), new THREE.ShadowMaterial({ opacity: 0.2 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(8, -0.17, 0);
  floor.receiveShadow = true;
  scene.add(floor);

  /* ---- the set ---- */
  const root = new THREE.Group(); // the whole world, measured in cubes
  root.scale.setScalar(UNIT);
  scene.add(root);
  // each station's props, so the ones that aren't in the shot can be hidden
  const stations = { hero: new THREE.Group(), beans: new THREE.Group(), brew: new THREE.Group(), art: new THREE.Group(), cup: new THREE.Group() };
  Object.values(stations).forEach((g) => root.add(g));
  const place = <T extends THREE.Object3D>(obj: T, x: number, z = 0, into: THREE.Object3D = root) => { obj.position.set(x / UNIT, 0, z / UNIT); into.add(obj); return obj; };

  place(meshOf(sculptDisc()), STATION.hero, 0, stations.hero);
  place(meshOf(sculptDisc(13)), STATION.beans, 0, stations.beans);
  place(meshOf(sculptDisc(13)), STATION.brew, 0, stations.brew);
  place(meshOf(sculptBoard(36, 13)), STATION.art, 0, stations.art);
  place(meshOf(sculptDisc()), STATION.cup, 0, stations.cup);

  const SACK: V3 = [STATION.beans + 0.62, 0, -0.25];
  const BOWL: V3 = [STATION.beans + 0.15, 0, 0.62];
  place(meshOf(sculptSack()), SACK[0], SACK[2], stations.beans);
  place(meshOf(sculptBowl()), BOWL[0], BOWL[2], stations.beans);
  const beanMat = new THREE.MeshStandardMaterial({ color: C.bean, roughness: 0.45 });
  const pile = new THREE.InstancedMesh(CUBE, beanMat, 6);
  pile.castShadow = true;
  [[0, 0], [1.2, 0.4], [-1, 0.6], [0.4, -1.1], [-0.6, -0.7], [0.2, 0.3]].forEach(([x, z], i) =>
    pile.setMatrixAt(i, new THREE.Matrix4().compose(
      new THREE.Vector3(x * RES, (i === 5 ? 1.6 : 1) * RES, z * RES),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), i * 1.3),
      new THREE.Vector3(1.35, 0.85, 0.95))));
  pile.count = 0;
  place(pile, BOWL[0], BOWL[2], stations.beans);

  const machine = place(new THREE.Group(), STATION.brew + 0.55, -0.15, stations.brew);
  const machineBody = meshOf(sculptMachine());
  machine.add(machineBody);
  const drop = new THREE.Mesh(CUBE, new THREE.MeshStandardMaterial({ color: C.coffee, roughness: 0.3 }));
  drop.scale.set(0.6, 0.9, 0.6);
  machine.add(drop);
  const puffs = Array.from({ length: 6 }, (_, i) => {
    const m = new THREE.Mesh(CUBE, new THREE.MeshStandardMaterial({ color: "#ffffff", transparent: true, roughness: 1 }));
    m.userData.phase = i / 6;
    machine.add(m);
    return m;
  });

  const artCups = ART.map((a, i) => place(meshOf(sculptArtCup(a, i % 2 ? C.white : C.cup)), ART_X[i], ART_Z, stations.art));

  /* ---- frog ---- */
  const f = sculptFrog();
  function makeFrog() {
    const frog = new THREE.Group(); // where he stands; turns when dragged
    const inner = new THREE.Group(); // hops and squashes
    const body = meshOf(f.body);
    const cup = meshOf(f.cup, [0, v(CUP.y), v(CUP.z)], 1.04);
    const head = meshOf(f.head, [0, v(NECK), 0]);
    const eyes = f.eyes.map((g, i) => meshOf(g, [v(i ? EYE.x : -EYE.x), v(EYE.y), v(EYE.z)], 1.05));
    eyes.forEach((e) => { e.position.sub(head.position); head.add(e); });
    inner.add(body, cup, head);
    frog.add(inner);
    return { frog, inner, body, cup, head, eyes };
  }
  const F = makeFrog();
  const { frog, inner: frogInner, body, cup, head, eyes: frogEyes } = F;
  root.add(frog);

  /* ---- sparrow ---- */
  const s = sculptSparrow();
  function makeSparrow() {
    const sparrow = new THREE.Group();
    const eyes = s.eyes.map((g, i) => meshOf(g, [v(i ? SPARROW_EYE.x : -SPARROW_EYE.x), v(SPARROW_EYE.y), v(SPARROW_EYE.z)], 1.06));
    sparrow.add(meshOf(s.body), ...eyes);
    return { sparrow, eyes };
  }
  const { sparrow, eyes: sEyes } = makeSparrow();
  root.add(sparrow);
  const carried = new THREE.Mesh(CUBE, beanMat); // the one bean it's bringing
  carried.scale.set(1.35, 0.85, 0.95);
  carried.position.set(0, v(3.2), v(3.4));
  sparrow.add(carried);
  // seat it on the head without any cubes sharing a spot (shared spots flicker)
  const seatZ = v(-0.9);
  let seatY = v(17.7);
  const clash = (dy: number) => [...s.body.m.values()].some((q) => {
    const x = q.x, y = q.y + dy, z = q.z + seatZ;
    return !!(f.head.get(x, y, z) || f.eyes.some((e) => e.get(x, y, z)));
  });
  while (clash(seatY) && seatY < v(24)) seatY++;
  const SEAT = new THREE.Vector3(0, seatY - v(NECK), seatZ); // in head space

  // steam off frog's cup
  const steam = Array.from({ length: 3 }, (_, i) => {
    const m = new THREE.Mesh(CUBE, new THREE.MeshStandardMaterial({ color: "#ffffff", transparent: true, roughness: 1 }));
    m.userData.phase = i / 3;
    cup.add(m);
    return m;
  });

  // coffee beans, for celebrating, around the last station
  const BEANS = 70;
  const beanMesh = place(new THREE.InstancedMesh(CUBE, beanMat, BEANS), STATION.cup, 0, stations.cup);
  beanMesh.castShadow = true;
  beanMesh.count = 0;
  type Bean = { x: number; y: number; z: number; vy: number; rot: number; bounced: boolean };
  let beans: Bean[] = [];
  function rainBeans() {
    beans = [];
    while (beans.length < BEANS) {
      const a = Math.random() * Math.PI * 2, r = (2 + Math.random() * 8.5) * RES;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (Math.abs(x) < 6.5 * RES && z > -5 * RES && z < 9 * RES) continue;
      beans.push({ x, z, y: still ? 0.2 : v(22) + Math.random() * v(40), vy: 0, rot: Math.random() * Math.PI, bounced: still });
    }
    beanMesh.count = BEANS;
  }
  const bm = new THREE.Matrix4(), bq = new THREE.Quaternion(), bs = new THREE.Vector3(1.35, 0.85, 0.95), bp = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  function stepBeans(dt: number) {
    if (!beanMesh.count) return;
    beans.forEach((b, i) => {
      if (b.y > 0.2 || b.vy > 0) {
        b.vy -= 110 * dt; b.y += b.vy * dt;
        if (b.y <= 0.2) { b.y = 0.2; b.vy = b.bounced ? 0 : -b.vy * 0.3; b.bounced = true; }
      }
      bm.compose(bp.set(b.x, b.y, b.z), bq.setFromAxisAngle(UP, b.rot), bs);
      beanMesh.setMatrixAt(i, bm);
    });
    beanMesh.instanceMatrix.needsUpdate = true;
  }

  /* ---- state ---- */
  let mode: Mode = "idle", modeAt = 0;
  let story = 0;
  let answered = false;
  let spin = 0, spinVel = 0, dragging = false, lastX = 0, downX = 0, downY = 0, lastT = 0;
  let look = { x: 0, y: 0 };
  let frogHopAt = -1e9, sparrowHopAt = -1e9, frogBlinkAt = 1800, sparrowBlinkAt = 900;
  let active = false;

  function setMode(m: Mode) {
    if (m === mode) return;
    mode = m; modeAt = performance.now();
    if (m === "yay") { rainBeans(); frogHopAt = modeAt; }
    if (m === "idle" || m === "ask") beanMesh.count = 0;
  }

  /* ---- input: drag to spin frog, tap to boop ---- */
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  canvas.addEventListener("pointerdown", (e) => { dragging = !filmOn; lastX = downX = e.clientX; downY = e.clientY; lastT = performance.now(); });
  addEventListener("pointermove", (e) => {
    look = { x: (e.clientX / innerWidth) * 2 - 1, y: (e.clientY / innerHeight) * 2 - 1 };
    if (!dragging) return;
    const now = performance.now(), dx = e.clientX - lastX;
    spin += dx * 0.012;
    spinVel = (dx * 0.012) / Math.max(0.016, (now - lastT) / 1000);
    lastX = e.clientX; lastT = now;
  });
  canvas.addEventListener("pointercancel", () => (dragging = false));
  canvas.addEventListener("pointerup", (e) => {
    dragging = false;
    if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
    spinVel = 0;
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, filmOn ? cinemaCam : camera);
    const now = performance.now();
    // in the cinema you can boop the two in the front row
    if (ray.intersectObject(filmOn ? fan.sparrow : sparrow, true).length) { sparrowHopAt = now; sparrowBlinkAt = now + 60; opts.onBoop?.("sparrow"); }
    else if (ray.intersectObject(filmOn ? fan.frog : frog, true).length) { frogHopAt = now; frogBlinkAt = now + 80; opts.onBoop?.("frog"); }
    else if (!filmOn && ray.intersectObject(machine, true).length) opts.onBoop?.("machine");
  });

  /* ---- camera shots ---- */
  let W = 1, H = 1;
  let VW = 1, VH = 1; // the frame being shot: the page, or the film (which has the screen's shape)
  const tall = () => VW / VH < 0.8;
  const heroShot = (): Shot => tall()
    ? { pos: [0, 2.25, 8.4], look: [0, 1.05, 0], shift: [0, -0.1] }
    : { pos: [0, 2.3, 6.5], look: [0, 1.0, 0], shift: [0, -0.02] };
  const stationShot = (x: number): Shot => tall()
    ? { pos: [x, 2.8, 10.2], look: [x, 1.1, 0], shift: [0, 0.04] }
    : { pos: [x, 2.3, 6.8], look: [x, 1.05, 0], shift: [0, 0] };
  const artShot = (x: number): Shot => tall()
    ? { pos: [x, 5.4, 8.4], look: [x, 1.35, -0.4], shift: [0, 0.04] }
    : { pos: [x, 3.9, 5.8], look: [x, 1.3, -0.4], shift: [0, 0] };
  const reactionShot = (): Shot => tall()
    ? { pos: [STATION.cup, 2.7, 11.6], look: [STATION.cup, 1.15, 0], shift: [0, 0.25] }
    : { pos: [STATION.cup, 2.0, 6.4], look: [STATION.cup, 1.0, 0], shift: [0.21, 0] };
  const artCamX = (u: number) => { const a = artFocus(u); const i = Math.floor(a.at); return lerp(ART_X[i], ART_X[Math.min(i + 1, ART.length - 1)], a.at - i); };
  const cupTop = new THREE.Vector3();
  const diveInto = (): Shot => { const ct: V3 = [cupTop.x, cupTop.y, cupTop.z]; return { pos: [ct[0], ct[1] + 0.34, ct[2] + 0.22], look: ct, shift: [0, 0] }; };
  function shotOf(k: number, u: number): Shot {
    if (k <= 0) return mixShot(heroShot(), diveInto(), ease(smooth(0.12, 0.92, u))); // into frog's latte, for the pitch
    if (k === 1) return stationShot(STATION.beans + 0.1);
    if (k === 2) return stationShot(STATION.brew + 0.05);
    if (k === 3) return artShot(artCamX(u));
    // 4: look at frog, then dive into his cup
    const start = stationShot(STATION.cup);
    return mixShot(start, diveInto(), ease(smooth(0.5, 0.96, u)));
  }
  function applyShot(sh: Shot) {
    camera.aspect = VW / VH;
    camera.position.set(...sh.pos);
    camera.lookAt(...sh.look);
    if (sh.shift[0] || sh.shift[1]) camera.setViewOffset(VW, VH, -sh.shift[0] * VW, sh.shift[1] * VH, VW, VH);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    key.position.set(sh.look[0] - 3, 6, 5);
    key.target.position.set(sh.look[0], 0, 0);
  }
  function resize() {
    W = canvas.clientWidth || innerWidth;
    H = canvas.clientHeight || innerHeight;
    renderer.setSize(W, H, false);
    layoutCinema();
    if (!active) frame();
  }


  /* ---- the cinema: chapters 1–3 play as a film, projected onto a screen ---- */
  let filmOn = false, cardUp = false, cardId: FilmCard | null = null;
  const cinema = new THREE.Scene();
  const cinemaCam = new THREE.PerspectiveCamera(32, 1, 0.05, 60);
  const ROOM = new THREE.Color("#24170f"), FILM_BG = new THREE.Color("#f3e6cf");
  cinema.add(new THREE.HemisphereLight("#ffe9cc", "#2a1a12", 0.7));
  const screenLight = new THREE.DirectionalLight("#ffe7c2", 1.5); // the screen lights the room
  screenLight.position.set(0, 2.6, -1);
  screenLight.target.position.set(0, 0.6, 6);
  const sideLight = new THREE.DirectionalLight("#ffd19a", 0.9);
  sideLight.position.set(3, 5, 8);
  cinema.add(screenLight, screenLight.target, sideLight);
  const cRoot = new THREE.Group();
  cRoot.scale.setScalar(UNIT);
  cinema.add(cRoot);

  const SCREEN = { y: 2.5, h: 2.6 };
  let SW = 4.16, FA = 1.6; // screen width, film aspect
  const rt = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, samples: 4 });
  const cardCanvas = document.createElement("canvas");
  const cardTex = new THREE.CanvasTexture(cardCanvas);
  cardTex.colorSpace = THREE.SRGBColorSpace;
  const filmMat = new THREE.ShaderMaterial({
    uniforms: {
      map: { value: rt.texture }, card: { value: cardTex }, cardMix: { value: 0 },
      burn: { value: 0 }, time: { value: 0 }, still: { value: still ? 1 : 0 },
    },
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `
      uniform sampler2D map; uniform sampler2D card;
      uniform float cardMix, burn, time, still;
      varying vec2 vUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main() {
        float f = floor(time * 18.0), moving = 1.0 - still;
        vec2 uv = vUv + vec2(0.0, (hash(vec2(f, 1.0)) - 0.5) * 0.002 * moving); // the gate wobbles
        vec3 c = mix(texture2D(map, uv).rgb, texture2D(card, uv).rgb, cardMix);
        float l = dot(c, vec3(0.299, 0.587, 0.114));
        c = mix(c, vec3(l) * vec3(1.08, 0.97, 0.8), 0.16); // an old, warm print
        c *= 0.95 + 0.06 * hash(vec2(f, 7.0)) * moving; // flicker
        c += (hash(vUv * vec2(913.0, 577.0) + f) - 0.5) * 0.05 * moving; // grain
        if (hash(vec2(f, 3.0)) > 0.84 && moving > 0.5) c += smoothstep(0.0016, 0.0, abs(vUv.x - hash(vec2(f, 5.0)))) * 0.22; // a scratch
        vec2 d = vUv - 0.5;
        c *= 1.0 - dot(d, d) * 0.85;
        c = mix(c, vec3(1.0, 0.86, 0.66), burn);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), filmMat);
  screen.position.set(0, SCREEN.y, 0);
  const screenFrame = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 0.06), new THREE.MeshStandardMaterial({ color: "#3a2419", roughness: 0.8 }));
  screenFrame.position.set(0, SCREEN.y, -0.05);
  const cFloor = new THREE.Mesh(new THREE.PlaneGeometry(40, 30), new THREE.MeshStandardMaterial({ color: "#3b281c", roughness: 1 }));
  cFloor.rotation.x = -Math.PI / 2;
  cFloor.position.set(0, -0.17, 8);
  cinema.add(screen, screenFrame, cFloor);
  const curtainL = meshOf(sculptCurtain(7, 48)), curtainR = meshOf(sculptCurtain(7, 48)), valance = meshOf(sculptCurtain(52, 6));
  cRoot.add(curtainL, curtainR, valance);

  // the front row: frog and sparrow, watching themselves
  const fan = { ...makeFrog(), ...makeSparrow(), bird: null as unknown as THREE.Group };
  fan.bird = fan.sparrow;
  fan.frog.rotation.y = Math.PI;
  cRoot.add(fan.frog, fan.sparrow);
  let fanHome: V3 = [0, 0, 0];
  // they're in the middle of a row of seats; only their heads show over the seat backs
  const SEATS = 7, seatGeo = sculptSeat();
  const seats = Array.from({ length: SEATS }, () => { const m = meshOf(seatGeo); cRoot.add(m); return m; });

  const projector = new THREE.Group();
  projector.add(meshOf(sculptStool()));
  const projBody = meshOf(sculptProjector());
  projBody.position.y = v(STOOL_TOP);
  projector.add(projBody);
  const reels = REELS.map((r) => {
    const mount = new THREE.Group();
    mount.position.set(0, v(STOOL_TOP + r.y), v(r.z));
    mount.rotation.z = Math.PI / 2;
    const reel = meshOf(sculptReel());
    mount.add(reel);
    projector.add(mount);
    return reel;
  });
  projector.rotation.y = Math.PI;
  cRoot.add(projector);

  // the beam, and dust floating in it
  const beamGeo = new THREE.BufferGeometry();
  beamGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(15), 3));
  beamGeo.setAttribute("color", new THREE.BufferAttribute(new Float32Array([1, 1, 1, 0.22, 0.22, 0.22, 0.22, 0.22, 0.22, 0.22, 0.22, 0.22, 0.22, 0.22, 0.22]), 3));
  beamGeo.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 1]);
  const beamMat = new THREE.MeshBasicMaterial({ color: "#ffe6bd", vertexColors: true, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  cinema.add(new THREE.Mesh(beamGeo, beamMat));
  const lens = new THREE.Vector3();
  const DUST = 70;
  const dustPos = new Float32Array(DUST * 3);
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
  const dust = Array.from({ length: DUST }, () => ({ s: 0.15 + Math.random() * 0.8, a: Math.random(), b: Math.random(), ph: Math.random() * 6 }));
  cinema.add(new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: "#fff2d8", size: 0.016, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })));

  type Pose = { pos: V3; look: V3 };
  let seatPose: Pose = { pos: [0, 2.2, 6.4], look: [0, 2.3, 0] }, fillPose: Pose = seatPose;
  function layoutCinema() {
    const A = W / H, narrow = A < 0.8, t16 = Math.tan(THREE.MathUtils.degToRad(16));
    FA = narrow ? 0.75 : Math.min(1.78, Math.max(1.25, A));
    SW = SCREEN.h * FA;
    screen.scale.set(SW, SCREEN.h, 1);
    screenFrame.scale.set(SW + 0.14, SCREEN.h + 0.14, 1);
    curtainL.position.set((-SW / 2 - 0.62) / UNIT, 0, 0.1 / UNIT);
    curtainR.position.set((SW / 2 + 0.62) / UNIT, 0, 0.1 / UNIT);
    valance.position.set(0, (SCREEN.y + SCREEN.h / 2 + 0.1) / UNIT, 0.22 / UNIT);
    // a phone is narrow, so the front row is drawn smaller there
    const fs = narrow ? 0.55 : 1;
    fanHome = narrow ? [-0.42, -0.35 * fs, 1.9] : [-SW / 2 + 1.15, -0.35, 1.7];
    fan.frog.scale.setScalar(fs);
    fan.bird.scale.setScalar(fs);
    seats.forEach((m, i) => { m.scale.setScalar(fs); m.position.set((fanHome[0] + (i - 3) * 0.95 * fs) / UNIT, -0.17 / UNIT, (fanHome[2] + 0.5 * fs) / UNIT); });
    projector.scale.setScalar(fs);
    projector.position.set((narrow ? 0.5 : SW / 2 - 0.7) / UNIT, -0.17 / UNIT, (narrow ? 2.6 : 3.3) / UNIT);
    cinema.updateMatrixWorld(true);
    projBody.localToWorld(lens.set(0, v(PROJECTOR_LENS.y), v(PROJECTOR_LENS.z)));
    const bp = beamGeo.attributes.position as THREE.BufferAttribute;
    bp.setXYZ(0, lens.x, lens.y, lens.z);
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([x, y], i) => bp.setXYZ(i + 1, (x * SW) / 2, SCREEN.y + (y * SCREEN.h) / 2, 0.01));
    bp.needsUpdate = true;
    beamGeo.computeBoundingSphere();
    // where we sit, and how close to get so the screen fills the page
    if (narrow) { const d = (SW + 0.6) / A / (2 * t16); seatPose = { pos: [0, 2.7, d], look: [0, 1.9, 0] }; }
    else seatPose = { pos: [0.1, 2.85, 7.4], look: [0, 2.3, 0] };
    const fill = Math.min(SCREEN.h / (2 * t16), SW / (2 * t16 * A)) * 0.97;
    fillPose = { pos: [0, SCREEN.y, fill], look: [0, SCREEN.y, 0] };
    const pr = renderer.getPixelRatio();
    const rh = Math.round(Math.min(1400, narrow ? (W * pr * 0.85) / FA : H * pr * 0.75));
    rt.setSize(Math.round(rh * FA), rh);
    if (cardId) drawCard(cardId);
  }

  // title cards, drawn on a canvas in the site's fonts
  const css = getComputedStyle(document.documentElement);
  const fontOf = (name: string) => css.getPropertyValue(name).trim() || "serif";
  function drawCard(id: FilmCard) {
    const c = FILM[id];
    const h = 720, w = Math.round(h * FA);
    cardCanvas.width = w; cardCanvas.height = h;
    const x = cardCanvas.getContext("2d")!;
    x.fillStyle = "#1e140e"; x.fillRect(0, 0, w, h);
    x.strokeStyle = "rgba(239, 226, 203, .8)";
    x.lineWidth = 5; x.strokeRect(34, 34, w - 68, h - 68);
    x.lineWidth = 2; x.strokeRect(50, 50, w - 100, h - 100);
    const big = Math.min(h * 0.16, w * 0.105), cx = w / 2;
    let y = h * 0.4;
    if (c.icon) {
      // a little latte, from above
      const r = big * 0.62, iy = h * 0.27;
      y = h * 0.47;
      x.fillStyle = "#8db09b"; x.beginPath(); x.arc(cx, iy, r * 1.18, 0, Math.PI * 2); x.fill();
      x.fillStyle = "#5a3725"; x.beginPath(); x.arc(cx, iy, r, 0, Math.PI * 2); x.fill();
      const px = (r * 1.25) / 7;
      for (const [gx, gy, col] of artCells(c.icon)) { x.fillStyle = col; x.fillRect(cx + (gx - 3.5) * px, iy + (gy - 3.5) * px, px + 0.5, px + 0.5); }
    }
    x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = "#efe2cb";
    x.globalAlpha = 0.75;
    x.font = `400 ${Math.round(big * 0.24)}px ${fontOf("--pixel")}`;
    (x as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${Math.round(big * 0.04)}px`;
    x.fillText(c.top.toUpperCase(), cx, y);
    (x as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = "0px";
    x.globalAlpha = 1;
    x.font = `italic 400 ${Math.round(big)}px ${fontOf("--serif")}`;
    x.fillText(c.big, cx, y + big * 0.78);
    if (c.bottom) {
      x.globalAlpha = 0.7;
      x.font = `700 ${Math.round(big * 0.22)}px ${fontOf("--round")}`;
      x.fillText(c.bottom, cx, y + big * 1.55);
      x.globalAlpha = 1;
    }
    cardTex.needsUpdate = true;
  }
  document.fonts?.ready.then(() => { if (cardId) drawCard(cardId); if (!active) frame(); });

  function stepCinema(k: number, u: number, t: number, now: number) {
    // which title card is up
    let id: FilmCard | null = null, mix = 0;
    if (u < 0.2) { id = (["beans", "brew", "art"] as const)[k - 1]; mix = 1 - smooth(0.16, 0.2, u); }
    if (k === 3 && u > 0.84) { id = "end"; mix = smooth(0.84, 0.88, u); }
    if (id && id !== cardId) { cardId = id; drawCard(id); }
    cardUp = mix > 0.04;
    filmMat.uniforms.cardMix.value = mix;
    filmMat.uniforms.burn.value = k === 3 ? smooth(0.93, 1, u) : 0;
    filmMat.uniforms.time.value = t;

    // the camera sits in the room, then at the very end walks right into the screen
    const push = k === 3 ? ease(smooth(0.86, 1, u)) : 0;
    cinemaCam.aspect = W / H;
    cinemaCam.position.set(...mixV(seatPose.pos, fillPose.pos, push));
    cinemaCam.lookAt(...mixV(seatPose.look, fillPose.look, push));
    cinemaCam.updateProjectionMatrix();

    reels.forEach((r, i) => (r.rotation.y = still ? 0 : -t * (i ? 2.4 : 1.9)));
    beamMat.opacity = 0.15 + (still ? 0 : Math.random() * 0.025);
    dust.forEach((d, i) => {
      const q = still ? d.s : (d.s + t * 0.006) % 1;
      const tx = (d.a - 0.5) * SW * 0.9, ty = SCREEN.y + (d.b - 0.5) * SCREEN.h * 0.9;
      dustPos[i * 3] = lerp(lens.x, tx, q) + (still ? 0 : Math.sin(t * 0.4 + d.ph) * 0.03);
      dustPos[i * 3 + 1] = lerp(lens.y, ty, q) + (still ? 0 : Math.sin(t * 0.3 + d.ph * 2) * 0.03);
      dustPos[i * 3 + 2] = lerp(lens.z, 0.02, q);
    });
    dustGeo.attributes.position.needsUpdate = true;

    // the front row reacts: leans away from the shaking machine, jumps at the ding, leans in for the art
    let lift = 0, lean = 0, look = 0, sLift = 0, sLean = 0;
    if (!still) {
      lift = hop(frogHopAt, now).lift * v(3);
      sLift = Math.max(0, Math.sin(t * 3)) * 0.35 + hop(sparrowHopAt, now, 480).lift * v(2.6);
      if (k === 2 && u > 0.35 && u < 0.8) { lean = -0.12; sLean = -0.35; }
      if (k === 2 && u > 0.8 && u < 0.88) { const j = Math.sin(((u - 0.8) / 0.08) * Math.PI); lift = Math.max(lift, j * v(2.5)); sLift += j * v(2.6); }
      if (k === 3 && u > 0.2) look = 0.22;
    }
    fan.frog.position.set(fanHome[0] / UNIT, fanHome[1] / UNIT + lift, fanHome[2] / UNIT);
    fan.inner.rotation.x = lean;
    fan.head.rotation.set(-look, still ? 0 : Math.sin(t * 0.7) * 0.08, 0);
    cRoot.updateMatrixWorld(true);
    const seat = cRoot.worldToLocal(fan.head.localToWorld(SEAT.clone()));
    fan.bird.position.set(seat.x, seat.y + sLift * fan.bird.scale.y, seat.z);
    fan.bird.rotation.set(sLean, Math.PI, 0);
  }

  /* ---- where frog stands in each chapter ---- */
  function frogSpot(k: number, u: number): V3 {
    if (k <= 0) return [STATION.hero, 0, 0];
    if (k === 1) return [STATION.beans - 0.6, 0, 0];
    if (k === 2) return [STATION.brew - 0.75 - smooth(0.4, 0.75, u) * 0.3, 0, 0.1];
    if (k === 3) { const x = artCamX(u); return [x, 0, -1.05]; }
    return [STATION.cup, 0, 0];
  }

  /* ---- animation ---- */
  let last = performance.now();
  function hop(start: number, now: number, len = 620) {
    const p = (now - start) / len;
    if (p < 0 || p >= 1) return { lift: 0, squash: 1 };
    if (p < 0.2) return { lift: 0, squash: 1 - 0.16 * Math.sin((p / 0.2) * Math.PI) };
    const q = (p - 0.2) / 0.8;
    return { lift: Math.sin(q * Math.PI), squash: 1 + 0.06 * Math.sin(q * Math.PI) };
  }
  const towards = (a: number, b: number, k: number) => a + (b - a) * k;
  const tmp = new THREE.Vector3();
  const sackTop = new THREE.Vector3(SACK[0] / UNIT, v(6.4), SACK[2] / UNIT);
  const bowlTop = new THREE.Vector3(BOWL[0] / UNIT, v(1.6), BOWL[2] / UNIT);
  const onBowl = bowlTop.clone().add(new THREE.Vector3(0, v(1.2), 0));

  function frame() {
    const now = performance.now();
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    const t = now / 1000;
    const since = now - modeAt;
    const k = Math.min(4, Math.floor(story));
    const u = story >= 5 ? 1 : story - k;
    // the start of each film chapter: hop over to the next station (the cup comes after a cut)
    const travel = k >= 1 && k < 4 ? clamp01(u / 0.2) : 1;
    filmOn = story >= 1 && story < 4;
    VW = filmOn ? FA : W; VH = filmOn ? 1 : H;
    const tp = ease(travel);

    /* frog: where, hops, spin */
    const from = k >= 1 ? frogSpot(k - 1, 1) : frogSpot(0, 0);
    const to = frogSpot(k, u);
    frog.position.set(lerp(from[0], to[0], tp) / UNIT, 0, lerp(from[2], to[2], tp) / UNIT);
    if (!dragging) {
      const target = Math.round(spin / (Math.PI * 2)) * Math.PI * 2;
      if (still) { spin = target; spinVel = 0; } else { spinVel += ((target - spin) * 14 - spinVel * 4.2) * dt; spin += spinVel * dt; }
    }
    frog.rotation.y = spin;
    let lift = 0, squash = 1;
    if (!still) {
      if (travel < 1 && travel > 0) { const h = Math.abs(Math.sin(tp * Math.PI * 3)); lift = h * v(3.2); squash = 1 + h * 0.05; }
      if (k === 3) { const a = artFocus(u); if (a.moving) lift = Math.abs(Math.sin((a.at - Math.floor(a.at)) * Math.PI * 2)) * v(2.4); }
      if (k === 2 && u > 0.8 && u < 0.86) lift = Math.sin(((u - 0.8) / 0.06) * Math.PI) * v(2); // startled by the ding
      if (mode === "yay" && since > 2100 && now - frogHopAt > 2600) frogHopAt = now;
      if (mode === "yay" && since < 2100 && now - frogHopAt > 700) frogHopAt = now;
      const fh = hop(frogHopAt, now);
      lift = Math.max(lift, fh.lift * v(mode === "yay" ? 5 : 3.5));
      if (fh.squash !== 1) squash = fh.squash;
    }
    frogInner.position.y = lift;
    frogInner.scale.set(2 - squash, squash, 2 - squash);
    const breathe = still ? 0 : Math.sin(t * 2.2) * 0.012;
    body.scale.set(1 - breathe * 0.5, 1 + breathe, 1 - breathe * 0.5);

    // head: looks at you; leans away from the shaking machine; looks down at the cups; droops when sad
    const toYou = -Math.atan2(Math.sin(spin), Math.cos(spin));
    let yaw = THREE.MathUtils.clamp(toYou + look.x * 0.45, -0.7, 0.7), pitch = look.y * 0.16;
    if (k === 2 && u > 0.35 && u < 0.8) { yaw = -0.3; pitch = -0.08; }
    if (k === 3 && travel >= 1) { yaw = 0; pitch = 0.3; }
    if (mode === "ask") pitch = -0.07 + look.y * 0.08;
    if (mode === "aww") { yaw = 0; pitch = since < 2400 || since > 4600 ? 0.26 : 0.12; }
    const kk = Math.min(1, dt * (mode === "aww" ? 2.5 : 5));
    head.rotation.y = towards(head.rotation.y, still ? 0 : yaw, kk);
    head.rotation.x = towards(head.rotation.x, pitch, kk);
    head.rotation.z = still ? 0 : Math.sin(t * 1.1) * 0.03;

    let lid = 1;
    if (!still && now > frogBlinkAt) {
      if (now - frogBlinkAt < 130) lid = 0.12;
      else frogBlinkAt = now + 2200 + Math.random() * 2800 + (Math.random() < 0.25 ? -2000 : 0);
    }
    let eyeY = mode === "aww" ? 0.55 : 1;
    if (k === 2 && u > 0.55 && u < 0.8) eyeY = 0.25; // squeezing his eyes shut
    const eyeS = mode === "ask" || mode === "yay" ? 1.12 + (still ? 0 : Math.sin(t * 6) * 0.02) : 1;
    frogEyes.forEach((e) => e.scale.set(eyeS, Math.min(lid, eyeY) * eyeS, eyeS));

    // his cup: held, offered to you at the end, sipped bravely after a "no"
    const offer = k === 4 ? smooth(0.22, 0.46, u) : 0;
    const sip = mode === "aww" && since > 2400 && since < 4600 ? Math.sin(((since - 2400) / 2200) * Math.PI) : 0;
    cup.position.set(0, v(CUP.y) + offer * v(1.2) + sip * v(4.4), v(CUP.z) + offer * v(4.5) + sip * v(0.8));
    cup.rotation.x = -sip * 0.55;
    steam.forEach((m) => {
      const q = still ? 0.4 : (t * 0.45 + m.userData.phase) % 1;
      m.position.set(Math.sin(q * 6 + m.userData.phase * 9) * 0.6 * RES, (1.8 + q * 2.6) * RES, 0.6 * RES);
      m.scale.setScalar(0.9 * (1 - q * 0.5));
      (m.material as THREE.MeshStandardMaterial).opacity = Math.sin(q * Math.PI) * 0.6;
    });
    root.updateMatrixWorld(true);

    /* sparrow: perched, or fetching beans one at a time */
    const seat = root.worldToLocal(head.localToWorld(SEAT.clone()));
    let sp = seat.clone(), sYaw = head.rotation.y + spin, sRoll = 0, carrying = false, beansIn = k >= 2 ? 6 : 0, perched = true;
    if (k === 1 && u >= 0.26 && u < 0.84) {
      const TRIPS = 6, sT = ((u - 0.26) / 0.58) * TRIPS, trip = Math.floor(sT), p = sT - trip;
      const back = p >= 0.5, q = ease(back ? (p - 0.5) * 2 : p * 2);
      const a = back ? sackTop : trip === 0 ? seat : bowlTop;
      const b = back ? bowlTop : sackTop;
      sp = a.clone().lerp(b, q);
      sp.y += Math.sin(q * Math.PI) * v(5) * (1 - (trip / TRIPS) * 0.8); // lower and lower: getting tired
      carrying = back; beansIn = trip; perched = false;
      sYaw = back ? -1.1 : 1.1;
    } else if (k === 1 && u >= 0.84) {
      sp = onBowl.clone(); sRoll = (Math.PI / 2) * smooth(0.84, 0.88, u); beansIn = 6; perched = false; sYaw = 0.3; // flat out on the beans
    } else if (k === 2 && travel < 1) {
      sp = onBowl.clone().lerp(seat, tp); sp.y += Math.sin(travel * Math.PI) * v(6); perched = false;
    }
    pile.count = beansIn;
    carried.visible = carrying;
    let sLift = 0, sSquash = 1, sSpin = 0, sLean = 0;
    if (!still) {
      if (perched) sLift = Math.max(0, Math.sin(t * (mode === "ask" ? 7 : 3.2))) * 0.35;
      else if (!sRoll) sLift = Math.sin(t * 22) * 0.5; // flapping
      const b = hop(sparrowHopAt, now, 480);
      sLift += b.lift * v(2.6); if (b.squash !== 1) sSquash = b.squash;
      if (mode === "yay") {
        const loops = Math.floor(Math.max(0, since - 150) / 900);
        const h2 = since > 150 ? hop(modeAt + 150 + loops * 900, now, 700) : { lift: 0, squash: 1 };
        sLift = Math.max(sLift, h2.lift * v(2.6));
        sSpin = since > 150 ? Math.min(1, ((since - 150) % 900) / 700) * Math.PI * 2 : 0;
      }
      if (mode === "aww" && since > 500 && since < 2400) { const pat = ((since - 500) % 420) / 420; sLift = Math.sin(pat * Math.PI) * v(1.1); sLean = 0.35; }
      if (k === 2 && u > 0.35 && u < 0.8) sLean = -0.3; // leaning away from the machine
    }
    if (mode === "ask") sLean = 0.28;
    sparrow.position.set(sp.x, sp.y + sLift, sp.z);
    sparrow.scale.set(2 - sSquash, sSquash, 2 - sSquash);
    sparrow.rotation.set(sLean, sYaw + sSpin, sRoll + (still || !perched ? 0 : Math.sin(t * 1.7) * 0.12));
    let sLid = 1;
    if (!still && now > sparrowBlinkAt) {
      if (now - sparrowBlinkAt < 110) sLid = 0.15; else sparrowBlinkAt = now + 1800 + Math.random() * 3000;
    }
    if (k === 1 && u >= 0.86) sLid = 0.15; // exhausted
    sEyes.forEach((e) => (e.scale.y = sLid));

    /* the machine: shakes more and more, then *ding*, one drop */
    const shake = k === 2 && u < 0.8 ? smooth(0.3, 0.78, u) : 0;
    machineBody.rotation.z = still ? 0 : Math.sin(t * 38) * 0.05 * shake;
    machineBody.position.x = still ? 0 : Math.sin(t * 53) * 0.8 * shake;
    machineBody.position.y = (k === 2 && u >= 0.8 && u < 0.86 ? Math.sin(((u - 0.8) / 0.06) * Math.PI) : 0) * v(1.5);
    puffs.forEach((m) => {
      const q = (t * (0.6 + shake * 1.6) + m.userData.phase) % 1;
      m.visible = k === 2 && u > 0.22 && u < 0.82 && m.userData.phase < 0.25 + shake;
      m.position.set(v(-6.4) + Math.sin(q * 7) * 1.2, v(4) + q * v(7), v(2.6) + q * 2);
      m.scale.setScalar(0.8 + q * 1.6);
      (m.material as THREE.MeshStandardMaterial).opacity = Math.sin(q * Math.PI) * 0.7;
    });
    const dropT = k === 2 ? smooth(0.84, 0.92, u) : 0;
    drop.visible = dropT > 0 && dropT < 1;
    drop.position.set(0, lerp(v(MACHINE_SPOUT.y), v(MACHINE_CUP.y), dropT * dropT), v(MACHINE_SPOUT.z + 0.6));

    // art: the cup being looked at lifts a little
    const af = artFocus(u);
    artCups.forEach((c, i) => (c.position.y = k === 3 && i === af.i && !af.moving && travel >= 1 ? v(0.6) : 0));

    stepBeans(dt);

    /* camera */
    cup.localToWorld(cupTop.set(0, v(1.4), 0));
    let shot: Shot;
    if (story >= 4.72 && answered) shot = reactionShot(); // she answered once the question was up
    else if (k >= 1 && travel < 1) shot = mixShot(k === 1 ? heroShot() : shotOf(k - 1, 1), shotOf(k, u), tp);
    else shot = shotOf(k, u);
    applyShot(shot);

    if (filmOn) {
      // the café is the film: draw it into the screen's picture, then draw the cinema
      Object.values(stations).forEach((g) => (g.visible = true));
      renderer.setRenderTarget(rt);
      renderer.setClearColor(FILM_BG, 1);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      renderer.setClearColor(ROOM, 1);
      stepCinema(k, u, t, now);
      renderer.render(cinema, cinemaCam);
    } else {
      // only this station: nothing else peeks in from the sides
      stations.hero.visible = k === 0;
      stations.cup.visible = k >= 4;
      stations.beans.visible = stations.brew.visible = stations.art.visible = false;
      renderer.setClearColor(0x000000, 0);
      renderer.render(scene, camera);
    }
    opts.onFrame?.();
  }

  const proj = new THREE.Vector3();
  function toScreen(p: THREE.Vector3, cam: THREE.Camera = camera) {
    proj.copy(p).project(cam);
    return { x: ((proj.x + 1) / 2) * W, y: ((1 - proj.y) / 2) * H, behind: proj.z > 1 };
  }

  new ResizeObserver(resize).observe(canvas);
  resize();
  return {
    setStory(t: number) { story = t; if (!active) frame(); },
    setAnswered(a: boolean) { answered = a; },
    setMode,
    setActive(on: boolean) {
      if (on === active) return;
      active = on; last = performance.now();
      renderer.setAnimationLoop(on ? frame : null);
    },
    /** Where to hang a speech bubble, in CSS pixels. */
    anchor(who: Who) {
      const p = who === "frog" ? head.localToWorld(tmp.set(0, v(21) - v(NECK), 0))
        : who === "sparrow" ? sparrow.localToWorld(tmp.set(0, v(6.6), 0))
        : machine.localToWorld(tmp.set(0, v(17), 0));
      if (!filmOn) return toScreen(p);
      // in the film: where it is in the picture, then where that is on the screen
      p.project(camera);
      return toScreen(p.set(p.x * SW / 2, SCREEN.y + (p.y * SCREEN.h) / 2, 0.01), cinemaCam);
    },
    /** A title card is up (no speech bubbles over it). */
    cardUp: () => filmOn && cardUp,
    /** A still picture for the ticket image: everyone happy, facing you. */
    snapshot(w: number, h: number) {
      const pr = renderer.getPixelRatio();
      Object.values(stations).forEach((g) => (g.visible = false));
      stations.cup.visible = true;
      renderer.setRenderTarget(null);
      renderer.setClearColor(0x000000, 0);
      renderer.setPixelRatio(1);
      renderer.setSize(w, h, false);
      frog.position.set(STATION.cup / UNIT, 0, 0); frogInner.position.y = 0; frogInner.scale.set(1, 1, 1);
      frog.rotation.y = 0; head.rotation.set(0, 0, 0);
      cup.position.set(0, v(CUP.y), v(CUP.z)); cup.rotation.set(0, 0, 0);
      frogEyes.forEach((e) => e.scale.setScalar(1.12));
      root.updateMatrixWorld(true);
      sparrow.position.copy(root.worldToLocal(head.localToWorld(SEAT.clone())));
      sparrow.rotation.set(0, 0, 0); sparrow.scale.set(1, 1, 1);
      sEyes.forEach((e) => (e.scale.y = 1));
      camera.aspect = w / h; camera.clearViewOffset();
      camera.position.set(STATION.cup, 2.0, 5.6); camera.lookAt(STATION.cup, 1.0, 0);
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
      const out = document.createElement("canvas");
      out.width = w; out.height = h;
      out.getContext("2d")!.drawImage(renderer.domElement, 0, 0);
      renderer.setPixelRatio(pr);
      resize(); // the next frame puts everyone back
      return out;
    },
  };
}
export type World = ReturnType<typeof createWorld>;
