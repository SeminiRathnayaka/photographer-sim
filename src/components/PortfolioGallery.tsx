import React, { useEffect, useState } from 'react';
import { Award, Download, Trash2, X } from 'lucide-react';
import { CapturedPhoto } from '../types/photography';

interface PortfolioGalleryProps {
  photos: CapturedPhoto[];
  initialSelectedId?: string | null;
  onClose: () => void;
  onDelete: (id: string) => void;
}

export const PortfolioGallery: React.FC<PortfolioGalleryProps> = ({
  photos,
  initialSelectedId,
  onClose,
  onDelete,
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(
    initialSelectedId ?? photos[0]?.id ?? null
  );

  useEffect(() => {
    if (photos.length === 0) {
      setSelectedId(null);
    } else if (!photos.some((p) => p.id === selectedId)) {
      setSelectedId(photos[0].id);
    }
  }, [photos, selectedId]);

  const activePhoto = photos.find((p) => p.id === selectedId) ?? photos[0] ?? null;

  const gradeStyle = (grade: string) => {
    if (grade === 'S') return 'bg-amber-500 text-zinc-950';
    if (grade === 'A') return 'bg-emerald-500 text-zinc-950';
    if (grade === 'B') return 'bg-sky-500 text-zinc-950';
    if (grade === 'C') return 'bg-zinc-400 text-zinc-950';
    return 'bg-rose-500 text-white';
  };

  const handleDownload = (photo: CapturedPhoto) => {
    const link = document.createElement('a');
    link.href = photo.dataUrl;
    link.download = `lumiere-${photo.biome}-${photo.settings.lens}mm-f${photo.settings.aperture}.jpg`;
    link.click();
  };

  return (
    <div
      className="fixed inset-0 z-40 flex flex-col p-4 md:p-8"
      style={{ backgroundColor: 'rgba(8, 10, 14, 0.96)' }}
    >
      {/* Header */}
      <div className="flex items-center justify-between pb-4 border-b border-white/10">
        <div className="flex items-center gap-3">
          <Award className="w-5 h-5 text-amber-400" />
          <div>
            <h2 className="text-base font-semibold tracking-wide text-white">
              Client Portfolio &amp; Contact Sheet
            </h2>
            <p className="text-xs font-mono text-zinc-400">
              {photos.length} {photos.length === 1 ? 'Frame' : 'Frames'} Captured · Automated Portrait Critique
            </p>
          </div>
        </div>
        <button
          onClick={onClose}
          className="px-3.5 py-1.5 rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-100 text-xs font-mono flex items-center gap-1.5 cursor-pointer"
        >
          <X className="w-4 h-4" />
          <span>Resume Shoot (Esc / G)</span>
        </button>
      </div>

      {!activePhoto ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center space-y-3">
          <div className="text-sm font-mono text-zinc-400">
            No frames in your portfolio yet.
          </div>
          <div className="text-xs text-zinc-500 max-w-md">
            Toggle the Viewfinder (Right-Click or C), compose your portrait using the Rule of Thirds,
            lock Eye-AF, and click to capture your first shot.
          </div>
          <button
            onClick={onClose}
            className="mt-2 px-5 py-2.5 rounded-md bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-xs cursor-pointer"
          >
            Back to Viewfinder
          </button>
        </div>
      ) : (
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-5 pt-5">
          {/* Left: High-res frame preview + EXIF strip */}
          <div className="lg:col-span-8 flex flex-col min-h-0 gap-3">
            <div className="flex-1 min-h-0 bg-black rounded-lg border border-white/10 overflow-hidden flex items-center justify-center relative">
              <img
                src={activePhoto.dataUrl}
                alt={`Portrait at ${activePhoto.biomeName}`}
                className="max-w-full max-h-full object-contain"
              />
              <div className="absolute top-3 left-3 px-2.5 py-1 rounded bg-zinc-950/85 border border-white/10 text-[11px] font-mono text-zinc-200">
                {activePhoto.biomeName} · {activePhoto.poseLabel}
              </div>
            </div>

            {/* EXIF Data Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-lg bg-zinc-900/90 border border-white/10 text-xs font-mono tabular-nums">
              <div className="flex flex-wrap items-center gap-4 text-zinc-200">
                <span>
                  <span className="text-zinc-500">LENS </span>
                  {activePhoto.settings.lens}mm
                </span>
                <span>
                  <span className="text-zinc-500">APERTURE </span>
                  f/{activePhoto.settings.aperture.toFixed(1)}
                </span>
                <span>
                  <span className="text-zinc-500">SHUTTER </span>
                  1/{activePhoto.settings.shutter}s
                </span>
                <span>
                  <span className="text-zinc-500">ISO </span>
                  {activePhoto.settings.iso}
                </span>
                <span>
                  <span className="text-zinc-500">FOCUS </span>
                  {activePhoto.settings.focusMode === 'eye-af' ? 'EYE-AF' : 'MF'} ({activePhoto.focusDistanceUsed.toFixed(2)}m)
                </span>
                <span>
                  <span className="text-zinc-500">FILL </span>
                  {activePhoto.settings.reflector.toUpperCase()}
                </span>
                <span>
                  <span className="text-zinc-500">FLASH </span>
                  {activePhoto.settings.speedlight.toUpperCase()}
                </span>
                <span>
                  <span className="text-zinc-500">BOX </span>
                  {activePhoto.settings.softboxes.toUpperCase()}
                </span>
                {activePhoto.settings.lensHood && (
                  <span className="text-sky-300">HOOD (-40% FLARE)</span>
                )}
                <span>
                  <span className="text-zinc-500">WX </span>
                  {activePhoto.settings.weather.toUpperCase()}
                </span>
                <span>
                  <span className="text-zinc-500">PROFILE </span>
                  {activePhoto.settings.profile.toUpperCase()}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleDownload(activePhoto)}
                  className="px-2.5 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-amber-400" />
                  <span>Save JPG</span>
                </button>
                <button
                  onClick={() => onDelete(activePhoto.id)}
                  className="p-1.5 rounded bg-zinc-800 hover:bg-rose-950 text-zinc-400 hover:text-rose-300 cursor-pointer"
                  title="Delete Frame"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Right: Critique Scorecard + Contact Sheet Thumbnails */}
          <div className="lg:col-span-4 flex flex-col min-h-0 gap-4">
            {/* Critique Card */}
            <div className="p-4 rounded-lg bg-zinc-900/95 border border-white/10 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-[10px] font-mono uppercase tracking-widest text-zinc-400">
                    Critique Score
                  </div>
                  <div className="text-lg font-semibold text-white">
                    {activePhoto.critique.headline}
                  </div>
                </div>
                <div className="flex items-center gap-2.5">
                  <div className="text-right tabular-nums">
                    <div className="text-2xl font-bold text-white leading-none">
                      {activePhoto.critique.total}
                    </div>
                    <div className="text-[10px] font-mono text-zinc-400">/ 100</div>
                  </div>
                  <div
                    className={`w-10 h-10 rounded-md flex items-center justify-center font-bold text-lg ${gradeStyle(
                      activePhoto.critique.grade
                    )}`}
                  >
                    {activePhoto.critique.grade}
                  </div>
                </div>
              </div>

              {/* Sub-scores */}
              <div className="space-y-2.5 text-xs font-mono tabular-nums">
                {[
                  { label: 'Focus Accuracy', val: activePhoto.critique.focusScore, max: 35, color: 'bg-emerald-400' },
                  { label: 'Composition / Thirds', val: activePhoto.critique.compositionScore, max: 35, color: 'bg-amber-400' },
                  { label: 'Exposure & Bokeh', val: activePhoto.critique.exposureBokehScore, max: 30, color: 'bg-sky-400' },
                ].map((m) => (
                  <div key={m.label} className="space-y-1">
                    <div className="flex justify-between text-zinc-300">
                      <span>{m.label}</span>
                      <span>
                        {m.val} / {m.max}
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-zinc-800 rounded overflow-hidden">
                      <div
                        className={`h-full ${m.color}`}
                        style={{ width: `${(m.val / m.max) * 100}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              {/* Notes */}
              <div className="pt-2 border-t border-white/10 space-y-1.5">
                {activePhoto.critique.notes.map((note, idx) => (
                  <p key={idx} className="text-xs text-zinc-300 leading-relaxed">
                    • {note}
                  </p>
                ))}
              </div>
            </div>

            {/* Contact Sheet Thumbnails */}
            <div className="flex-1 min-h-0 flex flex-col gap-2">
              <div className="text-[10px] font-mono uppercase tracking-widest text-zinc-400">
                Contact Sheet ({photos.length})
              </div>
              <div className="flex-1 overflow-y-auto grid grid-cols-3 gap-2 content-start pr-1">
                {photos.map((p) => {
                  const selected = p.id === activePhoto.id;
                  return (
                    <button
                      key={p.id}
                      onClick={() => setSelectedId(p.id)}
                      className={`relative aspect-[3/2] rounded overflow-hidden border-2 cursor-pointer transition-colors ${
                        selected ? 'border-amber-400' : 'border-zinc-800 hover:border-zinc-600'
                      }`}
                    >
                      <img src={p.dataUrl} alt="" className="w-full h-full object-cover" />
                      <div className="absolute bottom-1 right-1 px-1 py-0.5 rounded bg-black/80 text-[9px] font-mono text-white tabular-nums">
                        {p.critique.total}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
