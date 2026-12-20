// The hub's 3D map. A question leaves the family's spot, lands at each posko and an answer
// comes back; the posko's list never moves. The map follows the page's search results and
// the scroll story, and it is decoration on top of the same facts the page prints as text.
import * as THREE from "three";
import { LAYERS, SIZE, STEP, WATER, clip, ground, height } from "./terrain.js";

const INK = "#20231f";
const TARP = "#1f5fa8";
const SIGNAL = "#d4531a";
const PAPER = "#f6f1e2";
const TAG = "#e9d9ad";

/** Ground spots of the posko, in the order of partners.json, and of the family. */
const SPOTS = [[-5.4, -1.4], [0.9, -3.9], [5.2, 0.2]];
const FAMILY = [1.4, 4.4];

/** Camera [position, target] for the opening view and each step of the story. */
const VIEWS = {
  hero: [[0, 10.4, 13.6], [0, 1.9, -0.6]],
  list: [[7.4, 3.9, 4.6], [4.3, 1.4, 0]],
  board: [[6.2, 4.8, 5.2], [3.6, 2.2, 0]],
  question: [[-1.5, 11.5, 11], [0.2, 0.6, 0]],
  desk: [[2.6, 4.2, 6], [5.2, 1.5, 0.2]],
};

/** Where each view puts the model on a wide and a narrow screen: [right, down] in screen parts. */
const FRAMES = { hero: [[0, 0.24], [0, 0.24]], story: [[0.17, 0], [0, -0.16]] };

/** How an answer looks when it comes back. */
const ANSWERS = { match: SIGNAL, none: "#77796d", declined: "#8a5a12", failed: "#8a5a12" };

/** Smooth start and stop for a value in 0..1. */
function ease(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
}

/** A lit, matte material in one colour. */
function card(color) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.92, metalness: 0 });
}

/** A mesh that throws and catches shadows. */
function solid(geometry, material, x, y, z) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** Add one triangle in one colour. */
function face(out, color, ...corners) {
  for (const corner of corners) {
    out.points.push(...corner);
    out.colors.push(color.r, color.g, color.b);
  }
}

/** Cut one ground triangle into its card layers: flat tops and the cut edges between them. */
function cutTriangle(out, corners) {
  const heights = corners.map(corner => corner[2]);
  const first = Math.floor(Math.min(...heights) / STEP);
  const last = Math.floor(Math.max(...heights) / STEP);
  for (let layer = first; layer <= last; layer += 1) {
    const polygon = clip(clip(corners, layer * STEP, true), (layer + 1) * STEP, false);
    if (polygon.length < 3) {
      continue;
    }
    const y = (layer + 1) * STEP;
    const color = new THREE.Color(LAYERS[Math.min(LAYERS.length - 1, Math.max(0, layer))]);
    const top = polygon.map(([x, z]) => [x, y, z]);
    for (let i = 1; i < top.length - 1; i += 1) {
      face(out, color, top[0], top[i], top[i + 1]);
    }
    const edge = color.clone().multiplyScalar(0.62);
    polygon.forEach((from, i) => {
      const to = polygon[(i + 1) % polygon.length];
      if (from[3] && to[3] && from[2] === layer * STEP && to[2] === from[2]) {
        const [a, b] = [[from[0], y, from[1]], [to[0], y, to[1]]];
        const [c, d] = [[to[0], y - STEP, to[1]], [from[0], y - STEP, from[1]]];
        face(out, edge, a, c, b);
        face(out, edge, a, d, c);
      }
    });
  }
}

/** The stepped ground as one mesh, coloured by layer, with darker cut edges. */
function terrainMesh() {
  const columns = 150;
  const rows = 108;
  const out = { points: [], colors: [] };
  const corner = (column, row) => {
    const x = (column / columns - 0.5) * SIZE.width;
    const z = (row / rows - 0.5) * SIZE.depth;
    return [x, z, ground(x, z)];
  };
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const [a, b, c, d] = [corner(column, row), corner(column + 1, row), corner(column + 1, row + 1), corner(column, row + 1)];
      cutTriangle(out, [a, d, b]);
      cutTriangle(out, [b, d, c]);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(out.points, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(out.colors, 3));
  geometry.computeVertexNormals();
  return solid(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide, shadowSide: THREE.BackSide }), 0, 0, 0);
}

/** The model's base board under the cards. */
function baseBoard() {
  return solid(new THREE.BoxGeometry(SIZE.width + 0.3, 0.5, SIZE.depth + 0.3), card("#8a7a58"), 0, -0.26, 0);
}

/** A tarpaulin tent: a prism on the ground. */
function tent() {
  const shape = new THREE.Shape([new THREE.Vector2(-0.55, 0), new THREE.Vector2(0.55, 0), new THREE.Vector2(0, 0.55)]);
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.85, bevelEnabled: false }).translate(0, 0, -0.42);
  return solid(geometry, card(TARP), 0, 0, 0);
}

/** One posko: tent, flag and its own list, a stack of cards that stays put. */
function postModel(x, z) {
  const group = new THREE.Group();
  const y = height(x, z);
  group.position.set(x, y, z);
  group.add(solid(new THREE.CylinderGeometry(0.98, 0.98, 0.08, 40), card(PAPER), 0, 0.02, 0));
  const canvasTent = tent();
  canvasTent.position.set(-0.22, 0.06, -0.12);
  canvasTent.rotation.y = 0.5;
  group.add(canvasTent);
  group.add(solid(new THREE.CylinderGeometry(0.025, 0.025, 1.5, 8), card(INK), 0.55, 0.75, -0.35));
  const flag = solid(new THREE.BoxGeometry(0.52, 0.3, 0.03), card(SIGNAL), 0.82, 0.9, -0.35);
  group.add(flag);
  const cards = [];
  for (let i = 0; i < 7; i += 1) {
    const sheet = solid(new THREE.BoxGeometry(0.44, 0.035, 0.3), card(i % 2 ? PAPER : TAG), 0.3, 0.09 + i * 0.045, 0.45);
    sheet.rotation.y = (i % 3) * 0.09 - 0.09;
    cards.push(sheet);
    group.add(sheet);
  }
  return { group, flag, cards, top: new THREE.Vector3(x, y + 1.75, z) };
}

/** A luggage tag, the thing that travels. */
function tagMesh(color) {
  const shape = new THREE.Shape([[-0.34, 0], [-0.18, 0.2], [0.34, 0.2], [0.34, -0.2], [-0.18, -0.2]]
    .map(([x, y]) => new THREE.Vector2(x, y)));
  const hole = new THREE.Path().absarc(-0.17, 0, 0.045, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  return solid(new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: false }), card(color), 0, 0, 0);
}

/** The arc from the family to one posko, with the line drawn along it. */
function route(from, to) {
  const middle = from.clone().lerp(to, 0.5);
  middle.y = Math.max(from.y, to.y) + 2.4;
  const curve = new THREE.QuadraticBezierCurve3(from, middle, to);
  const line = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(curve.getPoints(60)),
    new THREE.LineDashedMaterial({ color: INK, dashSize: 0.16, gapSize: 0.12, transparent: true, opacity: 0.55 }),
  );
  line.computeLineDistances();
  return { curve, line };
}

/**
 * The map scene behind the hub's opening view and scroll story.
 */
export class HubScene {
  /**
   * :param stage: The element that holds the canvas and the labels.
   * :param still: True when the visitor asked for reduced motion.
   * :raises Error: When the browser has no WebGL.
   */
  constructor(stage, still) {
    this.stage = stage;
    this.still = still;
    this.labels = [...stage.querySelectorAll("[data-spot]")];
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
    this.renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio, 1.75));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.domElement.setAttribute("aria-hidden", "true");
    stage.prepend(this.renderer.domElement);
    this.camera = new THREE.PerspectiveCamera(36, 1, 0.5, 80);
    this.scene = new THREE.Scene();
    this.build();
    this.view = "hero";
    this.from = HubScene.viewOf("hero");
    this.position = this.from[0].clone();
    this.target = this.from[1].clone();
    this.changed = 0;
    this.pointer = 0;
    this.offset = [0, 0.2];
    this.visible = true;
    this.frame = this.frame.bind(this);
    this.resize = this.resize.bind(this);
    new ResizeObserver(this.resize).observe(stage);
    new IntersectionObserver(entries => {
      this.visible = entries.at(-1).isIntersecting;
      this.request();
    }).observe(stage);
    if (!still) {
      globalThis.addEventListener("pointermove", event => {
        this.pointer = event.clientX / globalThis.innerWidth - 0.5;
      }, { passive: true });
    }
    this.resize();
  }

  /** Put the lights, ground, water, posko and routes into the scene. */
  build() {
    const sun = new THREE.DirectionalLight("#fff3da", 2.3);
    sun.position.set(-7, 12, 6);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -11;
    sun.shadow.camera.right = 11;
    sun.shadow.camera.top = 9;
    sun.shadow.camera.bottom = -9;
    sun.shadow.normalBias = 0.03;
    this.scene.add(sun, new THREE.HemisphereLight("#eaf2f7", "#8c7a5a", 1.15));
    this.water = new THREE.Mesh(
      new THREE.PlaneGeometry(SIZE.width, SIZE.depth, 90, 64).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: "#3f86b5", roughness: 0.22, metalness: 0.1, transparent: true, opacity: 0.78 }),
    );
    this.water.position.y = WATER;
    this.water.receiveShadow = true;
    this.scene.add(baseBoard(), terrainMesh(), this.water);
    const origin = new THREE.Vector3(FAMILY[0], height(...FAMILY), FAMILY[1]);
    this.scene.add(solid(new THREE.ConeGeometry(0.26, 0.6, 24).rotateX(Math.PI), card(SIGNAL), origin.x, origin.y + 0.5, origin.z));
    this.posts = SPOTS.map(([x, z]) => {
      const post = postModel(x, z);
      const path = route(origin.clone().setY(origin.y + 0.55), post.group.position.clone().setY(post.group.position.y + 0.8));
      const question = tagMesh(TAG);
      const answer = tagMesh(PAPER);
      question.visible = false;
      answer.visible = false;
      this.scene.add(post.group, path.line, question, answer);
      return { ...post, ...path, question, answer, outcome: "idle", sent: null, back: null };
    });
    this.spots = [...this.posts.map(post => post.top), origin.clone().setY(origin.y + 1.2)];
  }

  /** The camera [position, target] of a named view. */
  static viewOf(name) {
    return VIEWS[name].map(point => new THREE.Vector3(...point));
  }

  /**
   * Follow the page's search results: ask each posko that is being searched, and bring
   * back the answer for each one that replied.
   *
   * :param outcomes: One outcome per posko, in partners.json order.
   */
  update(outcomes) {
    const now = performance.now();
    this.posts.forEach((post, index) => {
      const outcome = outcomes[index] || "idle";
      if (outcome === post.outcome) {
        return;
      }
      post.outcome = outcome;
      const delay = this.still ? -5000 : index * 260;
      if (outcome === "idle") {
        post.sent = null;
        post.back = null;
      } else {
        post.sent ??= now + delay;
        post.back = outcome === "searching" ? null : Math.max(post.sent + (this.still ? 0 : 900), now);
        if (post.back !== null) {
          post.answer.material.color.set(ANSWERS[outcome] ?? PAPER);
        }
      }
    });
    this.request();
  }

  /**
   * Move the camera to a step of the story.
   *
   * :param name: A key of VIEWS.
   */
  show(name) {
    if (name === this.view || !VIEWS[name]) {
      return;
    }
    this.view = name;
    this.from = [this.position.clone(), this.target.clone()];
    this.changed = performance.now();
    this.request();
  }

  /** Fit the canvas to the stage; a narrow screen looks from farther away. */
  resize() {
    const { clientWidth: width, clientHeight: tall } = this.stage;
    if (!width || !tall) {
      return;
    }
    this.renderer.setSize(width, tall, false);
    this.camera.aspect = width / tall;
    this.zoom = 1.12 * Math.max(1, 1.2 / this.camera.aspect);
    this.camera.updateProjectionMatrix();
    this.request();
  }

  /** Draw one more frame soon. */
  request() {
    if (this.pending === undefined) {
      this.pending = requestAnimationFrame(this.frame);
    }
  }

  /** Draw the scene and, when motion is on and the map is visible, ask for the next frame. */
  frame(time) {
    this.pending = undefined;
    this.placeCamera(time);
    this.posts.forEach(post => this.animate(post, time));
    if (!this.still) {
      this.ripple(time);
    }
    this.renderer.render(this.scene, this.camera);
    this.placeLabels();
    if (!this.still && this.visible) {
      this.request();
    }
  }

  /** Ease the camera toward the current view, with a slight lean after the pointer. */
  placeCamera(time) {
    const [position, target] = HubScene.viewOf(this.view);
    const t = this.still ? 1 : ease(Math.min(1, (time - this.changed) / 1400));
    this.position.lerpVectors(this.from[0], position, t);
    this.target.lerpVectors(this.from[1], target, t);
    this.camera.position.copy(this.position).sub(this.target).multiplyScalar(this.zoom).add(this.target);
    this.camera.position.x += this.pointer * 0.9;
    this.camera.lookAt(this.target);
    this.frameModel();
  }

  /** Slide the picture so the model clears the text over it. */
  frameModel() {
    const { clientWidth: width, clientHeight: tall } = this.stage;
    const [wide, narrow] = FRAMES[this.view === "hero" ? "hero" : "story"];
    const goal = width > 760 ? wide : narrow;
    this.offset = this.offset.map((value, i) => value + (goal[i] - value) * (this.still ? 1 : 0.06));
    this.camera.setViewOffset(width, tall, -this.offset[0] * width, -this.offset[1] * tall, width, tall);
  }

  /** Move one posko's question and answer tags, its flag and its list. */
  animate(post, time) {
    const out = post.sent === null ? -1 : Math.min(1, (time - post.sent) / 900);
    const home = post.back === null ? -1 : Math.min(1, (time - post.back) / 900);
    post.question.visible = out >= 0 && out < 1;
    if (post.question.visible) {
      post.curve.getPoint(ease(out), post.question.position);
      post.question.quaternion.copy(this.camera.quaternion);
    }
    const answered = home >= 0;
    post.answer.visible = answered;
    if (answered) {
      post.curve.getPoint(1 - ease(home) * 0.82, post.answer.position);
      post.answer.quaternion.copy(this.camera.quaternion);
    }
    const found = post.outcome === "match" && home >= 1;
    post.flag.position.y += ((found ? 1.36 : 0.9) - post.flag.position.y) * (this.still ? 1 : 0.08);
    post.line.material.opacity = post.sent === null ? 0.28 : 0.75;
    const spread = this.view === "board" && post === this.posts[2] ? 1 : 0;
    post.cards.forEach((sheet, index) => {
      const lift = index === post.cards.length - 1 ? spread : 0;
      sheet.position.y += (0.09 + index * 0.045 + lift * 0.9 - sheet.position.y) * (this.still ? 1 : 0.07);
    });
  }

  /** Let the flood water move a little. */
  ripple(time) {
    const points = this.water.geometry.attributes.position;
    for (let i = 0; i < points.count; i += 1) {
      const wave = Math.sin(points.getX(i) * 1.7 + time * 0.0011) + Math.cos(points.getZ(i) * 2.3 + time * 0.0014);
      points.setY(i, wave * 0.014);
    }
    points.needsUpdate = true;
    this.water.geometry.computeVertexNormals();
  }

  /** Keep each HTML label above its place on the map. */
  placeLabels() {
    const { clientWidth: width, clientHeight: tall } = this.stage;
    const point = new THREE.Vector3();
    this.labels.forEach(label => {
      point.copy(this.spots[Number(label.dataset.spot)]).project(this.camera);
      const x = (point.x + 1) / 2 * width;
      const y = (1 - point.y) / 2 * tall;
      label.style.translate = `${Math.round(Math.min(width - 72, Math.max(72, x)))}px ${Math.round(y)}px`;
      label.hidden = point.z > 1 || y < 8 || y > tall;
    });
  }
}
