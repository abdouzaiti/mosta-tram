export type GamePhase = 'menu' | 'playing' | 'paused' | 'gameover';

export type ZoneId =
  | 'historic'
  | 'modern'
  | 'salamandre'
  | 'arsa'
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
    skyTop: 0x1664ad,
    skyHorizon: 0xaedbf5,
    fogColor: 0xc5e3f5,
    sunColor: 0xfff0d1,
    sunIntensity: 2.75,
    ambientSky: 0x8cc8f2,
    ambientGround: 0xd4b894,
  },
  modern: {
    id: 'modern',
    name: 'Tram Boulevard',
    subtitle: 'Center Avenue & Cafés',
    skyTop: 0x1460a8,
    skyHorizon: 0xb7dff7,
    fogColor: 0xcbe5f5,
    sunColor: 0xfff4df,
    sunIntensity: 2.85,
    ambientSky: 0x91ccf5,
    ambientGround: 0xa89f94,
  },
  salamandre: {
    id: 'salamandre',
    name: 'Salamandre',
    subtitle: 'Harbor Promenade & Seafront',
    skyTop: 0x0c6ab2,
    skyHorizon: 0x96dbff,
    fogColor: 0xb3e3fa,
    sunColor: 0xfff2d4,
    sunIntensity: 2.95,
    ambientSky: 0x7dd3fc,
    ambientGround: 0x88b2c7,
  },
  arsa: {
    id: 'arsa',
    name: 'El Arsa',
    subtitle: '90° Port Turn & Market Avenue',
    skyTop: 0x1565ad,
    skyHorizon: 0xb2dcf5,
    fogColor: 0xc8e4f5,
    sunColor: 0xfff1d2,
    sunIntensity: 2.85,
    ambientSky: 0x8fcaf4,
    ambientGround: 0xcab89d,
  },
  sablettes: {
    id: 'sablettes',
    name: 'Les Sablettes',
    subtitle: 'Golden Sunset Coastal Road',
    skyTop: 0x254b7d,
    skyHorizon: 0xfcb16d,
    fogColor: 0xf4be8c,
    sunColor: 0xffaa5e,
    sunIntensity: 3.1,
    ambientSky: 0xf2b07d,
    ambientGround: 0xc29267,
  },
  corniche: {
    id: 'corniche',
    name: 'Route du Littoral',
    subtitle: 'Virages, Corniche & Vue Mer',
    skyTop: 0x1169b5,
    skyHorizon: 0xa2d9f7,
    fogColor: 0xc0e4f7,
    sunColor: 0xfff2d4,
    sunIntensity: 2.95,
    ambientSky: 0x88cef7,
    ambientGround: 0xc4ad8b,
  },
  montee: {
    id: 'montee',
    name: 'Montée Kharouba',
    subtitle: 'Elevated Bridge to the Heights',
    skyTop: 0x1562ad,
    skyHorizon: 0xbbe2fa,
    fogColor: 0xcee7f7,
    sunColor: 0xfff1d4,
    sunIntensity: 2.85,
    ambientSky: 0x8fcaf5,
    ambientGround: 0xb5ab9c,
  },
  kharouba: {
    id: 'kharouba',
    name: 'Kharouba',
    subtitle: 'City Avenue & Forest Gateway',
    skyTop: 0x1668b3,
    skyHorizon: 0xb4ddf5,
    fogColor: 0xcbe5f5,
    sunColor: 0xfff2da,
    sunIntensity: 2.8,
    ambientSky: 0x8bc9f2,
    ambientGround: 0xbfaF9c,
  },
};

export const ZONE_SEQUENCE: ZoneId[] = [
  'historic',
  'modern',
  'sablettes',
  'corniche',
  'salamandre',
  'arsa',
  'montee',
  'kharouba',
];

export const ZONE_SEGMENTS: Record<ZoneId, number> = {
  historic: 6,
  modern: 6,
  sablettes: 6,
  corniche: 12,
  salamandre: 6,
  arsa: 4,
  montee: 6,
  kharouba: 6,
};

export const TOTAL_CYCLE_SEGMENTS = ZONE_SEQUENCE.reduce(
  (sum, id) => sum + ZONE_SEGMENTS[id],
  0
); // 52 segments = 2288m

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
  style?: 'tech' | 'zarbia_bayda' | 'zarbia_hamra' | 'roulma';
  previewImage?: string;
}

export const HOVERBOARDS: BoardConfig[] = [
  {
    id: 'zarbia_bayda',
    name: 'Zarbia Bayda',
    description: 'Traditional cream-white Algerian woven carpet',
    price: 0,
    primaryColor: 0xf3eee2,
    trimColor: 0x991b1b,
    glowColor: 0xfbbf24,
    style: 'zarbia_bayda',
    previewImage: '/assets/aistudio/image_7b6c274e.png',
  },
  {
    id: 'zarbia_hamra',
    name: 'Zarbia Hamra',
    description: 'Traditional crimson & gold Algerian woven carpet',
    price: 500,
    primaryColor: 0x991b1b,
    trimColor: 0xeab308,
    glowColor: 0xf59e0b,
    style: 'zarbia_hamra',
    previewImage: '/assets/aistudio/image_67323899.png',
  },
  {
    id: 'roulma',
    name: 'Roulma',
    description: 'Traditional Algerian wooden ball-bearing street scooter',
    price: 400,
    primaryColor: 0xc89b62,
    trimColor: 0x94a3b8,
    glowColor: 0xf59e0b,
    style: 'roulma',
    previewImage: '/assets/aistudio/image_315df9f8.png',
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
