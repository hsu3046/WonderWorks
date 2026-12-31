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
- Coat skirt, skirts, belt, ponytail and earrings: simulated in `src/soft.ts`,
  drawn in `src/walker.ts` and `src/skirt.ts`. The picture of the cloth is painted by the code.
- Hands: from a free sample, see below.
- Hair: built in code, in `src/hair.ts`. No hair model is used.
- Guests: see below. Their chairs, eyes and longer hair are built in code.
- The room behind the gate, `public/backstage.glb` and `public/surfaces.webp`:
  built, lit and drawn by `tools/backstage.py` and `tools/surfaces.py`. No model,
  photograph or texture of anybody else is used, and nothing in it shows a brand.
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

`public/walker.glb` (432,904 bytes, 27,404 triangles, 23 bones) is an original
character made for this work with generative tools on paid accounts of AIB Inc.
She is not based on a photograph or a real person and shows no brand.

1. AIB Inc. chose one of three concept pictures made with Seedream 5.5 on
   Higgsfield.
2. Nano Banana Pro on Higgsfield redrew it as front, left and back views. The
   right view is the mirrored left one.
3. Tripo Studio (HD v3.5) turned the views into a mesh of 92,350 triangles.
4. The scripts in `tools/` removed the shoes, the feet, the hands and the tied
   hair, reduced and baked the mesh, repaired its colours, gave it a skeleton,
   pressed the hair on the head flat and softened its painted edge. They also
   painted the inside of the coat and put a lining into the sleeves.
   `public/parts.webp` is their map of coat, wool and trousers.

`public/dress.glb` (251,060 bytes, 17,034 triangles, 23 bones) is a second body of
the same character in a plain top with long sleeves. Nano Banana Pro on Higgsfield
drew her that way from the first body's sheet, and Tripo Studio (HD v3.5) turned those views into a
mesh. The scripts removed its head, feet and hands, fitted its neck to the first
body and painted `public/dress-parts.webp`, the map of top and trousers. The head
that is drawn on it is the one of `public/walker.glb`.

The twelve outfits are colours, weaves and gloss laid over these bodies by `src/looks.ts`,
five of them with a skirt made in code, each with shoes of its own.
Most of them follow colours, lengths, cloths and shoes reported from recent shows, but no garment, shoe, print or
house check is copied.

The terms of these services apply to the generated bodies. The code licence does
not extend to them. The concept pictures and the original meshes are not included.

## The hands

`public/hand.glb` (135,684 bytes, one left hand) comes from “Body Female -
Realistic” by Dan Ulrich in the Human Base Meshes bundle 1.4.1 of Blender
Studio, released under CC0 1.0:
https://www.blender.org/download/demo-files/

Only the left hand and a piece of the forearm are used. `tools/hand.py` takes
them off, makes them smaller and slimmer and adds joints, weights, colours and
varnished nails. The bundle is not included. The SHA-256 of the downloaded file
`human-base-meshes-bundle-v1.4.1.zip` is
`811f43accbb31a88266d932f8f5563b2d13586fca0ba2693aad1f5fe582b3515`.

How far each finger is bent when a hand hangs and when it lies on something (`shapes` in `src/hand.ts`) was worked out from
the joint angles of “Rest” and “Cup” in Handcraft by Kevin Ngo and then fitted to this hand:
https://github.com/kevintngo/handcraft. No model, code or animation file of it is included. Its licence:

> MIT License
>
> Copyright (c) 2026 Kevin Ngo
>
> Permission is hereby granted, free of charge, to any person obtaining a copy
> of this software and associated documentation files (the "Software"), to deal
> in the Software without restriction, including without limitation the rights
> to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
> copies of the Software, and to permit persons to whom the Software is
> furnished to do so, subject to the following conditions:
>
> The above copyright notice and this permission notice shall be included in
> all copies or substantial portions of the Software.
>
> THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
> IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
> FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
> AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
> LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
> OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
> THE SOFTWARE.

## The guests

`public/guests.glb` (272,468 bytes, four bodies of 3,800 to 4,500 triangles) holds four original characters that AIB Inc.
made in December 2026 for another work in this repository, Zombie Ward (`projects/november/quarantine/people`): the
nurse, the guard, the maintenance worker and the doctor. They portray no real person. The sheets came from Seedream 5.5
on Higgsfield and, for the doctor, from OpenAI ImageGen; the meshes from Tripo on paid plans. How they were made is
written in the notice of that work.

`tools/guests.mjs` takes their versions for far away, makes the pictures smaller and packs them into one file. The terms
of the services apply to the generated bodies. The changes made here are © 2026 AIB Inc., GNU GPL v3, as far as rights
exist in generated material.
