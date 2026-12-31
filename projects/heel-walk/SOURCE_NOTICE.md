# Heel to Toe

© 2026 AIB Inc. (https://www.aib.vote) · GNU GPL v3

## Starting point

The idea and the target timings come from a production log by @kayshen_xu:
https://x.com/kayshen_xu/status/2137854926504272297

The log shows how a heel walk was corrected step by step. This work rebuilds the
walk from its own calculations. It uses none of the original character, costume,
model, motion data, video or code. The woman in the coat was designed for this
work.

The pace and the bearing were also compared by eye with runway scenes in
“Amsterdam Fashion Week - Aftermovie” on Wikimedia Commons. No footage of it is
used either.

## What is in here

- Motion: calculated in `src/gait.ts` and `src/plan.ts`. No motion capture.
- Coat skirt, belt, ponytail and earrings: simulated in `src/soft.ts`, drawn in
  `src/walker.ts`. The picture of the cloth is painted by the code.
- Hands and hair: built in code, in `src/hand.ts` and `src/hair.ts`. No hand or
  hair model is used.
- Guests: see below. Their chairs, eyes and longer hair are built in code.
- Shoes, ankles, runway and lamps: built in code. The beams of light
  and the soft floor reflection follow a method from earlier stage work by
  AIB Inc. No file, model or drawing from that work is included.
- Music: see below.
- Library: three.js 0.186.0 (MIT).

## The music

`public/set-the-shape.m4a` is “Set the Shape”. AIB Inc. generated the song on
its paid Suno plan on 31 December 2026 and supplied it for this work. The file
was cut to whole bars, so that it repeats on the beat, and transcoded to AAC.
The song and the recording are separate from the code's GPL. No permission for
separate redistribution of the track is asserted.

## The body

`public/walker.glb` (423,388 bytes, 25,555 triangles, 23 bones) is an original
character made for this work with generative tools on paid accounts of AIB Inc.
She is not based on a photograph or a real person and shows no brand.

1. AIB Inc. chose one of three concept pictures made with Seedream 5.5 on
   Higgsfield.
2. Nano Banana Pro on Higgsfield redrew it as front, left and back views. The
   right view is the mirrored left one.
3. Tripo Studio (HD v3.5) turned the views into a mesh of 92,350 triangles.
4. The scripts in `tools/` removed the shoes, the feet, the hands and the tied
   hair, reduced and baked the mesh, repaired its colours, gave it a skeleton,
   pressed the hair on the head flat and softened its painted edge.

The terms of these services apply to the generated body. The code licence does
not extend to it. The concept pictures and the original mesh are not included.

## The guests

`public/guests.glb` (272,468 bytes, four bodies of 3,800 to 4,500 triangles) holds four original characters that AIB Inc.
made in December 2026 for another work in this repository, Zombie Ward (`projects/november/quarantine/people`): the
nurse, the guard, the maintenance worker and the doctor. They portray no real person. The sheets came from Seedream 5.5
on Higgsfield and, for the doctor, from OpenAI ImageGen; the meshes from Tripo on paid plans. How they were made is
written in the notice of that work.

`tools/guests.mjs` takes their versions for far away, makes the pictures smaller and packs them into one file. The terms
of the services apply to the generated bodies. The changes made here are © 2026 AIB Inc., GNU GPL v3, as far as rights
exist in generated material.
