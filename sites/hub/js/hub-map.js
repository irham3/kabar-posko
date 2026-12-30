// The hub's map: the land, one pin per shelter, the questions that travel to them, and the
// card under the pin that is open. It knows nothing about searches; the view tells it what
// each pin says.
import { MotionKit } from "../shared/js/motion-kit.js";

const SVG = "http://www.w3.org/2000/svg";
const WORLD = { width: 2100, height: 1300 };
const byId = id => document.getElementById(id);

/**
 * The map, its camera and its pins.
 */
export class HubMap {
  /** Where the pins stand on map.svg, in the order of the partners. */
  static SPOTS = [[850, 688], [1310, 318], [1452, 728], [1120, 330], [1290, 560], [880, 330]];

  /** The land's height on a phone, where the card sits below it. */
  static PHONE_HEIGHT = 380;

  /**
   * Put a pin on the map for each shelter.
   *
   * @param partners The shelters, each {id, kind}.
   */
  constructor(partners) {
    this.phone = globalThis.matchMedia("(width < 700px)");
    this.camera = { x: 0, y: 0, k: 1 };
    this.openId = null;
    // Questions on their way, by shelter id. A pin changes when its question arrives.
    this.trips = new Map();
    this.pins = new Map(partners.map((partner, index) => [partner.id, this.addPin(partner, HubMap.SPOTS[index % HubMap.SPOTS.length])]));
    byId("all-shelters").addEventListener("click", () => this.close());
    new ResizeObserver(() => this.onResize()).observe(byId("map"));
  }

  /**
   * One pin: a button that is off until there is something to open.
   */
  addPin(partner, spot) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "pin-button";
    button.disabled = true;
    const mark = document.createElement("i");
    mark.append(HubMap.icon(partner.kind));
    const label = document.createElement("span");
    label.className = "pin-label";
    const kind = document.createElement("b");
    kind.textContent = partner.kind;
    const state = document.createElement("span");
    label.append(kind, state);
    button.append(mark, label);
    const node = document.createElement("div");
    node.className = "pin";
    node.dataset.posko = partner.id;
    node.append(button);
    byId("pins").append(node);
    const pin = { node, button, state, label, spot, wanted: null };
    button.addEventListener("click", () => pin.wanted?.action?.());
    return pin;
  }

  /**
   * The drawn icon for a kind of place, from the page's own set.
   *
   * @param kind A kind such as "Village hall".
   * @return {SVGElement} The icon.
   */
  static icon(kind) {
    const id = `icon-${String(kind).toLowerCase().replaceAll(" ", "-")}`;
    const icon = document.createElementNS(SVG, "svg");
    icon.setAttribute("viewBox", "0 0 64 64");
    icon.setAttribute("aria-hidden", "true");
    const use = document.createElementNS(SVG, "use");
    use.setAttribute("href", `#${byId(id) ? id : "icon-shelter"}`);
    icon.append(use);
    return icon;
  }

  /**
   * Say what a pin shows. While a question is on its way there, the change waits for it.
   *
   * @param id The shelter id.
   * @param wanted {look: "", "yes" or "no", text, action}, action null when nothing opens.
   */
  paint(id, wanted) {
    this.pins.get(id).wanted = wanted;
    if (!this.trips.has(id)) {
      this.apply(id);
    }
  }

  /** Put a pin's wanted state on the page. */
  apply(id) {
    const { node, button, state, label, wanted } = this.pins.get(id);
    node.classList.toggle("yes", wanted.look === "yes");
    node.classList.toggle("no", wanted.look === "no");
    button.disabled = !wanted.action;
    if (state.textContent !== wanted.text) {
      state.textContent = wanted.text;
      MotionKit.enter([label]);
    }
  }

  /** GSAP, or null when nothing should move. */
  static gsap() {
    return MotionKit.reduced() ? null : globalThis.gsap ?? null;
  }

  /** The map's size, and how much of its left side the page's text covers. */
  stage() {
    const map = byId("map");
    return {
      width: map.clientWidth,
      height: this.phone.matches ? HubMap.PHONE_HEIGHT : map.clientHeight,
      left: this.phone.matches ? 0 : byId("finder").getBoundingClientRect().right - map.getBoundingClientRect().left,
    };
  }

  /**
   * The camera that shows one pin above its card, or every pin beside the text.
   *
   * @param id A shelter id, or null for all of them.
   * @return {object} {x, y, k}: the map's offset and scale.
   */
  view(id) {
    const { width, height, left } = this.stage();
    const small = this.phone.matches;
    const spots = [...this.pins.values()].map(pin => pin.spot);
    const [xs, ys] = [0, 1].map(axis => spots.map(spot => spot[axis]));
    const box = { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
    const room = small ? { side: 58, top: 96, bottom: 84 } : { side: 100, top: 175, bottom: 130 };
    const fit = Math.min(
      (width - left - room.side * 2) / Math.max(1, box.right - box.left),
      (height - room.top - room.bottom) / Math.max(1, box.bottom - box.top),
    );
    let k = Math.max(Math.min(fit, 1), width / WORLD.width, height / WORLD.height);
    let x = (left + width) / 2 - (box.left + box.right) / 2 * k;
    let y = room.top + (height - room.top - room.bottom) / 2 - (box.top + box.bottom) / 2 * k;
    if (id) {
      const [spotX, spotY] = this.pins.get(id).spot;
      k = Math.max(k * 1.3, small ? 0.7 : 1);
      x = (left + width) / 2 - spotX * k;
      y = (small ? 210 : 168) - spotY * k;
    }
    return {
      k,
      // The land may stop behind the text, where the page's own colour covers it.
      x: Math.min(left * 0.6, Math.max(width - WORLD.width * k, x)),
      y: Math.min(0, Math.max(height - WORLD.height * k, y)),
    };
  }

  /** Where a spot on the land is on the screen now. */
  toScreen([x, y]) {
    return [x * this.camera.k + this.camera.x, y * this.camera.k + this.camera.y];
  }

  /** Move the land and the pins to the camera. */
  draw() {
    const { x, y, k } = this.camera;
    byId("land").style.transform = `translate(${x}px, ${y}px) scale(${k})`;
    for (const { node, spot } of this.pins.values()) {
      const [pinX, pinY] = this.toScreen(spot);
      node.style.transform = `translate(${pinX}px, ${pinY}px)`;
    }
  }

  /** Fly to one pin, or back to all of them. */
  fly(id, seconds = 0.9) {
    this.openId = id;
    const target = this.view(id);
    const gsap = HubMap.gsap();
    if (gsap) {
      gsap.to(this.camera, { ...target, duration: seconds, ease: "power2.inOut", overwrite: true, onUpdate: () => this.draw() });
    } else {
      Object.assign(this.camera, target);
      this.draw();
    }
    byId("all-shelters").hidden = !id;
  }

  /**
   * Open a pin's card and fly there.
   *
   * @param id The shelter id.
   * @param content The card's elements.
   */
  open(id, content) {
    byId("card").replaceChildren(...content);
    byId("card").hidden = false;
    byId("map").classList.add("focus");
    this.pins.forEach((pin, key) => pin.node.classList.toggle("on", key === id));
    this.fly(id);
    this.placeCard();
  }

  /**
   * Close the card.
   *
   * @param id The shelter to look at next, or null to show every pin.
   */
  close(id = null) {
    byId("card").hidden = true;
    byId("map").classList.remove("focus");
    this.fly(id);
  }

  /** Put the card under its pin. On a phone it sits below the land instead. */
  placeCard() {
    const card = byId("card");
    if (card.hidden || !this.openId || this.phone.matches) {
      card.style.left = "";
      card.style.top = "";
      return;
    }
    const { x, y, k } = this.view(this.openId);
    const [spotX, spotY] = this.pins.get(this.openId).spot;
    const { width, left } = this.stage();
    const middle = spotX * k + x - card.offsetWidth / 2;
    card.style.left = `${Math.min(width - card.offsetWidth - 16, Math.max(left + 12, middle))}px`;
    card.style.top = `${spotY * k + y + 26}px`;
  }

  /** Keep the view when the page changes size. */
  onResize() {
    const { width, height } = this.stage();
    const size = `${width}x${height}`;
    if (size === this.size) {
      return;
    }
    this.size = size;
    globalThis.gsap?.killTweensOf(this.camera);
    Object.assign(this.camera, this.view(this.openId));
    this.draw();
    this.placeCard();
  }

  /**
   * Carry a question from the form to a shelter, drawing its way there.
   *
   * @param id The shelter id.
   * @param words What is asked.
   * @param delay Seconds to wait before it leaves.
   * @return {Promise} Resolves when it arrived or was stopped.
   */
  send(id, words, delay = 0) {
    const gsap = HubMap.gsap();
    if (!gsap) {
      return Promise.resolve();
    }
    this.trips.get(id)?.stop();
    const chip = document.createElement("p");
    chip.className = "courier";
    chip.setAttribute("aria-hidden", "true");
    chip.textContent = words;
    const path = document.createElementNS(SVG, "path");
    const route = this.route(id);
    const trip = { t: 0 };
    return new Promise(resolve => {
      const arrive = () => {
        this.trips.delete(id);
        this.apply(id);
        resolve();
      };
      const tween = gsap.to(trip, {
        t: 1, delay, duration: 0.95, ease: "power1.inOut",
        onStart: () => { byId("map").append(chip); byId("threads").append(path); },
        onUpdate: () => this.drawTrip(chip, path, route, trip.t),
        onComplete: () => {
          arrive();
          gsap.to([chip, path], { opacity: 0, duration: 0.25, onComplete: () => { chip.remove(); path.remove(); } });
        },
      });
      this.trips.set(id, { stop: () => { tween.kill(); chip.remove(); path.remove(); arrive(); } });
    });
  }

  /** Stop every question that is still on its way. */
  stop() {
    this.trips.forEach(trip => trip.stop());
  }

  /** The curve from the form to a pin, as a function from 0..1 to a spot on the screen. */
  route(id) {
    const { width, left } = this.stage();
    const formTop = byId("finder").getBoundingClientRect().top - byId("map").getBoundingClientRect().top;
    const from = this.phone.matches ? [width / 2, 10] : [left + 10, formTop + 120];
    const start = [(from[0] - this.camera.x) / this.camera.k, (from[1] - this.camera.y) / this.camera.k];
    const end = this.pins.get(id).spot;
    const bend = [(start[0] + end[0]) / 2, Math.min(start[1], end[1]) - 40 + (end[1] > 600 ? 170 : 0)];
    return t => this.toScreen([0, 1].map(axis => (1 - t) ** 2 * start[axis] + 2 * (1 - t) * t * bend[axis] + t * t * end[axis]));
  }

  /** Draw a question at one point of its way. */
  drawTrip(chip, path, route, t) {
    const [x, y] = route(t);
    const half = chip.offsetWidth / 2;
    const left = Math.min(byId("map").clientWidth - half * 2 - 6, Math.max(6, x - half));
    chip.style.transform = `translate(${left}px, ${y - 78 * t - 16}px)`;
    const line = Array.from({ length: 25 }, (_, i) => route(t * i / 24).map(value => value.toFixed(1)).join(" "));
    path.setAttribute("d", `M${line.join("L")}`);
  }
}
