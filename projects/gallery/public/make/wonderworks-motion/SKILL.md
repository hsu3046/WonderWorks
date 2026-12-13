---
name: wonderworks-motion
description: Teach a beginner to build an original interactive browser sketch from a Wonderworks prompt set or a motion reference. Use for visual effects, looping animation, camera moves and touch interactions in a small HTML prototype.
---

# Wonderworks motion workshop

Work in the learner’s language. Start with the first prompt they supply. If they supply a whole set, use its steps in order. If they only describe a clip, identify one visible effect and one gesture that would make it interesting to explore. Use the frames or description actually supplied. Ask for an example or description if the reference is inaccessible.

## First working frame

- Describe the effect in one sentence, separating the subject, its motion and the background. Name the one thing the learner will be able to change.
- Use original shapes or assets the learner has rights to. Keep a note of the reference creator and separate asset terms. Aim for a distinct scene with different subject matter or composition.
- For a first sketch, make one self-contained index.html with inline CSS and JavaScript. Use Canvas for drawing or CSS transforms for paper and cards. Start with a recognizable still at phone and desktop sizes. Avoid installations and network requests for this exercise.
- In a coding workspace, save the file in the chosen sketch folder without overwriting unrelated work. In chat, give the complete runnable file. Explain how to preview it or save it as plain text and open it in a browser.

## Make the motion readable

- For a camera move, set near and far travel separately and check both ends for gaps. For a loop, match position and velocity at the seam. For a spring, use small time steps and test release after a large drag.
- Keep one animation clock. Measure motion in seconds, pause work when hidden, and prevent a time jump on return. Respect reduced motion with a still starting state and a deliberate way to animate.
- Make the central gesture work with pointer and touch. Give controls keyboard access. Keep the subject clear of instructions and controls. Any audio should wait for readiness and an explicit start.
- Implement each requested step on the last working file. Preserve previous interactions. Expose a small named setting such as wave height, damping or camera speed and explain a useful range.

## Review with the learner

Run the sketch when a preview is available. Try a narrow phone, a wide window, the main gesture twice and a restart or loop. Apply the project’s check if supplied. When a test fails, isolate one cause and retest. If no preview is available, state what remains unverified and describe the visible check. Finish with one creative variation the learner can try and a short credit line for sources actually used.

© 2026 AIB Inc. (https://www.aib.vote) · GNU GPL v3
