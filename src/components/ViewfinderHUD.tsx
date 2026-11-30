import React, { useEffect, useRef } from 'react';
import { LiveTelemetry } from '../three/PhotoSimEngine';
import {
  BIOMES,
  BiomeId,
  CameraSettings,
  LENS_CONFIGS,
  PICTURE_PROFILES,
  computeDofRange,
} from '../types/photography';

interface ViewfinderHUDProps {
  visible: boolean;
  biome: BiomeId;
  settings: CameraSettings;
  telemetry: LiveTelemetry;
  shotCount: number;
  shutterBlackout: boolean;
}

export const ViewfinderHUD: React.FC<ViewfinderHUDProps> = ({
  visible,
  biome,
  settings,
  telemetry,
  shotCount,
  shutterBlackout,
}) => {
  const histCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const evfOpacity = Math.max(0, Math.min(1, (telemetry.raiseProgress - 0.5) / 0.45));
  const isShowingEvf = visible && evfOpacity > 0.02;

  useEffect(() => {
    if (!isShowingEvf || !histCanvasRef.current) return;
    const canvas = histCanvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const bins = telemetry.histogram;
    const barW = w / bins.length;
    ctx.fillStyle = 'rgba(248, 250, 252, 0.88)';
    for (let i = 0; i < bins.length; i++) {
      const barH = Math.max(2, bins[i] * (h - 4));
      ctx.fillRect(i * barW + 0.5, h - barH, Math.max(1, barW - 1), barH);
    }
  }, [telemetry.histogram, isShowingEvf]);

  if (!isShowingEvf) return null;

  const evMeter = telemetry.meteredEv;
  const displayEv = Math.abs(evMeter) < 0.05 ? 0 : evMeter;
  const clampedEv = Math.max(-3, Math.min(3, displayEv));
  const evPercent = ((clampedEv + 3) / 6) * 100;
  const eye = telemetry.eye;
  const eyeLeft = `${Math.max(4, Math.min(96, eye.screenX * 100))}%`;
  const eyeTop = `${Math.max(4, Math.min(96, eye.screenY * 100))}%`;
  const sdRemaining = Math.max(0, 999 - shotCount);
  const dof = computeDofRange(settings.lens, settings.aperture, telemetry.activeFocusDist);
  const profileShort =
    PICTURE_PROFILES.find((p) => p.id === settings.profile)?.short ?? 'STD';
  const subjectLabel = BIOMES[biome].subjectKind === 'wildlife' ? 'ANIMAL EYE-AF' : 'AF-C EYE';

  return (
    <div
      className="fixed inset-0 z-10 pointer-events-none select-none"
      style={{ opacity: evfOpacity }}
    >
      {/* Shutter blackout flash on capture */}
      {shutterBlackout && <div className="fixed inset-0 bg-black z-30" />}

      {/* Optical Eyepiece Surround Vignette */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          boxShadow: 'inset 0 0 90px 28px rgba(0, 0, 0, 0.78)',
        }}
      />

      {/* Optical EVF Frame */}
      <div className="fixed inset-4 md:inset-8 border border-white/20">
        <div className="absolute -top-px -left-px w-5 h-5 border-t-2 border-l-2 border-white/85" />
        <div className="absolute -top-px -right-px w-5 h-5 border-t-2 border-r-2 border-white/85" />
        <div className="absolute -bottom-px -left-px w-5 h-5 border-b-2 border-l-2 border-white/85" />
        <div className="absolute -bottom-px -right-px w-5 h-5 border-b-2 border-r-2 border-white/85" />

        {/* Rule-of-Thirds grid lines */}
        <div className="absolute inset-y-0 left-1/3 w-px bg-white/12" />
        <div className="absolute inset-y-0 left-2/3 w-px bg-white/12" />
        <div className="absolute inset-x-0 top-1/3 h-px bg-white/12" />
        <div className="absolute inset-x-0 top-2/3 h-px bg-white/12" />

        {/* Center micro crosshair */}
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-3 h-px bg-white/35" />
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-3 w-px bg-white/35" />
      </div>

      {/* Dynamic Eye-Detection AF Tracking Reticle */}
      {eye.inFrame && (
        <div
          className="fixed -translate-x-1/2 -translate-y-1/2 transition-all duration-75"
          style={{ left: eyeLeft, top: eyeTop }}
        >
          <div
            className={`w-11 h-11 border-2 relative ${
              eye.locked
                ? 'border-emerald-400'
                : settings.focusMode === 'manual'
                ? 'border-amber-400/80'
                : 'border-white/70'
            }`}
          >
            <div
              className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-2 h-2 border ${
                eye.locked ? 'border-emerald-400' : 'border-amber-300'
              }`}
            />
            <div
              className={`absolute -top-5 left-0 px-1 py-0.5 text-[9px] font-mono tracking-wider whitespace-nowrap ${
                eye.locked
                  ? 'bg-emerald-500/90 text-zinc-950 font-semibold'
                  : 'bg-zinc-950/85 text-amber-300'
              }`}
            >
              {settings.focusMode === 'eye-af'
                ? eye.locked
                  ? `${subjectLabel} · ${eye.distance.toFixed(2)}m`
                  : 'SEEKING EYE'
                : `MF ${telemetry.activeFocusDist.toFixed(2)}m / EYE ${eye.distance.toFixed(2)}m`}
            </div>
          </div>
        </div>
      )}

      {/* Top EVF Telemetry Bar */}
      <div className="fixed top-7 left-7 right-7 md:top-11 md:left-11 md:right-11 flex items-center justify-between text-[11px] font-mono text-zinc-100 tabular-nums">
        <div className="flex items-center gap-2.5 bg-zinc-950/80 px-2.5 py-1 rounded border border-white/10">
          <span
            className={
              settings.focusMode === 'eye-af'
                ? 'text-emerald-400 font-semibold'
                : 'text-amber-400 font-semibold'
            }
          >
            {settings.focusMode === 'eye-af' ? subjectLabel : 'MF'}
          </span>
          <span className="text-zinc-500">|</span>
          <span>{LENS_CONFIGS[settings.lens].label}</span>
          <span className="text-zinc-500">|</span>
          <span className="text-sky-300">{profileShort}</span>
          <span className="text-zinc-500">|</span>
          <span className="text-zinc-300">{settings.driveMode === 'burst' ? 'HI 3x' : 'SINGLE'}</span>
          {settings.lensHood && (
            <>
              <span className="text-zinc-500">|</span>
              <span className="text-sky-300">HOOD -40%</span>
            </>
          )}
          {settings.speedlight !== 'off' && (
            <>
              <span className="text-zinc-500">|</span>
              <span className="text-amber-300">FLASH:{settings.speedlight.toUpperCase()}</span>
            </>
          )}
          {settings.softboxes !== 'off' && (
            <>
              <span className="text-zinc-500">|</span>
              <span className="text-emerald-300">BOX:{settings.softboxes.toUpperCase()}</span>
            </>
          )}
          {settings.weather !== 'clear' && (
            <>
              <span className="text-zinc-500">|</span>
              <span className="text-cyan-300">{settings.weather.toUpperCase()}</span>
            </>
          )}
          {settings.livePosing && (
            <>
              <span className="text-zinc-500">|</span>
              <span className="text-emerald-300">LIVE POSE</span>
            </>
          )}
        </div>

        <div className="flex items-center gap-3 bg-zinc-950/80 px-2.5 py-1 rounded border border-white/10">
          <span className="text-zinc-300 hidden sm:inline">{BIOMES[biome].name.toUpperCase()}</span>
          <span className="text-zinc-500 hidden sm:inline">|</span>
          <span>SD [{sdRemaining}]</span>
          <span className="text-zinc-500">|</span>
          <div className="flex items-center gap-1.5">
            <span>94%</span>
            <div className="w-5 h-2.5 border border-zinc-300 p-0.5 flex items-center">
              <div className="w-full h-full bg-emerald-400" />
            </div>
          </div>
        </div>
      </div>

      {/* Bottom-Left Exposure Readout, DOF Zone & Meter */}
      <div className="fixed bottom-28 left-7 md:left-11 flex flex-col gap-1.5 bg-zinc-950/82 px-3 py-2 rounded border border-white/10 font-mono tabular-nums">
        <div className="flex items-center gap-3 text-xs text-white">
          <span className="text-amber-400 font-semibold">1/{settings.shutter}</span>
          {telemetry.motionBlurLevel > 0.08 && (
            <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/45 text-amber-300 text-[9px] font-semibold tracking-wider">
              SHUTTER DRAG
            </span>
          )}
          <span>f/{settings.aperture.toFixed(1)}</span>
          <span>ISO {settings.iso}</span>
          <span
            className={`text-[11px] ${
              Math.abs(displayEv) <= 0.5
                ? 'text-emerald-400'
                : Math.abs(displayEv) <= 1.2
                ? 'text-amber-300'
                : 'text-rose-400'
            }`}
          >
            {displayEv > 0 ? `+${displayEv.toFixed(1)}` : displayEv.toFixed(1)} EV
          </span>
        </div>
        {/* Physical Depth of Field sharp zone */}
        <div className="text-[10px] text-zinc-300">
          DOF SHARP: {dof.near.toFixed(2)}m – {dof.far === Infinity ? '∞' : `${dof.far.toFixed(2)}m`}{' '}
          <span className="text-amber-300">({dof.spanLabel})</span>
        </div>
        {/* Exposure scale -3 .. 0 .. +3 */}
        <div className="relative w-52 h-3 flex items-center">
          <div className="w-full h-px bg-zinc-500" />
          {[-3, -2, -1, 0, 1, 2, 3].map((t) => (
            <div
              key={t}
              className={`absolute top-0.5 ${t === 0 ? 'h-2 w-0.5 bg-white' : 'h-1 w-px bg-zinc-400'}`}
              style={{ left: `${((t + 3) / 6) * 100}%` }}
            />
          ))}
          <div
            className="absolute -bottom-0.5 -translate-x-1/2 w-0 h-0 border-l-[4px] border-r-[4px] border-b-[5px] border-l-transparent border-r-transparent border-b-amber-400"
            style={{ left: `${evPercent}%` }}
          />
        </div>
      </div>

      {/* Bottom-Right Live Luminance Histogram */}
      <div className="fixed bottom-28 right-7 md:right-11 bg-zinc-950/82 p-2 rounded border border-white/10 flex flex-col gap-1">
        <div className="flex justify-between text-[9px] font-mono text-zinc-400 gap-3">
          <span>HISTOGRAM</span>
          <span>
            {settings.reflector === 'off' ? 'NO FILL' : `FILL:${settings.reflector.toUpperCase()}`}
          </span>
        </div>
        <canvas ref={histCanvasRef} width={116} height={42} className="block bg-zinc-900/90" />
      </div>
    </div>
  );
};
