// The hub's opening view: the flooded village at night, the sections that move its camera
// and the demo chip. Everything it shows is also written on the page, so it can fail
// without loss.
import { Board } from "../shared/js/board.js";
import { MotionKit } from "../shared/js/motion-kit.js";
import { App } from "./app.js";

const SPOTS = ["sukamaju", "alikhlas", "cibening"];
const PLATE_HEIGHT = { sukamaju: 5, alikhlas: 6.4, cibening: 5.2 };
// Camera shots: eye, look-at, how far the village sits down the screen; "tall" is for phones.
const SHOTS = {
  hero: { eye: [0, 9.2, 31], at: [0, 1.6, -4], drop: 0.25, tall: { eye: [0, 10, 36], drop: 0.3 } },
  desk: { eye: [-7.5, 4.6, 9], at: [-7.6, 1.5, -4.5], drop: 0, tall: { eye: [-11.5, 6, 13], at: [-11.5, 0, -4], drop: -0.08 } },
  board: { eye: [6.5, 4.6, 10], at: [7.2, 1.7, -3], drop: 0, tall: { eye: [11.3, 6, 14], at: [11.3, 0, -3], drop: -0.08 } },
  question: { eye: [3, 8, 27], at: [3.5, 0.8, -3], drop: 0.04 },
  handover: { eye: [-1, 3.8, 18], at: [2.6, 1.2, 4], drop: 0, tall: { eye: [-2, 6, 20], at: [-1.2, -0.5, 6] } },
  needs: { eye: [0, 15, 35], at: [0, 0, -8], drop: 0 },
  dawn: { eye: [0, 5.2, 33], at: [0, 4.2, -12], drop: -0.14 },
};
const LEVELS = { hero: [0.8, 0.8, 0.8], desk: [0.8, 0.25, 0.25], board: [0.25, 0.25, 0.6], handover: [0.4, 0.4, 1], needs: [0.9, 0.9, 0.9], dawn: [0.8, 0.8, 0.8] };
const PLATE_TEXT = { searching: "Asking…", no_match: "No one by that name", failed: "Did not answer", declined: "Not asked" };

const stage = document.getElementById("stage");
const tall = () => window.innerWidth < window.innerHeight;

/** Fill the demo name in and search, so a visitor can try the hub in one press. */
function wireDemo() {
  const chip = document.querySelector("[data-try]");
  chip.addEventListener("click", () => {
    document.getElementById("search-name").value = chip.dataset.try;
    document.getElementById("search-age").value = chip.dataset.age;
    document.getElementById("search-form").requestSubmit();
  });
}

/** Show the real hash of the story's made-up example, computed here. */
async function showExampleHash() {
  const hashes = await Board.hashedKeys("Djoko Santoso", "cibening");
  document.getElementById("example-hash").textContent = hashes.join(" ");
}

/**
 * The village, its camera and the name plates over its three posko.
 */
class Village {
  /**
   * :param world: The module that draws the village.
   * :param still: True when the visitor asked for reduced motion.
   */
  constructor(world, still) {
    this.light = world.light;
    this.spots = world.POSKO;
    this.still = still;
    this.world = world.createWorld(stage.querySelector("canvas"), still);
    this.shot = "";
    this.results = {};
    this.plates = [...document.querySelectorAll(".plate")];
    this.plates.forEach(plate => {
      plate.hidden = false;
      plate.querySelector("strong").textContent = App.hub.partners[Number(plate.dataset.spot)]?.name.replace(/^Posko /, "") ?? "";
    });
    this.heroEnd = document.querySelector(".hero-top");
  }

  /** Draw every frame: on GSAP's clock when it loaded, so it stays in step with the scroll. */
  run() {
    const frame = seconds => {
      this.world.render(seconds);
      this.placePlates();
    };
    if (globalThis.gsap) {
      globalThis.gsap.ticker.add(frame);
      return;
    }
    const loop = time => {
      frame(time / 1000);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  /** Keep each name plate over its building and below the search slip. */
  placePlates() {
    if (this.shot !== "hero") {
      return;
    }
    const floor = this.heroEnd.getBoundingClientRect().bottom;
    const column = window.innerWidth / this.plates.length;
    this.plates.forEach(plate => {
      const id = SPOTS[Number(plate.dataset.spot)];
      const [x, y] = this.world.screen(this.spots[id].clone().setY(PLATE_HEIGHT[id]));
      const half = plate.offsetWidth / 2 + 8;
      // A phone has no room for three plates over their buildings, so each keeps to its third.
      const left = tall() ? column * (Number(plate.dataset.spot) + 0.5) : Math.min(window.innerWidth - half, Math.max(half, x));
      plate.style.transform = `translate(${left}px, ${Math.max(floor + plate.offsetHeight, y)}px) translate(-50%, -100%)`;
    });
  }

  /**
   * Point the camera and the lamps at what a section is about.
   *
   * :param name: A key of SHOTS.
   */
  show(name) {
    if (name === this.shot) {
      return;
    }
    this.shot = name;
    document.body.dataset.shot = name;
    const shot = { ...SHOTS[name], ...(tall() ? SHOTS[name].tall : {}) };
    this.world.view.eye.set(...shot.eye);
    this.world.view.at.set(...shot.at);
    this.world.view.drop = shot.drop;
    this.lamps();
  }

  /** Bright over a match, dim over a posko that answered without one. */
  lamps() {
    const answered = ["hero", "question"].includes(this.shot) && Object.keys(this.results).length > 0;
    const levels = Object.fromEntries(SPOTS.map((id, index) => {
      const outcome = this.results[id]?.outcome;
      if (answered && outcome !== "searching") {
        return [id, outcome === "match" ? 1.25 : 0.15];
      }
      return [id, (LEVELS[this.shot] ?? LEVELS.hero)[index]];
    }));
    this.tween({ ...levels, dawn: this.shot === "dawn" ? 1 : 0 }, this.shot === "dawn" ? 3.5 : 1.4);
  }

  /**
   * Ease the light levels, or set them at once without motion.
   *
   * :param levels: Values by light name.
   * :param duration: Seconds.
   */
  tween(levels, duration) {
    if (this.still || !globalThis.gsap) {
      Object.assign(this.light, levels);
      return;
    }
    globalThis.gsap.to(this.light, { ...levels, duration, overwrite: "auto" });
  }

  /**
   * Show the posko's answers on their plates. A new search sends a light to each posko.
   *
   * :param results: Results by posko id.
   */
  answer(results) {
    const asked = Object.values(results).some(result => result.outcome === "searching");
    this.results = { ...results };
    this.plates.forEach(plate => {
      const id = SPOTS[Number(plate.dataset.spot)];
      const result = results[id];
      plate.dataset.state = result?.outcome ?? "idle";
      const match = result?.matches?.[0];
      const lines = match ? [match.name, match.board] : [PLATE_TEXT[result?.outcome] ?? App.hub.partners[Number(plate.dataset.spot)]?.kind ?? ""];
      plate.querySelector("small").replaceChildren(...lines.flatMap(line => match ? [Object.assign(document.createElement("span"), { textContent: line }), " "] : [line]));
    });
    if (asked) {
      SPOTS.forEach((id, index) => this.send(id, index * 0.3));
    }
    this.lamps();
  }

  /**
   * A light leaves the family's boat for a posko and comes back.
   *
   * :param id: The posko.
   * :param delay: Seconds before it leaves.
   */
  send(id, delay) {
    const { gsap } = globalThis;
    if (this.still || !gsap) {
      return;
    }
    const orb = document.createElement("i");
    orb.className = "orb";
    orb.setAttribute("aria-hidden", "true");
    document.body.append(orb);
    const state = { t: 0 };
    const move = () => {
      const from = this.world.screen(this.world.lampPoint());
      const to = this.world.screen(this.spots[id].clone().setY(3));
      const { t } = state;
      const lift = Math.min(from[1], to[1]) - 140;
      const x = (1 - t) ** 2 * from[0] + (1 - t) * t * (from[0] + to[0]) + t * t * to[0];
      const y = (1 - t) ** 2 * from[1] + 2 * t * (1 - t) * lift + t * t * to[1];
      orb.style.transform = `translate(${x}px, ${y}px)`;
    };
    move();
    gsap.timeline({ delay, onComplete: () => orb.remove() })
      .to(state, { t: 1, duration: 1.1, ease: "power2.inOut", onUpdate: move })
      .to(state, { t: 0, duration: 0.9, ease: "power2.inOut", onUpdate: move }, "+=0.3");
  }
}

/** Reveal each section's own object in its own way; the whiteboard is cut down by scrolling. */
function tellStory() {
  const { gsap, ScrollTrigger, Motion } = globalThis;
  if (MotionKit.reduced() || !gsap || !ScrollTrigger || !Motion) {
    return;
  }
  const { animate, inView, stagger } = Motion;
  inView(".ledger", () => {
    animate(".ledger li", { clipPath: ["inset(0 100% 0 0)", "inset(0 0% 0 0)"] }, { delay: stagger(0.28), duration: 0.7, ease: "linear" });
  }, { amount: 0.35 });
  inView(".claim", () => {
    animate(".claim", { rotate: [-14, 2] }, { type: "spring", bounce: 0.7, duration: 2.2 });
    animate(".claim .stamp", { opacity: [0, 1], scale: [2.8, 1], rotate: [-22, -9] }, { delay: 1, duration: 0.3, ease: "easeIn" });
  }, { amount: 0.35 });
  inView(".tarps", () => {
    animate(".tarp", { opacity: [0, 1], rotateX: [-75, 0] }, { delay: stagger(0.18), type: "spring", bounce: 0.3, duration: 1.1 });
  }, { amount: 0.35 });
  const cut = gsap.timeline({ scrollTrigger: { trigger: ".board-scene", start: "top 45%", end: "bottom 85%", scrub: 0.6 } });
  document.querySelectorAll(".white li").forEach((row, index) => {
    cut.fromTo(row.querySelectorAll(".cut"), { maxWidth: "9em", opacity: 1, "--strike": "0%" }, { "--strike": "100%", duration: 0.5 }, index * 0.5)
      .to(row.querySelectorAll(".cut"), { opacity: 0, duration: 0.2 }, index * 0.5 + 0.55)
      .to(row.querySelectorAll(".cut"), { maxWidth: 0, duration: 0.2 }, index * 0.5 + 0.75)
      .fromTo(row.querySelectorAll(".code, .keep"), { maxWidth: 0, opacity: 0 }, { maxWidth: "6em", duration: 0.2 }, index * 0.5 + 0.75)
      .to(row.querySelectorAll(".code, .keep"), { opacity: 1, duration: 0.2 }, index * 0.5 + 0.95);
  });
}

/**
 * Tell the village which section is being read.
 *
 * :param village: The village.
 */
function followScroll(village) {
  const observer = new IntersectionObserver(entries => {
    entries.filter(entry => entry.isIntersecting).forEach(entry => village.show(entry.target.dataset.shot));
  }, { rootMargin: "-50% 0px -50% 0px" });
  document.querySelectorAll("main [data-shot]").forEach(section => observer.observe(section));
}

/** Draw the village if the browser has WebGL; without it the page keeps a night sky. */
async function startVillage() {
  try {
    // Building the village blocks the page for a second or two, so the assistant goes first.
    await import("../site.js").catch(() => {});
    const village = new Village(await import("./world.js"), MotionKit.reduced());
    village.show("hero");
    village.run();
    followScroll(village);
    App.view.onResults = results => village.answer(results);
    App.view.onResults(App.hub.results);
  } catch (error) {
    stage.classList.add("flat");
    console.warn("The village could not be drawn", error);
  }
}

wireDemo();
showExampleHash();
tellStory();
await startVillage();
