// The posko's own building in the flooded village, drawn behind its page. The page says
// everything in words, so without WebGL it only loses the picture.
import { MotionKit } from "../shared/js/motion-kit.js";

// The mosque's lamps face the camera from close by, so they burn lower.
const LAMP = { sukamaju: 0.9, alikhlas: 0.42, cibening: 0.9 };
// Camera shots: eye, look-at, how far the village sits down the screen; "tall" is for phones.
const SHOTS = {
  sukamaju: {
    front: { eye: [-7.2, 4.4, 9.5], at: [-7.4, 2, -4.5], drop: 0, tall: { eye: [-11.5, 6, 13], at: [-11.5, 0.4, -4], drop: -0.14 } },
    back: { eye: [-10, 7.5, 17], at: [-9, 1.4, -4.5], drop: 0 },
  },
  alikhlas: {
    front: { eye: [0.6, 4.6, 3.5], at: [0.6, 3.1, -13.5], drop: -0.16, tall: { eye: [0.6, 6, 6], at: [0.6, 1.6, -13.5], drop: -0.16 } },
    back: { eye: [1.5, 8, 10], at: [0.6, 2, -13.5], drop: 0 },
  },
  cibening: {
    front: { eye: [6.4, 4.6, 10.5], at: [6.8, 2, -3], drop: 0, tall: { eye: [11.3, 6, 14], at: [11.3, 0.4, -3], drop: -0.14 } },
    back: { eye: [9, 7.5, 18], at: [8.5, 1.4, -3], drop: 0 },
  },
};

// A posko added with the kit has no building of its own yet, so it borrows the school.
const id = document.body.dataset.posko in SHOTS ? document.body.dataset.posko : "cibening";
const stage = document.getElementById("stage");

/**
 * Point the camera at the building, or step back once the visitor reads on.
 *
 * :param view: The village's camera target.
 * :param name: "front" or "back".
 */
function show(view, name) {
  const base = SHOTS[id][name];
  const shot = { ...base, ...(window.innerWidth < window.innerHeight ? base.tall : {}) };
  view.eye.set(...shot.eye);
  view.at.set(...shot.at);
  view.drop = shot.drop;
}

/** Draw the village if the browser has WebGL; without it the page keeps a night sky. */
async function startVillage() {
  try {
    // Building the village blocks the page for a second or two, so the assistant goes first.
    await import("../site.js").catch(() => {});
    const world = await import("./world.js");
    for (const name of Object.keys(SHOTS)) {
      world.light[name] = name === id ? LAMP[id] : 0.3;
    }
    const village = world.createWorld(stage.querySelector("canvas"), MotionKit.reduced());
    show(village.view, "front");
    const { gsap } = globalThis;
    if (gsap) {
      gsap.ticker.add(village.render);
    } else {
      const loop = time => {
        village.render(time / 1000);
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    }
    new IntersectionObserver(([entry]) => show(village.view, entry.isIntersecting ? "front" : "back"), { threshold: 0.35 })
      .observe(document.querySelector(".front"));
  } catch (error) {
    stage.classList.add("flat");
    console.warn("The village could not be drawn", error);
  }
}

/** The tarpaulin drops from its ropes when it comes into view. */
function hangCloth() {
  const { Motion } = globalThis;
  if (MotionKit.reduced() || !Motion) {
    return;
  }
  Motion.inView(".cloth", () => {
    Motion.animate(".cloth", { transform: ["perspective(900px) rotateX(-70deg)", "perspective(900px) rotateX(0deg)"], opacity: [0, 1] }, { type: "spring", bounce: 0.3, duration: 1.1 });
  }, { amount: 0.3 });
}

hangCloth();
await startVillage();
