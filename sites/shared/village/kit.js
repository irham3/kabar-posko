// Hand-built assets: people, boats, lamps, plants and posko belongings.
// Each rigid part is one vertex-coloured mesh, so detail stays cheap to draw.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const COLOR = new THREE.Color();
let seed = 29;
export const rand = (a = 0, b = 1) => a + (b - a) * ((seed = (seed * 16807) % 2147483647) / 2147483647);
export const pick = list => list[Math.floor(rand(0, list.length))];
const shade = (hex, k) => COLOR.set(hex).multiplyScalar(k).getHex();

export const MATTE = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, side: THREE.DoubleSide });
export const WET = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.15, side: THREE.DoubleSide });

/** Collects coloured, placed geometry and turns it into one mesh. */
export class Part {
  constructor() { this.list = []; }
  add(geometry, color, { at = [0, 0, 0], turn = [0, 0, 0], scale = [1, 1, 1], jitter = 0.06 } = {}) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    geometry.dispose();
    g.applyMatrix4(new THREE.Matrix4().compose(V(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), V(...scale)));
    const count = g.attributes.position.count, colors = new Float32Array(count * 3), k = 1 + rand(-jitter, jitter);
    COLOR.set(color).multiplyScalar(k);
    for (let i = 0; i < count; i++) COLOR.toArray(colors, i * 3);
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    if (!g.attributes.normal) g.computeVertexNormals();
    g.deleteAttribute("uv");
    this.list.push(g);
    return this;
  }
  box(w, h, d, color, o) { return this.add(new THREE.BoxGeometry(w, h, d), color, o); }
  cyl(top, bottom, h, color, o, sides = 10) { return this.add(new THREE.CylinderGeometry(top, bottom, h, sides), color, o); }
  ball(r, color, o, detail = 14) { return this.add(new THREE.SphereGeometry(r, detail, Math.ceil(detail * 0.7)), color, o); }
  cap(r, l, color, o) { return this.add(new THREE.CapsuleGeometry(r, l, 3, 10), color, o); }
  tube(points, r, color, o, segments = 16) { return this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p => V(...p))), segments, r, 6), color, o); }
  lathe(profile, color, o, sides = 16) { return this.add(new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), sides), color, o); }
  mesh(parent, material = MATTE) {
    if (!this.list.length) return null;
    const g = mergeGeometries(this.list);
    this.list.forEach(each => each.dispose());
    this.list = [];
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, material);
    mesh.castShadow = mesh.receiveShadow = true;
    parent?.add(mesh);
    return mesh;
  }
}
const joint = (parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };

const SKINS = [0xc98d62, 0xb57a52, 0x9c6644, 0xd3a078];
const SHIRTS = [0xb03a2c, 0x2a6390, 0xd8c8a0, 0x37805a, 0x7d4a86, 0xe0982f, 0x54545e, 0xc75d77, 0x20808a, 0xe8e4da];
const LOWERS = [0x2b3442, 0x3a2f28, 0x5a5348, 0x243b52, 0x6b2e28, 0x2f4638];
const VEILS = [0x8c2f45, 0x2f5d7c, 0xd7b46a, 0x4f7a58, 0xe4ddd0, 0x55406b, 0x33363d];

/** A hand: palm, four fingers and a thumb. */
function hand(part, skin, side) {
  part.box(0.052, 0.062, 0.026, skin, { at: [0, -0.232, 0] });
  for (let i = 0; i < 4; i++) part.cap(0.0072, 0.036 - Math.abs(i - 1.5) * 0.004, skin, { at: [(i - 1.5) * 0.0135, -0.288, 0.004], turn: [-0.18, 0, (i - 1.5) * -0.05] });
  part.cap(0.0085, 0.028, skin, { at: [-side * 0.036, -0.238, 0.012], turn: [-0.3, 0, -side * 0.75] });
}

function headPart(part, { skin, hijab, veil, cap, child, woman }) {
  part.ball(0.116, skin, { scale: [0.94, 1.06, 0.98], jitter: 0 }, 22);
  part.ball(0.06, skin, { at: [0, -0.052, 0.045], scale: [1.15, 0.8, 1], jitter: 0 }); // jaw and chin
  part.cap(0.014, 0.022, shade(skin, 0.92), { at: [0, -0.012, 0.116], turn: [-0.2, 0, 0] }); // nose
  for (const s of [-1, 1]) {
    part.ball(0.0165, 0xf1ede4, { at: [s * 0.04, 0.014, 0.103], scale: [1.15, 0.75, 0.5], jitter: 0 }, 10);
    part.ball(0.0085, 0x1a0f0a, { at: [s * 0.04, 0.013, 0.113], jitter: 0 }, 8);
    part.box(0.035, 0.007, 0.01, 0x1c120c, { at: [s * 0.042, 0.04, 0.108], turn: [0, s * 0.25, s * -0.08] });
    part.ball(0.022, shade(skin, 0.9), { at: [s * 0.111, -0.002, 0.004], scale: [0.45, 1, 0.75] }, 8);
  }
  part.box(0.038, 0.009, 0.01, 0x8a4038, { at: [0, -0.05, 0.11] });
  if (hijab) {
    part.add(new THREE.SphereGeometry(0.137, 24, 16, Math.PI * 0.68, Math.PI * 1.64), veil, { at: [0, 0.01, -0.008], scale: [1.02, 1.08, 1.04] });
    part.add(new THREE.TorusGeometry(0.104, 0.017, 8, 28), shade(veil, 1.08), { at: [0, -0.002, 0.072], scale: [0.98, 1.16, 1] });
    part.lathe([[0.075, -0.07], [0.13, -0.15], [0.2, -0.27], [0.215, -0.33]], veil, { scale: [1, 1, 0.78] }, 20);
    return;
  }
  const hair = child ? 0x1b120d : pick([0x17110d, 0x17110d, 0x2a1c12, 0x8d8a85]);
  part.add(new THREE.SphereGeometry(0.124, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.46), hair, { at: [0, 0.008, -0.012], turn: [-0.35, 0, 0], scale: [1, 1.08, 1.04] });
  part.ball(0.1, hair, { at: [0, 0.012, -0.038], scale: [1.08, 0.95, 0.9] });
  if (woman) part.ball(0.055, hair, { at: [0, 0.04, -0.125] });
  if (cap === "peci") part.cyl(0.098, 0.106, 0.072, 0x15161b, { at: [0, 0.112, -0.006], turn: [-0.08, 0, 0] }, 20);
  if (cap === "caping") part.lathe([[0.02, 0.21], [0.1, 0.16], [0.26, 0.075], [0.27, 0.062]], 0xc9a45c, {}, 24);
}

/** A jointed person with a face, clothes and hands, ready to be posed. */
export function person(parent, { x = 0, y = 0, z = 0, scale = 1, turn = 0, sit = false, hijab, cloth, act = "idle", vest = false }) {
  const child = scale < 0.82, veiled = hijab ?? rand() < 0.34, woman = veiled || rand() < 0.3;
  const skin = pick(SKINS), shirt = cloth ?? pick(SHIRTS), lower = pick(LOWERS), sarong = woman ? rand() < 0.6 : rand() < 0.25;
  const root = joint(parent, x, y, z); root.scale.setScalar(scale); root.rotation.y = turn;
  const hips = joint(root, 0, sit ? 0.17 : 0.54, 0);
  const pelvis = new Part().lathe([[0, -0.09], [0.11, -0.07], [0.128, 0], [0.112, 0.08], [0, 0.085]], lower, { scale: [1.08, 1, 0.78] });
  if (sarong && !sit) pelvis.lathe([[0.175, -0.46], [0.15, -0.25], [0.125, 0.04]], lower, { scale: [1, 1, 0.8] }).lathe([[0.177, -0.47], [0.176, -0.43]], shade(lower, 1.7), { scale: [1, 1, 0.8] });
  pelvis.mesh(hips);
  const legs = [-1, 1].map(s => {
    const thigh = joint(hips, s * 0.072, -0.02, 0), shin = joint(thigh, 0, -0.25, 0);
    new Part().cyl(0.066, 0.052, 0.25, lower, { at: [0, -0.125, 0] }).ball(0.053, lower, { at: [0, -0.25, 0] }).mesh(thigh);
    const calf = new Part().cyl(0.05, 0.034, 0.24, sarong || child ? skin : lower, { at: [0, -0.12, 0] });
    calf.ball(0.037, skin, { at: [0, -0.245, 0] }).box(0.066, 0.042, 0.13, skin, { at: [0, -0.272, 0.032] });
    calf.box(0.078, 0.018, 0.15, pick([0x1f3f6e, 0x222222, 0x8a2e22]), { at: [0, -0.3, 0.032] }).mesh(shin);
    if (sit) { thigh.rotation.x = -1.45; shin.rotation.x = 1.3; }
    return { thigh, shin, s };
  });
  const torso = joint(hips, 0, 0.05, 0);
  const chest = new Part().lathe([[0.108, 0], [0.114, 0.09], [0.146, 0.24], [0.158, 0.33], [0.13, 0.4], [0.055, 0.44], [0, 0.445]], shirt, { scale: [1.05, 1, 0.68] }, 20);
  chest.cyl(0.043, 0.047, 0.07, skin, { at: [0, 0.465, 0] });
  for (const s of [-1, 1]) chest.ball(0.063, shirt, { at: [s * 0.155, 0.355, 0], scale: [1, 0.9, 0.9] });
  chest.box(0.052, 0.012, 0.02, shade(shirt, 1.3), { at: [-0.028, 0.43, 0.075], turn: [0.5, 0, -0.5] }).box(0.052, 0.012, 0.02, shade(shirt, 1.3), { at: [0.028, 0.43, 0.075], turn: [0.5, 0, 0.5] });
  if (vest) chest.lathe([[0.125, 0.04], [0.128, 0.1], [0.162, 0.25], [0.175, 0.34], [0.14, 0.41]], 0xff7a1a, { scale: [1.05, 1, 0.74] }).lathe([[0.155, 0.19], [0.162, 0.215]], 0xf4f4e8, { scale: [1.06, 1, 0.75] });
  chest.mesh(torso);
  const arms = [-1, 1].map(s => {
    const shoulder = joint(torso, s * 0.19, 0.36, 0), elbow = joint(shoulder, 0, -0.2, 0);
    const long = veiled || rand() < 0.35;
    new Part().cyl(0.05, 0.038, 0.2, shirt, { at: [0, -0.1, 0] }).ball(0.038, long ? shirt : skin, { at: [0, -0.2, 0] }).mesh(shoulder);
    const fore = new Part().cyl(0.035, 0.024, 0.2, long ? shirt : skin, { at: [0, -0.1, 0] });
    hand(fore, skin, s); fore.mesh(elbow);
    shoulder.rotation.z = s * 0.1;
    return { shoulder, elbow, s };
  });
  const head = joint(torso, 0, 0.6, 0); head.scale.setScalar(child ? 1.18 : 1.03);
  const face = new Part(); headPart(face, { skin, hijab: veiled, veil: pick(VEILS), cap: woman ? null : pick([null, null, "peci", "caping"]), child, woman }); face.mesh(head);
  return { root, hips, torso, head, arms, legs, act, sit, phase: rand(0, 6.3), base: hips.position.y };
}

export function animatePerson(p, t) {
  const b = t * 1.6 + p.phase, [left, right] = p.arms;
  p.torso.scale.y = 1 + Math.sin(b) * 0.016;
  p.head.rotation.y = Math.sin(t * 0.37 + p.phase) * 0.6;
  p.head.rotation.x = Math.sin(t * 0.53 + p.phase * 2) * 0.11;
  p.head.rotation.z = Math.sin(t * 0.29 + p.phase) * 0.06;
  if (p.act === "wave") {
    right.shoulder.rotation.z = 2.45 + Math.sin(t * 5) * 0.16; right.elbow.rotation.z = 0.45 + Math.sin(t * 5 + 1) * 0.55;
    left.shoulder.rotation.x = -0.15; p.torso.rotation.z = Math.sin(t * 2.5) * 0.045;
  } else if (p.act === "row") {
    const s = Math.sin(t * 2.2);
    p.torso.rotation.x = 0.2 + s * 0.24;
    for (const a of p.arms) { a.shoulder.rotation.x = -0.95 - s * 0.5; a.shoulder.rotation.z = -a.s * 0.12; a.elbow.rotation.x = -0.6 + s * 0.4; }
  } else if (p.act === "talk") {
    left.shoulder.rotation.x = -0.35 - Math.max(0, Math.sin(b * 1.3)) * 0.5; left.elbow.rotation.x = -1 + Math.sin(b * 2.7) * 0.35;
    right.elbow.rotation.x = -0.35; p.torso.rotation.y = Math.sin(t * 0.6 + p.phase) * 0.2;
  } else if (p.act === "carry") {
    for (const a of p.arms) { a.shoulder.rotation.x = -0.75; a.shoulder.rotation.z = -a.s * 0.05; a.elbow.rotation.x = -0.85; }
    for (const l of p.legs) { const s = Math.sin(t * 5 + p.phase + (l.s > 0 ? Math.PI : 0)); l.thigh.rotation.x = s * 0.55; l.shin.rotation.x = Math.max(0, -Math.cos(t * 5 + p.phase + (l.s > 0 ? Math.PI : 0))) * 0.8; }
    p.hips.position.y = p.base + Math.abs(Math.sin(t * 5 + p.phase)) * 0.035;
  } else {
    for (const a of p.arms) { a.shoulder.rotation.x = p.sit ? -0.55 : Math.sin(b * 0.7) * 0.07; a.elbow.rotation.x = p.sit ? -0.7 : -0.12; }
  }
}

/** A planked wooden boat with a rim, ribs and benches, or an inflatable rescue boat. */
export function boat(parent, length, { rubber = false, paint = 0x1f7a78 } = {}) {
  const group = joint(parent, 0, 0, 0), part = new Part();
  if (rubber) {
    const L = length;
    for (const s of [-1, 1]) part.tube([[-L, 0.22, s * 0.7], [-L * 0.3, 0.2, s * 0.82], [L * 0.45, 0.21, s * 0.78], [L * 0.85, 0.27, s * 0.45], [L, 0.33, 0]], 0.2, 0xe0601e, {}, 30)
      .tube([[-L, 0.36, s * 0.74], [-L * 0.3, 0.36, s * 0.87], [L * 0.45, 0.37, s * 0.82], [L * 0.85, 0.42, s * 0.47], [L, 0.47, 0]], 0.022, 0x14171c, {}, 30);
    part.cyl(0.2, 0.2, 1.4, 0xc4501a, { at: [-L, 0.22, 0], turn: [Math.PI / 2, 0, 0] });
    part.box(L * 1.8, 0.07, 1.25, 0x2a2f36, { at: [-L * 0.05, 0.1, 0] });
    for (const x of [-0.7, 0.55]) part.box(0.24, 0.07, 1.4, 0x3a4048, { at: [x, 0.33, 0] });
    part.box(0.28, 0.32, 0.26, 0x20242a, { at: [-L - 0.22, 0.5, 0] }).cyl(0.035, 0.035, 0.6, 0x30343a, { at: [-L - 0.22, 0.14, 0] });
    part.mesh(group, WET);
    return group;
  }
  const stations = 28;
  const at = (i, side, level) => {
    const t = i / stations * 2 - 1, w = 0.86 * (1 - Math.abs(t) ** 2.6), lift = 0.34 * t ** 4 + 0.05 * t * t;
    const [wk, h] = [[0.0, -0.08], [0.62, -0.02], [0.84, 0.11], [0.95, 0.24], [1.0, 0.38]][level];
    return [t * length, h + lift, side * w * wk];
  };
  for (const side of [-1, 1]) {
    for (let level = 0; level < 4; level++) {
      const points = [];
      for (let i = 0; i < stations; i++) {
        const [a, b, c, d] = [at(i, side, level), at(i + 1, side, level), at(i + 1, side, level + 1), at(i, side, level + 1)];
        points.push(...a, ...b, ...c, ...a, ...c, ...d);
      }
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
      part.add(g, [0x3f2413, 0x5c3418, level === 2 ? paint : 0x6d4020, 0x7a4a24][level], { jitter: 0.12 });
    }
    for (let level = 1; level < 4; level++) part.tube(Array.from({ length: 15 }, (_, i) => at(i * 2, side, level)), 0.011, 0x24140a, {}, 40);
    part.tube(Array.from({ length: 15 }, (_, i) => at(i * 2, side, 4)), 0.038, 0x9a6a38, {}, 48);
    part.tube(Array.from({ length: 15 }, (_, i) => { const [x, y, z] = at(i * 2, side, 4); return [x, y - 0.075, z * 1.012]; }), 0.012, 0xe8d8a8, {}, 48);
  }
  for (let i = 4; i <= stations - 4; i += 4) {
    part.tube([at(i, -1, 4), at(i, -1, 2), at(i, -1, 1), at(i, -1, 0), at(i, 1, 1), at(i, 1, 2), at(i, 1, 4)], 0.022, 0x4a2a14, { scale: [1, 0.96, 0.94] }, 24);
  }
  for (const i of [7, 14, 21]) { const w = Math.abs(at(i, 1, 3)[2]); part.box(0.22, 0.045, w * 2, 0x8a5a2e, { at: [at(i, 1, 0)[0], 0.25, 0] }); }
  for (const end of [-1, 1]) part.cyl(0.035, 0.05, 0.22, 0x8a5a2e, { at: [end * length, 0.5, 0] });
  part.box(length * 1.3, 0.025, 0.5, 0x54351c, { at: [0, 0.02, 0] });
  part.mesh(group, WET);
  return group;
}

/** A pressure lantern: tank, glass, cage, cap and handle. The flame is added by the caller. */
export function lanternBody(parent, x, y, z) {
  const group = joint(parent, x, y, z), part = new Part();
  part.lathe([[0, -0.19], [0.085, -0.185], [0.095, -0.15], [0.07, -0.11], [0.05, -0.1]], 0x8a9096);
  part.cyl(0.075, 0.075, 0.014, 0x9aa0a6, { at: [0, -0.095, 0] }).cyl(0.08, 0.08, 0.016, 0x9aa0a6, { at: [0, 0.075, 0] });
  part.lathe([[0.09, 0.08], [0.11, 0.095], [0.05, 0.135], [0.035, 0.17], [0, 0.175]], 0x2f6b4f);
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; part.cyl(0.0045, 0.0045, 0.17, 0x70767c, { at: [Math.cos(a) * 0.074, -0.01, Math.sin(a) * 0.074] }, 5); }
  part.add(new THREE.TorusGeometry(0.085, 0.006, 6, 24, Math.PI), 0x70767c, { at: [0, 0.13, 0] });
  part.ball(0.014, 0xc9a45c, { at: [0.09, -0.14, 0] });
  part.mesh(group, WET);
  return group;
}

function leafTexture(kind) {
  const c = document.createElement("canvas"); c.width = 512; c.height = 192; const g = c.getContext("2d");
  const green = () => `hsl(${rand(105, 140)} ${rand(38, 55)}% ${rand(16, 30)}%)`;
  if (kind === "frond") {
    for (let x = 14; x < 500; x += 9) for (const s of [-1, 1]) {
      const reach = 86 * Math.sin(Math.PI * Math.min(0.96, x / 540 + 0.06)) * rand(0.82, 1);
      g.fillStyle = green(); g.beginPath(); g.moveTo(x, 96); g.quadraticCurveTo(x + 22, 96 + s * reach * 0.5, x + 52, 96 + s * reach); g.quadraticCurveTo(x + 18, 96 + s * reach * 0.45, x + 10, 96); g.fill();
    }
  } else {
    g.fillStyle = "hsl(108 46% 24%)"; g.beginPath(); g.moveTo(6, 96); g.bezierCurveTo(120, -10, 420, 10, 506, 96); g.bezierCurveTo(420, 182, 120, 202, 6, 96); g.fill();
    g.globalCompositeOperation = "destination-out";
    for (let i = 0; i < 9; i++) { const x = rand(90, 440), s = pick([-1, 1]); g.beginPath(); g.moveTo(x, 96 + s * 14); g.lineTo(x + 34, 96 + s * 96); g.lineTo(x + 46, 96 + s * 96); g.fill(); }
    g.globalCompositeOperation = "source-atop"; g.strokeStyle = "rgba(190,220,140,.35)"; g.lineWidth = 2;
    for (let x = 20; x < 490; x += 17) for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x, 96); g.quadraticCurveTo(x + 24, 96 + s * 40, x + 52, 96 + s * 84); g.stroke(); }
  }
  g.strokeStyle = "#7b8c3c"; g.lineWidth = 6; g.beginPath(); g.moveTo(0, 96); g.lineTo(490, 96); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

/** An arching leaf blade carrying a painted leaf shape. */
function blade(length, width, lift, droop) {
  const g = new THREE.PlaneGeometry(length, width, 14, 2); g.translate(length / 2, 0, 0); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const u = p.getX(i) / length; p.setY(i, u * lift - u * u * droop - Math.abs(p.getZ(i)) * 0.45); }
  g.computeVertexNormals(); return g;
}
let FROND, BROAD;
const leafMaterial = map => new THREE.MeshStandardMaterial({ map, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.75 });

export function palm(parent, x, z, h) {
  FROND ??= leafMaterial(leafTexture("frond"));
  const lean = rand(-0.8, 0.8), trunk = new Part(), steps = Math.ceil(h / 0.2);
  for (let i = 0; i < steps; i++) {
    const u = i / steps;
    trunk.cyl(0.1 - u * 0.035, 0.125 - u * 0.035, h / steps * 1.04, i % 2 ? 0x6a4a2c : 0x543922, { at: [x + lean * u * u, h * u + h / steps / 2 - 0.3, z] }, 9);
  }
  trunk.mesh(parent);
  const crown = joint(parent, x + lean, h - 0.3, z);
  const nuts = new Part(); for (let i = 0; i < 4; i++) nuts.ball(0.11, 0x6b7a2a, { at: [rand(-0.15, 0.15), rand(-0.22, -0.05), rand(-0.15, 0.15)], scale: [1, 1.2, 1] }, 10); nuts.mesh(crown);
  const leaves = [];
  for (let i = 0; i < 11; i++) {
    const m = new THREE.Mesh(blade(rand(2.2, 2.8), 1.05, rand(0.6, 1.6), rand(1.6, 2.4)), FROND);
    m.rotation.y = i / 11 * 6.283 + rand(-0.2, 0.2); m.castShadow = true; crown.add(m); leaves.push(m);
  }
  return { object: crown, phase: rand(0, 6), leaves };
}
export function banana(parent, x, z, h) {
  BROAD ??= leafMaterial(leafTexture("broad"));
  new Part().cyl(0.07, 0.11, h, 0x5f7a2e, { at: [x, h / 2 - 0.2, z] }).mesh(parent);
  const crown = joint(parent, x, h - 0.25, z), leaves = [];
  for (let i = 0; i < 7; i++) {
    const m = new THREE.Mesh(blade(rand(1.2, 1.8), rand(0.55, 0.75), rand(1, 1.8), rand(0.8, 1.6)), BROAD);
    m.rotation.y = i / 7 * 6.283 + rand(-0.3, 0.3); crown.add(m); leaves.push(m);
  }
  return { object: crown, phase: rand(0, 6), leaves };
}
export function tree(parent, x, z, r) {
  const part = new Part().cyl(0.09, 0.15, 1.6, 0x4a3422, { at: [x, 0.5, z] });
  for (let i = 0; i < 26; i++) part.add(new THREE.IcosahedronGeometry(r * rand(0.28, 0.46), 1), pick([0x1d4426, 0x25532c, 0x173a22, 0x2f5e30]), { at: [x + rand(-r, r) * 0.85, 1.4 + rand(-0.3, 0.9) * r, z + rand(-r, r) * 0.85], scale: [1, 0.75, 1], turn: [rand(0, 3), rand(0, 3), 0], jitter: 0.14 });
  part.mesh(parent);
}

/** Things a posko really has: sacks, crates, water jerrycans, mats and a cooking fire. */
export const goods = {
  sacks(part, x, y, z) {
    for (const [dx, dy] of [[0, 0], [0.34, 0], [0.17, 0.2], [0.68, 0]]) part.cap(0.14, 0.14, 0xbfa06a, { at: [x + dx, y + 0.12 + dy, z], turn: [0, rand(-0.2, 0.2), Math.PI / 2], scale: [0.85, 1, 1.15] })
      .box(0.14, 0.01, 0.12, 0x2f6b4f, { at: [x + dx, y + 0.245 + dy, z] });
  },
  crates(part, x, y, z) {
    for (const [dx, dy] of [[0, 0], [0.42, 0], [0.1, 0.3]]) {
      part.box(0.38, 0.28, 0.3, 0xb98d52, { at: [x + dx, y + 0.14 + dy, z], turn: [0, rand(-0.15, 0.15), 0] });
      part.box(0.39, 0.045, 0.31, 0x6e4a24, { at: [x + dx, y + 0.14 + dy, z] });
    }
  },
  jerrycans(part, x, y, z) {
    for (let i = 0; i < 4; i++) {
      const c = pick([0x1f5fc4, 0xc9d4dc, 0x2a8a5a]);
      part.box(0.2, 0.3, 0.15, c, { at: [x + i * 0.24, y + 0.15, z] }).cyl(0.03, 0.03, 0.06, 0xd23b2a, { at: [x + i * 0.24 + 0.05, y + 0.33, z] }).box(0.09, 0.03, 0.03, c, { at: [x + i * 0.24 - 0.03, y + 0.325, z] });
    }
  },
  mat(part, x, y, z, color) {
    part.box(1.5, 0.02, 0.8, color, { at: [x, y, z] });
    for (let i = -3; i <= 3; i++) part.box(0.05, 0.004, 0.8, shade(color, 1.5), { at: [x + i * 0.21, y + 0.013, z] });
    part.cap(0.09, 0.24, 0x4d6c92, { at: [x - 0.55, y + 0.08, z], turn: [Math.PI / 2, 0, 0] });
  },
  stove(part, x, y, z) {
    for (const [dx, dz] of [[-0.2, 0], [0.2, 0], [0, -0.2]]) part.box(0.14, 0.14, 0.14, 0x6e3a28, { at: [x + dx, y + 0.07, z + dz] });
    part.lathe([[0, 0], [0.2, 0.02], [0.26, 0.14], [0.27, 0.24], [0.29, 0.25], [0.26, 0.26]], 0x3a3f45, { at: [x, y + 0.14, z] });
    for (let i = 0; i < 4; i++) part.cyl(0.025, 0.025, 0.5, 0x4a2c18, { at: [x + rand(-0.1, 0.1), y + 0.04, z + 0.18], turn: [Math.PI / 2, 0, rand(-0.7, 0.7)] }, 6);
  },
  motorbike(part, x, y, z, turn) {
    const p = new Part();
    for (const s of [-0.48, 0.48]) p.add(new THREE.TorusGeometry(0.23, 0.055, 8, 22), 0x14161a, { at: [s, 0.23, 0] }).cyl(0.05, 0.05, 0.1, 0x9aa0a6, { at: [s, 0.23, 0], turn: [Math.PI / 2, 0, 0] });
    p.box(0.62, 0.2, 0.2, 0xb02a22, { at: [0.02, 0.45, 0] }).box(0.42, 0.09, 0.19, 0x14161a, { at: [-0.16, 0.6, 0] });
    p.tube([[0.48, 0.23, 0], [0.36, 0.72, 0], [0.34, 0.8, 0]], 0.03, 0x9aa0a6).cyl(0.018, 0.018, 0.5, 0x14161a, { at: [0.34, 0.8, 0], turn: [Math.PI / 2, 0, 0] }).ball(0.075, 0xf0e8c8, { at: [0.42, 0.68, 0] });
    const g = mergeGeometries(p.list); g.rotateY(turn); g.translate(x, y, z); g.computeVertexNormals(); part.list.push(g);
  },
};
