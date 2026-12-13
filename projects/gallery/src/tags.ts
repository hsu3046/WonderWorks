// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
export const groups = ['theme', 'experience', 'technology', 'environment'] as const;
export type Group = typeof groups[number];
export type Tags = Record<Group, string[]>;
export const flatten = (tags: Tags) => groups.flatMap(group => tags[group]);

export function validateTags(id: string, tags: Tags) {
  if (!tags || groups.some(group => !Array.isArray(tags[group]) || !tags[group].length ||
    tags[group].some(tag => typeof tag !== 'string' || !tag.trim() || tag !== tag.trim()))) {
    throw Error('Missing or invalid tags for ' + id);
  }
  const values = flatten(tags);
  if (new Set(values).size !== values.length) throw Error('Duplicate tag for ' + id);
}

// The existing collection keeps its stable IDs, independent of its folder names.
export const tagsById: Record<string, Tags> = {
  "shabon": { theme: ["Nature", "Light"], experience: ["Explore", "Interact"], technology: ["Three.js", "GLSL"], environment: ["WebGL 2"] },
  "ocean": { theme: ["Water", "Living things", "Nature"], experience: ["Observe", "Explore"], technology: ["Three.js", "WGSL", "TSL"], environment: ["WebGPU", "WebGL 2"] },
  "jelly": { theme: ["Materials", "Food"], experience: ["Interact", "Physics"], technology: ["Three.js", "XPBD"], environment: ["WebGL 2"] },
  "chroma": { theme: ["Motion", "Light"], experience: ["Create", "Customize", "Interact"], technology: ["Three.js", "GLSL"], environment: ["WebGL 2"] },
  "harbor": { theme: ["Water", "Architecture"], experience: ["Explore", "Play"], technology: ["Three.js", "Blender", "GLSL", "glTF"], environment: ["WebGL 2"] },
  "foliage": { theme: ["Nature", "Living things"], experience: ["Observe", "Customize"], technology: ["Three.js", "GLSL", "Web Audio"], environment: ["WebGL 2"] },
  "pond": { theme: ["Water", "Living things", "Nature"], experience: ["Explore", "Observe", "Interact"], technology: ["Three.js", "Blender", "GLSL", "glTF"], environment: ["WebGL 2"] },
  "lightning": { theme: ["Nature", "Light"], experience: ["Observe", "Interact"], technology: ["Three.js", "GLSL"], environment: ["WebGL 2"] },
  "crawler": { theme: ["Living things", "Web"], experience: ["Observe", "Interact"], technology: ["Inverse kinematics"], environment: ["Canvas 2D"] },
  "skyglider": { theme: ["Nature", "Living things"], experience: ["Explore", "Play", "Flight"], technology: ["Three.js", "GLSL", "Skeletal animation"], environment: ["WebGL 2"] },
  "foil": { theme: ["Paper", "Materials"], experience: ["Create", "Customize"], technology: ["Three.js"], environment: ["WebGL 2"] },
  "bloom": { theme: ["Nature", "Web"], experience: ["Create", "Customize"], technology: ["Three.js"], environment: ["WebGL 2"] },
  "prism": { theme: ["Paper", "Materials"], experience: ["Create", "Customize"], technology: ["Three.js", "GLSL"], environment: ["WebGL 2"] },
  "dearly": { theme: ["Paper", "Letters"], experience: ["Create", "Customize"], technology: ["Web Audio", "SVG"], environment: ["CSS 3D"] },
  "cassette": { theme: ["Music", "Materials"], experience: ["Inspect", "Interact"], technology: ["Three.js", "GLSL"], environment: ["WebGL 2"] },
  "golden-temple": { theme: ["Architecture", "Nature"], experience: ["Explore", "Observe"], technology: ["Three.js", "GLSL"], environment: ["WebGL 2"] },
  "origami": { theme: ["Paper", "Motion"], experience: ["Create", "Interact", "Step by step"], technology: ["Three.js"], environment: ["WebGL 2"] },
  "abduction": { theme: ["Night", "Story"], experience: ["Watch", "Explore"], technology: ["Three.js", "Web Audio"], environment: ["WebGL 2"] },
  "last-train": { theme: ["Night", "Transit"], experience: ["Watch", "Explore"], technology: ["Three.js", "Web Audio"], environment: ["WebGL 2"] },
  "whiteout": { theme: ["Transit", "Motion", "Snow"], experience: ["Drive", "Play", "Physics"], technology: ["Three.js"], environment: ["WebGL 2"] },
  "commerce-globe": { theme: ["Water", "Motion"], experience: ["Play", "Physics", "Explore"], technology: ["Three.js", "Inverse kinematics"], environment: ["WebGPU", "WebGL 2"] },
  "cocoon": { theme: ["Materials", "Light", "Motion"], experience: ["Inspect", "Interact"], technology: ["Three.js"], environment: ["WebGL 2"] },
  "cd-collection": { theme: ["Music", "Print"], experience: ["Browse", "Inspect", "Interact"], technology: ["Three.js"], environment: ["WebGL 2"] },
  "pendulum": { theme: ["Motion", "Architecture", "Light"], experience: ["Observe", "Physics"], technology: ["Three.js"], environment: ["WebGPU", "WebGL 2"] },
  "quarantine": { theme: ["Night", "Story"], experience: ["Play", "Co-op"], technology: ["Three.js", "WebRTC"], environment: ["WebGL 2"] },
  "membrane": { theme: ["Materials", "Living things"], experience: ["Interact", "Physics"], technology: ["Three.js"], environment: ["WebGL 2"] },
  "tension": { theme: ["Nature", "Motion"], experience: ["Interact", "Physics"], technology: ["Three.js", "PBD"], environment: ["WebGL 2"] },
  "afterglow": { theme: ["Transit", "Music"], experience: ["Drive", "Watch", "Explore"], technology: ["Three.js", "WGSL", "Web Audio"], environment: ["WebGPU", "WebGL 2"] },
  "koenji": { theme: ["Transit", "Story"], experience: ["Watch", "Explore"], technology: ["Three.js", "Web Audio"], environment: ["WebGL 2"] },
  "watershed": { theme: ["Nature", "Water"], experience: ["Watch", "Flight", "Explore"], technology: ["GLSL"], environment: ["WebGL 2"] },
  "canopy": { theme: ["Nature", "Living things"], experience: ["Watch", "Observe"], technology: ["Three.js", "Web Audio"], environment: ["WebGL 2"] },
  "christmas": { theme: ["Paper", "Story"], experience: ["Watch", "Interact", "Step by step"], technology: ["Three.js"], environment: ["WebGL 2"] },
  "kyoto": { theme: ["Architecture", "Night", "Light"], experience: ["Flight", "Watch", "Explore"], technology: ["Three.js", "WGSL", "Blender"], environment: ["WebGPU", "WebGL 2"] },
  "gyeongbokgung": { theme: ["Architecture", "History"], experience: ["Watch", "Browse", "Step by step"], technology: ["Blender"], environment: ["HTML Video"] },
};
