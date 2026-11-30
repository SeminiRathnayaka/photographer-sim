import { BiomeId, PoseId } from '../types/photography';

export type PropInteractionKind = 'hero' | 'bench' | 'shop' | 'cafe' | 'scenic';

export interface BiomeWaypoint {
  id: string;
  x: number;
  z: number;
  faceYaw: number;
  interaction: PropInteractionKind;
  suggestedPoses: PoseId[];
  neighbors: string[];
  seatHeight?: number;
}

export interface ModelNavState {
  initialized: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
  walkBlend: number;
  currentWaypointId: string;
  targetWaypointId: string;
  pathQueue: BiomeWaypoint[];
  dwellTimer: number;
  activeSuggestedPose: PoseId | null;
  roamSeed: number;
}

export const BIOME_WAYPOINTS: Partial<Record<BiomeId, BiomeWaypoint[]>> = {
  beach: [
    {
      id: 'beach_hero',
      x: 0,
      z: 0,
      faceYaw: 0.12,
      interaction: 'hero',
      suggestedPoses: ['casual', 'shoulder', 'hairflip', 'classic_contrapposto', 'side_hip_pop'],
      neighbors: ['beach_bench', 'beach_cove', 'beach_surf'],
    },
    {
      id: 'beach_bench',
      x: -1.75,
      z: -0.45,
      faceYaw: 0.55,
      interaction: 'bench',
      seatHeight: 0.44,
      suggestedPoses: ['seated', 'seated_cross_leg', 'seated_laid_back', 'seated_hair_tuck'],
      neighbors: ['beach_hero', 'beach_palm'],
    },
    {
      id: 'beach_palm',
      x: -2.2,
      z: -2.3,
      faceYaw: 0.42,
      interaction: 'scenic',
      suggestedPoses: ['leaning', 'sun_shield', 'hand_clasp_back', 'breeze_skirt_lift'],
      neighbors: ['beach_bench', 'beach_surf'],
    },
    {
      id: 'beach_surf',
      x: 1.45,
      z: -2.1,
      faceYaw: -0.35,
      interaction: 'scenic',
      suggestedPoses: ['shoulder', 'head_tilt_sky', 'twirl', 'slow_turn_sway'],
      neighbors: ['beach_hero', 'beach_palm', 'beach_cove'],
    },
    {
      id: 'beach_cove',
      x: 2.1,
      z: 0.45,
      faceYaw: -0.5,
      interaction: 'scenic',
      suggestedPoses: ['casual', 'pocket_cool', 'one_pocket_tilt', 'ear_tuck'],
      neighbors: ['beach_hero', 'beach_surf'],
    },
  ],
  paris: [
    {
      id: 'paris_hero',
      x: 0,
      z: 0,
      faceYaw: -0.08,
      interaction: 'hero',
      suggestedPoses: ['casual', 'shoulder', 'armsfolded', 'chin_rest', 'three_quarter_left'],
      neighbors: ['paris_cafe', 'paris_terrace', 'paris_kiosk'],
    },
    {
      id: 'paris_cafe',
      x: 1.75,
      z: -0.55,
      faceYaw: -0.55,
      interaction: 'bench',
      seatHeight: 0.48,
      suggestedPoses: ['seated', 'seated_cross_leg', 'seated_chin_lean', 'seated_over_shoulder'],
      neighbors: ['paris_hero', 'paris_bistro'],
    },
    {
      id: 'paris_bistro',
      x: 3.1,
      z: -1.45,
      faceYaw: -0.75,
      interaction: 'cafe',
      suggestedPoses: ['leaning', 'wrist_watch', 'chin_rest', 'one_pocket_tilt'],
      neighbors: ['paris_cafe', 'paris_terrace'],
    },
    {
      id: 'paris_terrace',
      x: -1.5,
      z: -2.55,
      faceYaw: 0.25,
      interaction: 'scenic',
      suggestedPoses: ['shoulder', 'hairflip', 'runway_strut', 's_curve_left'],
      neighbors: ['paris_hero', 'paris_bistro', 'paris_kiosk'],
    },
    {
      id: 'paris_kiosk',
      x: -3.7,
      z: -2.4,
      faceYaw: -0.9,
      interaction: 'shop',
      suggestedPoses: ['museum_gaze', 'leaning', 'shoulder', 'casual'],
      neighbors: ['paris_hero', 'paris_terrace'],
    },
  ],
  kyoto: [
    {
      id: 'kyoto_hero',
      x: 0,
      z: 0,
      faceYaw: 0.1,
      interaction: 'hero',
      suggestedPoses: ['casual', 'shoulder', 'prayer_grace', 'hand_clasp_front', 'hairflip'],
      neighbors: ['kyoto_bench', 'kyoto_pond', 'kyoto_torii'],
    },
    {
      id: 'kyoto_bench',
      x: -1.7,
      z: -0.5,
      faceYaw: 0.52,
      interaction: 'bench',
      seatHeight: 0.42,
      suggestedPoses: ['seated', 'seated_chin_lean', 'seated_laid_back', 'seated_hair_tuck'],
      neighbors: ['kyoto_hero', 'kyoto_lantern'],
    },
    {
      id: 'kyoto_lantern',
      x: -1.55,
      z: -2.35,
      faceYaw: 0.45,
      interaction: 'scenic',
      suggestedPoses: ['shoulder', 'collarbone_touch', 'chin_rest', 'three_quarter_right'],
      neighbors: ['kyoto_bench', 'kyoto_ema', 'kyoto_torii'],
    },
    {
      id: 'kyoto_ema',
      x: -1.65,
      z: -4.9,
      faceYaw: -0.65,
      interaction: 'shop',
      suggestedPoses: ['museum_gaze', 'shoulder', 'hand_clasp_back', 'casual'],
      neighbors: ['kyoto_lantern', 'kyoto_torii'],
    },
    {
      id: 'kyoto_torii',
      x: 0.05,
      z: -3.2,
      faceYaw: 0.08,
      interaction: 'scenic',
      suggestedPoses: ['twirl', 'curtain_twirl', 'walking', 'power_stride_stop'],
      neighbors: ['kyoto_hero', 'kyoto_lantern', 'kyoto_ema', 'kyoto_pond'],
    },
    {
      id: 'kyoto_pond',
      x: 1.35,
      z: -2.0,
      faceYaw: -0.45,
      interaction: 'scenic',
      suggestedPoses: ['leaning', 'ear_tuck', 'breeze_skirt_lift', 'casual'],
      neighbors: ['kyoto_hero', 'kyoto_torii'],
    },
  ],
  santorini: [
    {
      id: 'sant_hero',
      x: 0,
      z: 0,
      faceYaw: -0.1,
      interaction: 'hero',
      suggestedPoses: ['casual', 'shoulder', 'sun_shield', 'twirl', 'side_hip_pop'],
      neighbors: ['sant_bench', 'sant_cafe', 'sant_caldera'],
    },
    {
      id: 'sant_bench',
      x: 1.7,
      z: -0.5,
      faceYaw: -0.62,
      interaction: 'bench',
      seatHeight: 0.46,
      suggestedPoses: ['seated', 'seated_cross_leg', 'seated_laid_back', 'seated_arms_up'],
      neighbors: ['sant_hero', 'sant_caldera'],
    },
    {
      id: 'sant_cafe',
      x: -2.55,
      z: -2.05,
      faceYaw: 0.55,
      interaction: 'cafe',
      suggestedPoses: ['leaning', 'chin_rest', 'cheek_cup', 'earring_check'],
      neighbors: ['sant_hero', 'sant_blossom'],
    },
    {
      id: 'sant_blossom',
      x: -2.2,
      z: -3.75,
      faceYaw: 0.35,
      interaction: 'scenic',
      suggestedPoses: ['hairflip', 'shoulder', 'hand_clasp_back', 'head_tilt_sky'],
      neighbors: ['sant_cafe', 'sant_caldera'],
    },
    {
      id: 'sant_caldera',
      x: 0.35,
      z: -2.85,
      faceYaw: -0.2,
      interaction: 'scenic',
      suggestedPoses: ['breeze_skirt_lift', 's_curve_right', 'classic_contrapposto', 'casual'],
      neighbors: ['sant_hero', 'sant_bench', 'sant_blossom'],
    },
  ],
  city: [
    {
      id: 'city_hero',
      x: 0,
      z: 0,
      faceYaw: -0.1,
      interaction: 'hero',
      suggestedPoses: ['casual', 'armsfolded', 'shoulder', 'pocket_cool', 'minimal_tall'],
      neighbors: ['city_stool', 'city_shop_left', 'city_crosswalk', 'city_south'],
    },
    {
      id: 'city_stool',
      x: 1.85,
      z: -0.6,
      faceYaw: -0.6,
      interaction: 'bench',
      seatHeight: 0.56,
      suggestedPoses: ['seated', 'seated_cross_leg', 'seated_forward_elbows', 'seated_over_shoulder'],
      neighbors: ['city_hero', 'city_shop_right'],
    },
    {
      id: 'city_shop_left',
      x: -2.45,
      z: 0.45,
      faceYaw: -1.18,
      interaction: 'shop',
      suggestedPoses: ['museum_gaze', 'shoulder', 'chin_rest', 'wrist_watch'],
      neighbors: ['city_hero', 'city_crosswalk', 'city_south'],
    },
    {
      id: 'city_shop_right',
      x: 2.45,
      z: -2.6,
      faceYaw: 1.15,
      interaction: 'shop',
      suggestedPoses: ['museum_gaze', 'leaning', 'shoulder', 'lapel_adjust'],
      neighbors: ['city_stool', 'city_crosswalk'],
    },
    {
      id: 'city_crosswalk',
      x: 0.0,
      z: -3.55,
      faceYaw: 0.05,
      interaction: 'scenic',
      suggestedPoses: ['walking', 'street_crossing', 'coat_flair_walk', 'hairflip'],
      neighbors: ['city_hero', 'city_shop_left', 'city_shop_right'],
    },
    {
      id: 'city_south',
      x: -0.45,
      z: 1.5,
      faceYaw: 0.14,
      interaction: 'scenic',
      suggestedPoses: ['casual', 'armsfolded', 'pocket_cool', 'over_left_shoulder'],
      neighbors: ['city_hero', 'city_shop_left'],
    },
  ],
  alley: [
    {
      id: 'alley_hero',
      x: 0,
      z: 0,
      faceYaw: 0.08,
      interaction: 'hero',
      suggestedPoses: ['casual', 'shoulder', 'armsfolded', 'chin_down_intense', 'diagonal_lean_back'],
      neighbors: ['alley_crate', 'alley_blue_shop', 'alley_puddle'],
    },
    {
      id: 'alley_crate',
      x: 1.35,
      z: -0.45,
      faceYaw: -0.58,
      interaction: 'bench',
      seatHeight: 0.44,
      suggestedPoses: ['seated', 'seated_cross_leg', 'seated_forward_elbows', 'seated_over_shoulder'],
      neighbors: ['alley_hero', 'alley_pink_shop'],
    },
    {
      id: 'alley_blue_shop',
      x: -1.65,
      z: -1.85,
      faceYaw: -1.1,
      interaction: 'shop',
      suggestedPoses: ['museum_gaze', 'leaning', 'shoulder', 'jacket_drape'],
      neighbors: ['alley_hero', 'alley_puddle'],
    },
    {
      id: 'alley_pink_shop',
      x: 1.65,
      z: -3.2,
      faceYaw: 1.08,
      interaction: 'shop',
      suggestedPoses: ['shoulder', 'museum_gaze', 'chin_rest', 'casual'],
      neighbors: ['alley_crate', 'alley_puddle'],
    },
    {
      id: 'alley_puddle',
      x: -0.05,
      z: -2.4,
      faceYaw: 0.04,
      interaction: 'scenic',
      suggestedPoses: ['street_squat_cool', 'street_crouch_chin', 'hairflip', 'runway_strut'],
      neighbors: ['alley_hero', 'alley_blue_shop', 'alley_pink_shop'],
    },
  ],
  forest: [
    {
      id: 'forest_hero',
      x: 0,
      z: 0,
      faceYaw: 0.08,
      interaction: 'hero',
      suggestedPoses: ['casual', 'shoulder', 'hairflip', 'ear_tuck', 'hand_clasp_back'],
      neighbors: ['forest_bench', 'forest_sunbeam', 'forest_redwood'],
    },
    {
      id: 'forest_bench',
      x: -1.85,
      z: -0.55,
      faceYaw: 0.45,
      interaction: 'bench',
      seatHeight: 0.46,
      suggestedPoses: ['seated', 'seated_chin_lean', 'seated_laid_back', 'seated_cross_leg'],
      neighbors: ['forest_hero', 'forest_ferns'],
    },
    {
      id: 'forest_ferns',
      x: -1.5,
      z: -2.75,
      faceYaw: 0.35,
      interaction: 'scenic',
      suggestedPoses: ['kneel_side_profile', 'low_lunge_editorial', 'shoulder', 'casual'],
      neighbors: ['forest_bench', 'forest_sunbeam'],
    },
    {
      id: 'forest_sunbeam',
      x: 1.55,
      z: -1.8,
      faceYaw: -0.35,
      interaction: 'scenic',
      suggestedPoses: ['head_tilt_sky', 'twirl', 'breeze_skirt_lift', 'crown_halo'],
      neighbors: ['forest_hero', 'forest_ferns', 'forest_redwood'],
    },
    {
      id: 'forest_redwood',
      x: 2.05,
      z: 0.35,
      faceYaw: -0.55,
      interaction: 'scenic',
      suggestedPoses: ['leaning', 'one_pocket_tilt', 'chin_rest', 'casual'],
      neighbors: ['forest_hero', 'forest_sunbeam'],
    },
  ],
};

export function createInitialNavState(biome: BiomeId, startX = 0, startZ = 0, startYaw = 0): ModelNavState {
  const wps = BIOME_WAYPOINTS[biome] ?? [];
  const hero = wps[0];
  return {
    initialized: true,
    x: hero?.x ?? startX,
    y: 0,
    z: hero?.z ?? startZ,
    yaw: hero?.faceYaw ?? startYaw,
    walkBlend: 0,
    currentWaypointId: hero?.id ?? '',
    targetWaypointId: hero?.id ?? '',
    pathQueue: [],
    dwellTimer: 4.5 + Math.random() * 2.5,
    activeSuggestedPose: null,
    roamSeed: Math.random() * 100,
  };
}

/**
 * Breadth-First Search shortest path between two waypoints on a biome's prop graph.
 */
export function findWaypointPath(
  biome: BiomeId,
  fromId: string,
  toId: string
): BiomeWaypoint[] {
  const nodes = BIOME_WAYPOINTS[biome];
  if (!nodes || nodes.length === 0) return [];
  if (fromId === toId) {
    const same = nodes.find((n) => n.id === toId);
    return same ? [same] : [];
  }

  const map = new Map<string, BiomeWaypoint>();
  nodes.forEach((n) => map.set(n.id, n));

  const queue: string[][] = [[fromId]];
  const visited = new Set<string>([fromId]);

  while (queue.length > 0) {
    const path = queue.shift()!;
    const lastId = path[path.length - 1];
    const node = map.get(lastId);
    if (!node) continue;

    for (const nextId of node.neighbors) {
      if (visited.has(nextId)) continue;
      const nextPath = [...path, nextId];
      if (nextId === toId) {
        // Skip starting node since model is already there
        return nextPath
          .slice(1)
          .map((id) => map.get(id))
          .filter((w): w is BiomeWaypoint => Boolean(w));
      }
      visited.add(nextId);
      queue.push(nextPath);
    }
  }

  const fallback = map.get(toId);
  return fallback ? [fallback] : [];
}

export function pickNextRoamWaypoint(biome: BiomeId, currentId: string): BiomeWaypoint | null {
  const nodes = BIOME_WAYPOINTS[biome];
  if (!nodes || nodes.length <= 1) return nodes?.[0] ?? null;

  const candidates = nodes.filter((n) => n.id !== currentId);
  // Weighted preference: favor interacting with benches, shop windows, cafes, & scenic viewpoints
  const weighted: BiomeWaypoint[] = [];
  for (const c of candidates) {
    const weight =
      c.interaction === 'bench' || c.interaction === 'shop' || c.interaction === 'cafe' ? 2 : 1;
    for (let i = 0; i < weight; i++) weighted.push(c);
  }
  return weighted[Math.floor(Math.random() * weighted.length)] ?? candidates[0];
}

export function findBenchWaypoint(biome: BiomeId): BiomeWaypoint | null {
  const nodes = BIOME_WAYPOINTS[biome];
  if (!nodes) return null;
  return nodes.find((n) => n.interaction === 'bench') ?? null;
}

export function getWaypointById(biome: BiomeId, id: string): BiomeWaypoint | null {
  const nodes = BIOME_WAYPOINTS[biome];
  if (!nodes) return null;
  return nodes.find((n) => n.id === id) ?? null;
}
