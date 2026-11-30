import { BiomeId, CameraSettings } from '../types/photography';

export interface LessonPracticePreset {
  label: string;
  labelSi: string;
  biome: BiomeId;
  settings: Partial<CameraSettings>;
}

export interface LessonBullet {
  term: string;
  termSi: string;
  explanation: string;
  explanationSi: string;
  example?: string;
  exampleSi?: string;
}

export interface LessonSubsection {
  heading: string;
  headingSi: string;
  summary?: string;
  summarySi?: string;
  bullets: LessonBullet[];
  preset?: LessonPracticePreset;
}

export interface LessonDiscussionItem {
  question: string;
  questionSi: string;
  instructorNote: string;
  instructorNoteSi: string;
}

export interface LessonDrill {
  title: string;
  titleSi: string;
  goal: string;
  goalSi: string;
  steps: string[];
  stepsSi: string[];
  targetCheck: string;
  targetCheckSi: string;
  preset: LessonPracticePreset;
}

export interface LessonSection {
  id: string;
  order: number;
  navLabel: string;
  navLabelSi: string;
  title: string;
  titleSi: string;
  duration: string;
  durationSi: string;
  lead: string;
  leadSi: string;
  subsections?: LessonSubsection[];
  discussionQuestions?: LessonDiscussionItem[];
  practicalExercises?: LessonDrill[];
}

export const PHOTOGRAPHY_CURRICULUM: LessonSection[] = [
  {
    id: 'overview',
    order: 1,
    navLabel: '01. Overview & Objectives',
    navLabelSi: '01. පාඩමේ හැඳින්වීම (Overview)',
    title: '1. Lesson Overview & Learning Objectives',
    titleSi: '1. Lesson Overview & Learning Objectives (පාඩමේ අරමුණු)',
    duration: '10 min intro',
    durationSi: 'විනාඩි 10 හැඳින්වීම',
    lead: 'A structured, hands-on foundation in digital photography—moving from how a camera captures light to deliberate composition and finishing edits.',
    leadSi: 'Digital photography වල මූලික දැනුමේ සිට Camera එක light අල්ලගන්නා ආකාරය, නිවැරදි Composition සහ Post-Processing දක්වා පියවරෙන් පියවර ඉගෙන ගන්නා ප්‍රායෝගික පාඩම් මාලාවකි.',
    subsections: [
      {
        heading: 'By the End of This Class, Students Will Be Able To:',
        headingSi: 'මෙම පාඩම අවසානයේ සිසුන්ට කළ හැකි දේ (Learning Objectives):',
        bullets: [
          {
            term: 'Balance the Exposure Triangle',
            termSi: 'Exposure Triangle එක Balance කිරීම',
            explanation: 'Adjust aperture, shutter speed, and ISO together to achieve clean brightness without unwanted blur or digital grain.',
            explanationSi: 'Aperture, Shutter Speed සහ ISO එකට ගලපා අනවශ්‍ය Blur හෝ Grain (noise) නැතිව පිරිසිදු brightness එකක් ලබා ගැනීම.',
            example: 'Dropping from f/8 to f/2.8 lets in 3 stops more light, allowing a faster 1/500s shutter indoors.',
            exampleSi: 'f/8 සිට f/2.8 දක්වා aperture විවෘත කළ විට light 3 stops කින් වැඩි වන නිසා indoor එකක 1/500s වේගවත් shutter speed එකක් භාවිතා කළ හැක.',
          },
          {
            term: 'Choose Intentional Camera & Focus Modes',
            termSi: 'නිවැරදි Camera & Focus Modes තේරීම',
            explanation: 'Select Aperture Priority (A/Av), Shutter Priority (S/Tv), or Manual (M), pair the right autofocus mode, and shoot in RAW when flexibility matters.',
            explanationSi: 'Aperture Priority (A/Av), Shutter Priority (S/Tv) හෝ Manual (M) නිවැරදිව තෝරා, සුදුසු Autofocus mode එක සහ RAW file format එක භාවිතා කිරීම.',
            example: 'Use Av at f/2.0 with Continuous AF (AF-C) for walking portraits.',
            exampleSi: 'ඇවිදින model කෙනෙකුගේ portrait එකකට Av mode එකේ f/2.0 සමඟ Continuous AF (AF-C) භාවිතා කරන්න.',
          },
          {
            term: 'Predict Lens Perspective & Compression',
            termSi: 'Lens Perspective & Compression හඳුනා ගැනීම',
            explanation: 'Pick wide, standard, or telephoto focal lengths to shape how close the background feels and how facial features render.',
            explanationSi: 'Wide, Standard හෝ Telephoto focal lengths තෝරා background එක පෙනෙන දුර සහ මුහුණේ හැඩය (proportions) පාලනය කිරීම.',
            example: '35mm shows the full Paris street behind the subject; 85mm isolates the eyes with creamy background separation.',
            exampleSi: '35mm වලින් මුළු Paris වීදියම පෙනෙන අතර, 85mm වලින් background එක blur කර ඇස් පැහැදිලිව වෙන් කර පෙන්වයි.',
          },
          {
            term: 'Read & Shape Natural Light',
            termSi: 'Natural Light හඳුනාගෙන හැඩගැස්වීම',
            explanation: 'Identify hard vs. soft light and move either the subject or camera relative to the sun (front, side, or backlight).',
            explanationSi: 'Hard light සහ Soft light වෙනස හඳුනාගෙන ඉර එළියට අනුව (Front, Side, Backlight) subject එක හෝ camera එක ස්ථානගත කිරීම.',
            example: 'Turning a backlit beach model 45° and adding a warm gold reflector brings catchlights back into the eyes.',
            exampleSi: 'Backlight ඇති beach එකක model ව 45° ක් හරවා Warm Gold Reflector එකක් දැමීමෙන් ඇස්වලට ආලෝකය (catchlights) නැවත ලැබේ.',
          },
          {
            term: 'Apply Visual Storytelling & Post-Processing Discipline',
            termSi: 'Composition & Post-Processing විනය පවත්වා ගැනීම',
            explanation: 'Frame cleaner edges, guide the viewer’s eye with leading lines, and execute a fast, natural culling and tone workflow.',
            explanationSi: 'Frame එකේ දාර (edges) පිරිසිදුව තබාගෙන, Leading Lines හරහා බලන්නාගේ ඇස යොමු කර, ස්වභාවික edit workflow එකක් අනුගමනය කිරීම.',
            example: 'Check all four frame corners for distracting poles or cropped joints before pressing the shutter.',
            exampleSi: 'Shutter button එක ඔබන්න කලින් frame එකේ කොන් හතරේම කණු, අත්-පා කැපීම් තිබේදැයි පරීක්ෂා කරන්න.',
          },
        ],
      },
      {
        heading: 'Class Format & Materials',
        headingSi: 'පන්ති කාලසටහන සහ මූලික සංකල්ප',
        bullets: [
          {
            term: 'Pacing',
            termSi: 'පාඩම් කාලසටහන (Pacing)',
            explanation: 'Six core teaching modules (10–15 minutes each) followed by live discussion checks and guided drills in the 3D optical simulator.',
            explanationSi: 'ප්‍රධාන modules 6 ක් (එකක් විනාඩි 10–15) ඉගෙනීමෙන් පසු සාකච්ඡා ප්‍රශ්න සහ 3D optical simulator එකේ ප්‍රායෝගික අභ්‍යාස සිදු කෙරේ.',
          },
          {
            term: 'Key Concept — "Stop" of Light',
            termSi: 'මූලික සංකල්පය — "Stop" of Light (EV)',
            explanation: 'A stop is simply a doubling (×2, +1 EV) or halving (÷2, −1 EV) of the total light reaching the camera sensor.',
            explanationSi: 'Stop එකක් කියන්නේ Camera sensor එකට වැටෙන ආලෝක ප්‍රමාණය දෙගුණ කිරීම (×2, +1 EV) හෝ අඩකින් අඩු කිරීම (÷2, −1 EV) යි.',
            example: '1/125s → 1/250s cuts light in half (−1 stop). ISO 200 → ISO 400 doubles sensitivity (+1 stop).',
            exampleSi: '1/125s → 1/250s කළ විට light එක භාගයකින් අඩු වේ (−1 stop). ISO 200 → ISO 400 කළ විට සංවේදීතාව දෙගුණ වේ (+1 stop).',
          },
        ],
      },
    ],
  },
  {
    id: 'exposure-triangle',
    order: 2,
    navLabel: '02. Exposure Triangle',
    navLabelSi: '02. Exposure Triangle (ආලෝක ත්‍රිකෝණය)',
    title: '2. Module 1: The Exposure Triangle',
    titleSi: '2. Module 1: The Exposure Triangle (Aperture, Shutter & ISO)',
    duration: '15 min',
    durationSi: 'විනාඩි 15',
    lead: 'Exposure is the total amount of light recorded by your sensor. Three controls share the job—changing one affects brightness plus a creative side effect.',
    leadSi: 'Exposure කියන්නේ ඔබේ sensor එකට ලැබෙන මුළු ආලෝක ප්‍රමාණයයි. මෙය පාලනය කරන ප්‍රධාන සැකසුම් 3 ක් ඇති අතර, එකක් වෙනස් කළ විට brightness එකට අමතරව creative බලපෑමක්ද ඇති වේ.',
    subsections: [
      {
        heading: 'Aperture (f-stop) — Opening Size & Depth of Field',
        headingSi: 'Aperture (f-stop) — කාචයේ විවරය සහ Depth of Field',
        summary: 'Aperture is the adjustable iris inside the lens. Smaller f-numbers mean a wider opening; larger f-numbers mean a narrower opening.',
        summarySi: 'Aperture යනු lens එක ඇතුළේ ඇති විවරයයි. f-number එක කුඩා වන තරමට විවරය ලොකු වන අතර, f-number එක විශාල වන තරමට විවරය කුඩා වේ.',
        bullets: [
          {
            term: 'Wide Aperture (Low f-number)',
            termSi: 'Wide Aperture (කුඩා f-number එකක්)',
            explanation: 'Lets in maximum light and creates shallow depth of field (sharp eyes, softly blurred background).',
            explanationSi: 'වැඩි ආලෝකයක් ඇතුළට ගන්නා අතර shallow depth of field ලබා දෙයි (ඇස් පැහැදිලිව තිබී background එක ලස්සනට blur වේ).',
            example: 'f/1.4 or f/2.0 for single-person outdoor portraits with strong background bokeh.',
            exampleSi: 'තනි පුද්ගල outdoor portraits සහ වැඩි background bokeh එකක් සඳහා f/1.4 හෝ f/2.0.',
          },
          {
            term: 'Mid & Narrow Aperture (High f-number)',
            termSi: 'Mid & Narrow Aperture (විශාල f-number එකක්)',
            explanation: 'Lets in less light and keeps foreground and background sharper front-to-back.',
            explanationSi: 'ආලෝකය අඩුවෙන් ගන්නා නමුත් ඉදිරිපස සිට පසුපස දක්වා මුළු දර්ශනයම sharp ලෙස තබා ගනී.',
            example: 'f/5.6 for two-person portraits; f/8 to f/11 for streetscapes, architecture, or sweeping mountain landscapes.',
            exampleSi: 'දෙදෙනෙකුගේ portraits සඳහා f/5.6; වීදි දර්ශන, ගොඩනැගිලි හෝ landscapes සඳහා f/8 සිට f/11.',
          },
        ],
        preset: {
          label: 'Demo: Shallow Bokeh (85mm f/1.4)',
          labelSi: 'Demo බලන්න: Shallow Bokeh (85mm f/1.4)',
          biome: 'beach',
          settings: { lens: 85, aperture: 1.4, shutter: 1000, iso: 100, weather: 'clear' },
        },
      },
      {
        heading: 'Shutter Speed (Seconds / Fractions) — Time & Motion',
        headingSi: 'Shutter Speed — කාලය සහ චලනය පාලනය (Time & Motion)',
        summary: 'Shutter speed controls how long light strikes the sensor—freezing crisp motion or turning movement into smooth blur.',
        summarySi: 'Shutter speed මගින් sensor එකට කොපමණ වේලාවක් ආලෝකය වැටෙනවාද යන්න තීරණය කරයි—චලනය නතර කිරීමට (freeze) හෝ motion blur ලබා ගැනීමට මෙය භාවිතා වේ.',
        bullets: [
          {
            term: 'Fast Shutter Speeds',
            termSi: 'Fast Shutter Speeds (වේගවත් Shutter)',
            explanation: 'Freezes fast movement and prevents camera shake when hand-holding longer lenses.',
            explanationSi: 'වේගයෙන් චලනය වන දේවල් පැහැදිලිව නතර කර (freeze) ගන්නා අතර, අතින් camera එක අල්ලා සිටින විට සෙලවීම (camera shake) වළක්වයි.',
            example: '1/1000s or 1/2000s freezes hair flips, running wildlife, or splashing water.',
            exampleSi: '1/1000s හෝ 1/2000s මගින් කොණ්ඩය විසිරීම, දුවන සතුන් හෝ වතුර බිඳිති පැහැදිලිව නතර කර ගත හැක.',
          },
          {
            term: 'Standard & Slow Shutter Speeds',
            termSi: 'Standard & Slow Shutter Speeds (මන්දගාමී Shutter)',
            explanation: 'Captures natural motion blur or helps gather light in dim scenes, though anything slower than 1/focal-length risks hand-shake.',
            explanationSi: 'අඳුරු තැන්වලදී වැඩි ආලෝකයක් ලබා ගැනීමට හෝ motion blur පෙන්වීමට උදව් වේ. නමුත් 1/focal-length ට වඩා අඩු වුණොත් අත සෙලවීමෙන් blur විය හැක.',
            example: '1/125s for relaxed posed portraits; 1/30s shows slight motion blur or requires steady hands/tripod.',
            exampleSi: 'සාමාන්‍ය portraits සඳහා 1/125s සුදුසුයි; 1/30s වලදී tripod එකක් හෝ ස්ථාවර අතක් අවශ්‍ය වේ.',
          },
        ],
        preset: {
          label: 'Demo: Freeze Action (1/2000s)',
          labelSi: 'Demo බලන්න: Freeze Action (1/2000s)',
          biome: 'savanna',
          settings: { lens: 135, aperture: 2.0, shutter: 2000, iso: 400, weather: 'clear' },
        },
      },
      {
        heading: 'ISO — Sensor Sensitivity & Digital Noise',
        headingSi: 'ISO — Sensor සංවේදීතාව සහ Digital Noise (Grain)',
        summary: 'ISO amplifies the electrical signal from the sensor when aperture and shutter alone cannot give enough brightness.',
        summarySi: 'Aperture සහ Shutter speed මගින් ප්‍රමාණවත් ආලෝකයක් නොලැබෙන විට sensor එකේ සංවේදීතාව වැඩි කිරීමට ISO භාවිතා කරයි.',
        bullets: [
          {
            term: 'Base ISO (Cleanest Detail)',
            termSi: 'Base ISO (පිරිසිදුම Quality එක)',
            explanation: 'Lowest amplification, delivering maximum dynamic range, rich color, and virtually zero grain.',
            explanationSi: 'අඩුම digital grain එකක් සහ වැඩිම color detail එකක් ලැබෙන මූලික මට්ටමයි.',
            example: 'ISO 100 or ISO 200 in bright midday or Golden Hour sun.',
            exampleSi: 'දහවල් හෝ Golden Hour අව්ව ඇති විට ISO 100 හෝ ISO 200.',
          },
          {
            term: 'High ISO (Low-Light Flexibility)',
            termSi: 'High ISO (අඩු ආලෝක තත්ත්ව සඳහා)',
            explanation: 'Brightens night or shaded scenes so shutter speed stays fast enough to avoid blur, at the cost of visible grain/noise.',
            explanationSi: 'රාත්‍රී හෝ අඳුරු තැන්වල shutter speed එක වේගවත්ව තබා ගැනීමට ISO වැඩි කරයි; නමුත් grain (noise) වැඩි විය හැක.',
            example: 'ISO 1600 to ISO 3200 in rainy neon alleys at night at 1/125s.',
            exampleSi: 'රාත්‍රී වැසි සහිත neon වීදිවල 1/125s සමඟ ISO 1600 සිට 3200 දක්වා.',
          },
        ],
      },
      {
        heading: 'Balancing Stops (Equivalent Exposure)',
        headingSi: 'Stops Balance කිරීම (Equivalent Exposure)',
        bullets: [
          {
            term: 'The Reciprocity Rule',
            termSi: 'Reciprocity Rule (සමතුලිතතා නීතිය)',
            explanation: 'To keep the exact same exposure (0 EV), every +1 stop added on one control must be balanced by −1 stop on another.',
            explanationSi: 'එකම brightness එක (0 EV) පවත්වා ගැනීමට නම්, එක් setting එකකින් +1 stop වැඩි කළ විට තවත් setting එකකින් −1 stop අඩු කළ යුතුය.',
            example: 'f/2.8 at 1/250s ISO 200 matches f/2.0 (+1 stop wider) at 1/500s (−1 stop faster), or f/4.0 (−1 stop narrower) at 1/250s ISO 400 (+1 stop higher).',
            exampleSi: 'f/2.8, 1/250s, ISO 200 කියන exposure එකම f/2.0 (+1 stop) සමඟ 1/500s (−1 stop) හෝ f/4.0 (−1 stop) සමඟ ISO 400 (+1 stop) මගින් ලබා ගත හැක.',
          },
          {
            term: 'Full-Stop Ladder Reference',
            termSi: 'Full-Stop පියවර සටහන (Reference Ladder)',
            explanation: 'Aperture: f/1.4 · f/2 · f/2.8 · f/4 · f/5.6 · f/8 · f/11 · f/16. Shutter: 1/1000 · 1/500 · 1/250 · 1/125 · 1/60 · 1/30. ISO: 100 · 200 · 400 · 800 · 1600 · 3200.',
            explanationSi: 'Aperture: f/1.4 · f/2 · f/2.8 · f/4 · f/5.6 · f/8 · f/11 · f/16 | Shutter: 1/1000 · 1/500 · 1/250 · 1/125 · 1/60 · 1/30 | ISO: 100 · 200 · 400 · 800 · 1600 · 3200.',
          },
        ],
      },
    ],
  },
  {
    id: 'modes-focus-formats',
    order: 3,
    navLabel: '03. Modes, Focus & Files',
    navLabelSi: '03. Camera Modes, Focus & Files',
    title: '3. Module 2: Camera Modes, Focus & File Formats',
    titleSi: '3. Module 2: Camera Modes, Focus, Metering & File Formats',
    duration: '15 min',
    durationSi: 'විනාඩි 15',
    lead: 'Knowing when to let the camera calculate exposure—and when to lock focus and capture full RAW sensor data—speeds up real shoots.',
    leadSi: 'Camera එකට auto exposure හදන්න දෙන වෙලාව සහ අපි Manual පාලනය ගන්න වෙලාවත්, නිවැරදි Focus mode එක හා RAW format එක භාවිතා කරන ආකාරයත් මෙහිදී ඉගෙන ගනිමු.',
    subsections: [
      {
        heading: 'Semi-Auto vs. Manual Shooting Modes',
        headingSi: 'Semi-Auto සහ Manual Camera Modes',
        bullets: [
          {
            term: 'A / Av (Aperture Priority)',
            termSi: 'A / Av (Aperture Priority)',
            explanation: 'You pick the f-stop (background blur) and ISO; the camera picks a matching shutter speed automatically.',
            explanationSi: 'ඔබ f-stop (blur ප්‍රමාණය) සහ ISO තෝරන අතර, camera එක ස්වයංක්‍රීයව නිවැරදි shutter speed එක තෝරා ගනී.',
            example: 'Best everyday mode for portraits and street photography: lock f/2.0 and watch shutter stay above 1/125s.',
            exampleSi: 'එදිනෙදා portraits සහ street photography සඳහා හොඳම mode එකයි: f/2.0 lock කර shutter එක 1/125s ට වඩා වැඩි දැයි බලන්න.',
          },
          {
            term: 'S / Tv (Shutter Priority)',
            termSi: 'S / Tv (Shutter Priority)',
            explanation: 'You pick the exact shutter speed to freeze or blur motion; the camera picks the aperture.',
            explanationSi: 'ඔබ චලනය freeze කිරීමට අවශ්‍ය shutter speed එක තෝරන විට camera එක සුදුසු aperture එක තෝරයි.',
            example: 'Lock 1/1000s when photographing birds, wildlife, or runners.',
            exampleSi: 'කුරුල්ලන්, සතුන් හෝ දුවන ක්‍රීඩකයන් සඳහා 1/1000s lock කරන්න.',
          },
          {
            term: 'M (Manual Mode)',
            termSi: 'M (Manual Mode)',
            explanation: 'You control aperture, shutter speed, and ISO independently using the live EV meter as your guide.',
            explanationSi: 'EV meter එක බලමින් Aperture, Shutter Speed සහ ISO තුනම ඔබ විසින්ම සම්පූර්ණයෙන් පාලනය කරයි.',
            example: 'Essential when using studio softboxes, off-camera speedlights, or dramatic silhouettes where auto metering gets fooled.',
            exampleSi: 'Studio softboxes, speedlights හෝ silhouette ඡායාරූපවලදී auto mode රැවටෙන නිසා Manual mode අත්‍යවශ්‍ය වේ.',
          },
        ],
      },
      {
        heading: 'Autofocus & Metering Modes',
        headingSi: 'Autofocus & Metering Modes (නාභිගත කිරීම සහ ආලෝක මැනීම)',
        bullets: [
          {
            term: 'AF-S / One-Shot (Single Autofocus)',
            termSi: 'AF-S / One-Shot (Single Autofocus)',
            explanation: 'Locks focus once when you half-press the shutter—stays fixed until you release.',
            explanationSi: 'Shutter button එක අඩක් එබූ විට එක් වරක් focus lock වී, ඔබ අත ගන්නා තුරු එතැනම රැඳී සිටී.',
            example: 'Best for still subjects, architecture, or seated studio portraits.',
            exampleSi: 'සෙලවෙන්නේ නැති ගොඩනැගිලි, product හෝ ඉඳගෙන සිටින portraits සඳහා සුදුසුයි.',
          },
          {
            term: 'AF-C / AI Servo & Eye-AF (Continuous Tracking)',
            termSi: 'AF-C / AI Servo & Eye-AF (අඛණ්ඩව Track කිරීම)',
            explanation: 'Continuously updates focus in real time as the subject moves toward or away from the lens.',
            explanationSi: 'Subject එක camera එක දෙසට හෝ ඉවතට චලනය වන විට නොකඩවා focus එක update කරයි.',
            example: 'Essential for walking fashion candids, dancing twirls, or moving wildlife.',
            exampleSi: 'ඇවිදින fashion models ලා, නර්තන අවස්ථා හෝ චලනය වන සතුන් සඳහා අත්‍යවශ්‍යයි.',
          },
          {
            term: 'Metering (Evaluative vs. Center-Weighted vs. Spot)',
            termSi: 'Metering (Evaluative vs. Center-Weighted vs. Spot)',
            explanation: 'Evaluative balances the whole scene; Center-Weighted prioritizes the middle 60%; Spot meters one tiny point (like a bright sunlit cheek).',
            explanationSi: 'Evaluative මුළු දර්ශනයම මනිනු ලබයි; Center-Weighted මැද කොටසට ප්‍රමුඛතාව දෙයි; Spot metering එක් කුඩා ලක්ෂ්‍යයක් (උදා: මුහුණ) පමණක් මනියි.',
            example: 'On a bright snow peak or backlit beach, use Spot metering or +0.7 EV exposure compensation so faces do not turn dark.',
            exampleSi: 'Backlight beach එකක මුහුණ කළු වීම වළක්වා ගැනීමට Spot metering හෝ +0.7 EV compensation භාවිතා කරන්න.',
          },
        ],
      },
      {
        heading: 'File Formats & White Balance',
        headingSi: 'File Formats (RAW vs. JPEG) & White Balance',
        bullets: [
          {
            term: 'RAW vs. JPEG',
            termSi: 'RAW vs. JPEG',
            explanation: 'JPEG is compressed and pre-sharpened for instant sharing; RAW saves 12–14 bit uncompressed sensor data for recovering blown skies or dark shadows.',
            explanationSi: 'JPEG යනු ඉක්මනින් share කළ හැකි compressed file එකකි; RAW මගින් සම්පූර්ණ 12–14 bit sensor දත්ත සුරකින නිසා edit කිරීමේදී අහස සහ අඳුරු තැන් (shadows) පහසුවෙන් recover කළ හැක.',
            example: 'Shoot RAW at sunset or neon nights where highlight recovery and color balance matter; shoot JPEG for fast event turnarounds.',
            exampleSi: 'Sunset හෝ රාත්‍රී neon shoots සඳහා RAW ද, ඉක්මන් event photos සඳහා JPEG ද භාවිතා කරන්න.',
          },
          {
            term: 'White Balance (Kelvin Temperature)',
            termSi: 'White Balance (Kelvin වර්ණ උෂ්ණත්වය)',
            explanation: 'Neutralizes color casts from warm tungsten bulbs (3200K), daylight (5500K), or cool shade/overcast skies (7000K).',
            explanationSi: 'කහ පැහැති බල්බ් (3200K), හිරු එළිය (5500K) හෝ නිල් පැහැති සෙවණ (7000K) නිසා ඇතිවන අමතර වර්ණ ඉවත් කර සැබෑ සුදු/සමේ පැහැය ලබා දෙයි.',
            example: 'Shooting in shade with Daylight WB leaves skin bluish—warming WB toward 6500K restores natural skin warmth.',
            exampleSi: 'සෙවණේදී Daylight WB තිබුණොත් සම නිල් පැහැ වේ—6500K දක්වා වැඩි කළ විට ස්වභාවික skin tone එක නැවත ලැබේ.',
          },
        ],
      },
    ],
  },
  {
    id: 'lenses-focal-lengths',
    order: 4,
    navLabel: '04. Lenses & Focal Lengths',
    navLabelSi: '04. Lenses & Focal Lengths (කාච වර්ග)',
    title: '4. Module 3: Lenses & Focal Lengths',
    titleSi: '4. Module 3: Lenses & Focal Lengths (නාභි දුර සහ Perspective)',
    duration: '12 min',
    durationSi: 'විනාඩි 12',
    lead: 'Focal length (measured in millimeters) sets both how wide your field of view is and how large the background looks behind your subject.',
    leadSi: 'Focal length (මිලිමීටර් - mm වලින් මනින) මගින් දර්ශනය කොතරම් පළල්ද යන්නත්, subject එකට පිටුපසින් ඇති background එක කොතරම් විශාලව හෝ ළඟින් පෙනෙනවාද යන්නත් තීරණය වේ.',
    subsections: [
      {
        heading: 'Focal Length Ranges & Perspective',
        headingSi: 'Focal Length පරාස සහ Perspective වෙනස්කම්',
        bullets: [
          {
            term: 'Wide-Angle (16mm – 35mm)',
            termSi: 'Wide-Angle (16mm – 35mm)',
            explanation: 'Captures sweeping surroundings and exaggerates depth—objects close to the lens look larger while backgrounds recede.',
            explanationSi: 'පරිසරය වැඩිපුර හසුකර ගනී—lens එකට ළඟ දේවල් විශාලවත්, background එක ඈතිනුත් පෙනේ.',
            example: '35mm f/1.4 is the classic environmental portrait lens: keeps the model crisp while telling the story of a Kyoto street or Paris café.',
            exampleSi: '35mm f/1.4 යනු Environmental Portrait සඳහා හොඳම lens එකයි: Kyoto වීදියක් හෝ Paris café එකක් සමඟ model ව පෙන්වයි.',
          },
          {
            term: 'Standard (50mm)',
            termSi: 'Standard (50mm)',
            explanation: 'Matches natural human eye proportions without distortion—versatile for half-body portraits and everyday documentary frames.',
            explanationSi: 'මිනිස් ඇසට පෙනෙන ස්වභාවික ප්‍රමාණයට සමාන වේ—විකෘති වීම් (distortion) නැති half-body portraits සඳහා ඉතා සුදුසුයි.',
            example: '50mm f/2.0 gives natural spacing at 2–3 meters distance with balanced background blur.',
            exampleSi: 'මීටර් 2–3 ක දුරකින් 50mm f/2.0 භාවිතා කළ විට සමබර background blur එකක් ලැබේ.',
          },
          {
            term: 'Telephoto (85mm – 200mm)',
            termSi: 'Telephoto (85mm – 200mm)',
            explanation: 'Narrows the view and creates optical compression—making distant mountains or neon bokeh lights appear much larger and closer behind the face.',
            explanationSi: 'දර්ශන පරාසය පටු කර optical compression ඇති කරයි—ඈත කඳු හෝ neon bokeh බල්බ මුහුණට පිටුපසින් විශාලව හා ළඟින් පෙන්වයි.',
            example: '85mm f/1.4 flatters facial proportions for headshots; 135mm f/1.8 melts busy backgrounds or photographs distant wildlife safely.',
            exampleSi: 'Headshots සඳහා 85mm f/1.4 මුහුණට ලස්සන හැඩයක් දෙයි; 135mm f/1.8 කාර්යබහුල background එක සම්පූර්ණයෙන්ම blur කරයි.',
          },
        ],
        preset: {
          label: 'Demo: 135mm Telephoto Compression',
          labelSi: 'Demo බලන්න: 135mm Compression',
          biome: 'city',
          settings: { lens: 135, aperture: 1.8, shutter: 125, iso: 400, weather: 'clear' },
        },
      },
      {
        heading: 'Prime vs. Zoom Lenses',
        headingSi: 'Prime vs. Zoom Lenses (ස්ථාවර සහ සූම් කාච)',
        bullets: [
          {
            term: 'Prime Lenses (Fixed Focal Length)',
            termSi: 'Prime Lenses (ස්ථාවර Focal Length)',
            explanation: 'Cannot zoom in or out (e.g., 35mm, 50mm, 85mm), so you move your feet to reframe—rewarding you with wider f/1.4–f/1.8 apertures and lighter weight.',
            explanationSi: 'Zoom කළ නොහැක (උදා: 35mm, 50mm, 85mm), එනිසා අපි ඇවිද ගොස් frame කළ යුතුය. නමුත් f/1.4–f/1.8 වැනි ඉතා විශාල apertures සහ තියුණු (sharp) quality ලබා දෙයි.',
            example: 'An 85mm f/1.4 prime gathers 4× more light than a typical f/2.8 zoom.',
            exampleSi: '85mm f/1.4 prime lens එකක් සාමාන්‍ය f/2.8 zoom lens එකකට වඩා 4 ගුණයක් ආලෝකය ලබා ගනී.',
          },
          {
            term: 'Zoom Lenses (Variable Range)',
            termSi: 'Zoom Lenses (වෙනස් කළ හැකි පරාස)',
            explanation: 'Cover multiple focal lengths in one barrel (e.g., 24–70mm f/2.8 or 70–200mm f/2.8), ideal when you cannot move closer during weddings or wildlife tracking.',
            explanationSi: 'එකම lens එකකින් focal lengths කිහිපයක් (උදා: 24–70mm හෝ 70–200mm) ආවරණය කරයි; weddings හෝ wildlife වලදී ළඟට යාමට නොහැකි විට ඉතා ප්‍රයෝජනවත් වේ.',
          },
        ],
      },
    ],
  },
  {
    id: 'understanding-light',
    order: 5,
    navLabel: '05. Understanding Light',
    navLabelSi: '05. Understanding Light (ආලෝකය හඳුනා ගැනීම)',
    title: '5. Module 4: Understanding Light',
    titleSi: '5. Module 4: Understanding Light (ආලෝකයේ ගුණය සහ දිශාව)',
    duration: '15 min',
    durationSi: 'විනාඩි 15',
    lead: 'Cameras record light before anything else. Learning to spot light quality, direction, and color temperature transforms ordinary locations into cinematic sets.',
    leadSi: 'Camera එක මුලින්ම සටහන් කර ගන්නේ ආලෝකයයි. Light එකේ මෘදු/තද බව, එන දිශාව සහ වර්ණ උෂ්ණත්වය හඳුනා ගැනීමෙන් සාමාන්‍ය තැනක් පවා සිනමාත්මක දර්ශනයක් බවට පත් කළ හැක.',
    subsections: [
      {
        heading: 'Quality of Light: Hard vs. Soft',
        headingSi: 'ආලෝකයේ ස්වභාවය: Hard Light vs. Soft Light',
        bullets: [
          {
            term: 'Hard Light (Small Light Source)',
            termSi: 'Hard Light (කුඩා ආලෝක ප්‍රභවයක්)',
            explanation: 'Creates crisp, high-contrast shadow edges—dramatic for graphic fashion, risky at high noon where it carves dark eye sockets.',
            explanationSi: 'තියුණු, තද සෙවණැලි (sharp shadows) ඇති කරයි—fashion shoots වලට dramatic පෙනුමක් දුන්නත්, මධ්‍යහ්න අව්වේදී ඇස් යට කළු සෙවණැලි ඇති කළ හැක.',
            example: 'Direct midday sun or a bare on-camera speedlight flash without a diffuser.',
            exampleSi: 'මධ්‍යහ්න තද අව්ව හෝ diffuser නැති bare speedlight flash එළිය.',
          },
          {
            term: 'Soft Light (Large Light Source)',
            termSi: 'Soft Light (විශාල ආලෝක ප්‍රභවයක්)',
            explanation: 'Wraps smoothly around facial contours with gentle shadow transitions, flattering skin texture naturally.',
            explanationSi: 'මුහුණ වටා මෘදුව පැතිරී සිනිඳු සෙවණැලි ඇති කරන අතර සමේ ස්වභාවික ලස්සන මතු කරයි.',
            example: 'Open overcast sky acting as a giant softbox, window light, or a 45° studio softbox placed close to the subject.',
            exampleSi: 'වලාකුළු පිරි අහස, ජනේල ආලෝකය හෝ subject එකට ළඟින් 45° කෝණයෙන් තැබූ Studio Softbox එක.',
          },
        ],
        preset: {
          label: 'Demo: Studio Softbox vs Overcast',
          labelSi: 'Demo බලන්න: Studio Softbox',
          biome: 'paris',
          settings: { lens: 50, aperture: 2.0, shutter: 125, iso: 200, softboxes: 'key', weather: 'overcast' },
        },
      },
      {
        heading: 'Direction of Light (Front, Side, Backlight)',
        headingSi: 'ආලෝකයේ දිශාව (Front, Side & Backlight)',
        bullets: [
          {
            term: 'Front Light',
            termSi: 'Front Light (ඉදිරිපස ආලෝකය)',
            explanation: 'Illuminates the face evenly with minimal shadow—clean and easy to meter, though sometimes flat without depth.',
            explanationSi: 'මුහුණට කෙලින්ම සමව ආලෝකය වැටේ—meter කිරීමට පහසු වුවත් ගැඹුර (depth) ටිකක් අඩු විය හැක.',
          },
          {
            term: 'Side Light (45°–90°)',
            termSi: 'Side Light (පැති ආලෝකය 45°–90°)',
            explanation: 'Sculpts cheekbones and jawline, creating classic Rembrandt or loop portrait depth between lit and shadow sides.',
            explanationSi: 'මුහුණේ හැඩය (cheekbones & jawline) මතු කරමින් ආලෝකය සහ සෙවණැල්ල අතර සිනමාත්මක ගැඹුරක් සාදයි.',
          },
          {
            term: 'Backlight & Rim Light',
            termSi: 'Backlight & Rim Light (පසුපස ආලෝකය)',
            explanation: 'Places the sun or neon behind the subject, carving a glowing halo along hair and shoulders—pair with a reflector or fill flash for bright eyes.',
            explanationSi: 'ඉර හෝ neon එළිය subject එකට පිටුපසින් තැබූ විට කොණ්ඩය සහ උරහිස් වටා දිලිසෙන දාරයක් (halo) මැවේ. මුහුණ එළිය කිරීමට Reflector හෝ Fill Flash එකක් භාවිතා කරන්න.',
            example: 'At Golden Hour Beach, shoot toward the low sun with a Warm Gold Reflector bouncing light back into the model’s face.',
            exampleSi: 'Golden Hour Beach එකේදී ඉර දෙසට shoot කරන විට Warm Gold Reflector එකකින් මුහුණට ආලෝකය පරාවර්තනය කරන්න.',
          },
        ],
      },
      {
        heading: 'Golden Hour vs. Blue Hour',
        headingSi: 'Golden Hour vs. Blue Hour (හොඳම කාල සීමාවන්)',
        bullets: [
          {
            term: 'Golden Hour (First / Last Hour of Sun)',
            termSi: 'Golden Hour (හිරු උදාවේ / බැසීමේ පැය)',
            explanation: 'Low sun angle turns light warm amber (3000K–4000K) and soft, producing long gentle shadows and glowing rim highlights.',
            explanationSi: 'හිරු පහළින් ඇති නිසා උණුසුම් රන්වන් ආලෝකයක් (3000K–4000K) සහ මෘදු දිගු සෙවණැලි ලැබේ.',
            example: 'Beach Coastline at sunset at f/2.0, 1/250s, ISO 100.',
            exampleSi: 'හිරු බැස යන වෙරළේදී f/2.0, 1/250s, ISO 100.',
          },
          {
            term: 'Blue Hour (Twilight Before Sunrise / After Sunset)',
            termSi: 'Blue Hour (හිරු බැස ගිය පසු / උදාවට පෙර)',
            explanation: 'Ambient sky turns deep cobalt blue while streetlamps, café windows, and neon signs glow warm orange or magenta—high natural color contrast.',
            explanationSi: 'අහස තද නිල් පැහැ වන අතර වීදි ලාම්පු, café එළි සහ neon පුවරු උණුසුම් වර්ණවලින් බැබළෙන ස්වභාවික color contrast කාලයයි.',
            example: 'Parisian Café dusk or Rainy Neon Alley at 1/60s, f/1.8, ISO 400–800.',
            exampleSi: 'Paris Café හෝ Rainy Neon Alley එකේදී 1/60s, f/1.8, ISO 400–800.',
          },
        ],
        preset: {
          label: 'Demo: Blue Hour / Neon Contrast',
          labelSi: 'Demo බලන්න: Blue Hour / Neon',
          biome: 'alley',
          settings: { lens: 50, aperture: 1.8, shutter: 60, iso: 400, weather: 'rain' },
        },
      },
    ],
  },
  {
    id: 'composition-storytelling',
    order: 6,
    navLabel: '06. Composition',
    navLabelSi: '06. Composition & Storytelling',
    title: '6. Module 5: Composition & Visual Storytelling',
    titleSi: '6. Module 5: Composition & Visual Storytelling (රාමුගත කිරීම)',
    duration: '12 min',
    durationSi: 'විනාඩි 12',
    lead: 'Composition decides where the viewer looks first—and what the photograph feels like beyond technical sharpness.',
    leadSi: 'Composition මගින් බලන්නාගේ ඇස මුලින්ම යොමු වන්නේ කොතැනටද යන්නත්, ඡායාරූපයෙන් දැනෙන හැඟීමත් තීරණය කරයි.',
    subsections: [
      {
        heading: 'Core Structural Tools',
        headingSi: 'මූලික Composition නීති සහ මෙවලම්',
        bullets: [
          {
            term: 'Rule of Thirds',
            termSi: 'Rule of Thirds (තුනෙන් එකේ නීතිය)',
            explanation: 'Divide the frame into a 3×3 grid and place the subject’s eyes or key focal point near an intersection rather than dead center—leaving natural space in the direction they face.',
            explanationSi: 'Frame එක 3×3 කොටු වලට බෙදා, subject එක හරියටම මැද නොතබා එම රේඛා කැපෙන ලක්ෂ්‍යයක (intersection) ඇස් තබා බලන දිශාවට ඉඩ තබන්න.',
            example: 'For a looking-over-shoulder portrait, place the far eye on the upper-third line with breathing room ahead of their gaze.',
            exampleSi: 'උරහිසට උඩින් බලන portrait එකකදී ඇස ඉහළ third රේඛාවේ තබා බලන පැත්තට ඉඩ (breathing room) තබන්න.',
          },
          {
            term: 'Leading Lines',
            termSi: 'Leading Lines (මඟ පෙන්වන රේඛා)',
            explanation: 'Use roads, alley puddles, railings, shorelines, or rows of lanterns to pull the viewer’s eye directly toward the subject.',
            explanationSi: 'පාරවල්, වතුර පාරවල්, වැටවල්, වෙරළ තීරය හෝ පහන් පේළි භාවිතා කර බලන්නාගේ ඇස කෙලින්ම subject එක වෙත ගෙන යන්න.',
          },
          {
            term: 'Natural Framing',
            termSi: 'Natural Framing (ස්වභාවික රාමු)',
            explanation: 'Shoot through doorways, tree branches, café arches, or foreground leaves to add three-dimensional depth around your subject.',
            explanationSi: 'දොරටු, ගස් අතු, ආරුක්කු හෝ මල් අතරින් ඡායාරූප ගැනීමෙන් 3D ගැඹුරක් එක් කරන්න.',
          },
        ],
      },
      {
        heading: 'Depth, Space & Clean Edges',
        headingSi: 'ගැඹුර (Depth), Negative Space & පිරිසිදු දාර',
        bullets: [
          {
            term: 'Foreground / Midground / Background Layering',
            termSi: 'Foreground / Midground / Background ස්ථර',
            explanation: 'Place a soft out-of-focus element close to the lens (foreground) to anchor your sharp subject (midground) against a glowing backdrop (background).',
            explanationSi: 'Lens එක ළඟ blur වූ දෙයක් (Foreground), මැද sharp subject එක (Midground) සහ ලස්සන පසුබිමක් (Background) තිබීමෙන් depth වැඩි වේ.',
            example: 'Shoot past blurred cherry blossoms or pine needles at f/1.8.',
            exampleSi: 'f/1.8 දී blur වූ මල් අත්තක් අසලින් model ව focus කරන්න.',
          },
          {
            term: 'Negative Space',
            termSi: 'Negative Space (හිස් අවකාශය)',
            explanation: 'Leave intentional quiet sky, ocean, or misty forest space around a small subject to evoke calm, scale, or isolation.',
            explanationSi: 'Subject එක වටා නිහඬ අහස, මුහුද හෝ මීදුම සහිත හිස් ඉඩක් තැබීමෙන් සන්සුන් බව හා විශාලත්වය පෙන්විය හැක.',
          },
          {
            term: 'Edge Awareness & Clean Borders',
            termSi: 'Edge Awareness (රාමුවේ දාර පරීක්ෂාව)',
            explanation: 'Scan the four borders of your viewfinder before clicking—avoid slicing feet at the ankles, elbows at joints, or growing streetlamp poles out of the model’s head.',
            explanationSi: 'Click කිරීමට පෙර frame එකේ හතර කොන බලන්න—වළලුකර හෝ වැලමිට සන්ධිවලින් කැපීමත්, ඔළුවට පිටුපසින් කණු මතු වීමත් වළක්වා ගන්න.',
            example: 'Step one pace left so the bright streetlamp clears behind the subject’s silhouette.',
            exampleSi: 'පිටුපස ඇති ලාම්පු කණුව ඉවත් කිරීමට අඩියක් වමට යන්න.',
          },
        ],
        preset: {
          label: 'Demo: Leading Lines & Framing (Kyoto)',
          labelSi: 'Demo බලන්න: Leading Lines (Kyoto)',
          biome: 'kyoto',
          settings: { lens: 35, aperture: 2.0, shutter: 125, iso: 200, weather: 'clear' },
        },
      },
    ],
  },
  {
    id: 'post-processing',
    order: 7,
    navLabel: '07. Post-Processing',
    navLabelSi: '07. Post-Processing Workflow (සංස්කරණය)',
    title: '7. Module 6: Post-Processing Workflow',
    titleSi: '7. Module 6: Post-Processing Workflow (ඡායාරූප සංස්කරණ පියවර)',
    duration: '10 min',
    durationSi: 'විනාඩි 10',
    lead: 'Editing should support the vision you captured in-camera—not rescue preventable mistakes. Follow a repeatable five-step order.',
    leadSi: 'Edit කිරීම කියන්නේ camera එකෙන් වැරදුණු දේවල් හදන එක නොව, ඔබ ගත් හොඳ frame එක තවත් ඔප්නැංවීමයි. මේ පියවර 5 අනුගමනය කරන්න.',
    subsections: [
      {
        heading: 'Step-by-Step Editing Order',
        headingSi: 'පියවරෙන් පියවර සංස්කරණ ක්‍රමවේදය',
        bullets: [
          {
            term: '1. Culling (Keep Only the Strongest Frames)',
            termSi: '1. Culling (හොඳම ඡායාරූප පමණක් තේරීම)',
            explanation: 'Review your shoot ruthlessly: discard soft eyes, awkward blinks, and duplicate expressions before touching a single slider.',
            explanationSi: 'Slider එකක්වත් අල්ලන්න කලින් focus නැති, ඇස් වැසුණු හෝ එකම වගේ අනවශ්‍ය photos ඉවත් කර හොඳම කිහිපය පමණක් තෝරා ගන්න.',
            example: 'Out of 40 shots from a scene, pick the top 3–5 frames with sharpest eyes and strongest emotion.',
            exampleSi: 'එක ස්ථානයක ගත් photos 40 කින් ඇස් පැහැදිලි හා හොඳම හැඟීම් ඇති frames 3–5 ක් තෝරන්න.',
          },
          {
            term: '2. Exposure, White Balance & Tone Sliders',
            termSi: '2. Exposure, White Balance & Tone Sliders',
            explanation: 'Set overall brightness and neutral skin temperature first, then pull Highlights down to protect bright skies/neon and lift Shadows gently for jacket/hair detail.',
            explanationSi: 'මුලින්ම Exposure සහ White Balance හදාගෙන, Highlights අඩු කර අහස/neon රැකගෙන, Shadows මඳක් ඔසවා අඳුරු තැන්වල details මතු කරන්න.',
            example: 'Highlights −35, Shadows +25, Blacks −8 keeps contrast crisp without crushing dark tones.',
            exampleSi: 'Highlights −35, Shadows +25, Blacks −8 දැමීමෙන් පිරිසිදු contrast එකක් ලැබේ.',
          },
          {
            term: '3. Vibrance vs. Saturation',
            termSi: '3. Vibrance vs. Saturation',
            explanation: 'Saturation boosts every color equally (often turning faces orange); Vibrance lifts muted colors first while protecting natural skin tones.',
            explanationSi: 'Saturation මගින් සියලුම වර්ණ එකවර වැඩි කරන නිසා මුහුණු තැඹිලි පැහැ විය හැක; Vibrance මගින් සමේ ස්වභාවික පැහැය ආරක්ෂා කරමින් අඩු වර්ණ පමණක් ඔප්නංවයි.',
            example: 'Try Vibrance +15 instead of Saturation +15 on portraits.',
            exampleSi: 'Portraits වලදී Saturation +15 වෙනුවට Vibrance +15 භාවිතා කරන්න.',
          },
          {
            term: '4. Cropping & Horizon Leveling',
            termSi: '4. Cropping & Horizon Leveling (කැපීම සහ ඇද ඇරීම)',
            explanation: 'Straighten tilted ocean or street horizons and refine headroom using the Rule of Thirds without cropping joints awkwardly.',
            explanationSi: 'ඇල වූ මුහුදු හෝ වීදි ක්ෂිතිජය (horizon) කෙළින් කර Rule of Thirds අනුව crop කරන්න.',
          },
          {
            term: '5. Subtle Local Edits (Dodge, Burn & Vignette)',
            termSi: '5. Local Edits (Dodge, Burn & Vignette)',
            explanation: 'Use gentle local adjustments—brighten catchlights in the eyes (+0.2 EV) and slightly darken distractions at the edges (−0.3 EV vignette) to keep focus on the face.',
            explanationSi: 'ඇස් මඳක් එළිය කර (+0.2 EV), රාමුවේ දාර මඳක් අඳුරු කර (−0.3 EV vignette) බලන්නාගේ අවධානය මුහුණට යොමු කරන්න.',
          },
        ],
      },
    ],
  },
  {
    id: 'discussion-exercises',
    order: 8,
    navLabel: '08. Questions & Drills',
    navLabelSi: '08. ප්‍රශ්න සහ ප්‍රායෝගික අභ්‍යාස',
    title: '8. In-Class Discussion Questions & Practical Exercises',
    titleSi: '8. පන්ති සාකච්ඡා ප්‍රශ්න සහ ප්‍රායෝගික අභ්‍යාස (Lab Drills)',
    duration: '15–20 min lab',
    durationSi: 'විනාඩි 15–20 ප්‍රායෝගික පුහුණුව',
    lead: 'Use these prompts for quick class checks, then launch straight into the 3D simulator to practice each skill hands-on.',
    leadSi: 'මෙම ප්‍රශ්න වලින් ඔබේ දැනුම පරීක්ෂා කර, ඉන්පසු කෙලින්ම 3D simulator එකට ගොස් ප්‍රායෝගික අභ්‍යාස සිදු කරන්න.',
    discussionQuestions: [
      {
        question: '1. You are shooting a portrait at f/2.0, 1/250s, ISO 200 and your EV meter reads −1.0 EV (too dark). Give two different ways to hit 0 EV—and explain how each changes the final photo.',
        questionSi: '1. ඔබ f/2.0, 1/250s, ISO 200 වලින් portrait එකක් ගන්නා විට EV meter එක −1.0 EV (අඳුරුයි) ලෙස පෙන්වයි. 0 EV වලට ගෙන ඒමට ක්‍රම දෙකක් සහ එයින් ඡායාරූපයට වන බලපෑම පැහැදිලි කරන්න.',
        instructorNote: 'Answer A: Raise ISO 200 → 400 (+1 stop, adds minimal noise, keeps blur/sharpness identical). Answer B: Slow shutter 1/250s → 1/125s (+1 stop, fine for standing poses, risks blur if walking). Answer C: Open aperture f/2.0 → f/1.4 (+1 stop, even shallower depth of field).',
        instructorNoteSi: 'පිළිතුර A: ISO 200 → 400 (+1 stop, grain ඉතා සුළුවෙන් වැඩි වේ, blur එක එලෙසම පවතී). පිළිතුර B: Shutter 1/250s → 1/125s (+1 stop, ස්ථාවර poses වලට හොඳයි, ඇවිදින විට motion blur විය හැක). පිළිතුර C: Aperture f/2.0 → f/1.4 (+1 stop, background blur තවත් වැඩි වේ).',
      },
      {
        question: '2. Why does a 35mm close-up make a subject’s nose look larger and the ocean look far away, whereas an 85mm portrait from farther back looks more flattering?',
        questionSi: '2. 35mm lens එකකින් ළඟින් ගත් විට නාසය විශාල වී මුහුද ඈතින් පෙනෙන්නේත්, 85mm lens එකකින් ටිකක් ඈතින් ගත් විට මුහුණ වඩාත් ලස්සනට පෙනෙන්නේත් ඇයි?',
        instructorNote: 'Perspective depends on camera-to-subject distance. Stepping closer with a 35mm increases the distance ratio between nose and ears; stepping back with an 85mm evens out facial proportions and magnifies background compression.',
        instructorNoteSi: 'Perspective රඳා පවතින්නේ camera එක සහ subject එක අතර දුර මතයි. 35mm වලින් ළඟට යන විට නාසය සහ කන් අතර දුර අනුපාතය වැඩි වන අතර, 85mm වලින් පසුපසට යන විට මුහුණේ හැඩය සමබර වී background compression වැඩි වේ.',
      },
      {
        question: '3. Your subject stands in front of a bright sunset beach and the camera meters the face too dark. Should you use a fast shutter alone, or add fill light? Why?',
        questionSi: '3. දීප්තිමත් sunset beach එකක් ඉදිරිපිට සිටින model ගේ මුහුණ අඳුරු වී ඇත්නම්, shutter එක මන්දගාමී කිරීම හොඳද නැත්නම් fill light එකක් දැමීම හොඳද? ඇයි?',
        instructorNote: 'Using a slower shutter alone will blow out the sunset sky into pure white. Keep exposure balanced for the sunset sky, then add a Warm Reflector or TTL Speedlight so both face and sky retain detail.',
        instructorNoteSi: 'Shutter එක මන්දගාමී කළහොත් sunset අහස සම්පූර්ණයෙන්ම සුදු වී (overexposed) විනාශ වේ. අහසට අනුව exposure තබා Warm Reflector හෝ TTL Speedlight භාවිතා කළ විට අහසත් මුහුණත් දෙකම පැහැදිලිව ලැබේ.',
      },
      {
        question: '4. When should you switch from Vibrance to Saturation—or avoid Saturation altogether on portraits?',
        questionSi: '4. Portraits edit කිරීමේදී Saturation වෙනුවට Vibrance භාවිතා කළ යුත්තේ ඇයි? Saturation වඩාත් සුදුසු කුමන අවස්ථාවලදීද?',
        instructorNote: 'Use small doses of Vibrance to enrich background greens or blue skies while keeping skin natural; reserve Saturation for landscapes or fine-tuning muted studio color.',
        instructorNoteSi: 'Vibrance මගින් සමේ ස්වභාවික පැහැය ආරක්ෂා කරමින් අහස සහ ගස්කොළන් පැහැපත් කරයි. Saturation වඩාත් සුදුසු වන්නේ landscapes හෝ studio color මඳක් වැඩි කිරීමටයි.',
      },
    ],
    practicalExercises: [
      {
        title: 'Drill A: Bokeh & Compression Comparison',
        titleSi: 'Drill A: Bokeh සහ Compression සංසන්දනය',
        goal: 'Compare 35mm f/5.6 vs. 85mm f/1.4 on the exact same subject to observe depth-of-field separation and background scale.',
        goalSi: 'එකම model මත 35mm f/5.6 සහ 85mm f/1.4 සංසන්දනය කර depth of field සහ background ප්‍රමාණය අත්හදා බලන්න.',
        steps: [
          'Start in Golden Hour Beach with 35mm at f/5.6 and take 1 shot.',
          'Switch to 85mm (key 3), open to f/1.4, step back until framing matches waist-up, and take a second shot.',
          'Open Portfolio (G) to compare background bokeh and facial proportions side by side.',
        ],
        stepsSi: [
          'Golden Hour Beach එකේ 35mm f/5.6 වලින් පළමු ඡායාරූපය ගන්න.',
          '85mm (key 3) වෙත මාරු වී f/1.4 දමා, ඉණෙන් ඉහළ frame වන තෙක් පසුපසට ගොස් දෙවන ඡායාරූපය ගන්න.',
          'Portfolio (G) විවෘත කර ඡායාරූප දෙකේ background bokeh සහ මුහුණේ වෙනස සංසන්දනය කරන්න.',
        ],
        targetCheck: 'Focus Score ≥ 90 and visibly creamier ocean separation on the 85mm frame.',
        targetCheckSi: 'Focus Score ≥ 90 ලබා ගෙන 85mm frame එකේ මුහුද මෘදුව blur වී ඇති බව තහවුරු කරන්න.',
        preset: {
          label: 'Launch Drill A (Beach 85mm f/1.4)',
          labelSi: 'Drill A ආරම්භ කරන්න (Beach 85mm f/1.4)',
          biome: 'beach',
          settings: { lens: 85, aperture: 1.4, shutter: 1000, iso: 100, focusMode: 'eye-af', weather: 'clear' },
        },
      },
      {
        title: 'Drill B: Backlight + Fill Light Balance',
        titleSi: 'Drill B: Backlight + Fill Light සමතුලිත කිරීම',
        goal: 'Expose cleanly for a dramatic neon or sunset scene without losing eye catchlights.',
        goalSi: 'දීප්තිමත් neon පසුබිමක් සමඟ model ගේ ඇස්වල ආලෝකය නැති නොවී exposure balance කරන්න.',
        steps: [
          'Position yourself facing the neon backdrop in Rainy Neon Alley.',
          'Adjust Shutter (1/60s) and ISO (400) until EV sits near 0.0.',
          'Cycle Reflector (L) or Speedlight TTL (X) to illuminate the model’s eyes without blowing out highlights.',
        ],
        stepsSi: [
          'Rainy Neon Alley එකේ neon පසුබිමට මුහුණලා සිටගන්න.',
          'EV අගය 0.0 ට ආසන්න වන තෙක් Shutter (1/60s) සහ ISO (400) සකසන්න.',
          'Reflector (L) හෝ Speedlight TTL (X) ක්‍රියාත්මක කර highlights overexposed නොවී ඇස් එළිය කරන්න.',
        ],
        targetCheck: 'Balanced EV (±0.4) with clear eye catchlights and rich neon reflections.',
        targetCheckSi: 'EV (±0.4) සමබරව තබා පැහැදිලි eye catchlights සහ neon පරාවර්තන ලබා ගන්න.',
        preset: {
          label: 'Launch Drill B (Neon Alley + TTL Flash)',
          labelSi: 'Drill B ආරම්භ කරන්න (Neon Alley + TTL)',
          biome: 'alley',
          settings: { lens: 50, aperture: 1.8, shutter: 60, iso: 400, speedlight: 'ttl', reflector: 'off', weather: 'rain' },
        },
      },
      {
        title: 'Drill C: Rule of Thirds & Edge Check',
        titleSi: 'Drill C: Rule of Thirds සහ දාර පරීක්ෂාව',
        goal: 'Compose a clean environmental portrait with zero clipped limbs or distracting background poles.',
        goalSi: 'අත්-පා කැපීමක් හෝ පසුබිමේ බාධාවක් නැති පිරිසිදු environmental portrait එකක් frame කරන්න.',
        steps: [
          'Use 35mm in Kyoto Bamboo & Lantern Street and toggle Eye-to-Viewfinder (C).',
          'Move with WASD until lanterns form leading lines and align the model’s eyes onto an upper Rule-of-Thirds intersection.',
          'Check all 4 viewfinder edges, direct Pose (P), and score 88+ in Portfolio (G).',
        ],
        stepsSi: [
          'Kyoto Bamboo & Lantern Street හි 35mm තබා Viewfinder (C) දමන්න.',
          'WASD මගින් ගමන් කර පහන් පේළිය Leading Lines වන සේ model ගේ ඇස් Rule of Thirds ලක්ෂ්‍යයකට ගන්න.',
          'Viewfinder දාර 4 පරීක්ෂා කර Pose (P) වෙනස් කර Portfolio (G) හි ලකුණු 88+ ලබා ගන්න.',
        ],
        targetCheck: 'Composition Score ≥ 88 with clear breathing space in gaze direction.',
        targetCheckSi: 'Composition Score ≥ 88 සමඟ model බලන දිශාවට ප්‍රමාණවත් ඉඩක් තබා ගන්න.',
        preset: {
          label: 'Launch Drill C (Kyoto 35mm Framing)',
          labelSi: 'Drill C ආරම්භ කරන්න (Kyoto 35mm)',
          biome: 'kyoto',
          settings: { lens: 35, aperture: 2.0, shutter: 125, iso: 200, focusMode: 'eye-af', weather: 'clear' },
        },
      },
    ],
  },
];
