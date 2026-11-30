import { POSE_CATEGORIES, POSE_ENTRIES, PoseCategory } from '../three/poseLibrary';

export type { PoseCategory };
export { POSE_CATEGORIES };

export type BiomeId =
  | 'beach'
  | 'paris'
  | 'kyoto'
  | 'santorini'
  | 'city'
  | 'alley'
  | 'forest'
  | 'savanna'
  | 'alpine';

export type PoseId = string;

export type LensFocal = 35 | 50 | 85 | 135;
export type FocusMode = 'eye-af' | 'manual';
export type ReflectorMode = 'off' | 'warm' | 'cool';
export type PictureProfile = 'standard' | 'warm-film' | 'cine-cool' | 'mono';
export type DriveMode = 'single' | 'burst';
export type WeatherMode = 'clear' | 'overcast' | 'rain' | 'storm' | 'fog';
export type SpeedlightMode = 'off' | 'ttl' | 'high';
export type SoftboxMode = 'off' | 'key' | 'dual';
export type SubjectKind = 'fashion' | 'wildlife';
export type GamePhase = 'title' | 'playing' | 'gallery' | 'lessons';

export interface BiomeConfig {
  id: BiomeId;
  name: string;
  shortName: string;
  category: 'Portrait' | 'Wild';
  subjectKind: SubjectKind;
  subtitle: string;
  timeOfDay: string;
  idealEvOffset: number;
  accentColor: string;
  modelName: string;
  outfitTitle: string;
  spawnPos: [number, number, number];
  spawnLookAt: [number, number, number];
  modelPos: [number, number, number];
  modelYaw: number;
  seatPos: [number, number, number];
  seatYaw: number;
  seatHeight: number;
}

export interface PoseConfig {
  id: PoseId;
  label: string;
  wildLabel: string;
  category: PoseCategory;
  cue: string;
  wildCue: string;
}

export interface LensConfig {
  focal: LensFocal;
  label: string;
  tag: string;
  fov: number;
  minAperture: number;
}

export interface CameraSettings {
  lens: LensFocal;
  aperture: number;
  shutter: number;
  iso: number;
  evComp: number; // -2.0 to +2.0 exposure compensation
  focusMode: FocusMode;
  manualFocusDist: number;
  reflector: ReflectorMode;
  profile: PictureProfile;
  driveMode: DriveMode;
  lensHood: boolean;
  speedlight: SpeedlightMode;
  softboxes: SoftboxMode;
  weather: WeatherMode;
  livePosing: boolean;
}

export interface EyeProjection {
  visible: boolean;
  inFrame: boolean;
  ndcX: number;
  ndcY: number;
  screenX: number;
  screenY: number;
  headTopNdcY: number;
  hipNdcY: number;
  distance: number;
  locked: boolean;
}

export interface PhotoCritique {
  total: number;
  grade: 'S' | 'A' | 'B' | 'C' | 'D';
  focusScore: number;
  compositionScore: number;
  exposureBokehScore: number;
  headline: string;
  notes: string[];
}

export interface CapturedPhoto {
  id: string;
  dataUrl: string;
  timestamp: number;
  biome: BiomeId;
  biomeName: string;
  pose: PoseId;
  poseLabel: string;
  settings: CameraSettings;
  evMeter: number;
  focusDistanceUsed: number;
  eyeDistance: number;
  critique: PhotoCritique;
}

export const APERTURE_STOPS = [1.4, 1.8, 2.0, 2.8, 4.0, 5.6, 8.0, 11, 16] as const;
export const SHUTTER_STOPS = [4000, 2000, 1000, 500, 250, 125, 60, 30] as const;
export const ISO_STOPS = [100, 200, 400, 800, 1600, 3200, 6400] as const;

export const PICTURE_PROFILES: { id: PictureProfile; label: string; short: string }[] = [
  { id: 'standard', label: 'Natural Raw', short: 'STD' },
  { id: 'warm-film', label: 'Portra Warm', short: 'FILM' },
  { id: 'cine-cool', label: 'Cine Teal', short: 'CINE' },
  { id: 'mono', label: 'Monochrome B&W', short: 'B&W' },
];

export const WEATHER_MODES: { id: WeatherMode; label: string; short: string }[] = [
  { id: 'clear', label: 'Clear Sky', short: 'CLEAR' },
  { id: 'overcast', label: 'Overcast Cloud', short: 'CLOUD' },
  { id: 'rain', label: 'Steady Rain', short: 'RAIN' },
  { id: 'storm', label: 'Thunderstorm', short: 'STORM' },
  { id: 'fog', label: 'Dense Fog', short: 'FOG' },
];

export const SPEEDLIGHT_MODES: { id: SpeedlightMode; label: string; short: string }[] = [
  { id: 'off', label: 'Off', short: 'OFF' },
  { id: 'ttl', label: 'TTL Auto Flash', short: 'TTL' },
  { id: 'high', label: 'Full Power 1/1', short: '1/1' },
];

export const SOFTBOX_MODES: { id: SoftboxMode; label: string; short: string }[] = [
  { id: 'off', label: 'No Softboxes', short: 'OFF' },
  { id: 'key', label: '45° Key Softbox', short: 'KEY' },
  { id: 'dual', label: 'Dual Studio Kit', short: 'DUAL' },
];

export const LENS_CONFIGS: Record<LensFocal, LensConfig> = {
  35: {
    focal: 35,
    label: '35mm f/1.4',
    tag: 'Environmental',
    fov: 52,
    minAperture: 1.4,
  },
  50: {
    focal: 50,
    label: '50mm f/1.4',
    tag: 'Standard Prime',
    fov: 38,
    minAperture: 1.4,
  },
  85: {
    focal: 85,
    label: '85mm f/1.4',
    tag: 'Portrait Tele',
    fov: 23.5,
    minAperture: 1.4,
  },
  135: {
    focal: 135,
    label: '135mm f/1.8',
    tag: 'Wild Telephoto',
    fov: 15.2,
    minAperture: 1.8,
  },
};

export const BIOMES: Record<BiomeId, BiomeConfig> = {
  beach: {
    id: 'beach',
    name: 'Big Sur Coastline, CA',
    shortName: 'Big Sur',
    category: 'Portrait',
    subjectKind: 'fashion',
    subtitle: 'Pacific Cove · Sunset Shore',
    timeOfDay: '18:42 GOLDEN HOUR',
    idealEvOffset: 1.0,
    accentColor: '#f59e0b',
    modelName: 'Sienna',
    outfitTitle: 'Ivory Belted Wrap & Indigo Denim',
    spawnPos: [0.4, 1.62, 4.4],
    spawnLookAt: [0, 1.38, 0],
    modelPos: [0, 0, 0],
    modelYaw: 0.12,
    seatPos: [-1.75, 0, -0.45],
    seatYaw: 0.55,
    seatHeight: 0.44,
  },
  paris: {
    id: 'paris',
    name: 'Trocadéro Terrace, Paris',
    shortName: 'Paris',
    category: 'Portrait',
    subjectKind: 'fashion',
    subtitle: 'Eiffel Tower · Golden Dusk',
    timeOfDay: '20:05 PARIS DUSK',
    idealEvOffset: 2.0,
    accentColor: '#fb7185',
    modelName: 'Camille',
    outfitTitle: 'Crimson Beret & Striped Breton Knit',
    spawnPos: [0.35, 1.62, 4.5],
    spawnLookAt: [0, 1.38, 0],
    modelPos: [0, 0, 0],
    modelYaw: -0.08,
    seatPos: [1.75, 0, -0.55],
    seatYaw: -0.55,
    seatHeight: 0.48,
  },
  kyoto: {
    id: 'kyoto',
    name: 'Fushimi & Bamboo, Kyoto',
    shortName: 'Kyoto',
    category: 'Portrait',
    subjectKind: 'fashion',
    subtitle: 'Vermilion Torii · Koi Pond',
    timeOfDay: '08:15 MORNING MIST',
    idealEvOffset: 1.85,
    accentColor: '#f87171',
    modelName: 'Hana',
    outfitTitle: 'Indigo Silk Wrap & Vermilion Obi',
    spawnPos: [-0.32, 1.62, 4.5],
    spawnLookAt: [0, 1.38, 0],
    modelPos: [0, 0, 0],
    modelYaw: 0.1,
    seatPos: [-1.7, 0, -0.5],
    seatYaw: 0.52,
    seatHeight: 0.42,
  },
  santorini: {
    id: 'santorini',
    name: 'Oia Caldera, Santorini',
    shortName: 'Santorini',
    category: 'Portrait',
    subjectKind: 'fashion',
    subtitle: 'Blue Domes · Aegean Sea',
    timeOfDay: '17:30 AEGEAN SUN',
    idealEvOffset: 0.05,
    accentColor: '#38bdf8',
    modelName: 'Daphne',
    outfitTitle: 'Terracotta Linen Resort Dress',
    spawnPos: [0.38, 1.62, 4.4],
    spawnLookAt: [0, 1.38, 0],
    modelPos: [0, 0, 0],
    modelYaw: -0.1,
    seatPos: [1.7, 0, -0.5],
    seatYaw: -0.62,
    seatHeight: 0.46,
  },
  city: {
    id: 'city',
    name: 'Shinjuku Street, Tokyo',
    shortName: 'Tokyo',
    category: 'Portrait',
    subjectKind: 'fashion',
    subtitle: 'Rain-Slicked Neon · Blue Hour',
    timeOfDay: '21:15 NIGHT RAIN',
    idealEvOffset: 3.95,
    accentColor: '#38bdf8',
    modelName: 'Aria',
    outfitTitle: 'Tailored Wool Trench & Noir Boots',
    spawnPos: [-0.35, 1.62, 4.6],
    spawnLookAt: [0, 1.4, 0],
    modelPos: [0, 0, 0],
    modelYaw: -0.1,
    seatPos: [1.85, 0.14, -0.6],
    seatYaw: -0.6,
    seatHeight: 0.56,
  },
  alley: {
    id: 'alley',
    name: 'Kowloon Neon Alley, HK',
    shortName: 'HK Alley',
    category: 'Portrait',
    subjectKind: 'fashion',
    subtitle: 'Wet Puddles · Blue & Pink Neon',
    timeOfDay: '23:40 RAINY NEON',
    idealEvOffset: 4.0,
    accentColor: '#f472b6',
    modelName: 'Vesper',
    outfitTitle: 'Gloss Vinyl Trench & Silver Trim',
    spawnPos: [-0.22, 1.62, 4.0],
    spawnLookAt: [0, 1.38, 0],
    modelPos: [0, 0, 0],
    modelYaw: 0.08,
    seatPos: [1.35, 0, -0.45],
    seatYaw: -0.58,
    seatHeight: 0.44,
  },
  forest: {
    id: 'forest',
    name: 'Muir Woods, California',
    shortName: 'Muir Woods',
    category: 'Portrait',
    subjectKind: 'fashion',
    subtitle: 'Redwood Grove · Dappled Sun',
    timeOfDay: '07:20 MORNING MIST',
    idealEvOffset: 2.0,
    accentColor: '#34d399',
    modelName: 'Elena',
    outfitTitle: 'Emerald Velvet Blazer & Skirt',
    spawnPos: [0.3, 1.62, 4.5],
    spawnLookAt: [0, 1.4, 0],
    modelPos: [0, 0, 0],
    modelYaw: 0.08,
    seatPos: [-1.85, 0, -0.55],
    seatYaw: 0.45,
    seatHeight: 0.46,
  },
  savanna: {
    id: 'savanna',
    name: 'Serengeti Plains, Tanzania',
    shortName: 'Serengeti',
    category: 'Wild',
    subjectKind: 'wildlife',
    subtitle: 'Acacia Horizon · Safari Sunset',
    timeOfDay: '17:55 WILD SAFARI',
    idealEvOffset: 0.0,
    accentColor: '#fb923c',
    modelName: 'Kibo (Savanna Lion)',
    outfitTitle: 'Apex Predator · Golden Mane',
    spawnPos: [0.6, 1.55, 6.2],
    spawnLookAt: [0, 0.95, 0],
    modelPos: [0, 0, 0],
    modelYaw: 0.25,
    seatPos: [-2.1, 0, -0.7],
    seatYaw: 0.65,
    seatHeight: 0.35,
  },
  alpine: {
    id: 'alpine',
    name: 'Zermatt Ridge, Swiss Alps',
    shortName: 'Zermatt',
    category: 'Wild',
    subjectKind: 'wildlife',
    subtitle: 'Matterhorn Tarn · High Altitude',
    timeOfDay: '06:40 ALPINE DAWN',
    idealEvOffset: 0.0,
    accentColor: '#93c5fd',
    modelName: 'Silverhorn Stag',
    outfitTitle: 'Wild Mountain Elk · 10-Point Antlers',
    spawnPos: [-0.5, 1.58, 6.4],
    spawnLookAt: [0, 1.15, 0],
    modelPos: [0, 0, 0],
    modelYaw: -0.2,
    seatPos: [2.0, 0, -0.8],
    seatYaw: -0.55,
    seatHeight: 0.4,
  },
};

export const POSES: PoseConfig[] = POSE_ENTRIES.map((p) => ({
  id: p.id,
  label: p.label,
  wildLabel: p.wildLabel,
  category: p.category,
  cue: p.cue,
  wildCue: p.wildCue,
}));

export function computeEvOffset(settings: CameraSettings): number {
  const apertureStops = Math.log2((2.8 * 2.8) / (settings.aperture * settings.aperture));
  const shutterStops = Math.log2(250 / settings.shutter);
  const isoStops = Math.log2(settings.iso / 200);
  return apertureStops + shutterStops + isoStops + settings.evComp;
}

export function computeExposureMeter(settings: CameraSettings, biome: BiomeId): number {
  const rawEv = computeEvOffset(settings);
  const sceneIdeal = BIOMES[biome].idealEvOffset;
  return rawEv - sceneIdeal;
}

/**
 * Computes physical Depth-of-Field zone (near/far sharp limits in meters)
 * for a 35mm full-frame circle of confusion (0.03mm).
 */
export function computeDofRange(
  focalMm: number,
  aperture: number,
  focusDistM: number
): { near: number; far: number; spanLabel: string } {
  const coc = 0.00003; // 0.03mm in meters
  const f = focalMm / 1000; // meters
  const hyperfocal = (f * f) / (aperture * coc) + f;
  const d = Math.max(0.5, focusDistM);
  const near = (d * (hyperfocal - f)) / (hyperfocal + d - 2 * f);
  const denom = hyperfocal - d;
  const far = denom <= 0.01 ? Infinity : (d * (hyperfocal - f)) / denom;

  const span = far === Infinity ? '∞' : `${((far - near) * 100).toFixed(0)}cm`;
  return { near, far, spanLabel: span };
}
