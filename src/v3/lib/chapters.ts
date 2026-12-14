import { normalizePracticeOperations, selectTaskVariant } from './generator';
import { isKernaufgabeFactor } from './montessori';
import { getFactMastery, getFactVisualStatus } from './sm2';
import type {
  FactFamily,
  GameMode,
  PracticeOperation,
  PracticeWorldScope,
  TaskVariant,
  WorldNumber,
} from './types';

export interface StarProgressV3 {
  current: number;
  total: number;
  percent: number;
  isUnlocked: boolean;
  isAchieved: boolean;
}

export interface WorldChapterV3 {
  id: string;
  title: string;
  icon: string;
  subtitle: string;
  mode: GameMode;
  facts: FactFamily[];
  stars: 0 | 1 | 2 | 3;
  percent: number;
  totalFacts: number;
  masteredFacts: number;
  statusText: string;
  star1Desc: string;
  star2Desc: string;
  star3Desc: string;
  star1Progress: StarProgressV3;
  star2Progress: StarProgressV3;
  star3Progress: StarProgressV3;
}

export interface QueuedTaskV3 {
  fact: FactFamily;
  variant: TaskVariant;
}

export interface AreaOptionV3 {
  id: WorldNumber;
  title: string;
  shortTitle: string;
}

const MULT_AREA_OPTIONS: AreaOptionV3[] = [
  { id: 1, title: 'Leichte Reihen (1er, 2er, 5er, 10er)', shortTitle: '1,2,5,10' },
  { id: 2, title: 'Mittlere Reihen (3er & 4er)', shortTitle: '3,4' },
  { id: 3, title: 'Profi-Reihen (6er, 7er, 8er, 9er)', shortTitle: '6,7,8,9' },
];

const PM_AREA_OPTIONS: AreaOptionV3[] = [
  { id: 1, title: 'Zahlenraum bis 10', shortTitle: 'bis 10' },
  { id: 2, title: 'Starke Helfer bis 20 (10+, 5+ und Verdoppeln)', shortTitle: '10+,5+,×2' },
  { id: 3, title: 'Zehnerübergang', shortTitle: 'Zehnerübergang' },
];

export function getAreaOptions(gameMode: GameMode): AreaOptionV3[] {
  return gameMode === 'mult' ? MULT_AREA_OPTIONS : PM_AREA_OPTIONS;
}

export function getAreaTitle(gameMode: GameMode, area: WorldNumber): string {
  return getAreaOptions(gameMode).find((a) => a.id === area)?.title ?? '';
}

export function getFactWorld(fact: FactFamily): 1 | 2 | 3 {
  if (fact.mode === 'mult') {
    // Bereich 1: Leichte Reihen (1, 2, 5, 10) – 64 Aufgaben
    if (
      fact.a === 1 ||
      fact.a === 2 ||
      fact.a === 5 ||
      fact.a === 10 ||
      fact.b === 1 ||
      fact.b === 2 ||
      fact.b === 5 ||
      fact.b === 10
    ) {
      return 1;
    }
    // Bereich 2: Mittlere Reihen (3 & 4) – 20 Aufgaben
    if (fact.a === 3 || fact.a === 4 || fact.b === 3 || fact.b === 4) {
      return 2;
    }
    // Bereich 3: Profi-Reihen (6, 7, 8, 9) – 16 Aufgaben
    return 3;
  }

  // Zahlen-Held (plusminus) – 3 überschneidungsfreie Bereiche (45 / 31 / 24 = 100 Aufgaben)
  // Bereich 1: Zahlenraum bis 10 (45 Aufgaben)
  if (fact.c <= 10) {
    return 1;
  }
  // Bereich 2: Starke Helfer bis 20 (10+, 5+ und Verdoppeln) (31 Aufgaben)
  if (
    fact.a === 10 ||
    fact.b === 10 ||
    fact.a === 5 ||
    fact.b === 5 ||
    fact.a === fact.b
  ) {
    return 2;
  }
  // Bereich 3: Zehnerübergang (24 Aufgaben)
  return 3;
}

export function getWorldChaptersV3(
  facts: FactFamily[],
  mode: GameMode
): WorldChapterV3[] {
  if (mode === 'mult') {
    return [
      buildMultChapterV3(
        'mult_1',
        getAreaTitle('mult', 1),
        '🏝️',
        'Kernreihen 1, 2, 5, 10 (64 Aufgaben)',
        facts.filter((f) => getFactWorld(f) === 1),
        'Kernreihen malnehmen (z. B. 2 · 5)',
        'Lückenaufgaben (z. B. 2 · ? = 10)',
        'Umkehraufgaben geteilt (z. B. 10 : 2)'
      ),
      buildMultChapterV3(
        'mult_2',
        getAreaTitle('mult', 2),
        '🌋',
        'Reihen 3 & 4 (20 Aufgaben)',
        facts.filter((f) => getFactWorld(f) === 2),
        'Reihen 3 & 4 malnehmen (z. B. 3 · 7, 4 · 8)',
        'Lückenaufgaben (z. B. 4 · ? = 28)',
        'Umkehraufgaben geteilt (z. B. 28 : 4)'
      ),
      buildMultChapterV3(
        'mult_3',
        getAreaTitle('mult', 3),
        '🏰',
        'Reihen 6, 7, 8, 9 (16 Aufgaben)',
        facts.filter((f) => getFactWorld(f) === 3),
        'Profi-Reihen malnehmen (z. B. 7 · 8)',
        'Meister-Lücken (z. B. 7 · ? = 56)',
        'Schwere Geteiltaufgaben (z. B. 56 : 7)'
      ),
    ];
  }

  // Zahlen-Held (plusminus) – 3 Bereiche (45 / 31 / 24 = 100 Aufgaben)
  return [
    buildPlusMinusChapterV3(
      'pm_1',
      getAreaTitle('plusminus', 1),
      '🏝️',
      'Alle Zerlegungen bis 10 inkl. Verliebte Zahlen (45 Aufgaben)',
      facts.filter((f) => getFactWorld(f) === 1),
      'Plus bis 10 (z. B. 3 + 4, 3 + 7)',
      'Ergänzen & Lücken (z. B. 3 + ? = 10)',
      'Minus bis 10 (z. B. 10 − 3)'
    ),
    buildPlusMinusChapterV3(
      'pm_2',
      getAreaTitle('plusminus', 2),
      '🧭',
      '10+, 5+ und Verdoppeln über 10 (31 Aufgaben)',
      facts.filter((f) => getFactWorld(f) === 2),
      'Starke Helfer Plus (z. B. 10 + 4, 5 + 8, 7 + 7)',
      'Lückenaufgaben (z. B. 7 + ? = 14)',
      'Minusaufgaben (z. B. 14 − 7)'
    ),
    buildPlusMinusChapterV3(
      'pm_3',
      getAreaTitle('plusminus', 3),
      '🚀',
      'Aufgaben über 10 mit Zehnerübergang (24 Aufgaben)',
      facts.filter((f) => getFactWorld(f) === 3),
      'Zehnerübergang Plus (z. B. 6 + 7, 8 + 9)',
      'Meister-Lücken (z. B. 8 + ? = 12)',
      'Zehnerübergang Minus (z. B. 12 − 4, 13 − 6)'
    ),
  ];
}

/**
 * Liefert die Menge aller Bereiche (1..3), deren Grundaufgaben (Plus bzw. Mal)
 * zu mindestens 80% sicher beherrscht werden (`stars >= 1`).
 */
export function getMasteredAreaSetV3(
  facts: FactFamily[],
  mode: GameMode
): Set<WorldNumber> {
  const chapters = getWorldChaptersV3(facts, mode);
  const mastered = new Set<WorldNumber>();
  chapters.forEach((ch, idx) => {
    if (ch.stars >= 1) {
      mastered.add((idx + 1) as WorldNumber);
    }
  });
  return mastered;
}

/**
 * Bestimmt den didaktisch freigeschalteten Fakten-Pool:
 * - Bereich 1 ist immer aktiv.
 * - Bereich 2 schaltet sich automatisch frei, sobald Bereich 1 sicher beherrscht wird (`stars >= 1`).
 * - Bereich 3 schaltet sich automatisch frei, sobald Bereich 1 und Bereich 2 sicher beherrscht werden (`stars >= 1`).
 * - Im Freien Modus sind sofort alle 100 Aufgaben zugänglich.
 */
export function getAccessibleFactsPoolV3(
  facts: FactFamily[],
  mode: GameMode,
  freeMode = false
): {
  accessibleFacts: FactFamily[];
  unlockedWorldCount: number;
} {
  const chapters = getWorldChaptersV3(facts, mode);
  if (freeMode) {
    return {
      accessibleFacts: [...facts],
      unlockedWorldCount: chapters.length,
    };
  }

  const rawList: FactFamily[] = [...chapters[0].facts];
  let unlockedWorldCount = 1;

  if (chapters.length >= 2 && chapters[0].stars >= 1) {
    rawList.push(...chapters[1].facts);
    unlockedWorldCount = 2;
  }

  if (chapters.length >= 3 && chapters[0].stars >= 1 && chapters[1].stars >= 1) {
    rawList.push(...chapters[2].facts);
    unlockedWorldCount = 3;
  }

  const seenIds = new Set<string>();
  const accessibleFacts: FactFamily[] = [];
  for (const f of rawList) {
    if (!seenIds.has(f.id)) {
      seenIds.add(f.id);
      accessibleFacts.push(f);
    }
  }

  return { accessibleFacts, unlockedWorldCount };
}

/**
 * Prüft im Geführten Modus, ob eine Faktenfamilie noch ungefestigt ist:
 * - Bei reinem Plus/Mal (`allowGapAndInverse = false`): Grundaufgabe noch nicht sicher gelöst.
 * - Bei aktivierten Lücken & Minus/Geteilt (`allowGapAndInverse = true`): alle 3 Formen gefestigt.
 */
export function isGuidedFactUnmasteredV3(
  fact: FactFamily,
  allowGapAndInverse = false
): boolean {
  const baseVar = fact.mode === 'mult' ? 'mult' : 'add';
  if (!allowGapAndInverse) {
    return (
      fact.totalAttempts === 0 ||
      fact.repetitions < 1 ||
      !fact.masteredVariants.includes(baseVar)
    );
  }
  const inverseVar = fact.mode === 'mult' ? 'div' : 'sub';
  const hasGap = fact.masteredVariants.some((v) => v.startsWith('gap_'));
  const hasInverse = fact.masteredVariants.includes(inverseVar);
  return fact.repetitions < 3 || !hasGap || !hasInverse;
}

/**
 * Prüft, ob eine Faktenfamilie für die gewählte Rechenart noch ungelöst / ungefestigt ist.
 */
export function isOperationUnmasteredV3(
  fact: FactFamily,
  operation: PracticeOperation
): boolean {
  const ops = normalizePracticeOperations(operation);
  const inverseVar = fact.mode === 'mult' ? 'div' : 'sub';
  const baseVar = fact.mode === 'mult' ? 'mult' : 'add';

  return ops.some((op) => {
    if (op === 'inverse') return !fact.masteredVariants.includes(inverseVar);
    if (op === 'gap') return !fact.masteredVariants.some((v) => v.startsWith('gap_'));
    return fact.totalAttempts === 0 || !fact.masteredVariants.includes(baseVar);
  });
}

/**
 * Normalisiert einen Bereichs-Scope (`1 | 2 | 3 | 'all' | WorldNumber[]`) auf ein sortiertes
 * Array aktiver, freigeschalteter Bereiche (mindestens 1 Bereich).
 */
export function normalizeWorldScope(
  scope: PracticeWorldScope | undefined,
  unlockedWorldCount: number,
  freeMode = false
): WorldNumber[] {
  const maxW = Math.max(1, Math.min(3, unlockedWorldCount));
  const allUnlocked = ([1, 2, 3] as WorldNumber[]).filter((w) => w <= maxW);

  if (scope === undefined) {
    return freeMode ? allUnlocked : [1];
  }
  if (scope === 'all') {
    return allUnlocked;
  }
  if (Array.isArray(scope)) {
    const valid = ([1, 2, 3] as WorldNumber[]).filter(
      (w) => w <= maxW && scope.includes(w)
    );
    return valid.length > 0 ? valid : [maxW as WorldNumber];
  }
  const clamped = Math.min(scope, maxW) as WorldNumber;
  return [clamped];
}

/**
 * Formatiert aktive Bereiche für Zusammenfassungen und Buttons.
 */
export function formatWorldScopeSummary(
  worlds: WorldNumber[],
  gameMode: GameMode
): string {
  if (worlds.length === 1) {
    return getAreaTitle(gameMode, worlds[0]);
  }
  if (worlds.length === 3) {
    return 'Alle Bereiche';
  }
  return worlds.map((w) => getAreaTitle(gameMode, w)).join(' & ');
}

/**
 * Filtert die freigeschalteten Fakten auf den gewählten Bereichs-Scope (`1 | 2 | 3 | 'all' | WorldNumber[]`).
 * Sicherer Fallback: Wenn ein gewählter Bereich noch gesperrt ist, wird auf freigeschaltete Bereiche geclampt.
 */
export function getScopedFactsV3(
  facts: FactFamily[],
  mode: GameMode,
  freeWorldChoice = false,
  worldScope?: PracticeWorldScope
): {
  scopedFacts: FactFamily[];
  effectiveScope: PracticeWorldScope;
  accessibleFacts: FactFamily[];
  unlockedWorldCount: number;
} {
  const { accessibleFacts, unlockedWorldCount } = getAccessibleFactsPoolV3(
    facts,
    mode,
    freeWorldChoice
  );

  const activeWorlds = normalizeWorldScope(worldScope, unlockedWorldCount, freeWorldChoice);
  let effectiveScope: PracticeWorldScope;
  if (activeWorlds.length === 1) {
    effectiveScope = activeWorlds[0];
  } else if (worldScope === 'all' && activeWorlds.length === unlockedWorldCount) {
    effectiveScope = 'all';
  } else {
    effectiveScope = activeWorlds;
  }

  const scopedFacts = accessibleFacts.filter((f) => activeWorlds.includes(getFactWorld(f)));

  return {
    scopedFacts,
    effectiveScope,
    accessibleFacts,
    unlockedWorldCount,
  };
}

function buildMultChapterV3(
  id: string,
  title: string,
  icon: string,
  subtitle: string,
  chapterFacts: FactFamily[],
  star1Desc: string,
  star2Desc: string,
  star3Desc: string
): WorldChapterV3 {
  return computeChapterStatsV3(
    id,
    title,
    icon,
    subtitle,
    'mult',
    chapterFacts,
    star1Desc,
    star2Desc,
    star3Desc
  );
}

function buildPlusMinusChapterV3(
  id: string,
  title: string,
  icon: string,
  subtitle: string,
  chapterFacts: FactFamily[],
  star1Desc: string,
  star2Desc: string,
  star3Desc: string
): WorldChapterV3 {
  return computeChapterStatsV3(
    id,
    title,
    icon,
    subtitle,
    'plusminus',
    chapterFacts,
    star1Desc,
    star2Desc,
    star3Desc
  );
}

function computeChapterStatsV3(
  id: string,
  title: string,
  icon: string,
  subtitle: string,
  mode: GameMode,
  chapterFacts: FactFamily[],
  star1Desc: string,
  star2Desc: string,
  star3Desc: string
): WorldChapterV3 {
  const totalFacts = chapterFacts.length || 1;

  // Stufe 1: Fakt hat mindestens Hellgrün (green_step1, green_step2, green_step3 oder Krone) erreicht
  const s1Learned = chapterFacts.filter((f) => {
    const status = getFactVisualStatus(f);
    return status.level.startsWith('green_') || status.hasCrown;
  }).length;
  const s1Percent = Math.min(100, Math.round((s1Learned / totalFacts) * 100));
  const s1Achieved = s1Percent >= 80 && s1Learned >= 1;

  const star1Progress: StarProgressV3 = {
    current: s1Learned,
    total: totalFacts,
    percent: s1Percent,
    isUnlocked: true,
    isAchieved: s1Achieved,
  };

  // Stufe 2: Lückenaufgabe gemeistert (gap_* in masteredVariants)
  const s2Learned = chapterFacts.filter((f) =>
    f.masteredVariants.some((v) => v.startsWith('gap_'))
  ).length;
  const s2Percent = Math.min(100, Math.round((s2Learned / totalFacts) * 100));
  const s2Unlocked = s1Achieved;
  const s2Achieved = s2Unlocked && s2Percent >= 80 && s2Learned >= 1;

  const star2Progress: StarProgressV3 = {
    current: s2Learned,
    total: totalFacts,
    percent: s2Percent,
    isUnlocked: s2Unlocked,
    isAchieved: s2Achieved,
  };

  // Stufe 3: Umkehraufgabe gemeistert (div bzw. sub in masteredVariants)
  const targetInverse = mode === 'mult' ? 'div' : 'sub';
  const s3Learned = chapterFacts.filter((f) =>
    f.masteredVariants.includes(targetInverse)
  ).length;
  const s3Percent = Math.min(100, Math.round((s3Learned / totalFacts) * 100));
  const s3Unlocked = s2Achieved;
  const s3Achieved = s3Unlocked && s3Percent >= 80 && s3Learned >= 1;

  const star3Progress: StarProgressV3 = {
    current: s3Learned,
    total: totalFacts,
    percent: s3Percent,
    isUnlocked: s3Unlocked,
    isAchieved: s3Achieved,
  };

  let stars: 0 | 1 | 2 | 3 = 0;
  if (s3Achieved) stars = 3;
  else if (s2Achieved) stars = 2;
  else if (s1Achieved) stars = 1;

  let percent = 0;
  if (stars === 3) percent = 100;
  else if (stars === 2) percent = s3Percent;
  else if (stars === 1) percent = s2Percent;
  else percent = s1Percent;

  let statusText = 'Noch unentdeckt';
  if (stars === 3) statusText = 'Gemeistert! ⭐⭐⭐';
  else if (stars === 2) statusText = `Stufe 3: ${s3Learned}/${totalFacts} gemeistert (${s3Percent}%)`;
  else if (stars === 1) statusText = `Stufe 2: ${s2Learned}/${totalFacts} gemeistert (${s2Percent}%)`;
  else if (s1Learned > 0) statusText = `Stufe 1: ${s1Learned}/${totalFacts} gelernt (${s1Percent}%)`;

  const masteredFacts = chapterFacts.filter(
    (f) => getFactMastery(f) === 'mastered'
  ).length;

  return {
    id,
    title,
    icon,
    subtitle,
    mode,
    facts: chapterFacts,
    stars,
    percent,
    totalFacts,
    masteredFacts,
    statusText,
    star1Desc,
    star2Desc,
    star3Desc,
    star1Progress,
    star2Progress,
    star3Progress,
  };
}

/**
 * Erstellt eine intelligente Übungsrunde für einen bestimmten Bereich
 * anhand der explizit gewählten Rechenart (kein automatischer Zwang auf Minus/Lücken).
 */
export function buildChapterSessionQueueV3(
  chapter: WorldChapterV3,
  sessionSize = 10,
  operation: PracticeOperation = 'base'
): QueuedTaskV3[] {
  const pool = [...chapter.facts];

  // Fällige oder fehlerhafte Fakten priorisieren
  const due = pool.filter(
    (f) => f.totalAttempts > 0 && (f.dueDate <= Date.now() || f.repetitions === 0)
  );
  const dueIds = new Set(due.map((f) => f.id));
  const unlearned = pool.filter(
    (f) => isOperationUnmasteredV3(f, operation) && !dueIds.has(f.id)
  );
  const mastered = pool.filter(
    (f) => getFactMastery(f) === 'mastered' && !dueIds.has(f.id)
  );

  const selectedFacts: FactFamily[] = [];

  // 1. Bis zu 60% fällige Aufgaben
  const maxDue = Math.min(due.length, Math.ceil(sessionSize * 0.6));
  selectedFacts.push(...due.slice(0, maxDue));

  // 2. Für die gewählte Rechenart noch ungemeisterte Aufgaben
  const neededForNew = sessionSize - selectedFacts.length;
  const shuffledUnlearned = [...unlearned].sort(() => Math.random() - 0.5);
  for (const f of shuffledUnlearned) {
    if (selectedFacts.length >= maxDue + neededForNew) break;
    if (!selectedFacts.some((s) => s.id === f.id)) {
      selectedFacts.push(f);
    }
  }

  // 3. Mit Wiederholungen auffüllen
  if (selectedFacts.length < sessionSize && mastered.length > 0) {
    const shuffledMastered = [...mastered].sort(() => Math.random() - 0.5);
    for (const f of shuffledMastered) {
      if (selectedFacts.length >= sessionSize) break;
      if (!selectedFacts.some((s) => s.id === f.id)) {
        selectedFacts.push(f);
      }
    }
  }

  // 4. Notfall-Auffüllen (gemischt, nicht nach Schleifen-Reihenfolge!)
  if (selectedFacts.length < sessionSize) {
    const rest = pool
      .filter((f) => !selectedFacts.some((s) => s.id === f.id))
      .sort(() => Math.random() - 0.5);
    selectedFacts.push(...rest.slice(0, sessionSize - selectedFacts.length));
  }

  // Mischen und Variante strikt anhand der gewählten Rechenart zuordnen
  const shuffled = [...selectedFacts].sort(() => Math.random() - 0.5);

  return shuffled.map((fact) => ({
    fact,
    variant: selectTaskVariant(fact, operation),
  }));
}

/**
 * Erstellt eine Herleiten-Session (Standard: 5 Aufgaben) ausschließlich mit
 * Nicht-Kernaufgaben (3, 4, 6, 7, 8, 9), damit Kinder Zerlegungen aus Kernaufgaben üben.
 */
export function buildDeriveSessionQueueV3(
  scopedFacts: FactFamily[],
  sessionSize = 5
): FactFamily[] {
  const multFacts = scopedFacts.filter((f) => f.mode === 'mult');
  let candidates = multFacts.filter(
    (f) => !isKernaufgabeFactor(f.a) && !isKernaufgabeFactor(f.b)
  );
  if (candidates.length === 0) {
    candidates = multFacts.filter((f) => !isKernaufgabeFactor(f.a));
  }
  if (candidates.length === 0) {
    candidates = multFacts;
  }

  const freshOrWeak = candidates
    .filter((f) => f.totalAttempts === 0 || f.repetitions === 0)
    .sort(() => Math.random() - 0.5);
  const practiced = candidates
    .filter((f) => f.totalAttempts > 0 && f.repetitions > 0)
    .sort(() => Math.random() - 0.5);

  return [...freshOrWeak, ...practiced].slice(0, Math.min(sessionSize, candidates.length));
}
