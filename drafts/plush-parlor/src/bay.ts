// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Inner dimensions in metres. Widen symmetrically and extend toward the back.
// The front lip, prize chute, mechanism and sewing patterns keep their real sizes.
export const bayWidth=1.35,bayDepth=.7524,bayHeight=.975;
const front=.325,side=bayWidth/2;
export const extension={width:bayWidth-.9,depth:bayDepth-.627,height:bayHeight-.75};
export const field={side,front,back:front-bayDepth,lipX:.275-side,lipZ:.045,curb:.038};
// Raise the head and upper bearing by the same amount. The retracted
// mechanism still has the same physical length and room to swing.
export const home={x:.167-side,z:.202,y:.518+extension.height};
export const foundationCount={mix:86,mini:112,big:22} as const;
export const trayCount={mix:120,mini:168,big:36} as const;
