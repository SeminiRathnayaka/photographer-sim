import React from 'react';
import { BookOpen } from 'lucide-react';
import { BIOMES, BiomeId } from '../types/photography';

interface TitleScreenProps {
  activeBiome: BiomeId;
  onSelectBiome: (biome: BiomeId) => void;
  onStart: () => void;
  onOpenLessons: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  activeBiome,
  onSelectBiome,
  onStart,
  onOpenLessons,
}) => {
  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-6 md:p-12 pointer-events-none">
      {/* Subtle left-side scrim for legibility without covering the right/center 3D subject */}
      <div
        className="fixed inset-y-0 left-0 w-full md:w-[540px] pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(8,10,14,0.88) 0%, rgba(8,10,14,0.58) 65%, rgba(8,10,14,0) 100%)',
        }}
      />

      {/* Top micro header */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
        <div className="text-[11px] font-mono tracking-[0.26em] text-amber-400/90 uppercase">
          35mm Full-Frame Optical Simulation
        </div>
        <div className="text-[11px] font-mono tracking-[0.14em] text-zinc-300">
          Developer: RyungHo · 0726141910
        </div>
      </div>

      {/* Main Title Lockup */}
      <div className="relative z-10 max-w-md space-y-6 pointer-events-auto">
        <div className="space-y-3">
          {/* Bespoke inline SVG title lockup with aperture blades */}
          <svg
            viewBox="0 0 380 86"
            className="w-[300px] sm:w-[360px] h-auto"
            aria-label="Lumière POV"
          >
            {/* Aperture emblem */}
            <g transform="translate(38, 43)">
              <circle
                cx="0"
                cy="0"
                r="30"
                fill="none"
                stroke="#f59e0b"
                strokeWidth="1.75"
                strokeOpacity="0.9"
              />
              <circle
                cx="0"
                cy="0"
                r="23"
                fill="none"
                stroke="#ffffff"
                strokeWidth="0.75"
                strokeOpacity="0.35"
                strokeDasharray="3 4"
              />
              {[0, 60, 120, 180, 240, 300].map((deg) => (
                <line
                  key={deg}
                  x1="6"
                  y1="-19"
                  x2="17"
                  y2="-5"
                  stroke="#f59e0b"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                  transform={`rotate(${deg})`}
                  opacity="0.85"
                />
              ))}
              <circle cx="0" cy="0" r="5.5" fill="none" stroke="#ffffff" strokeWidth="1.2" />
            </g>

            {/* Wordmark */}
            <text
              x="86"
              y="48"
              fill="#f8fafc"
              fontSize="36"
              fontWeight="600"
              letterSpacing="7"
              fontFamily="Inter, ui-sans-serif, system-ui, sans-serif"
            >
              LUMIÈRE
            </text>
            <text
              x="88"
              y="69"
              fill="#94a3b8"
              fontSize="11"
              fontWeight="500"
              letterSpacing="4.5"
              fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
            >
              PORTRAIT &amp; FASHION POV
            </text>
          </svg>

          <p className="text-sm leading-relaxed text-zinc-300 max-w-md">
            Step behind the viewfinder across nine iconic real-world destinations. Direct your
            subject through 108 natural poses, dial in prime lenses, optical bokeh, and Eye-AF.
          </p>
        </div>

        {/* Location Preview Selector */}
        <div className="space-y-2 max-w-xl">
          <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-zinc-400">
            Select Starting Destination (9 Real Places)
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
            {(Object.keys(BIOMES) as BiomeId[]).map((bId) => {
              const b = BIOMES[bId];
              const active = bId === activeBiome;
              return (
                <button
                  key={bId}
                  onClick={() => onSelectBiome(bId)}
                  className={`px-2.5 py-1.5 rounded-md border text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-amber-500/15 border-amber-400 text-white'
                      : 'bg-zinc-900/80 border-zinc-700/70 text-zinc-300 hover:border-zinc-500'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-[11px] font-medium truncate">{b.name}</span>
                    <span
                      className={`text-[8px] font-mono uppercase px-1 rounded shrink-0 ${
                        b.category === 'Wild'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-amber-500/20 text-amber-300'
                      }`}
                    >
                      {b.category}
                    </span>
                  </div>
                  <div className="text-[9px] font-mono text-zinc-400 truncate">{b.timeOfDay}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Start CTA + Classroom Lessons */}
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            onClick={onStart}
            className="px-6 py-3 rounded-md bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-sm tracking-wide transition-colors cursor-pointer"
          >
            Enter Shoot · Space / Enter
          </button>
          <button
            onClick={onOpenLessons}
            className="px-4 py-3 rounded-md bg-zinc-900/90 hover:bg-zinc-800 border border-white/15 text-zinc-100 font-medium text-sm flex items-center gap-2 transition-colors cursor-pointer"
          >
            <BookOpen className="w-4 h-4 text-amber-400" />
            <span>Lessons</span>
          </button>
        </div>
      </div>

      {/* Single flat control-hint line */}
      <div className="relative z-10 text-[11px] font-mono text-zinc-400 tracking-wide">
        WASD Move · Right-Click/C EVF · 1–4 Lens · P Pose · F Focus · U Hood · X Flash · K Softbox · V Weather · G Gallery · N Lessons
      </div>
    </div>
  );
};
