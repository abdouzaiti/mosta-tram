export type GamePhase = 'menu' | 'playing' | 'paused' | 'gameover';

export type ZoneId =
  | 'historic'
  | 'modern'
  | 'salamandre'
  | 'sablettes'
  | 'corniche'
  | 'montee'
  | 'kharouba';

export interface ZoneMeta {
  id: ZoneId;
  name: string;
  subtitle: string;
  skyTop: number;
  skyHorizon: number;
  fogColor: number;
  sunColor: number;
  sunIntensity: number;
  ambientSky: number;
  ambientGround: number;
}

export const ZONES: Record<ZoneId, ZoneMeta> = {
  historic: {
    id: 'historic',
    name: 'Historic Mosta',
    subtitle: 'Tobana, Tigditt & City Hall',
    skyTop: 0x1d70b8,
    skyHorizon: 0xaedbf5,
    fogColor: 0xc8e4f5,
    sunColor: 0xfff1d6,
    sunIntensity: 2.3,
    ambientSky: 0x8cc8f2,
    ambientGround: 0xd9c2a3,
  },
  modern: {
    id: 'modern',
    name: 'Tram Boulevard',
    subtitle: 'Center Avenue & Cafés',
    skyTop: 0x186bb5,
    skyHorizon: 0xb7dff7,
    fogColor: 0xcce5f5,
    sunColor: 0xfff5e4,
    sunIntensity: 2.4,
    ambientSky: 0x93cdf5,
    ambientGround: 0xb0a99f,
  },
  salamandre: {
    id: 'salamandre',
    name: 'Salamandre',
    subtitle: 'Harbor Promenade & Seafront',
    skyTop: 0x0e74bc,
    skyHorizon: 0x99dcff,
    fogColor: 0xb5e4fa,
    sunColor: 0xfff4d9,
    sunIntensity: 2.5,
    ambientSky: 0x7dd3fc,
    ambientGround: 0x8fb8cc,
  },
  sablettes: {
    id: 'sablettes',
    name: 'Les Sablettes',
    subtitle: 'Golden Sunset Coastal Road',
    skyTop: 0x2b588f,
    skyHorizon: 0xfcb677,
    fogColor: 0xf4c395,
    sunColor: 0xffb36b,
    sunIntensity: 2.6,
    ambientSky: 0xf5b887,
    ambientGround: 0xc99c72,
  },
  corniche: {
    id: 'corniche',
    name: 'Route du Littoral',
    subtitle: 'Virages, Corniche & Vue Mer',
    skyTop: 0x1572be,
    skyHorizon: 0xa4daf7,
    fogColor: 0xc2e5f7,
    sunColor: 0xfff3d8,
    sunIntensity: 2.55,
    ambientSky: 0x8ad0f7,
    ambientGround: 0xc9b492,
  },
  montee: {
    id: 'montee',
    name: 'Montée Kharouba',
    subtitle: 'Elevated Bridge to the Heights',
    skyTop: 0x196ab5,
    skyHorizon: 0xbce3fa,
    fogColor: 0xcfe8f7,
    sunColor: 0xfff2d6,
    sunIntensity: 2.45,
    ambientSky: 0x91ccf5,
    ambientGround: 0xbcb3a4,
  },
  kharouba: {
    id: 'kharouba',
    name: 'Kharouba',
    subtitle: 'City Avenue & Forest Gateway',
    skyTop: 0x1a72bd,
    skyHorizon: 0xb5def5,
    fogColor: 0xcbe5f5,
    sunColor: 0xfff3de,
    sunIntensity: 2.35,
    ambientSky: 0x8bc9f2,
    ambientGround: 0xc4b8a6,
  },
};

export const ZONE_SEQUENCE: ZoneId[] = [
  'historic',
  'modern',
  'sablettes',
  'corniche',
  'salamandre',
  'montee',
  'kharouba',
];

export const ZONE_SEGMENTS: Record<ZoneId, number> = {
  historic: 6,
  modern: 6,
  sablettes: 6,
  corniche: 12,
  salamandre: 6,
  montee: 6,
  kharouba: 6,
};

export const TOTAL_CYCLE_SEGMENTS = ZONE_SEQUENCE.reduce(
  (sum, id) => sum + ZONE_SEGMENTS[id],
  0
); // 48 segments = 2112m

export type PowerUpType = 'magnet' | 'shield' | 'boost' | 'multiplier' | 'hoverboard';

export interface ActivePowerUpState {
  type: PowerUpType;
  remaining: number;
  duration: number;
}

export type GraphicsQuality = 'low' | 'medium' | 'high';

export interface CharacterConfig {
  id: string;
  name: string;
  title: string;
  price: number;
  jacketColor: number;
  shirtColor: number;
  pantsColor: number;
  shoeColor: number;
  skinColor: number;
  hairColor: number;
  accentColor: number;
  hatStyle: 'cap' | 'beanie' | 'hair' | 'visor';
}

export const CHARACTERS: CharacterConfig[] = [
  {
    id: 'abdou',
    name: 'Abdou',
    title: 'Mosta Runner',
    price: 0,
    jacketColor: 0x0ea5e9, // Tram blue hoodie
    shirtColor: 0xf8fafc,
    pantsColor: 0x1e293b,
    shoeColor: 0xf59e0b,
    skinColor: 0xd9a077,
    hairColor: 0x171717,
    accentColor: 0x38bdf8,
    hatStyle: 'cap',
  },
  {
    id: 'yasmine',
    name: 'Yasmine',
    title: 'Tobana Sprinter',
    price: 150,
    jacketColor: 0xd9534f, // Warm terracotta-coral jacket
    shirtColor: 0xffffff,
    pantsColor: 0x1e293b,
    shoeColor: 0x0ea5e9,
    skinColor: 0xe3b18a,
    hairColor: 0x241610,
    accentColor: 0xfbbf24,
    hatStyle: 'hair',
  },
  {
    id: 'karim',
    name: 'Karim',
    title: 'Harbor Skater',
    price: 300,
    jacketColor: 0x0f766e, // Mediterranean emerald
    shirtColor: 0xfef3c7,
    pantsColor: 0x334155,
    shoeColor: 0xf97316,
    skinColor: 0xc48b63,
    hairColor: 0x111827,
    accentColor: 0x2dd4bf,
    hatStyle: 'beanie',
  },
  {
    id: 'nadia',
    name: 'Nadia',
    title: 'Sablettes Dash',
    price: 500,
    jacketColor: 0xf59e0b, // Sunset amber
    shirtColor: 0xf8fafc,
    pantsColor: 0x0f172a,
    shoeColor: 0x38bdf8,
    skinColor: 0xdfa77f,
    hairColor: 0x1c1917,
    accentColor: 0xfef08a,
    hatStyle: 'visor',
  },
];

export interface BoardConfig {
  id: string;
  name: string;
  description: string;
  price: number;
  primaryColor: number;
  trimColor: number;
  glowColor: number;
}

export const HOVERBOARDS: BoardConfig[] = [
  {
    id: 'citadis',
    name: 'Mosta Glider',
    description: 'Tram-blue & white coastal cruiser',
    price: 0,
    primaryColor: 0x0ea5e9,
    trimColor: 0xf8fafc,
    glowColor: 0x38bdf8,
  },
  {
    id: 'sunset',
    name: 'Sablettes Flare',
    description: 'Golden-hour terracotta & amber deck',
    price: 250,
    primaryColor: 0xea580c,
    trimColor: 0xfde047,
    glowColor: 0xfb923c,
  },
  {
    id: 'mediterranean',
    name: 'Bahdja Wave',
    description: 'Deep sea emerald & silver trim',
    price: 450,
    primaryColor: 0x0d9488,
    trimColor: 0xe2e8f0,
    glowColor: 0x2dd4bf,
  },
];

export type GameInputAction =
  | 'left'
  | 'right'
  | 'jump'
  | 'slide'
  | 'hoverboard'
  | 'pause';

export const LANE_WIDTH = 2.65;
export const LANE_POSITIONS = [-LANE_WIDTH, 0, LANE_WIDTH] as const;
export const ROAD_WIDTH = 9.4;
export const SEGMENT_LENGTH = 44;
