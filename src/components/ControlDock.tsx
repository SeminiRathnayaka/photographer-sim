import React, { useState } from 'react';
import {
  Aperture,
  BookOpen,
  Camera,
  ChevronDown,
  ChevronUp,
  CloudRain,
  Eye,
  Film,
  Focus,
  Images,
  MapPin,
  Search,
  Shield,
  SlidersHorizontal,
  Sun,
  User,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import {
  APERTURE_STOPS,
  BIOMES,
  BiomeId,
  CameraSettings,
  ISO_STOPS,
  LensFocal,
  PICTURE_PROFILES,
  POSE_CATEGORIES,
  POSES,
  PoseCategory,
  PoseId,
  SHUTTER_STOPS,
  SOFTBOX_MODES,
  SPEEDLIGHT_MODES,
  WEATHER_MODES,
} from '../types/photography';

interface ControlDockProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  biome: BiomeId;
  onSelectBiome: (b: BiomeId) => void;
  pose: PoseId;
  onCyclePose: () => void;
  onSelectPose: (p: PoseId) => void;
  settings: CameraSettings;
  onUpdateSettings: (patch: Partial<CameraSettings>) => void;
  viewfinderOpen: boolean;
  onToggleViewfinder: () => void;
  onCapture: () => void;
  shotCount: number;
  onOpenGallery: () => void;
  onOpenLessons: () => void;
  muted: boolean;
  onToggleMute: () => void;
}

export const ControlDock: React.FC<ControlDockProps> = ({
  collapsed,
  onToggleCollapse,
  biome,
  onSelectBiome,
  pose,
  onCyclePose,
  onSelectPose,
  settings,
  onUpdateSettings,
  viewfinderOpen,
  onToggleViewfinder,
  onCapture,
  shotCount,
  onOpenGallery,
  onOpenLessons,
  muted,
  onToggleMute,
}) => {
  const [openMenu, setOpenMenu] = useState<'places' | 'poses' | 'kit' | null>(null);
  const [poseCategory, setPoseCategory] = useState<'all' | PoseCategory>('all');
  const [poseQuery, setPoseQuery] = useState('');

  const stepStop = <T extends number>(
    stops: readonly T[],
    current: T,
    dir: -1 | 1
  ): T => {
    const idx = stops.indexOf(current);
    const nextIdx = Math.max(0, Math.min(stops.length - 1, (idx === -1 ? 0 : idx) + dir));
    return stops[nextIdx];
  };

  const isWild = BIOMES[biome].subjectKind === 'wildlife';
  const poseIndex = POSES.findIndex((p) => p.id === pose);
  const poseObj = poseIndex >= 0 ? POSES[poseIndex] : undefined;
  const currentPoseLabel = (isWild ? poseObj?.wildLabel : poseObj?.label) ?? 'Casual';
  const currentProfileShort =
    PICTURE_PROFILES.find((p) => p.id === settings.profile)?.short ?? 'STD';

  const normalizedQuery = poseQuery.trim().toLowerCase();
  const filteredPoses = POSES.map((item, idx) => ({ item, num: idx + 1 })).filter(({ item, num }) => {
    if (poseCategory !== 'all' && item.category !== poseCategory) return false;
    if (!normalizedQuery) return true;
    const title = (isWild ? item.wildLabel : item.label).toLowerCase();
    const cue = (isWild ? item.wildCue : item.cue).toLowerCase();
    return (
      title.includes(normalizedQuery) ||
      cue.includes(normalizedQuery) ||
      item.id.toLowerCase().includes(normalizedQuery) ||
      `#${num}`.includes(normalizedQuery) ||
      String(num) === normalizedQuery
    );
  });

  const cycleReflector = () => {
    const order: CameraSettings['reflector'][] = ['off', 'warm', 'cool'];
    const next = order[(order.indexOf(settings.reflector) + 1) % order.length];
    onUpdateSettings({ reflector: next });
  };

  const cycleProfile = () => {
    const idx = PICTURE_PROFILES.findIndex((p) => p.id === settings.profile);
    const next = PICTURE_PROFILES[(idx + 1) % PICTURE_PROFILES.length];
    onUpdateSettings({ profile: next.id });
  };

  const handleSelectLens = (f: LensFocal) => {
    const minAp = f === 135 ? Math.max(1.8, settings.aperture) : settings.aperture;
    onUpdateSettings({ lens: f, aperture: minAp });
  };

  return (
    <div
      className="fixed bottom-3 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center pointer-events-none"
      style={{ maxWidth: 'min(1080px, 96vw)', width: 'max-content' }}
    >
      {/* Upward Popover Drawer: 9 Real-World Locations */}
      {!collapsed && openMenu === 'places' && (
        <div
          className="pointer-events-auto mb-2 p-2.5 rounded-xl border border-white/15 shadow-2xl grid grid-cols-2 sm:grid-cols-3 gap-1.5 w-[min(640px,92vw)]"
          style={{ backgroundColor: 'rgba(12, 14, 19, 0.96)' }}
        >
          {(Object.keys(BIOMES) as BiomeId[]).map((bId) => {
            const b = BIOMES[bId];
            const active = biome === bId;
            return (
              <button
                key={bId}
                onClick={() => {
                  onSelectBiome(bId);
                  setOpenMenu(null);
                }}
                className={`px-2.5 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                  active
                    ? b.category === 'Wild'
                      ? 'bg-emerald-500/20 border-emerald-400 text-white'
                      : 'bg-amber-500/20 border-amber-400 text-white'
                    : 'bg-zinc-900/90 border-white/10 text-zinc-300 hover:border-white/30'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold truncate">{b.name}</span>
                  <span
                    className={`text-[9px] font-mono uppercase px-1 rounded shrink-0 ${
                      b.category === 'Wild'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-amber-500/20 text-amber-300'
                    }`}
                  >
                    {b.category}
                  </span>
                </div>
                <div className="text-[10px] font-mono text-zinc-400 truncate mt-0.5">
                  {b.subtitle}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Upward Popover Drawer: 108 Editorial Poses / Wildlife Behaviors + Search & Categories */}
      {!collapsed && openMenu === 'poses' && (
        <div
          className="pointer-events-auto mb-2 p-2.5 rounded-xl border border-white/15 shadow-2xl space-y-2 w-[min(760px,94vw)]"
          style={{ backgroundColor: 'rgba(12, 14, 19, 0.96)' }}
        >
          {/* Header + Search + Live Flow toggle */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-0.5 text-[10px] font-mono">
            <div className="flex items-center gap-2">
              <span className="uppercase tracking-wider text-zinc-200 font-semibold">
                {isWild ? `Wildlife Behaviors · ${POSES.length}` : `Editorial Pose Book · ${POSES.length}`}
              </span>
              <span className="text-zinc-500">
                Showing {filteredPoses.length}/{POSES.length}
              </span>
            </div>

            <div className="flex items-center gap-1.5 flex-1 sm:flex-initial justify-end">
              <div className="relative flex items-center">
                <Search className="w-3 h-3 text-zinc-400 absolute left-2 pointer-events-none" />
                <input
                  type="text"
                  value={poseQuery}
                  onChange={(e) => setPoseQuery(e.target.value)}
                  placeholder="Search 108 poses or #..."
                  className="pl-6 pr-6 py-1 w-44 sm:w-52 rounded border border-white/15 bg-zinc-900/90 text-[11px] text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-emerald-400"
                />
                {poseQuery && (
                  <button
                    onClick={() => setPoseQuery('')}
                    className="absolute right-1.5 text-zinc-400 hover:text-white cursor-pointer"
                    title="Clear search"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>

              <button
                onClick={() => onUpdateSettings({ livePosing: !settings.livePosing })}
                className={`px-2 py-1 rounded border font-semibold cursor-pointer transition-colors shrink-0 ${
                  settings.livePosing
                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                    : 'bg-zinc-800 border-white/15 text-zinc-400 hover:text-zinc-200'
                }`}
                title="Toggle Live Automatic Posing (O)"
              >
                {settings.livePosing ? 'LIVE FLOW: ON [O]' : 'LIVE FLOW: HOLD [O]'}
              </button>
            </div>
          </div>

          {/* Category Filter Tabs */}
          <div className="flex flex-wrap items-center gap-1">
            {POSE_CATEGORIES.map((cat) => {
              const active = poseCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  onClick={() => setPoseCategory(cat.id)}
                  className={`px-2 py-1 rounded text-[10px] font-mono border cursor-pointer transition-colors ${
                    active
                      ? 'bg-emerald-500 text-zinc-950 border-emerald-400 font-semibold'
                      : 'bg-zinc-900/80 text-zinc-400 border-white/10 hover:text-zinc-200 hover:border-white/25'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          {/* Scrollable Grid of Poses */}
          <div className="max-h-[260px] overflow-y-auto grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-1.5 pr-1">
            {filteredPoses.map(({ item: p, num }) => {
              const active = pose === p.id;
              const title = isWild ? p.wildLabel : p.label;
              const sub = isWild ? p.wildCue : p.cue;
              return (
                <button
                  key={p.id}
                  onClick={() => {
                    onSelectPose(p.id);
                    setOpenMenu(null);
                  }}
                  className={`px-2.5 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-emerald-500/20 border-emerald-400 text-white'
                      : 'bg-zinc-900/90 border-white/10 text-zinc-300 hover:border-white/30'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[11px] font-semibold truncate">{title}</span>
                    <span className="text-[9px] font-mono text-zinc-500 shrink-0">
                      #{String(num).padStart(2, '0')}
                    </span>
                  </div>
                  <div className="text-[9px] font-mono text-zinc-400 truncate mt-0.5">{sub}</div>
                </button>
              );
            })}
            {filteredPoses.length === 0 && (
              <div className="col-span-full py-6 text-center text-[11px] font-mono text-zinc-500">
                No poses match "{poseQuery}"
              </div>
            )}
          </div>
        </div>
      )}

      {/* Upward Popover Drawer: Lighting Kit, Lens Hood & Dynamic Weather */}
      {!collapsed && openMenu === 'kit' && (
        <div
          className="pointer-events-auto mb-2 p-3 rounded-xl border border-white/15 shadow-2xl space-y-3 w-[min(620px,92vw)] text-xs font-mono"
          style={{ backgroundColor: 'rgba(12, 14, 19, 0.96)' }}
        >
          {/* Row 1: Camera Accessories & Studio Lighting */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {/* Lens Hood */}
            <div className="space-y-1">
              <div className="text-[10px] uppercase tracking-wider text-zinc-400 flex items-center justify-between">
                <span>Lens Hood [U]</span>
                <span className="text-sky-400">-40% Flare</span>
              </div>
              <button
                onClick={() => onUpdateSettings({ lensHood: !settings.lensHood })}
                className={`w-full px-2.5 py-1.5 rounded-lg border text-left transition-colors cursor-pointer flex items-center justify-between ${
                  settings.lensHood
                    ? 'bg-sky-500/20 border-sky-400 text-white'
                    : 'bg-zinc-900/90 border-white/10 text-zinc-300 hover:border-white/30'
                }`}
              >
                <span className="font-semibold">{settings.lensHood ? 'Mounted (On)' : 'Removed (Off)'}</span>
                <Shield className="w-3.5 h-3.5 text-sky-400" />
              </button>
            </div>

            {/* Speedlight Flash */}
            <div className="space-y-1">
              <div className="text-[10px] uppercase tracking-wider text-zinc-400">
                Speedlight Flash [X]
              </div>
              <div className="grid grid-cols-3 gap-1">
                {SPEEDLIGHT_MODES.map((m) => (
                  <button
                    key={m.id}
                    onClick={() => onUpdateSettings({ speedlight: m.id })}
                    className={`px-2 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                      settings.speedlight === m.id
                        ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                        : 'bg-zinc-900/90 border-white/10 text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {m.short}
                  </button>
                ))}
              </div>
            </div>

            {/* Studio Softboxes */}
            <div className="space-y-1">
              <div className="text-[10px] uppercase tracking-wider text-zinc-400">
                Studio Softboxes [K]
              </div>
              <div className="grid grid-cols-3 gap-1">
                {SOFTBOX_MODES.map((m) => (
                  <button
                    key={m.id}
                    onClick={() => onUpdateSettings({ softboxes: m.id })}
                    className={`px-2 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                      settings.softboxes === m.id
                        ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                        : 'bg-zinc-900/90 border-white/10 text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {m.short}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Row 2: Dynamic Weather Controls */}
          <div className="pt-2 border-t border-white/10 space-y-1.5">
            <div className="text-[10px] uppercase tracking-wider text-zinc-400 flex items-center justify-between">
              <span>Dynamic Weather [V]</span>
              <span className="text-zinc-500">Affects Atmosphere, Sky, Fog &amp; Pedestrians</span>
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {WEATHER_MODES.map((w) => (
                <button
                  key={w.id}
                  onClick={() => onUpdateSettings({ weather: w.id })}
                  className={`px-2 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors ${
                    settings.weather === w.id
                      ? 'bg-sky-500/25 border-sky-400 text-white'
                      : 'bg-zinc-900/90 border-white/10 text-zinc-400 hover:border-white/30 hover:text-zinc-200'
                  }`}
                >
                  {w.short}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Collapse / Expand Pill Tab */}
      <button
        onClick={() => {
          setOpenMenu(null);
          onToggleCollapse();
        }}
        className="pointer-events-auto mb-1 px-3 py-1 rounded-t-md border border-b-0 border-white/15 text-[10px] font-mono uppercase tracking-wider text-zinc-300 hover:text-white flex items-center gap-1.5 cursor-pointer"
        style={{ backgroundColor: 'rgba(12, 14, 19, 0.90)' }}
      >
        {collapsed ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
        <span>{collapsed ? 'Show Camera Controls (H)' : 'Hide Controls (H)'}</span>
      </button>

      {!collapsed && (
        <div
          className="pointer-events-auto rounded-xl border border-white/15 px-3 py-2 shadow-2xl flex flex-wrap items-center justify-center gap-2 text-xs font-mono tabular-nums"
          style={{ backgroundColor: 'rgba(12, 14, 19, 0.92)' }}
        >
          {/* Compact Real-World Location Switcher */}
          <button
            onClick={() => setOpenMenu((m) => (m === 'places' ? null : 'places'))}
            className={`px-2.5 py-1 rounded text-[11px] flex items-center gap-1.5 border cursor-pointer ${
              openMenu === 'places'
                ? 'bg-amber-500 text-zinc-950 border-amber-400 font-semibold'
                : 'bg-zinc-800/90 hover:bg-zinc-700 text-zinc-100 border-white/10'
            }`}
            title="Switch Real-World Location (9 Places)"
          >
            <MapPin
              className={`w-3.5 h-3.5 shrink-0 ${
                openMenu === 'places' ? 'text-zinc-950' : 'text-amber-400'
              }`}
            />
            <span>{BIOMES[biome].shortName}</span>
            <ChevronUp className="w-3 h-3 opacity-75" />
          </button>

          {/* Model / Wildlife Pose Selector (Cycle [P], Live toggle [O], or 108-pose drawer) */}
          <div className="flex items-center rounded border border-white/10 overflow-hidden bg-zinc-800/90">
            <button
              onClick={onCyclePose}
              className="px-2 py-1 hover:bg-zinc-700 text-zinc-200 flex items-center gap-1.5 cursor-pointer max-w-[170px]"
              title="Direct Subject Pose / Behavior (P)"
            >
              <User className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span className="text-[11px] truncate">
                {poseIndex >= 0 ? `#${poseIndex + 1} ` : ''}
                {currentPoseLabel}
              </span>
            </button>
            <button
              onClick={() => onUpdateSettings({ livePosing: !settings.livePosing })}
              className={`px-1.5 py-1 border-l border-white/10 text-[9px] font-semibold cursor-pointer ${
                settings.livePosing
                  ? 'bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30'
                  : 'text-zinc-400 hover:bg-zinc-700'
              }`}
              title="Toggle Live Automatic Posing vs Hold Pose (O)"
            >
              {settings.livePosing ? 'LIVE' : 'HOLD'}
            </button>
            <button
              onClick={() => setOpenMenu((m) => (m === 'poses' ? null : 'poses'))}
              className={`px-1.5 py-1 border-l border-white/10 hover:bg-zinc-700 cursor-pointer ${
                openMenu === 'poses' ? 'bg-emerald-500 text-zinc-950' : 'text-zinc-400'
              }`}
              title={`Choose from all ${POSES.length} Poses`}
            >
              <ChevronUp className="w-3 h-3" />
            </button>
          </div>

          {/* Focal Length Primes (1, 2, 3, 4) */}
          <div className="flex items-center gap-1 px-2 border-x border-white/10">
            {([35, 50, 85, 135] as LensFocal[]).map((f) => (
              <button
                key={f}
                onClick={() => handleSelectLens(f)}
                className={`px-1.5 py-1 rounded text-[11px] transition-colors cursor-pointer ${
                  settings.lens === f
                    ? 'bg-white text-zinc-950 font-semibold'
                    : 'bg-zinc-800/90 text-zinc-300 hover:bg-zinc-700'
                }`}
              >
                {f}mm
              </button>
            ))}
          </div>

          {/* Exposure Triangle */}
          <div className="flex items-center gap-1.5">
            <div className="flex items-center bg-zinc-900 rounded border border-white/10 overflow-hidden">
              <button
                onClick={() =>
                  onUpdateSettings({
                    aperture: stepStop(
                      APERTURE_STOPS,
                      settings.aperture as (typeof APERTURE_STOPS)[number],
                      -1
                    ),
                  })
                }
                className="px-1.5 py-1 hover:bg-zinc-800 text-zinc-400 cursor-pointer"
                title="Wider Aperture (More Bokeh)"
              >
                −
              </button>
              <span className="px-1.5 text-[11px] text-amber-300 flex items-center gap-1">
                <Aperture className="w-3 h-3" />
                f/{settings.aperture.toFixed(1)}
              </span>
              <button
                onClick={() =>
                  onUpdateSettings({
                    aperture: stepStop(
                      APERTURE_STOPS,
                      settings.aperture as (typeof APERTURE_STOPS)[number],
                      1
                    ),
                  })
                }
                className="px-1.5 py-1 hover:bg-zinc-800 text-zinc-400 cursor-pointer"
                title="Smaller Aperture (Deeper DOF)"
              >
                +
              </button>
            </div>

            <div className="flex items-center bg-zinc-900 rounded border border-white/10 overflow-hidden">
              <button
                onClick={() =>
                  onUpdateSettings({
                    shutter: stepStop(
                      SHUTTER_STOPS,
                      settings.shutter as (typeof SHUTTER_STOPS)[number],
                      1
                    ),
                  })
                }
                className="px-1.5 py-1 hover:bg-zinc-800 text-zinc-400 cursor-pointer"
              >
                −
              </button>
              <span className="px-1.5 text-[11px] text-zinc-100">1/{settings.shutter}</span>
              <button
                onClick={() =>
                  onUpdateSettings({
                    shutter: stepStop(
                      SHUTTER_STOPS,
                      settings.shutter as (typeof SHUTTER_STOPS)[number],
                      -1
                    ),
                  })
                }
                className="px-1.5 py-1 hover:bg-zinc-800 text-zinc-400 cursor-pointer"
              >
                +
              </button>
            </div>

            <div className="flex items-center bg-zinc-900 rounded border border-white/10 overflow-hidden">
              <button
                onClick={() =>
                  onUpdateSettings({
                    iso: stepStop(ISO_STOPS, settings.iso as (typeof ISO_STOPS)[number], -1),
                  })
                }
                className="px-1.5 py-1 hover:bg-zinc-800 text-zinc-400 cursor-pointer"
              >
                −
              </button>
              <span className="px-1.5 text-[11px] text-zinc-100">ISO {settings.iso}</span>
              <button
                onClick={() =>
                  onUpdateSettings({
                    iso: stepStop(ISO_STOPS, settings.iso as (typeof ISO_STOPS)[number], 1),
                  })
                }
                className="px-1.5 py-1 hover:bg-zinc-800 text-zinc-400 cursor-pointer"
              >
                +
              </button>
            </div>
          </div>

          {/* Focus Mode & Manual Focus Slider */}
          <div className="flex items-center gap-1.5 pl-2 border-l border-white/10">
            <button
              onClick={() =>
                onUpdateSettings({
                  focusMode: settings.focusMode === 'eye-af' ? 'manual' : 'eye-af',
                })
              }
              className={`px-2 py-1 rounded text-[11px] flex items-center gap-1 cursor-pointer ${
                settings.focusMode === 'eye-af'
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
              }`}
              title="Toggle Eye-AF / Manual Focus (F)"
            >
              <Focus className="w-3 h-3" />
              <span>{settings.focusMode === 'eye-af' ? 'EYE-AF' : 'MF'}</span>
            </button>

            {settings.focusMode === 'manual' && (
              <input
                type="range"
                min={0.8}
                max={12.0}
                step={0.05}
                value={settings.manualFocusDist}
                onChange={(e) => onUpdateSettings({ manualFocusDist: parseFloat(e.target.value) })}
                className="cam-slider w-16"
                title={`Manual Focus: ${settings.manualFocusDist.toFixed(2)}m`}
              />
            )}
          </div>

          {/* Fill Reflector, Color Profile & Burst Drive */}
          <div className="flex items-center gap-1.5">
            <button
              onClick={cycleReflector}
              className={`px-2 py-1 rounded text-[11px] flex items-center gap-1 border cursor-pointer ${
                settings.reflector === 'off'
                  ? 'bg-zinc-800/80 border-white/10 text-zinc-400'
                  : settings.reflector === 'warm'
                  ? 'bg-amber-500/20 border-amber-400/50 text-amber-300'
                  : 'bg-sky-500/20 border-sky-400/50 text-sky-300'
              }`}
              title="Cycle Fill Reflector (L)"
            >
              <Sun className="w-3 h-3" />
              <span>
                {settings.reflector === 'off'
                  ? 'Off'
                  : settings.reflector === 'warm'
                  ? 'Gold'
                  : 'Silver'}
              </span>
            </button>

            <button
              onClick={cycleProfile}
              className="px-2 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-sky-300 border border-white/10 text-[11px] flex items-center gap-1 cursor-pointer"
              title="Cycle Film / Color Profile (B)"
            >
              <Film className="w-3 h-3" />
              <span>{currentProfileShort}</span>
            </button>

            <button
              onClick={() =>
                onUpdateSettings({
                  driveMode: settings.driveMode === 'single' ? 'burst' : 'single',
                })
              }
              className={`px-2 py-1 rounded text-[11px] flex items-center gap-1 border cursor-pointer ${
                settings.driveMode === 'burst'
                  ? 'bg-amber-500/20 border-amber-400/50 text-amber-300'
                  : 'bg-zinc-800/80 border-white/10 text-zinc-300'
              }`}
              title="Toggle Single / 3x Burst Drive (T)"
            >
              <Zap className="w-3 h-3" />
              <span>{settings.driveMode === 'burst' ? '3x' : '1x'}</span>
            </button>

            <button
              onClick={() => onUpdateSettings({ lensHood: !settings.lensHood })}
              className={`px-2 py-1 rounded text-[11px] flex items-center gap-1 border cursor-pointer ${
                settings.lensHood
                  ? 'bg-sky-500/20 border-sky-400/50 text-sky-300'
                  : 'bg-zinc-800/80 border-white/10 text-zinc-400'
              }`}
              title="Toggle Lens Hood (-40% Lens Flare) (U)"
            >
              <Shield className="w-3 h-3" />
              <span>Hood</span>
            </button>

            <button
              onClick={() => setOpenMenu((m) => (m === 'kit' ? null : 'kit'))}
              className={`px-2 py-1 rounded text-[11px] flex items-center gap-1 border cursor-pointer ${
                openMenu === 'kit'
                  ? 'bg-sky-500 text-zinc-950 border-sky-400 font-semibold'
                  : settings.speedlight !== 'off' ||
                    settings.softboxes !== 'off' ||
                    settings.weather !== 'clear'
                  ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                  : 'bg-zinc-800/90 border-white/10 text-zinc-200 hover:bg-zinc-700'
              }`}
              title="Lighting Rig (Speedlight, Softboxes) & Dynamic Weather"
            >
              {settings.weather === 'rain' || settings.weather === 'storm' ? (
                <CloudRain className="w-3 h-3" />
              ) : (
                <SlidersHorizontal className="w-3 h-3" />
              )}
              <span>Kit</span>
              <ChevronUp className="w-3 h-3 opacity-75" />
            </button>
          </div>

          {/* Actions: Eye-to-Viewfinder vs Normal Photographer View, Shoot, Gallery, Mute */}
          <div className="flex items-center gap-1.5 pl-2 border-l border-white/10">
            <button
              onClick={onToggleViewfinder}
              className={`px-2.5 py-1 rounded text-[11px] flex items-center gap-1 cursor-pointer ${
                viewfinderOpen
                  ? 'bg-amber-500 text-zinc-950 font-semibold'
                  : 'bg-zinc-800 text-zinc-200 hover:bg-zinc-700'
              }`}
              title="Raise Camera Eye-to-Viewfinder / Lower to Normal View (Right-Click or C)"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>{viewfinderOpen ? 'At Eye' : 'Raise EVF'}</span>
            </button>

            <button
              onClick={onCapture}
              className="px-3 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white font-semibold text-[11px] flex items-center gap-1.5 cursor-pointer"
              title="Capture Photo (Left-Click in EVF or Space)"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>Shoot</span>
            </button>

            <button
              onClick={onOpenGallery}
              className="px-2.5 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-[11px] flex items-center gap-1.5 cursor-pointer"
              title="Portfolio Gallery (G)"
            >
              <Images className="w-3.5 h-3.5 text-sky-400" />
              <span>{shotCount}</span>
            </button>

            <button
              onClick={onOpenLessons}
              className="px-2.5 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-[11px] flex items-center gap-1.5 cursor-pointer"
              title="Photography Classroom Lessons (N)"
            >
              <BookOpen className="w-3.5 h-3.5 text-amber-400" />
              <span>Lessons</span>
            </button>

            <button
              onClick={onToggleMute}
              className="p-1.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 cursor-pointer"
              title={muted ? 'Unmute Audio (M)' : 'Mute Audio (M)'}
            >
              {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
