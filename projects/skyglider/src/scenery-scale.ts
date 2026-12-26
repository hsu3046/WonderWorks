// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
// Measured bounds of the processed GLBs, including their node transforms.
// Source physical units are unspecified; these dimensions establish scene proportions.
export const MODEL_EXTENTS={
 bridge:[3.194886446,1.718492746,2.095293045],
 gazebo:[3.159769535,3.994595528,3.750383377],
 cottage:[1.65099442,1.836639881,1.321412325],
 'mushroom-house':[1.801125407,1.840008736,1.795794487],
 treehouse:[1.553991556,1.732169986,1.378761172],
 castle:[0.649965286,0.999981761,0.655269444],
 mushrooms:[1.713842869,1.736582041,1.696576357],
 balloon:[1.174947739,1.840888023,1.137599587],
 boat:[1.299182892,1.627399921,1.741269112],
} as const;
export type LocalModel=keyof typeof MODEL_EXTENTS;
/**
 * Solid discs measured from the first set of buildings. Walking, landing and the flight path were tuned
 * against them, so new models must fit inside instead of moving them.
 */
const SOLID={
 bridge:{extent:[3.197968364,1.721794327,2.095503092],axis:0},gazebo:{extent:[3.158666134,3.997126081,3.752099752],axis:1},
 blossom:{extent:[.969818115,.901916504,.845916748],axis:1},home:{extent:[.530670166,.980682373,.529663086],axis:1},castle:{extent:[.655670166,.998291016,.621978760],axis:1},
} as const;
export type SolidKind=keyof typeof SOLID;
export function solidRadius(kind:SolidKind,size:number):number{const {extent,axis}=SOLID[kind];return Math.hypot(extent[0],extent[2])*size/extent[axis]*.5;}
export function sceneryDimensions(model:LocalModel,size:number,axis:'x'|'y'){
 const source=MODEL_EXTENTS[model],scale=size/source[axis==='x'?0:1];
 return {width:source[0]*scale,height:source[1]*scale,depth:source[2]*scale,scale};
}
