---
name: irham-web-ui
description: Build or revise web UI using the project's visual system, accessible interaction patterns, and motion ownership rules. Use for sites, landing pages, and browser-based product interfaces.
---

# Web UI

1. Open the existing design system, representative pages, and the `review-visual` skill. Compare real references for hierarchy and rhythm. For landing pages or portfolios, consult `design-taste-frontend` if installed. Before changing HTML, CSS, or browser JavaScript, consult the matching `modern-web-guidance` guide if available.
2. For a new web UI, install GSAP, Motion, and Lenis using its package manager. Add `@gsap/react` for React. In existing projects, add the dependency needed for the task and ask before replacing an animation library.
3. Use CSS for simple transitions, Motion for component enter, exit, layout, and gestures, and GSAP with ScrollTrigger for timelines or scroll sequences. Where smooth scroll is needed, use one page-level Lenis instance, synchronized with ScrollTrigger when it is present. Assign one animation owner per property, clean up on unmount, and honor reduced motion.
4. Compare the result on a narrow and wide viewport with real content. Test keyboard focus, touch, long labels, and the important loading, empty, error, and result states. Show the build that users will use. Use the matching SEO skill for public pages or metadata changes when installed.
<!-- irham-workflow:skill 4f9b28bb01e8b32341ef01c391486131e2386a6147492723a2a7d79ef6fe60ca -->
