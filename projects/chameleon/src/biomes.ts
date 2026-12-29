// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Four distinct ecological habitats with lighting, atmosphere, and surface camouflage profiles.

export type BiomeId = 'rainforest' | 'autumn' | 'desert' | 'conservatory';

export type SurfaceKind =
  | 'moss-bark'
  | 'monstera-leaf'
  | 'orchid-petal'
  | 'birch-bark'
  | 'maple-foliage'
  | 'lichen-wood'
  | 'red-sandstone'
  | 'blue-succulent'
  | 'bleached-driftwood'
  | 'moonlit-fern'
  | 'velvet-blossom'
  | 'wet-slate';

export type PatternKind = 'bark' | 'vein' | 'moss' | 'petal' | 'sandstone' | 'succulent';

export interface CamouflageSignature {
  readonly surfaceKind: SurfaceKind;
  readonly surfaceLabel: string;
  readonly baseHex: number;
  readonly secondaryHex: number;
  readonly accentHex: number;
  readonly patternKind: PatternKind;
  /** 0 = smooth gradient, 1 = crisp directional stripes/veins, 2 = mottled speckles */
  readonly patternMode: number;
  readonly patternScale: number;
  readonly patternContrast: number;
  readonly roughness: number;
  readonly iridescence: number;
}

export interface BiomeConfig {
  readonly id: BiomeId;
  readonly name: string;
  readonly subtitle: string;
  readonly location: string;
  readonly skyTop: number;
  readonly skyHorizon: number;
  readonly skyBottom: number;
  readonly fogColor: number;
  readonly fogDensity: number;
  readonly sunColor: number;
  readonly sunIntensity: number;
  readonly sunPosition: readonly [number, number, number];
  readonly fillColor: number;
  readonly fillIntensity: number;
  readonly rimColor: number;
  readonly rimIntensity: number;
  readonly hemiSky: number;
  readonly hemiGround: number;
  readonly hemiIntensity: number;
  readonly exposure: number;
  readonly bloomStrength: number;
  readonly bloomThreshold: number;
  readonly woodColor: number;
  readonly woodDark: number;
  readonly mossColor: number;
  readonly leafPrimary: number;
  readonly leafSecondary: number;
  readonly accentFlora: number;
  readonly accentFloraAlt: number;
  readonly groundColor: number;
  readonly particleColor: number;
  readonly particleGlow: boolean;
  readonly ambientHumidity: number;
  readonly windStrength: number;
  readonly insectColor: number;
  readonly insectGlow: boolean;
  readonly surfaces: readonly CamouflageSignature[];
}

export const BIOME_ORDER: readonly BiomeId[] = ['rainforest', 'autumn', 'desert', 'conservatory'];

export const BIOMES: Record<BiomeId, BiomeConfig> = {
  rainforest: {
    id: 'rainforest',
    name: 'Rainforest Canopy',
    subtitle: 'Dappled sunlight through wet moss, broad leaves, and wild orchids',
    location: 'Masoala · Madagascar',
    skyTop: 0x0b241d,
    skyHorizon: 0x2a4f3c,
    skyBottom: 0x0a1711,
    fogColor: 0x193125,
    fogDensity: 0.048,
    sunColor: 0xfff0c8,
    sunIntensity: 3.1,
    sunPosition: [-6.7, 10.4, 7.8],
    fillColor: 0x86c5ab,
    fillIntensity: 0.9,
    rimColor: 0xffedb1,
    rimIntensity: 1.35,
    hemiSky: 0xc4dcda,
    hemiGround: 0x726446,
    hemiIntensity: 1.05,
    exposure: 1.06,
    bloomStrength: 0.24,
    bloomThreshold: 0.82,
    woodColor: 0x4b3b2c,
    woodDark: 0x281f17,
    mossColor: 0x3b6e32,
    leafPrimary: 0x2c6b34,
    leafSecondary: 0x4b8e3e,
    accentFlora: 0x9b4488,
    accentFloraAlt: 0xe292bc,
    groundColor: 0x212f1b,
    particleColor: 0xeaf7c8,
    particleGlow: false,
    ambientHumidity: 0.85,
    windStrength: 0.55,
    insectColor: 0x92e4b0,
    insectGlow: false,
    surfaces: [
      {
        surfaceKind: 'moss-bark',
        surfaceLabel: 'Mossy Liana Bark',
        baseHex: 0x455a30,
        secondaryHex: 0x352c22,
        accentHex: 0x6c8c3c,
        patternKind: 'moss',
        patternMode: 2,
        patternScale: 5.5,
        patternContrast: 0.72,
        roughness: 0.78,
        iridescence: 0.14,
      },
      {
        surfaceKind: 'monstera-leaf',
        surfaceLabel: 'Broad Canopy Leaf',
        baseHex: 0x316c35,
        secondaryHex: 0x4e8d3f,
        accentHex: 0x82b855,
        patternKind: 'vein',
        patternMode: 1,
        patternScale: 4.2,
        patternContrast: 0.56,
        roughness: 0.48,
        iridescence: 0.22,
      },
      {
        surfaceKind: 'orchid-petal',
        surfaceLabel: 'Wild Orchid Cluster',
        baseHex: 0x7e486d,
        secondaryHex: 0x43683b,
        accentHex: 0xd888b2,
        patternKind: 'petal',
        patternMode: 2,
        patternScale: 3.4,
        patternContrast: 0.78,
        roughness: 0.52,
        iridescence: 0.34,
      },
    ],
  },

  autumn: {
    id: 'autumn',
    name: 'Autumn Timber',
    subtitle: 'Crimson maples, silver-peeling birch, and amber lichen in crisp air',
    location: 'Hokkaido · Highland Ridge',
    skyTop: 0x252838,
    skyHorizon: 0x8c593c,
    skyBottom: 0x241711,
    fogColor: 0x452d22,
    fogDensity: 0.044,
    sunColor: 0xffc688,
    sunIntensity: 3.4,
    sunPosition: [-8.2, 8.8, 7.0],
    fillColor: 0x9a88a8,
    fillIntensity: 0.78,
    rimColor: 0xff9f52,
    rimIntensity: 1.5,
    hemiSky: 0xd8a882,
    hemiGround: 0x3b2416,
    hemiIntensity: 0.95,
    exposure: 1.04,
    bloomStrength: 0.28,
    bloomThreshold: 0.8,
    woodColor: 0x726458,
    woodDark: 0x342a23,
    mossColor: 0x8a7d39,
    leafPrimary: 0xb64123,
    leafSecondary: 0xd97d2b,
    accentFlora: 0xe6a638,
    accentFloraAlt: 0x8e241b,
    groundColor: 0x3b2316,
    particleColor: 0xffd094,
    particleGlow: false,
    ambientHumidity: 0.4,
    windStrength: 0.9,
    insectColor: 0xf4c25e,
    insectGlow: false,
    surfaces: [
      {
        surfaceKind: 'birch-bark',
        surfaceLabel: 'Silver Birch Trunk',
        baseHex: 0x85786b,
        secondaryHex: 0x3d332c,
        accentHex: 0xb6a99a,
        patternKind: 'bark',
        patternMode: 1,
        patternScale: 6.4,
        patternContrast: 0.82,
        roughness: 0.82,
        iridescence: 0.08,
      },
      {
        surfaceKind: 'maple-foliage',
        surfaceLabel: 'Crimson Maple Bough',
        baseHex: 0xb04524,
        secondaryHex: 0xd37c2c,
        accentHex: 0x732118,
        patternKind: 'vein',
        patternMode: 1,
        patternScale: 4.5,
        patternContrast: 0.68,
        roughness: 0.56,
        iridescence: 0.2,
      },
      {
        surfaceKind: 'lichen-wood',
        surfaceLabel: 'Golden Lichen Limb',
        baseHex: 0x82743b,
        secondaryHex: 0x57422e,
        accentHex: 0xb99d4a,
        patternKind: 'moss',
        patternMode: 2,
        patternScale: 6.2,
        patternContrast: 0.74,
        roughness: 0.76,
        iridescence: 0.16,
      },
    ],
  },

  desert: {
    id: 'desert',
    name: 'Red Sandstone',
    subtitle: 'Sun-baked ochre crags, powdery succulents, and bleached driftwood',
    location: 'Namib · Arid Escarpment',
    skyTop: 0x2c4b68,
    skyHorizon: 0xc98b60,
    skyBottom: 0x48281a,
    fogColor: 0x734934,
    fogDensity: 0.036,
    sunColor: 0xfff1d6,
    sunIntensity: 3.7,
    sunPosition: [9.0, 12.2, 4.5],
    fillColor: 0xd4966a,
    fillIntensity: 0.82,
    rimColor: 0xffd7a3,
    rimIntensity: 1.45,
    hemiSky: 0xebc6a2,
    hemiGround: 0x5c3220,
    hemiIntensity: 1.0,
    exposure: 1.02,
    bloomStrength: 0.22,
    bloomThreshold: 0.86,
    woodColor: 0x8d7964,
    woodDark: 0x534334,
    mossColor: 0x6f8b7c,
    leafPrimary: 0x5e8a7d,
    leafSecondary: 0x8aa89a,
    accentFlora: 0xc96244,
    accentFloraAlt: 0xe3a857,
    groundColor: 0x7c452c,
    particleColor: 0xf4cfa8,
    particleGlow: false,
    ambientHumidity: 0.15,
    windStrength: 0.72,
    insectColor: 0xe6c982,
    insectGlow: false,
    surfaces: [
      {
        surfaceKind: 'red-sandstone',
        surfaceLabel: 'Ochre Sandstone Ledge',
        baseHex: 0x9f5739,
        secondaryHex: 0x6d3724,
        accentHex: 0xc98157,
        patternKind: 'sandstone',
        patternMode: 2,
        patternScale: 7.0,
        patternContrast: 0.76,
        roughness: 0.86,
        iridescence: 0.1,
      },
      {
        surfaceKind: 'blue-succulent',
        surfaceLabel: 'Chalky Agave Rosette',
        baseHex: 0x61877b,
        secondaryHex: 0x8ea99c,
        accentHex: 0xb56d5d,
        patternKind: 'succulent',
        patternMode: 0,
        patternScale: 3.2,
        patternContrast: 0.45,
        roughness: 0.64,
        iridescence: 0.26,
      },
      {
        surfaceKind: 'bleached-driftwood',
        surfaceLabel: 'Sun-Bleached Driftwood',
        baseHex: 0x8e7c68,
        secondaryHex: 0x615140,
        accentHex: 0xb6a48f,
        patternKind: 'bark',
        patternMode: 1,
        patternScale: 5.8,
        patternContrast: 0.64,
        roughness: 0.84,
        iridescence: 0.08,
      },
    ],
  },

  conservatory: {
    id: 'conservatory',
    name: 'Night Conservatory',
    subtitle: 'Moonlit glasshouse ferns, violet blossoms, and warm lantern fireflies',
    location: 'Kew · Palm House at Dusk',
    skyTop: 0x070d1e,
    skyHorizon: 0x162742,
    skyBottom: 0x08101c,
    fogColor: 0x101c31,
    fogDensity: 0.052,
    sunColor: 0x9cc0ff,
    sunIntensity: 2.72,
    sunPosition: [-6.5, 11.0, -5.5],
    fillColor: 0xffb366,
    fillIntensity: 2.1,
    rimColor: 0x9ce7ff,
    rimIntensity: 1.65,
    hemiSky: 0x45689e,
    hemiGround: 0x1c2529,
    hemiIntensity: 0.92,
    exposure: 1.29,
    bloomStrength: 0.48,
    bloomThreshold: 0.72,
    woodColor: 0x333a44,
    woodDark: 0x1a1f28,
    mossColor: 0x26544e,
    leafPrimary: 0x1d4e4f,
    leafSecondary: 0x2e6f68,
    accentFlora: 0x6658b8,
    accentFloraAlt: 0xb886f2,
    groundColor: 0x151e29,
    particleColor: 0xffe48c,
    particleGlow: true,
    ambientHumidity: 0.92,
    windStrength: 0.28,
    insectColor: 0xffe67a,
    insectGlow: true,
    surfaces: [
      {
        surfaceKind: 'moonlit-fern',
        surfaceLabel: 'Dewy Glasshouse Fern',
        baseHex: 0x245654,
        secondaryHex: 0x18343d,
        accentHex: 0x4fa294,
        patternKind: 'vein',
        patternMode: 1,
        patternScale: 4.8,
        patternContrast: 0.64,
        roughness: 0.42,
        iridescence: 0.36,
      },
      {
        surfaceKind: 'velvet-blossom',
        surfaceLabel: 'Nocturnal Iris & Orchid',
        baseHex: 0x5c4ea6,
        secondaryHex: 0x2d295c,
        accentHex: 0xb28ce8,
        patternKind: 'petal',
        patternMode: 2,
        patternScale: 3.6,
        patternContrast: 0.76,
        roughness: 0.46,
        iridescence: 0.44,
      },
      {
        surfaceKind: 'wet-slate',
        surfaceLabel: 'Damp Slate & Moss',
        baseHex: 0x384654,
        secondaryHex: 0x212c38,
        accentHex: 0x5b7c7a,
        patternKind: 'sandstone',
        patternMode: 2,
        patternScale: 6.0,
        patternContrast: 0.68,
        roughness: 0.54,
        iridescence: 0.28,
      },
    ],
  },
};
