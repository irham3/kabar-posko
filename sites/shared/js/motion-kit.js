// Motion for Kabar Posko pages, all of it off when the visitor asks for reduced motion.
// Roles: Lenis for page scroll, GSAP ScrollTrigger for board rows as they scroll in,
// Motion for things that appear after an action, such as result cards. No element is
// animated by two of them.
import Lenis from "../vendor/lenis.mjs";

/**
 * Page motion helpers.
 */
export class MotionKit {
  /**
   * One easing curve for every entrance.
   */
  static EASE = [0.2, 0.7, 0.2, 1];

  /**
   * True when the visitor asked for reduced motion.
   *
   * :return: The current preference.
   */
  static reduced() {
    return globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? true;
  }

  /**
   * Start smooth page scroll, synced with ScrollTrigger. The chat keeps its own scroll.
   *
   * :return: The Lenis instance, or null with reduced motion or without GSAP.
   */
  static startScroll() {
    const { gsap, ScrollTrigger } = globalThis;
    if (MotionKit.reduced() || !gsap || !ScrollTrigger) {
      return null;
    }
    gsap.registerPlugin(ScrollTrigger);
    const lenis = new Lenis({ prevent: node => Boolean(node.closest?.("#agent-app, dialog")) });
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add(time => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
    return lenis;
  }

  /**
   * Fade board rows in as they scroll into view, a few at a time.
   *
   * :param selector: The rows to reveal.
   */
  static revealOnScroll(selector) {
    const { gsap, ScrollTrigger } = globalThis;
    if (MotionKit.reduced() || !gsap || !ScrollTrigger) {
      return;
    }
    ScrollTrigger.getAll().forEach(trigger => trigger.kill());
    gsap.set(selector, { opacity: 0, y: 8 });
    ScrollTrigger.batch(selector, {
      start: "top 92%",
      once: true,
      onEnter: rows => gsap.to(rows, { opacity: 1, y: 0, duration: 0.32, ease: "power2.out", stagger: 0.03 }),
    });
  }

  /**
   * Bring new elements in with a short fade and rise.
   *
   * :param elements: The elements that just appeared.
   */
  static enter(elements) {
    const motion = globalThis.Motion;
    const list = [...elements];
    if (MotionKit.reduced() || !motion || !list.length) {
      return;
    }
    motion.animate(list, { opacity: [0, 1], transform: ["translateY(8px)", "translateY(0)"] }, {
      duration: 0.28,
      ease: MotionKit.EASE,
      delay: motion.stagger(0.05),
    });
  }
}
