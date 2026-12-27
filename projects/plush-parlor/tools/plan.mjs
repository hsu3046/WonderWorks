// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Input and framing for a single take. Positions and prizes are always produced by the game.
export const filmLength=35*60;
export const hold=[83,8],slip=[86,11];
export const plays=[
  [0,hold[0],0,hold[1]],
  [645,90,5,95],
  [1340,149,5,11],
];
export const schedule=records=>records.flatMap(([start,r,gap,z])=>[
  [start,'right',true],[start+r,'right',false],
  [start+r+gap,'back',true],[start+r+gap+z,'back',false],
]);
export const input=schedule(plays);
// Perspective changes in the recordings come from the same keys as a visitor uses.
// At 60 fps, one second of A or D is a 1.56 m stride along the two shop windows.
const steps=keys=>keys.flatMap(([start,key,length=3])=>[
  [start,key,true],[start+length,key,false],
]);
export const tour=[
  ...input,
  ...steps([[18,'KeyD',9],[61,'KeyA',9],[674,'KeyC'],[883,'KeyR'],
    [1321,'KeyA',16],[1411,'KeyD',16]]),
];
export const walk=[
  ...schedule([[18,hold[0],143,hold[1]]]),
  ...steps([[118,'KeyC'],[267,'KeyR'],[387,'KeyA',15],[485,'KeyR'],
    [633,'KeyA',119],[782,'KeyR']]),
];
