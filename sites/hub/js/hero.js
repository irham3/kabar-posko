// The hub's opening view: the 3D map, the scroll story that moves it and the demo chip.
// Everything the map shows is also written on the page, so it can fail without loss.
import { Board } from "../shared/js/board.js";
import { MotionKit } from "../shared/js/motion-kit.js";
import { App } from "./app.js";

const stage = document.getElementById("stage");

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
 * Tell the map which step is being read, and light that step.
 *
 * :param scene: The map, or null when the browser cannot draw it.
 */
function followStory(scene) {
  const steps = [...document.querySelectorAll("[data-view]")];
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      entry.target.classList.toggle("reading", entry.isIntersecting);
      if (entry.isIntersecting) {
        scene?.show(entry.target.dataset.view);
      }
    }
  }, { rootMargin: "-48% 0px -48% 0px" });
  steps.forEach(step => observer.observe(step));
  MotionKit.revealOnScroll(".story li > *");
}

/** Start the map if the browser has WebGL; without it the page keeps a flat background. */
async function startMap() {
  try {
    const { HubScene } = await import("./scene.js");
    return new HubScene(stage, MotionKit.reduced());
  } catch (error) {
    stage.classList.add("flat");
    console.warn("The map could not start", error);
    return null;
  }
}

wireDemo();
showExampleHash();
const scene = await startMap();
if (scene) {
  const names = App.hub.partners.map(partner => partner.name.replace(/^Posko /, ""));
  stage.querySelectorAll("[data-spot]").forEach(label => {
    label.textContent = names[Number(label.dataset.spot)] ?? label.textContent;
  });
  App.view.onResults = results => {
    scene.update(App.hub.partners.map(partner => results[partner.id]?.outcome));
    stage.querySelectorAll("[data-spot]").forEach(label => {
      const outcome = results[App.hub.partners[Number(label.dataset.spot)]?.id]?.outcome;
      label.dataset.outcome = outcome ?? "idle";
    });
  };
  App.view.onResults(App.hub.results);
}
followStory(scene);
