# Heel to Toe

© 2026 AIB Inc. (https://www.aib.vote) · GNU GPL v3

## Starting point

The idea and the target timings come from a production log by @kayshen_xu:
https://x.com/kayshen_xu/status/2137854926504272297

The log shows how a heel walk was corrected step by step. This work rebuilds the
walk from its own calculations. It uses none of the original character, costume,
model, motion data, video or code. The figure is a plain jointed mannequin.

## What is in here

- Motion: calculated in `src/gait.ts` and `src/plan.ts`. No motion capture.
- Figure, shoes and floor: built in code. No downloaded models or textures.
- Library: three.js 0.186.0 (MIT).
