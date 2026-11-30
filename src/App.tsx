import { useCallback, useEffect, useRef, useState } from 'react';
import { soundEngine } from './audio/soundEngine';
import { ControlDock } from './components/ControlDock';
import { PhotographyLessons } from './components/PhotographyLessons';
import { PortfolioGallery } from './components/PortfolioGallery';
import { TitleScreen } from './components/TitleScreen';
import { ViewfinderHUD } from './components/ViewfinderHUD';
import { LessonPracticePreset } from './data/lessonsCurriculum';
import { LiveTelemetry, PhotoSimEngine } from './three/PhotoSimEngine';
import { evaluatePortrait } from './three/critiqueEngine';
import {
  APERTURE_STOPS,
  BIOMES,
  BiomeId,
  CameraSettings,
  CapturedPhoto,
  GamePhase,
  PICTURE_PROFILES,
  POSES,
  PoseId,
  SOFTBOX_MODES,
  SPEEDLIGHT_MODES,
  WEATHER_MODES,
} from './types/photography';

const DEFAULT_TELEMETRY: LiveTelemetry = {
  eye: {
    visible: true,
    inFrame: true,
    ndcX: 0,
    ndcY: 0.25,
    screenX: 0.5,
    screenY: 0.375,
    headTopNdcY: 0.5,
    hipNdcY: -0.35,
    distance: 2.6,
    locked: true,
  },
  activeFocusDist: 2.6,
  isPointerLocked: false,
  raiseProgress: 0,
  motionBlurLevel: 0,
  flareLevel: 0,
  meteredEv: 0,
  histogram: new Array(24).fill(0.15),
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<PhotoSimEngine | null>(null);

  const [phase, setPhase] = useState<GamePhase>('title');
  const [lessonsReturnPhase, setLessonsReturnPhase] = useState<'title' | 'playing'>('title');
  const [biome, setBiome] = useState<BiomeId>('beach');
  const [pose, setPose] = useState<PoseId>('casual');
  const [viewfinderOpen, setViewfinderOpen] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [muted, setMuted] = useState(false);
  const [shutterBlackout, setShutterBlackout] = useState(false);
  const [photos, setPhotos] = useState<CapturedPhoto[]>([]);
  const [toast, setToast] = useState<{ title: string; sub?: string } | null>(null);
  const [telemetry, setTelemetry] = useState<LiveTelemetry>(DEFAULT_TELEMETRY);

  const [settings, setSettings] = useState<CameraSettings>({
    lens: 50,
    aperture: 2.0,
    shutter: 250,
    iso: 200,
    evComp: 0,
    focusMode: 'eye-af',
    manualFocusDist: 2.6,
    reflector: 'warm',
    profile: 'standard',
    driveMode: 'single',
    lensHood: false,
    speedlight: 'off',
    softboxes: 'off',
    weather: 'clear',
    livePosing: true,
  });

  // Mutable refs so event handlers always read fresh state without re-creating Three.js scene
  const stateRef = useRef({
    phase,
    biome,
    pose,
    viewfinderOpen,
    settings,
    telemetry,
  });
  stateRef.current = { phase, biome, pose, viewfinderOpen, settings, telemetry };

  const toastTimerRef = useRef<number | null>(null);
  const showToast = useCallback((title: string, sub?: string) => {
    setToast({ title, sub });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  // Initialize Three.js engine once inside isolated ref container
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new PhotoSimEngine(container, {
      onTelemetry: (t) => setTelemetry(t),
      onLightning: () => soundEngine.playThunder(),
      onPoseChange: (nextPose) => setPose(nextPose),
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
      soundEngine.dispose();
    };
  }, []);

  // Sync reactive state into Three.js engine
  useEffect(() => {
    engineRef.current?.setPhase(phase);
  }, [phase]);

  useEffect(() => {
    engineRef.current?.setViewfinderOpen(viewfinderOpen);
  }, [viewfinderOpen]);

  useEffect(() => {
    engineRef.current?.updateSettings(settings);
    soundEngine.setWeather(settings.weather);
  }, [settings]);

  const updateSettings = useCallback((patch: Partial<CameraSettings>) => {
    soundEngine.playDialClick();
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleSelectBiome = useCallback(
    (nextBiome: BiomeId) => {
      const prevBiome = stateRef.current.biome;
      setBiome(nextBiome);
      engineRef.current?.applyBiome(nextBiome);
      const isWild = BIOMES[nextBiome].subjectKind === 'wildlife';
      const nextWeather =
        nextBiome === 'alley'
          ? 'rain'
          : prevBiome === 'alley' && stateRef.current.settings.weather === 'rain'
          ? 'clear'
          : stateRef.current.settings.weather;
      setSettings((prev) => ({
        ...prev,
        lens: isWild ? 135 : prev.lens === 135 ? 85 : prev.lens,
        aperture: isWild ? Math.max(1.8, prev.aperture) : prev.aperture,
        shutter:
          nextBiome === 'city' || nextBiome === 'alley'
            ? 60
            : nextBiome === 'paris' || nextBiome === 'kyoto' || nextBiome === 'forest'
            ? 125
            : isWild || nextBiome === 'santorini'
            ? 500
            : 250,
        iso: nextBiome === 'city' || nextBiome === 'alley' ? 400 : 200,
        weather: nextWeather,
      }));
      if (stateRef.current.phase === 'playing') {
        soundEngine.startAmbient(nextBiome, nextWeather);
        showToast(
          BIOMES[nextBiome].name,
          `${BIOMES[nextBiome].modelName} · ${BIOMES[nextBiome].outfitTitle}`
        );
      }
    },
    [showToast]
  );

  const handleSelectPose = useCallback(
    (nextId: PoseId) => {
      const next = POSES.find((p) => p.id === nextId);
      if (!next) return;
      setPose(next.id);
      engineRef.current?.setPose(next.id);
      soundEngine.playPoseCue();
      const poseIdx = POSES.findIndex((p) => p.id === next.id);
      const isWild = BIOMES[stateRef.current.biome].subjectKind === 'wildlife';
      showToast(
        isWild
          ? `Behavior #${poseIdx + 1}: ${next.wildLabel}`
          : `Pose #${poseIdx + 1}: ${next.label}`,
        isWild ? next.wildCue : next.cue
      );
    },
    [showToast]
  );

  const handleCyclePose = useCallback(() => {
    const curIdx = POSES.findIndex((p) => p.id === stateRef.current.pose);
    const next = POSES[(curIdx + 1) % POSES.length];
    handleSelectPose(next.id);
  }, [handleSelectPose]);

  const handleToggleViewfinder = useCallback(() => {
    setViewfinderOpen((prev) => {
      const next = !prev;
      soundEngine.playViewfinderRaise(next);
      if (next) {
        window.setTimeout(() => soundEngine.playFocusBeep(), 160);
      }
      return next;
    });
  }, []);

  const captureSingleShot = useCallback((): CapturedPhoto | null => {
    const engine = engineRef.current;
    if (!engine || stateRef.current.phase !== 'playing') return null;

    const { biome: curBiome, settings: curSettings, telemetry: curTel } = stateRef.current;
    const curPose = engine.getActivePose();

    soundEngine.playShutterSound(curSettings.shutter);
    if (curSettings.speedlight !== 'off') {
      soundEngine.playFlashPop(curSettings.speedlight);
    }
    setShutterBlackout(true);
    window.setTimeout(() => setShutterBlackout(false), 85);

    const dataUrl = engine.captureCleanFrame();
    const evMeter = engine.getLastMeteredEv();
    const focusUsed = curTel.activeFocusDist;
    const critique = evaluatePortrait(curSettings, curBiome, curTel.eye, focusUsed, evMeter);

    const poseObj = POSES.find((p) => p.id === curPose);
    const isWild = BIOMES[curBiome].subjectKind === 'wildlife';
    const poseLabel = (isWild ? poseObj?.wildLabel : poseObj?.label) ?? curPose;

    const shot: CapturedPhoto = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      dataUrl,
      timestamp: Date.now(),
      biome: curBiome,
      biomeName: BIOMES[curBiome].name,
      pose: curPose,
      poseLabel,
      settings: { ...curSettings },
      evMeter,
      focusDistanceUsed: focusUsed,
      eyeDistance: curTel.eye.distance,
      critique,
    };
    setPhotos((prev) => [shot, ...prev]);
    return shot;
  }, []);

  const handleCapture = useCallback(() => {
    if (stateRef.current.phase !== 'playing') return;
    const isBurst = stateRef.current.settings.driveMode === 'burst';

    const first = captureSingleShot();
    if (!first) return;

    if (!isBurst) {
      showToast(
        `Captured · ${first.critique.total}/100 (${first.critique.grade})`,
        `${first.critique.headline} · Press G for Portfolio`
      );
    } else {
      window.setTimeout(() => captureSingleShot(), 140);
      window.setTimeout(() => {
        const last = captureSingleShot();
        if (last) {
          showToast(
            `3-Shot Burst Saved · Best ${Math.max(first.critique.total, last.critique.total)}/100`,
            'Press G to inspect frames in Portfolio'
          );
        }
      }, 280);
    }
  }, [captureSingleShot, showToast]);

  const handleStart = useCallback(() => {
    setPhase('playing');
    // Start in Normal Photographer View (camera held in hands); Right-Click / C raises Eye-to-Viewfinder!
    setViewfinderOpen(false);
    soundEngine.startAmbient(stateRef.current.biome, stateRef.current.settings.weather);
    soundEngine.playDialClick();
    showToast(
      'Normal Photographer View',
      'Right-Click or press C to raise camera Eye-to-Viewfinder'
    );
  }, [showToast]);

  const handleToggleMute = useCallback(() => {
    const nextMuted = soundEngine.toggleMute();
    setMuted(nextMuted);
  }, []);

  const handleOpenLessons = useCallback((returnTo: 'title' | 'playing') => {
    setLessonsReturnPhase(returnTo);
    setPhase('lessons');
  }, []);

  const handleCloseLessons = useCallback(() => {
    setPhase(lessonsReturnPhase);
  }, [lessonsReturnPhase]);

  const handleLaunchLessonPreset = useCallback(
    (preset: LessonPracticePreset) => {
      setBiome(preset.biome);
      engineRef.current?.applyBiome(preset.biome);
      setSettings((prev) => {
        const merged = { ...prev, ...preset.settings };
        soundEngine.startAmbient(preset.biome, merged.weather);
        return merged;
      });
      setViewfinderOpen(false);
      setPhase('playing');
      soundEngine.playDialClick();
      showToast(preset.label, `${BIOMES[preset.biome].name} · Press C / Right-Click for EVF`);
    },
    [showToast]
  );

  // Global keyboard & mouse shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }

      const { phase: curPhase, settings: curSettings } = stateRef.current;

      if (curPhase === 'title') {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          handleStart();
        }
        return;
      }

      if (curPhase === 'gallery') {
        if (e.code === 'Escape' || e.code === 'KeyG') {
          e.preventDefault();
          setPhase('playing');
        }
        return;
      }

      if (curPhase === 'lessons') {
        if (e.code === 'Escape' || e.code === 'KeyN') {
          e.preventDefault();
          handleCloseLessons();
        }
        return;
      }

      // Playing phase hotkeys
      switch (e.code) {
        case 'KeyC':
          e.preventDefault();
          handleToggleViewfinder();
          break;
        case 'Digit1':
          updateSettings({ lens: 35 });
          break;
        case 'Digit2':
          updateSettings({ lens: 50 });
          break;
        case 'Digit3':
          updateSettings({ lens: 85 });
          break;
        case 'Digit4':
          updateSettings({ lens: 135, aperture: Math.max(1.8, curSettings.aperture) });
          break;
        case 'KeyP':
          e.preventDefault();
          handleCyclePose();
          break;
        case 'KeyO': {
          e.preventDefault();
          const nextLive = !curSettings.livePosing;
          updateSettings({ livePosing: nextLive });
          showToast(
            `Model Posing: ${nextLive ? 'Live Flow (Auto)' : 'Hold Pose'}`,
            nextLive
              ? 'Subject flows naturally through editorial poses'
              : 'Subject holds selected pose until changed'
          );
          break;
        }
        case 'KeyF':
          e.preventDefault();
          updateSettings({
            focusMode: curSettings.focusMode === 'eye-af' ? 'manual' : 'eye-af',
            manualFocusDist: stateRef.current.telemetry.eye.distance,
          });
          soundEngine.playFocusBeep();
          break;
        case 'KeyL': {
          e.preventDefault();
          const order: CameraSettings['reflector'][] = ['off', 'warm', 'cool'];
          const next = order[(order.indexOf(curSettings.reflector) + 1) % order.length];
          updateSettings({ reflector: next });
          showToast(`Reflector: ${next.toUpperCase()}`);
          break;
        }
        case 'KeyB': {
          e.preventDefault();
          const idx = PICTURE_PROFILES.findIndex((p) => p.id === curSettings.profile);
          const next = PICTURE_PROFILES[(idx + 1) % PICTURE_PROFILES.length];
          updateSettings({ profile: next.id });
          showToast(`Picture Profile: ${next.label}`);
          break;
        }
        case 'KeyT': {
          e.preventDefault();
          const nextDrive = curSettings.driveMode === 'single' ? 'burst' : 'single';
          updateSettings({ driveMode: nextDrive });
          showToast(`Drive Mode: ${nextDrive === 'burst' ? '3-Shot Burst (HI)' : 'Single Frame'}`);
          break;
        }
        case 'KeyU': {
          e.preventDefault();
          const nextHood = !curSettings.lensHood;
          updateSettings({ lensHood: nextHood });
          showToast(
            `Lens Hood: ${nextHood ? 'Mounted' : 'Removed'}`,
            nextHood ? 'Optical lens flare reduced by 40%' : 'Full unshielded optical flare'
          );
          break;
        }
        case 'KeyX': {
          e.preventDefault();
          const idx = SPEEDLIGHT_MODES.findIndex((m) => m.id === curSettings.speedlight);
          const next = SPEEDLIGHT_MODES[(idx + 1) % SPEEDLIGHT_MODES.length];
          updateSettings({ speedlight: next.id });
          showToast(`Speedlight Flash: ${next.label}`);
          break;
        }
        case 'KeyK': {
          e.preventDefault();
          const idx = SOFTBOX_MODES.findIndex((m) => m.id === curSettings.softboxes);
          const next = SOFTBOX_MODES[(idx + 1) % SOFTBOX_MODES.length];
          updateSettings({ softboxes: next.id });
          showToast(`Studio Softboxes: ${next.label}`);
          break;
        }
        case 'KeyV': {
          e.preventDefault();
          const idx = WEATHER_MODES.findIndex((w) => w.id === curSettings.weather);
          const next = WEATHER_MODES[(idx + 1) % WEATHER_MODES.length];
          updateSettings({ weather: next.id });
          showToast(`Weather: ${next.label}`);
          break;
        }
        case 'KeyG':
          e.preventDefault();
          setPhase('gallery');
          break;
        case 'KeyN':
          e.preventDefault();
          handleOpenLessons('playing');
          break;
        case 'KeyH':
          e.preventDefault();
          setDockCollapsed((prev) => !prev);
          break;
        case 'KeyM':
          e.preventDefault();
          handleToggleMute();
          break;
        case 'Space':
          e.preventDefault();
          handleCapture();
          break;
        case 'Escape':
          if (stateRef.current.viewfinderOpen) {
            setViewfinderOpen(false);
          }
          break;
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (stateRef.current.phase !== 'playing') return;
      const cur = stateRef.current.settings;
      const dir = e.deltaY > 0 ? 1 : -1;
      if (cur.focusMode === 'manual') {
        const nextDist = Math.max(0.8, Math.min(12.0, cur.manualFocusDist + dir * 0.15));
        setSettings((prev) => ({ ...prev, manualFocusDist: Number(nextDist.toFixed(2)) }));
      } else {
        const idx = APERTURE_STOPS.indexOf(cur.aperture as (typeof APERTURE_STOPS)[number]);
        const nextIdx = Math.max(0, Math.min(APERTURE_STOPS.length - 1, (idx === -1 ? 1 : idx) + dir));
        if (APERTURE_STOPS[nextIdx] !== cur.aperture) {
          soundEngine.playDialClick();
          setSettings((prev) => ({ ...prev, aperture: APERTURE_STOPS[nextIdx] }));
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('wheel', onWheel, { passive: true });
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('wheel', onWheel);
    };
  }, [
    handleCapture,
    handleCloseLessons,
    handleCyclePose,
    handleOpenLessons,
    handleStart,
    handleToggleMute,
    handleToggleViewfinder,
    showToast,
    updateSettings,
  ]);

  // Canvas pointer click handlers: Right-Click toggles Viewfinder, Left-Click captures in EVF or locks look
  const handleCanvasMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (phase !== 'playing') return;
    if (e.button === 2) {
      e.preventDefault();
      handleToggleViewfinder();
      return;
    }
    if (e.button === 0) {
      if (viewfinderOpen) {
        if (!telemetry.isPointerLocked) {
          engineRef.current?.lockPointer();
        }
        handleCapture();
      } else {
        engineRef.current?.lockPointer();
      }
    }
  };

  return (
    <div
      className="relative w-screen h-screen overflow-hidden bg-zinc-950"
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* Dedicated WebGL Mount Container */}
      <div
        ref={mountRef}
        onMouseDown={handleCanvasMouseDown}
        className="fixed inset-0 w-full h-full"
      />

      {/* Title Screen */}
      {phase === 'title' && (
        <TitleScreen
          activeBiome={biome}
          onSelectBiome={handleSelectBiome}
          onStart={handleStart}
          onOpenLessons={() => handleOpenLessons('title')}
        />
      )}

      {/* Playing HUD */}
      {phase === 'playing' && (
        <>
          {/* Minimal Normal Photographer View Status Badge */}
          {!viewfinderOpen && (
            <div
              className="fixed top-4 left-4 z-10 pointer-events-none px-3 py-1.5 rounded-md border border-white/10 text-[11px] font-mono text-zinc-200 flex items-center gap-2.5"
              style={{ backgroundColor: 'rgba(12, 14, 19, 0.86)' }}
            >
              <span className="px-1.5 py-0.5 rounded bg-zinc-800 text-amber-400 font-semibold text-[10px]">
                NORMAL VIEW
              </span>
              <span className="text-white font-medium">{BIOMES[biome].name}</span>
              <span className="text-zinc-500">·</span>
              <span>{BIOMES[biome].modelName}</span>
              <span className="text-zinc-500">·</span>
              <span className="text-zinc-400">
                {telemetry.isPointerLocked
                  ? 'Right-Click / C to Raise Eye-to-Viewfinder · Esc Unlock'
                  : 'Drag/Click to Look · Right-Click / C Eye-to-Viewfinder'}
              </span>
            </div>
          )}

          <ViewfinderHUD
            visible={viewfinderOpen}
            biome={biome}
            settings={settings}
            telemetry={telemetry}
            shotCount={photos.length}
            shutterBlackout={shutterBlackout}
          />

          <ControlDock
            collapsed={dockCollapsed}
            onToggleCollapse={() => setDockCollapsed((c) => !c)}
            biome={biome}
            onSelectBiome={handleSelectBiome}
            pose={pose}
            onCyclePose={handleCyclePose}
            onSelectPose={handleSelectPose}
            settings={settings}
            onUpdateSettings={updateSettings}
            viewfinderOpen={viewfinderOpen}
            onToggleViewfinder={handleToggleViewfinder}
            onCapture={handleCapture}
            shotCount={photos.length}
            onOpenGallery={() => setPhase('gallery')}
            onOpenLessons={() => handleOpenLessons('playing')}
            muted={muted}
            onToggleMute={handleToggleMute}
          />
        </>
      )}

      {/* Feedback Toast */}
      {toast && phase === 'playing' && (
        <div
          className="fixed top-16 left-1/2 -translate-x-1/2 z-30 pointer-events-none px-4 py-2 rounded-lg border border-amber-400/35 text-center shadow-lg"
          style={{ backgroundColor: 'rgba(12, 14, 19, 0.92)' }}
        >
          <div className="text-xs font-mono font-semibold text-amber-300">{toast.title}</div>
          {toast.sub && <div className="text-[11px] text-zinc-300 mt-0.5">{toast.sub}</div>}
        </div>
      )}

      {/* Portfolio & Critique Gallery Modal */}
      {phase === 'gallery' && (
        <PortfolioGallery
          photos={photos}
          onClose={() => setPhase('playing')}
          onDelete={(id) => setPhotos((prev) => prev.filter((p) => p.id !== id))}
        />
      )}

      {/* Photography Classroom Lessons */}
      {phase === 'lessons' && (
        <PhotographyLessons
          onClose={handleCloseLessons}
          onLaunchPreset={handleLaunchLessonPreset}
          returnLabel={
            lessonsReturnPhase === 'title' ? 'Back to Home (Esc)' : 'Resume Shoot (Esc / N)'
          }
        />
      )}
    </div>
  );
}
