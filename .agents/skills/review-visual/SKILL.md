---
name: review-visual
description: Review UI, generated or edited images, thumbnails, posters, and video frames. Use before choosing assets or writing an image-generation prompt, and again before delivering visual work.
---

# Review design and images

Read the brief, the previous version, and the latest feedback. Inspect the result where it will be used. Record the location of each problem, what changed, and how you verified the fix.

## Before making a visual

- [ ] Record what the asset needs to do, the subject viewers should recognize, its final size and crop, and any space needed for text.
- [ ] Choose the source that fits the job. Use screenshots to show the UI, real photos to document people or events, and actual game assets to demonstrate mechanics. Use illustration when the asset calls for it. Record usage rights for imagery, fonts, and audio.
- [ ] Identify facts the visual must preserve, such as an exact SKU and module shape, character details, arena and actor placement, clothing, or the identity of the person in an authorized photo.
- [ ] Use references for framing, material, or lighting. Keep the original inputs. For edits, specify which parts of the image must stay unchanged.
- [ ] Plan editable text layers for posters, thumbnails, and hero images. Verify any claims, prices, dates, and calls to action against their sources.
- [ ] Agree on the direction from a crop or short prototype before making a batch. Compare the composition at the intended output size.

## Image brief or prompt

```text
Asset and placement:
Source to use:
Subject and identifying details:
Changes allowed:
Details to preserve:
Camera angle, lighting, and framing:
Aspect ratio, text space, and alpha format:
Defects to check for:
Evidence required from the final output:
```

Revise one group of problems at a time. For a bad shadow, specify the light source and where the shadow should fall. For an inaccurate silhouette, fix the reference and framing before adjusting the style. If a generator or editing tool fails, record the attempt and the fallback. Verify a finished output by opening the actual file and comparing it with the brief or the previous version.

## Before delivering UI or images

- [ ] Compare the before and after at the same crop, page, or state. For web assets, check desktop and mobile.
- [ ] Check focus, reading order, typography, contrast, and readability at thumbnail size. Remove competing effects and labels, including glows, gradient text, fake labels, sparkle icons, and repeated decoration.
- [ ] Check faces, hands, anatomy, product labels, rendered text, geometry, reflections, and shadows. In games, inspect clipping, relative scale, and actor placement in the arena. For evidence of product behavior, confirm that the visual shows the correct state.
- [ ] Verify transparency in the delivered file. Inspect its alpha channel and corner pixels, then composite it on light and dark backgrounds. A baked-in checkerboard, halo, or white fringe calls for a cutout revision.
- [ ] Check the asset in its final page, card, or frame. Look for clipped text, layer order problems, overlap, fallback fonts, and seams along image edges.
- [ ] For video, check the first frame, zoom points, pauses before lines, caption safe areas, transitions between cuts, and the ending. Watch the render at the intended size. Record the voice choice, measurements, and what you listened to.
- [ ] Record the build, screenshot, file, frame, commit, or owner's response in the revision log. Track technical verification and design approval separately. If an outcome is only reported in chat, mark it as pending verification.

## Project examples

| Finding | Reusable fix | Evidence |
| --- | --- | --- |
| A RAM price thumbnail looked generic and had weak contrast | Use a photo of the DDR5 model in question, a dark background, and an old-to-new price layout with no overlap | Thumbnail comparison in [Clips](https://github.com/irham3/irham-workflow/blob/master/projects/clips.md) |
| A checkerboard was baked into an image | Check alpha before placing a cutout. Test it on two backgrounds. | The older RGB cutout and the Kabuto preview with alpha are separate assets. [irhamtri](https://github.com/irham3/irham-workflow/blob/master/projects/irhamtri.md) |
| A game mode used invented assets or a scene with clipping | Compose the scene with the actual actors and arena, then check collisions in the final pose | Mode-image status and the restored skeleton silhouette in [Typecade](https://github.com/irham3/irham-workflow/blob/master/projects/typecade.md) |
| Board-photo backgrounds clashed with the site | Separate the original photo, mask, and CSS background. Verify alpha in every exported file. | RGB attempts, the owner's correction, six RGBA PNGs, and the commit in [Yayasan Tebar Manfaat Insani](https://github.com/irham3/irham-workflow/blob/master/projects/yayasan-tebar-manfaat.md) |
| A poster struggled to communicate the event and its trust information together | Use the poster composition the owner chose and carry over the selected trust box | Option A with the trust box from B and the related commit in [Yayasan Tebar Manfaat Insani](https://github.com/irham3/irham-workflow/blob/master/projects/yayasan-tebar-manfaat.md) |
| Demo viewers struggled to spot an important change | Dim the area outside the row under discussion and hold the result on screen long enough to read | Opening frame, highlighted row, and recovery count in [BurstBack](https://github.com/irham3/irham-workflow/blob/master/projects/burstback.md) |

## Revision log

| Original version and location | Feedback | Change and revised version | Verification | Status |
| --- | --- | --- | --- | --- |
| File, frame, viewport, or commit | What needs fixing | File, frame, viewport, or commit | Visual comparison, technical check, or owner response | Proposed, artifact verified, or owner approved |
<!-- irham-workflow:skill b4ba9bdb8bb795cd4228bc3a477e639ff379656b9ade29b9890c7d15887da492 -->
