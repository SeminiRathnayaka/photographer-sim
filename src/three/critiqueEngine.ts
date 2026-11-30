import {
  BiomeId,
  CameraSettings,
  EyeProjection,
  PhotoCritique,
} from '../types/photography';

export function evaluatePortrait(
  settings: CameraSettings,
  biome: BiomeId,
  eye: EyeProjection,
  focusDistanceUsed: number,
  evMeter: number
): PhotoCritique {
  const notes: string[] = [];

  // 1. Focus Accuracy (0 - 35 points)
  let focusScore = 0;
  if (!eye.inFrame) {
    focusScore = 4;
    notes.push('Subject eyes are outside the frame — keep the model inside the viewfinder.');
  } else {
    // Optical DOF tolerance scales with f-stop and inversely with focal length^2
    const focalScale = (50 / settings.lens) * (50 / settings.lens);
    const dofTolerance = 0.08 * (settings.aperture / 1.4) * focalScale;
    const err = Math.abs(focusDistanceUsed - eye.distance);
    const ratio = err / Math.max(0.06, dofTolerance);

    if (ratio <= 0.65) {
      focusScore = 35;
      notes.push(
        settings.aperture <= 2.8
          ? `Tack-sharp focus locked onto the eyes at f/${settings.aperture}.`
          : `Crisp focus on the subject's eyes.`
      );
    } else if (ratio <= 1.5) {
      focusScore = Math.round(35 - (ratio - 0.65) * 14);
      notes.push('Slight focus miss on the eyes — engage Eye-AF (F) or fine-tune manual focus.');
    } else {
      focusScore = Math.max(6, Math.round(22 - ratio * 5));
      notes.push('Eyes are noticeably soft due to focus distance mismatch.');
    }
  }

  // 2. Composition & Rule of Thirds (0 - 35 points)
  let compositionScore = 0;
  if (!eye.inFrame) {
    compositionScore = 5;
  } else {
    // Ideal portrait eye placement: upper third line (ndcY ~ 0.20 to 0.45), horizontal third (|ndcX| ~ 0.33 or centered 0.0)
    const idealY = 0.32;
    const yDist = Math.abs(eye.ndcY - idealY);
    const xCentered = Math.abs(eye.ndcX);
    const xThirdDist = Math.abs(Math.abs(eye.ndcX) - 0.333);
    const xBest = Math.min(xCentered * 0.9, xThirdDist);

    let comp = 35 - yDist * 26 - xBest * 18;

    // Penalize awkward crown-of-head cropping at top edge
    if (eye.headTopNdcY > 0.97) {
      comp -= 9;
      notes.push('Watch your headroom — crown of the head is clipped by the top frame.');
    } else if (eye.headTopNdcY < 0.25 && settings.lens !== 35) {
      comp -= 5;
      notes.push('Excessive headroom above the subject; tilt down or step closer.');
    } else if (yDist < 0.14 && xBest < 0.16) {
      notes.push('Strong Rule-of-Thirds eye placement with balanced headroom.');
    }

    // Framing scale check based on focal length
    const subjectSpan = eye.headTopNdcY - eye.hipNdcY;
    if (settings.lens === 135 && subjectSpan < 0.35) {
      comp -= 3;
      notes.push('At 135mm telephoto, move closer or frame tightly around the head and eyes.');
    } else if (settings.lens === 85 && subjectSpan < 0.35) {
      comp -= 4;
      notes.push('At 85mm, step closer for an intimate head-and-shoulders frame.');
    } else if (settings.lens === 35 && subjectSpan > 1.35) {
      comp -= 4;
      notes.push('35mm is very close — step back to include the surrounding environment.');
    }

    compositionScore = Math.max(6, Math.min(35, Math.round(comp)));
  }

  // 3. Exposure & Bokeh Separation (0 - 30 points)
  const absEv = Math.abs(evMeter);
  let exposurePts = 0;
  if (absEv <= 0.45) {
    exposurePts = 18;
  } else if (absEv <= 1.1) {
    exposurePts = Math.round(18 - (absEv - 0.45) * 9);
  } else {
    exposurePts = Math.max(2, Math.round(12 - (absEv - 1.1) * 6));
  }

  if (evMeter > 0.85) {
    notes.push('Highlights are running hot — raise shutter speed, lower EV comp, or drop ISO.');
  } else if (evMeter < -0.85) {
    notes.push('Underexposed frame — open aperture, slow shutter, or raise ISO.');
  } else {
    notes.push('Well-balanced tonal exposure with natural highlight rolloff.');
  }

  // Bokeh / Lens Pairing (0 - 12 points)
  let bokehPts = 8;
  if (settings.lens === 135 || settings.lens === 85 || settings.lens === 50) {
    if (settings.aperture <= 2.8) {
      bokehPts = 12;
      notes.push(`Creamy subject separation at ${settings.lens}mm f/${settings.aperture}.`);
    } else if (settings.aperture <= 5.6) {
      bokehPts = 9;
    } else {
      bokehPts = 6;
      notes.push('Stopping down past f/5.6 flattens background bokeh separation.');
    }
  } else {
    // 35mm environmental portrait: f/2.0 - f/5.6 ideal
    bokehPts = settings.aperture >= 2.0 && settings.aperture <= 5.6 ? 12 : 9;
  }

  // Reflector, speedlight, or studio softbox catchlight bonus in backlit/night/dusk scenes
  if (
    (biome === 'openworld' ||
      biome === 'city' ||
      biome === 'alley' ||
      biome === 'paris' ||
      biome === 'beach' ||
      biome === 'savanna') &&
    (settings.reflector !== 'off' ||
      settings.speedlight !== 'off' ||
      settings.softboxes !== 'off')
  ) {
    bokehPts = Math.min(12, bokehPts + 1);
  }

  const exposureBokehScore = Math.min(30, exposurePts + bokehPts);
  const total = Math.max(10, Math.min(100, focusScore + compositionScore + exposureBokehScore));

  const grade: PhotoCritique['grade'] =
    total >= 90 ? 'S' : total >= 80 ? 'A' : total >= 68 ? 'B' : total >= 52 ? 'C' : 'D';

  const isWild = biome === 'savanna' || biome === 'alpine';
  const headline =
    grade === 'S'
      ? isWild
        ? 'National Geographic Cover'
        : 'Editorial Cover Shot'
      : grade === 'A'
      ? isWild
        ? 'Publication-Grade Wildlife'
        : 'Client-Ready Portrait'
      : grade === 'B'
      ? isWild
        ? 'Sharp Field Frame'
        : 'Solid Fashion Frame'
      : grade === 'C'
      ? 'Needs Technical Polish'
      : 'Outtake / Reshoot';

  return {
    total,
    grade,
    focusScore,
    compositionScore,
    exposureBokehScore,
    headline,
    notes: notes.slice(0, 4),
  };
}
