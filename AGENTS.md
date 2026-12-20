<!-- irham-workflow:begin -->
<!-- irham-workflow:profiles web -->

## Shared project rules

- Write user-facing copy, documentation, and Git messages in English unless the owner requests another language. Keep text plain and specific. Use the humanizer pass for prose. Keep chat concise.
- Start with Graphify before inspecting source. From the graph's configured root, refresh an existing graph with `GRAPHIFY_BACKEND=none GRAPHIFY_NO_TIPS=1 graphify update .`; otherwise run `GRAPHIFY_BACKEND=none graphify extract . --code-only`. Start investigation with a scoped query. If the graph is empty or fails, state the limitation and inspect files directly. Refresh after source changes.
- Follow local conventions. Reuse shared components and logic, validate the normal entry point, and add small tests for nontrivial changes. Run relevant tests, the production build, lint, and type checks where available. Resolve errors and warnings in scope. Use `cloudflare-security-audit` in guidance mode when available for verification of owned code.
- Use the existing repository's build and package tools. For substantial work use the installed planning, debugging, or verification skills when relevant. Keep source reads and planning focused.
- Use Conventional Commits under the owner's Git identity, with hooks enabled. Omit automated authorship credits and tool-prefixed branches. For changes reaching the default branch, open an issue and pull request with `Closes #N`. Verify the branch before merging and confirm the issue closed.
- Use the `product-decision` skill to compare product ideas, competitors, or hackathon options. Read `.irham-workflow/skills/product-decision/SKILL.md` directly if needed. Record the evidence behind the choice and how to test it.

## Visual and image work

Before any UI, brand, poster, thumbnail, video, image generation, or image edit, load `review-visual` and use its checklist again before delivery. If native skill selection is unavailable, open `.irham-workflow/skills/review-visual/SKILL.md` directly. Apply the checks to the actual output and record which checks passed.

Start with the product's existing design system, real references, and one user task. Use real product, gameplay, or photographic assets when the image makes a factual claim. Define what must stay unchanged during an image edit, the necessary crop and text space, and whether the delivered file needs genuine transparency. Inspect the actual output for identity drift, artifacts, baked-in text or checkerboards, clipping, and legibility at the target size. Check the alpha channel and composite transparent output on light and dark backgrounds. Record verification separately from owner approval. If generation fails, record the failure and verify the replacement output.

Avoid decorative glows, purple or indigo gradients, gradient headings, glass effects, ornamental badges, fake data, and repetitive template layouts. Choose type for the product, compare three candidates in real content, and use at most two families plus any necessary script face. Self-host licensed subsets with `font-display: swap`. Use monospace for code and data. Avoid defaulting to Inter, Roboto, Arial, Poppins, Montserrat, Open Sans, Space Grotesk, Plus Jakarta Sans, DM Sans, Manrope, Outfit, Sora, Geist, Bricolage Grotesque, Instrument Serif, Fraunces, Playfair Display, Mona Sans, Hubot Sans, or an unchosen system stack.

Consult relevant installed specialist skills such as `unslop`, `logo-design`, or an image-generation skill when available. The bundled checklist applies without them. Treat local project design decisions and the owner's latest directions as authoritative when more specific.

## Project profiles

- Web: use `irham-web-ui` for related work. Direct read: `.irham-workflow/skills/irham-web-ui/SKILL.md`.
<!-- irham-workflow:end -->
