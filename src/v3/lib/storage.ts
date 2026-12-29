import {
  generateMultFacts,
  generatePlusMinusFacts,
  isDerivableTask,
  selectGuidedTaskVariant,
  selectTaskVariant,
} from './generator';
import { checkHasV2Data, importProfilesFromV2 } from './migration';
import { getFactVisualStatus } from './sm2';
import {
  getFactWorld,
  getMasteredAreaSetV3,
  getScopedFactsV3,
  getWorldChaptersV3,
  isGuidedFactUnmasteredV3,
  isOperationUnmasteredV3,
  type QueuedTaskV3,
} from './chapters';
import type {
  FactFamily,
  GameMode,
  KeypadLayout,
  PracticeOperation,
  PracticeWorldScope,
  TaskVariant,
  UserProfileV3,
  UserStatsV3,
  WorldNumber,
} from './types';

export const V3_PROFILES_STORAGE_KEY = 'v3_profiles';
export const V3_ACTIVE_PROFILE_ID_KEY = 'v3_active_profile_id';
export const V3_THEME_STORAGE_KEY = 'v3_theme_preference';

export const AVAILABLE_AVATARS = [
  '🐧',
  '🦦',
  '🦊',
  '🦁',
  '🐼',
  '🦉',
  '🦄',
  '🚀',
  '🦖',
  '🐯',
  '🐨',
  '⭐',
];

export function getProfileDefaultAvatar(profile: UserProfileV3): string {
  if (profile.defaultAvatar) {
    return profile.defaultAvatar;
  }
  if (AVAILABLE_AVATARS.includes(profile.avatar)) {
    return profile.avatar;
  }
  return '🦊';
}

export function getDefaultStatsV3(): UserStatsV3 {
  return {
    stars: 0,
    streakDays: 0,
    lastPracticeDate: null,
    totalSolved: 0,
    fastSolved: 0,
    soundEnabled: true,
    timeFeedbackEnabled: true,
    sessionSize: 10,
    practiceOperation: 'base',
    practiceWorldScope: 1,
    acknowledgedUnlockedWorld: 1,
    guidedIncludeGapAndInverse: false,
    completedDailyMissions: 0,
    milestoneAudioPlayed: false,
    missionsSinceLastReminder: 0,
  };
}

export function getLocalDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export const ONBOARDING_COMPLETED_KEY = 'zahlenblitz_v3_onboarding_completed';

export function checkNeedsOnboardingV3(profiles: UserProfileV3[]): boolean {
  if (typeof window === 'undefined') return false;
  const isDone = window.localStorage.getItem(ONBOARDING_COMPLETED_KEY);
  if (isDone === 'true') return false;

  const hasHistory = profiles.some(
    (p) => (p.multStats?.totalSolved ?? 0) > 0 || (p.plusMinusStats?.totalSolved ?? 0) > 0
  );
  if (hasHistory) {
    try {
      window.localStorage.setItem(ONBOARDING_COMPLETED_KEY, 'true');
    } catch {}
    return false;
  }
  return true;
}

export const DEFAULT_MULT_PROFILE_ID = 'default_mult_v3';
export const DEFAULT_PM_PROFILE_ID = 'default_pm_v3';

export function createDefaultGuestProfileV3(mode: GameMode = 'mult'): UserProfileV3 {
  const isMult = mode === 'mult';
  const avatar = isMult ? '🚀' : '🌟';
  const defaultMultStats = {
    ...getDefaultStatsV3(),
    practiceWorldScope: 'all' as const,
  };
  const defaultPmStats = {
    ...getDefaultStatsV3(),
    practiceWorldScope: 'all' as const,
  };
  return {
    id: isMult ? DEFAULT_MULT_PROFILE_ID : DEFAULT_PM_PROFILE_ID,
    name: isMult ? '1x1 Meister ohne Speichern' : 'Zahlen-Held ohne Speichern',
    avatar,
    defaultAvatar: avatar,
    activeGameMode: mode,
    freeWorldChoice: true,
    isDefault: true,
    createdAt: 0,
    multStats: defaultMultStats,
    multFacts: generateMultFacts(),
    plusMinusStats: defaultPmStats,
    plusMinusFacts: generatePlusMinusFacts(),
    unlockedStickers: [],
  };
}

function sanitizeDefaultGuestProfile(prof: UserProfileV3, mode: GameMode): UserProfileV3 {
  const fresh = createDefaultGuestProfileV3(mode);
  return {
    ...fresh,
    activeGameMode: prof.activeGameMode ?? mode,
    multStats: {
      ...fresh.multStats,
      soundEnabled: prof.multStats?.soundEnabled ?? true,
      timeFeedbackEnabled: prof.multStats?.timeFeedbackEnabled ?? true,
      sessionSize: prof.multStats?.sessionSize ?? 10,
      practiceOperation: prof.multStats?.practiceOperation ?? 'base',
      practiceWorldScope: prof.multStats?.practiceWorldScope ?? 'all',
    },
    plusMinusStats: {
      ...fresh.plusMinusStats,
      soundEnabled: prof.plusMinusStats?.soundEnabled ?? true,
      timeFeedbackEnabled: prof.plusMinusStats?.timeFeedbackEnabled ?? true,
      sessionSize: prof.plusMinusStats?.sessionSize ?? 10,
      practiceOperation: prof.plusMinusStats?.practiceOperation ?? 'base',
      practiceWorldScope: prof.plusMinusStats?.practiceWorldScope ?? 'all',
    },
  };
}

export function ensureDefaultProfileV3(profiles: UserProfileV3[]): UserProfileV3[] {
  // Entferne frühere Gast-/"Ohne Speichern"-Profile
  const filtered = profiles.filter(
    (p) =>
      p.id !== 'default_user_v3' &&
      p.id !== DEFAULT_MULT_PROFILE_ID &&
      p.id !== DEFAULT_PM_PROFILE_ID &&
      !p.isDefault
  );

  if (filtered.length === 0) {
    return [createNewProfileV3('Spieler 1', '🦊', 'plusminus')];
  }
  return filtered;
}

export interface NewProfileOptionsV3 {
  timeFeedbackEnabled?: boolean;
  practiceOperation?: PracticeOperation;
  freeWorldChoice?: boolean;
  keypadLayout?: KeypadLayout;
}

export function createNewProfileV3(
  name = 'Spieler 1',
  avatar = '🦊',
  activeGameMode: GameMode = 'plusminus',
  options?: NewProfileOptionsV3
): UserProfileV3 {
  const id = `user_v3_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const freeWorldChoice = options?.freeWorldChoice ?? false;
  const timeFeedbackEnabled = options?.timeFeedbackEnabled ?? true;
  const practiceOperation: PracticeOperation = options?.practiceOperation ?? ['base'];
  const practiceWorldScope = freeWorldChoice ? ('all' as const) : (1 as const);
  const keypadLayout: KeypadLayout =
    options?.keypadLayout ?? (activeGameMode === 'mult' ? 'pin' : 'row');

  return {
    id,
    name: name.trim() || 'Spieler 1',
    avatar,
    defaultAvatar: avatar,
    activeGameMode,
    keypadLayout,
    freeWorldChoice,
    createdAt: Date.now(),
    multStats: {
      ...getDefaultStatsV3(),
      timeFeedbackEnabled,
      practiceOperation,
      practiceWorldScope,
    },
    multFacts: generateMultFacts(),
    plusMinusStats: {
      ...getDefaultStatsV3(),
      timeFeedbackEnabled,
      practiceOperation,
      practiceWorldScope,
    },
    plusMinusFacts: generatePlusMinusFacts(),
    unlockedStickers: [],
  };
}

export function loadV3ProfilesAndActiveId(): {
  profiles: UserProfileV3[];
  activeProfileId: string;
} {
  if (typeof window === 'undefined') {
    const fallback = createNewProfileV3();
    return {
      profiles: ensureDefaultProfileV3([fallback]),
      activeProfileId: fallback.id,
    };
  }

  try {
    const raw = window.localStorage.getItem(V3_PROFILES_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as UserProfileV3[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        const nonDefault = parsed.filter(
          (p) =>
            p.id !== 'default_user_v3' &&
            p.id !== DEFAULT_MULT_PROFILE_ID &&
            p.id !== DEFAULT_PM_PROFILE_ID &&
            !p.isDefault
        );
        // Falls in v3 nur ein ungespieltes Dummy-Profil liegt, aber v2 echte Daten hat: automatisch migrieren!
        const isUnplayedDefault =
          nonDefault.length === 1 &&
          (nonDefault[0].multStats.totalSolved ?? 0) === 0 &&
          (nonDefault[0].multStats.stars ?? 0) === 0 &&
          (nonDefault[0].plusMinusStats.totalSolved ?? 0) === 0 &&
          (nonDefault[0].plusMinusStats.stars ?? 0) === 0;

        if (isUnplayedDefault && checkHasV2Data()) {
          const autoImport = importProfilesFromV2();
          if (autoImport.success && autoImport.profiles.length > 0) {
            const withDefault = ensureDefaultProfileV3(autoImport.profiles);
            return {
              profiles: withDefault,
              activeProfileId: withDefault[0].id,
            };
          }
        }

        const sanitized = ensureDefaultProfileV3(
          parsed.map((p) => ({
            ...p,
            defaultAvatar: getProfileDefaultAvatar(p),
            keypadLayout:
              p.keypadLayout ?? ((p.activeGameMode ?? 'mult') === 'mult' ? 'pin' : 'row'),
            unlockedStickers: p.unlockedStickers ?? [],
            multStats: {
              ...p.multStats,
              practiceOperation: p.multStats.practiceOperation ?? ('base' as const),
              freeModeDerive: p.multStats.freeModeDerive ?? false,
              guidedIncludeGapAndInverse: p.multStats.guidedIncludeGapAndInverse ?? false,
              completedDailyMissions: p.multStats.completedDailyMissions ?? 0,
              milestoneAudioPlayed: p.multStats.milestoneAudioPlayed ?? false,
              missionsSinceLastReminder: p.multStats.missionsSinceLastReminder ?? 0,
            },
            multFacts: (p.multFacts ?? []).map((f) => ({
              ...f,
              directSolves: f.directSolves ?? 0,
            })),
            plusMinusStats: {
              ...p.plusMinusStats,
              practiceOperation: p.plusMinusStats.practiceOperation ?? ('base' as const),
              freeModeDerive: p.plusMinusStats.freeModeDerive ?? false,
              guidedIncludeGapAndInverse: p.plusMinusStats.guidedIncludeGapAndInverse ?? false,
              completedDailyMissions: p.plusMinusStats.completedDailyMissions ?? 0,
              milestoneAudioPlayed: p.plusMinusStats.milestoneAudioPlayed ?? false,
              missionsSinceLastReminder: p.plusMinusStats.missionsSinceLastReminder ?? 0,
            },
            plusMinusFacts: (p.plusMinusFacts ?? []).map((f) => ({
              ...f,
              directSolves: f.directSolves ?? 0,
            })),
          }))
        );
        const savedActiveId = window.localStorage.getItem(V3_ACTIVE_PROFILE_ID_KEY);
        const exists = sanitized.some((p) => p.id === savedActiveId);
        const activeProfileId = exists && savedActiveId ? savedActiveId : sanitized[0].id;
        return { profiles: sanitized, activeProfileId };
      }
    }

    // Wenn v3 noch gar keine Daten hat: automatisch verlustfrei aus v2 übernehmen!
    if (checkHasV2Data()) {
      const autoImport = importProfilesFromV2();
      if (autoImport.success && autoImport.profiles.length > 0) {
        const withDefault = ensureDefaultProfileV3(autoImport.profiles);
        return {
          profiles: withDefault,
          activeProfileId: withDefault[0].id,
        };
      }
    }
  } catch {}

  const initial = createNewProfileV3();
  const initialProfiles = ensureDefaultProfileV3([initial]);
  saveV3ProfilesAndActiveId(initialProfiles, initial.id);
  return { profiles: initialProfiles, activeProfileId: initial.id };
}

export function saveV3ProfilesAndActiveId(
  profiles: UserProfileV3[],
  activeProfileId: string
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(V3_PROFILES_STORAGE_KEY, JSON.stringify(profiles));
    window.localStorage.setItem(V3_ACTIVE_PROFILE_ID_KEY, activeProfileId);
  } catch {}
}

export function registerDailyPracticeV3(stats: UserStatsV3): UserStatsV3 {
  const today = getLocalDateString();
  if (stats.lastPracticeDate === today) {
    return stats.streakDays === 0 ? { ...stats, streakDays: 1 } : stats;
  }

  let nextStreak = 1;
  if (stats.lastPracticeDate) {
    // Kindgerechter Wochenend- & Reisepuffer:
    // Grundschulkinder haben kein eigenes Smartphone und sind am Wochenende oder auf Ausflügen oft ohne Tablet.
    // Bis zu 3 Tage Pause (z.B. Freitag geübt -> Sa/So Pause -> Montag wieder da) brechen die Serie NICHT ab!
    const todayDate = new Date(today + 'T00:00:00');
    const lastDate = new Date(stats.lastPracticeDate + 'T00:00:00');
    const diffMs = todayDate.getTime() - lastDate.getTime();
    const diffDays = Math.round(diffMs / (1000 * 3600 * 24));

    if (diffDays >= 1 && diffDays <= 3) {
      nextStreak = (stats.streakDays || 0) + 1;
    } else {
      nextStreak = 1;
    }
  }

  return {
    ...stats,
    streakDays: nextStreak,
    lastPracticeDate: today,
  };
}

/**
 * Entzerrt die Session-Queue:
 * - Keine direkte Nachbarschaft derselben Faktenfamilie (Abstand >= 3)
 * - Keine 3 Lückenaufgaben in Folge
 */
export function smartShuffleV3(tasks: QueuedTaskV3[]): QueuedTaskV3[] {
  if (tasks.length <= 1) return [...tasks];

  const pool = [...tasks];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  const result: QueuedTaskV3[] = [];
  const remaining = [...pool];

  while (remaining.length > 0) {
    const recentFamilies = result.slice(-2).map((t) => t.fact.id);
    const lastTwoAreGaps =
      result.length >= 2 &&
      result[result.length - 1].variant.startsWith('gap_') &&
      result[result.length - 2].variant.startsWith('gap_');

    let candidateIdx = remaining.findIndex((t) => {
      if (lastTwoAreGaps && t.variant.startsWith('gap_')) return false;
      if (recentFamilies.includes(t.fact.id)) return false;
      return true;
    });

    if (candidateIdx === -1) {
      candidateIdx = remaining.findIndex((t) => !recentFamilies.includes(t.fact.id));
    }
    if (candidateIdx === -1 && result.length > 0) {
      const lastFam = result[result.length - 1].fact.id;
      candidateIdx = remaining.findIndex((t) => t.fact.id !== lastFam);
    }
    if (candidateIdx === -1) {
      candidateIdx = 0;
    }

    result.push(remaining.splice(candidateIdx, 1)[0]);
  }

  return result;
}

/**
 * Ordnet ungelernte Fakten didaktisch ausgewogen und abwechslungsreich:
 * - Verhindert starre Schleifenabfolgen (wie 1x1, 2x1, 3x1...)
 * - Bereich 1 bei 1x1: Mischt die 4 Kernreihen (2er, 5er, 10er, 1er) im Round-Robin,
 *   sodass Verdoppeln (2x) und Fünfersprünge (5x) von der ersten Session an gleichberechtigt
 *   neben den 1er- und 10er-Aufgaben vorkommen.
 * - Bereich 1 bei Zahlen-Held: Ausgewogene Mischung aus Verdoppeln, Partnern zur 10,
 *   Fast-Verdoppeln und Zerlegungen.
 * - Sukzessiver Stufenaufbau: Fakten aus freigeschalteten Bereichen werden stufenweise
 *   (oder im Freien Modus bereichsübergreifend) geordnet.
 */
export function orderUnlearnedFactsV3(
  unlearnedRaw: FactFamily[],
  mode: GameMode,
  freeMode = false
): FactFamily[] {
  if (unlearnedRaw.length === 0) return [];

  // Hilfsfunktion: Mischt mehrere Eimer im Round-Robin-Verfahren
  const roundRobin = (buckets: FactFamily[][]): FactFamily[] => {
    const shuffledBuckets = buckets.map((b) => [...b].sort(() => Math.random() - 0.5));
    const result: FactFamily[] = [];
    while (shuffledBuckets.some((b) => b.length > 0)) {
      for (const bucket of shuffledBuckets) {
        if (bucket.length > 0) {
          result.push(bucket.shift()!);
        }
      }
    }
    return result;
  };

  // Hilfsfunktion zur didaktischen Ausbalancierung einer einzelnen Stufe
  const balanceStage = (facts: FactFamily[], stageNum: number): FactFamily[] => {
    if (facts.length === 0) return [];

    if (mode === 'mult') {
      if (stageNum === 1) {
        // Kernreihen: 2er (Verdoppeln), 5er, 10er, 1er gleichberechtigt mischen!
        const b2: FactFamily[] = [];
        const b5: FactFamily[] = [];
        const b10: FactFamily[] = [];
        const b1: FactFamily[] = [];

        for (const f of facts) {
          if (f.a === 2 || f.b === 2) {
            b2.push(f);
          } else if (f.a === 5 || f.b === 5) {
            b5.push(f);
          } else if (f.a === 10 || f.b === 10) {
            b10.push(f);
          } else {
            b1.push(f);
          }
        }
        return roundRobin([b2, b5, b10, b1]);
      } else if (stageNum === 2) {
        // Forscherreihen: 3er und 4er abwechselnd
        const b3 = facts.filter((f) => f.a === 3 || f.b === 3);
        const b4 = facts.filter((f) => !b3.includes(f));
        return roundRobin([b3, b4]);
      } else {
        // Königsreihen (6, 7, 8, 9): Bunt gemischt
        return [...facts].sort(() => Math.random() - 0.5);
      }
    } else {
      // plusminus (Zahlen-Held)
      if (stageNum === 1) {
        // Bereich 1 (Zahlenraum bis 10): Verdoppeln, Partner zur 10, Fast-Verdoppeln, Zerlegungen
        const bDoubles = facts.filter((f) => f.a === f.b);
        const bTens = facts.filter((f) => f.c === 10 && f.a !== f.b);
        const bNear = facts.filter((f) => Math.abs(f.a - f.b) === 1);
        const bRest = facts.filter(
          (f) => !bDoubles.includes(f) && !bTens.includes(f) && !bNear.includes(f)
        );
        return roundRobin([bDoubles, bTens, bNear, bRest]);
      } else if (stageNum === 2) {
        // Bereich 2 (Starke Helfer bis 20): 10+, 5+ und Verdoppeln
        const bTens = facts.filter((f) => f.a === 10 || f.b === 10);
        const bFives = facts.filter(
          (f) => (f.a === 5 || f.b === 5) && !bTens.includes(f)
        );
        const bDoubles = facts.filter(
          (f) => f.a === f.b && !bTens.includes(f) && !bFives.includes(f)
        );
        const bRest = facts.filter(
          (f) => !bTens.includes(f) && !bFives.includes(f) && !bDoubles.includes(f)
        );
        return roundRobin([bTens, bFives, bDoubles, bRest]);
      } else {
        // Bereich 3 (Zehnerübergang)
        return [...facts].sort(() => Math.random() - 0.5);
      }
    }
  };

  const s1 = balanceStage(unlearnedRaw.filter((f) => getFactWorld(f) === 1), 1);
  const s2 = balanceStage(unlearnedRaw.filter((f) => getFactWorld(f) === 2), 2);
  const s3 = balanceStage(unlearnedRaw.filter((f) => getFactWorld(f) === 3), 3);

  if (freeMode) {
    // Im Freien Modus: Round-Robin über alle 3 Stufen
    return roundRobin([s1, s2, s3]);
  }

  // Geführter Modus: Erst Stufe 1 meistern, dann Stufe 2, dann Stufe 3
  return [...s1, ...s2, ...s3];
}

function pickSessionVariant(
  fact: FactFamily,
  guided: boolean,
  operation: PracticeOperation,
  guidedIncludeGapAndInverse: boolean,
  masteredAreas: Set<WorldNumber>
): TaskVariant {
  if (!guided) {
    return selectTaskVariant(fact, operation);
  }
  const allowGapAndInverse =
    guidedIncludeGapAndInverse && masteredAreas.has(getFactWorld(fact));
  return selectGuidedTaskVariant(fact, allowGapAndInverse);
}

/**
 * Erstellt die Tagesmission (Daily Session Queue):
 * - Im Geführten Modus (`freeMode = false`): respektiert freigeschaltete Bereiche;
 *   startet mit reinen Plus/Mal-Aufgaben und nimmt Lücken/Umkehrung nur für gefestigte Bereiche dazu,
 *   wenn `guidedIncludeGapAndInverse` aktiv ist.
 * - Im Freien Modus (`freeMode = true`): alle 100 Aufgaben aktiv, nutzt gewählte Bereiche & Rechenart.
 */
export function buildDailySessionQueueV3(
  facts: FactFamily[],
  sessionSize = 10,
  now = Date.now(),
  freeMode = false,
  operation: PracticeOperation = 'base',
  stageScope?: PracticeWorldScope,
  preferDeriveFacts = false,
  guidedIncludeGapAndInverse = false
): QueuedTaskV3[] {
  const mode = facts[0]?.mode ?? 'mult';
  const guided = !freeMode;
  const effectiveRequestedScope = stageScope ?? 'all';
  const { scopedFacts, effectiveScope } = getScopedFactsV3(
    facts,
    mode,
    freeMode,
    effectiveRequestedScope
  );
  const masteredAreas = guided
    ? getMasteredAreaSetV3(facts, mode)
    : new Set<WorldNumber>();
  const candidateFacts =
    freeMode && preferDeriveFacts && mode === 'mult'
      ? scopedFacts.filter((f) => isDerivableTask(f, 'mult'))
      : scopedFacts;
  const activeFacts = candidateFacts.length > 0 ? candidateFacts : scopedFacts;
  const scopedIds = new Set(activeFacts.map((f) => f.id));

  // 1. Fällige Wiederholungen – begrenzt auf den freigeschalteten Scope
  const due = facts
    .filter(
      (f) =>
        scopedIds.has(f.id) &&
        f.totalAttempts > 0 &&
        (f.dueDate <= now || f.repetitions === 0)
    )
    .sort((a, b) => {
      if (a.repetitions === 0 && b.repetitions !== 0) return -1;
      if (b.repetitions === 0 && a.repetitions !== 0) return 1;
      return a.dueDate - b.dueDate;
    });
  const dueIds = new Set(due.map((f) => f.id));

  // 2. Noch ungelöste/ungemeisterte Fakten im Scope
  const unlearnedRaw = activeFacts.filter((f) =>
    guided
      ? isGuidedFactUnmasteredV3(
          f,
          guidedIncludeGapAndInverse && masteredAreas.has(getFactWorld(f))
        ) && !dueIds.has(f.id)
      : isOperationUnmasteredV3(f, operation) && !dueIds.has(f.id)
  );

  const isMultiStageScope =
    effectiveScope === 'all' ||
    (Array.isArray(effectiveScope) && effectiveScope.length > 1);
  const freshUnlearned = unlearnedRaw.filter((f) => f.totalAttempts === 0);
  const advancingUnlearned = unlearnedRaw.filter((f) => f.totalAttempts > 0);
  const orderedFresh = orderUnlearnedFactsV3(
    freshUnlearned,
    mode,
    freeMode && isMultiStageScope
  );
  const orderedAdvancing = orderUnlearnedFactsV3(
    advancingUnlearned,
    mode,
    freeMode && isMultiStageScope
  );
  const unlearned = [...orderedFresh, ...orderedAdvancing];

  // 3. Zukünftige Festigungs-Fakten (nur aus dem freigeschalteten Scope)
  const upcoming = facts
    .filter(
      (f) =>
        scopedIds.has(f.id) &&
        !dueIds.has(f.id) &&
        f.totalAttempts > 0 &&
        f.dueDate > now &&
        f.repetitions > 0
    )
    .sort((a, b) => a.dueDate - b.dueDate);

  const selectedFacts: FactFamily[] = [];

  const maxDue = Math.min(due.length, Math.floor(sessionSize * 0.6));
  selectedFacts.push(...due.slice(0, maxDue));

  const neededForNew = sessionSize - selectedFacts.length;
  if (neededForNew > 0 && unlearned.length > 0) {
    selectedFacts.push(...unlearned.slice(0, neededForNew));
  }

  if (selectedFacts.length < sessionSize) {
    const extraDue = due.slice(maxDue, maxDue + (sessionSize - selectedFacts.length));
    selectedFacts.push(...extraDue);
  }
  if (selectedFacts.length < sessionSize) {
    for (const f of upcoming) {
      if (selectedFacts.length >= sessionSize) break;
      if (!selectedFacts.some((s) => s.id === f.id)) {
        selectedFacts.push(f);
      }
    }
  }

  // Falls alle Fakten des Scopes schon erledigt sind: zufällig aus diesem Scope auffüllen
  if (selectedFacts.length < sessionSize) {
    const fallbackPool = activeFacts
      .filter((f) => !selectedFacts.some((s) => s.id === f.id))
      .sort(() => Math.random() - 0.5);
    selectedFacts.push(...fallbackPool.slice(0, sessionSize - selectedFacts.length));
  }

  const tasks: QueuedTaskV3[] = selectedFacts.map((fact) => ({
    fact,
    variant: pickSessionVariant(
      fact,
      guided,
      operation,
      guidedIncludeGapAndInverse,
      masteredAreas
    ),
  }));

  return smartShuffleV3(tasks);
}

/**
 * Erstellt eine gezielte Übungsrunde für eine bestimmte Reihe (z. B. 7er-Reihe oder Rechnen mit 7).
 * Beinhaltet die freigeschalteten Aufgaben dieser Reihe, priorisiert fällige/ungemeisterte und mischt sie.
 */
export function buildRowSessionQueueV3(
  facts: FactFamily[],
  targetNumber: number,
  sessionSize = 10,
  operation: PracticeOperation = 'base',
  guided = false,
  guidedIncludeGapAndInverse = false,
  masteredAreas?: Set<WorldNumber>
): QueuedTaskV3[] {
  const mode = facts[0]?.mode ?? 'mult';
  const resolvedMasteredAreas =
    masteredAreas ?? (guided ? getMasteredAreaSetV3(facts, mode) : new Set<WorldNumber>());

  // Bevorzuge primär a === targetNumber (z. B. 7 × 1 .. 7 × 10), ergänze mit Tauschaufgaben (b === targetNumber)
  const primaryFacts = facts.filter((f) => f.a === targetNumber);
  const secondaryFacts = facts.filter((f) => f.b === targetNumber && f.a !== targetNumber);
  const pool = [...primaryFacts, ...secondaryFacts];

  if (pool.length === 0) return [];

  // Fällige / fehlerhafte Aufgaben zuerst
  const due = pool.filter(
    (f) => f.totalAttempts > 0 && (f.dueDate <= Date.now() || f.repetitions === 0)
  );
  const unlearned = pool.filter((f) =>
    guided
      ? isGuidedFactUnmasteredV3(
          f,
          guidedIncludeGapAndInverse && resolvedMasteredAreas.has(getFactWorld(f))
        )
      : isOperationUnmasteredV3(f, operation)
  );
  const mastered = pool.filter((f) => f.repetitions > 0);

  const selectedFacts: FactFamily[] = [];

  // 1. Fällige Wiederholungen
  selectedFacts.push(...due.slice(0, sessionSize));

  // 2. Noch ungemeisterte Aufgaben dieser Reihe (gemischt)
  for (const f of [...unlearned].sort(() => Math.random() - 0.5)) {
    if (selectedFacts.length >= sessionSize) break;
    if (!selectedFacts.some((s) => s.id === f.id)) {
      selectedFacts.push(f);
    }
  }

  // 3. Mit Wiederholungen auffüllen
  for (const f of [...mastered].sort(() => Math.random() - 0.5)) {
    if (selectedFacts.length >= sessionSize) break;
    if (!selectedFacts.some((s) => s.id === f.id)) {
      selectedFacts.push(f);
    }
  }

  // 4. Fallback aus primaryFacts
  for (const f of [...primaryFacts].sort(() => Math.random() - 0.5)) {
    if (selectedFacts.length >= sessionSize) break;
    if (!selectedFacts.some((s) => s.id === f.id)) {
      selectedFacts.push(f);
    }
  }

  const tasks: QueuedTaskV3[] = selectedFacts.slice(0, sessionSize).map((fact) => ({
    fact,
    variant: pickSessionVariant(
      fact,
      guided,
      operation,
      guidedIncludeGapAndInverse,
      resolvedMasteredAreas
    ),
  }));

  return smartShuffleV3(tasks);
}

/**
 * Ermittelt alle Wackelkandidaten für den gezielten Schwachstellen-Trainer:
 * Alle Fakten ab Stufe Rosa (2× falsch) und Dunkelrot (≥ 3× falsch).
 * Einmalige gelbe Vertipper und langsame richtige Antworten zählen nicht dazu.
 */
export function getWeakSpotFactsV3(facts: FactFamily[]): FactFamily[] {
  return facts
    .filter((f) => {
      const vis = getFactVisualStatus(f);
      return vis.level === 'wrong_soft' || vis.level === 'wrong_hard';
    })
    .sort((a, b) => {
      const aMistakes = a.totalAttempts - a.correctAttempts;
      const bMistakes = b.totalAttempts - b.correctAttempts;
      const aWeight =
        (aMistakes >= 3 ? 100 : 0) +
        aMistakes * 25 +
        (3.0 - a.easeFactor) * 20;
      const bWeight =
        (bMistakes >= 3 ? 100 : 0) +
        bMistakes * 25 +
        (3.0 - b.easeFactor) * 20;
      return bWeight - aWeight;
    });
}

/**
 * Erstellt eine fokussierte Übungsrunde für die Wackelkandidaten (Schwachstellen-Trainer).
 */
export function buildWeakSpotsSessionQueueV3(
  facts: FactFamily[],
  sessionSize = 10,
  operation: PracticeOperation = 'base',
  guided = false,
  guidedIncludeGapAndInverse = false,
  masteredAreas?: Set<WorldNumber>
): QueuedTaskV3[] {
  const weakSpots = getWeakSpotFactsV3(facts);
  if (weakSpots.length === 0) return [];

  const mode = facts[0]?.mode ?? 'mult';
  const resolvedMasteredAreas =
    masteredAreas ?? (guided ? getMasteredAreaSetV3(facts, mode) : new Set<WorldNumber>());

  const selectedFacts: FactFamily[] = [...weakSpots.slice(0, sessionSize)];

  // Falls weniger als sessionSize Wackelkandidaten vorhanden sind, mit begonnenen Fakten auffüllen
  if (selectedFacts.length < sessionSize) {
    const fallbackPool = facts.filter(
      (f) => f.totalAttempts > 0 && !selectedFacts.some((s) => s.id === f.id)
    );
    selectedFacts.push(...fallbackPool.slice(0, sessionSize - selectedFacts.length));
  }

  // Falls immer noch Plätze frei sind (z.B. am Anfang mit wenigen Aufgaben):
  // Wiederhole die Wackelkandidaten gezielt, bis die Runde voll ist
  while (selectedFacts.length < sessionSize && weakSpots.length > 0) {
    const candidate = weakSpots[selectedFacts.length % weakSpots.length];
    selectedFacts.push(candidate);
  }

  const tasks: QueuedTaskV3[] = selectedFacts.map((fact) => ({
    fact,
    variant: pickSessionVariant(
      fact,
      guided,
      operation,
      guidedIncludeGapAndInverse,
      resolvedMasteredAreas
    ),
  }));

  return smartShuffleV3(tasks);
}

/**
 * Erstellt eine schnelle Aufgaben-Queue für die 60-Sekunden-Blitz-Challenge:
 * - Respektiert den Lernpfad (Geführt vs. Frei) und die Rechenart (`PracticeOperation`)
 * - Zieht primär bereits geübte Fakten im Scope (oder alle im Scope, falls < 10)
 */
export function buildBlitzChallengeQueueV3(
  facts: FactFamily[],
  count = 60,
  freeMode = false,
  operation: PracticeOperation = 'base',
  stageScope: PracticeWorldScope = 'all',
  guidedIncludeGapAndInverse = false
): QueuedTaskV3[] {
  const mode = facts[0]?.mode ?? 'mult';
  const guided = !freeMode;
  const { scopedFacts } = getScopedFactsV3(facts, mode, freeMode, stageScope);
  const masteredAreas = guided
    ? getMasteredAreaSetV3(facts, mode)
    : new Set<WorldNumber>();

  let pool = scopedFacts.filter((f) => f.repetitions >= 1);
  if (pool.length < 10) {
    pool = scopedFacts;
  }

  const result: QueuedTaskV3[] = [];
  while (result.length < count && pool.length > 0) {
    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    for (const fact of shuffled) {
      result.push({
        fact,
        variant: pickSessionVariant(
          fact,
          guided,
          operation,
          guidedIncludeGapAndInverse,
          masteredAreas
        ),
      });
      if (result.length >= count) break;
    }
  }

  return result;
}

export interface MilestoneEvaluationResult {
  updatedStats: UserStatsV3;
  shouldAutoPlay: boolean;
  showBanner: boolean;
  audioSrc: string | null;
}

export function getMilestoneAudioUrl(mode: GameMode): string {
  const file = mode === 'mult' ? 'milestone-1x1.mp3' : 'milestone-zahlenheld.mp3';
  if (
    typeof window !== 'undefined' &&
    /\/(v1|v2|v3|develop)(\/|$)/.test(window.location.pathname)
  ) {
    return `../audio/${file}`;
  }
  return `./audio/${file}`;
}

/**
 * Prüft am Ende einer abgeschlossenen Tagesmission im geführten Modus,
 * ob der Meilenstein (80 % im ersten Bereich) erreicht ist und ob die
 * vorab generierte HD-Sprachansage automatisch abgespielt werden soll:
 * - Beim allerersten Erreichen des Meilensteins -> sofort abspielen, milestoneAudioPlayed = true, missionsSinceLastReminder = 0
 * - Danach alle 10 abgeschlossenen Tagesmissionen erneut abspielen
 * - Sobald der Eltern-Schalter (guidedIncludeGapAndInverse) aktiviert ist -> kompletter Stopp
 */
export function evaluateMilestoneAudioOnDailyMissionComplete(
  stats: UserStatsV3,
  facts: FactFamily[],
  mode: GameMode,
  isFreeMode = false
): MilestoneEvaluationResult {
  const nextCompleted = (stats.completedDailyMissions ?? 0) + 1;

  if (isFreeMode) {
    return {
      updatedStats: {
        ...stats,
        completedDailyMissions: nextCompleted,
      },
      shouldAutoPlay: false,
      showBanner: false,
      audioSrc: null,
    };
  }

  const chapters = getWorldChaptersV3(facts, mode);
  const firstAreaMastered =
    (chapters[0]?.star1Progress.percent ?? 0) >= 80 &&
    (chapters[0]?.star1Progress.current ?? 0) >= 1;
  const parentUnlocked = Boolean(stats.guidedIncludeGapAndInverse);

  if (parentUnlocked || !firstAreaMastered) {
    return {
      updatedStats: {
        ...stats,
        completedDailyMissions: nextCompleted,
      },
      shouldAutoPlay: false,
      showBanner: false,
      audioSrc: null,
    };
  }

  const audioSrc = getMilestoneAudioUrl(mode);
  const alreadyPlayed = Boolean(stats.milestoneAudioPlayed);

  if (!alreadyPlayed) {
    return {
      updatedStats: {
        ...stats,
        completedDailyMissions: nextCompleted,
        milestoneAudioPlayed: true,
        missionsSinceLastReminder: 0,
      },
      shouldAutoPlay: true,
      showBanner: true,
      audioSrc,
    };
  }

  const nextReminderCount = (stats.missionsSinceLastReminder ?? 0) + 1;
  if (nextReminderCount >= 10) {
    return {
      updatedStats: {
        ...stats,
        completedDailyMissions: nextCompleted,
        milestoneAudioPlayed: true,
        missionsSinceLastReminder: 0,
      },
      shouldAutoPlay: true,
      showBanner: true,
      audioSrc,
    };
  }

  return {
    updatedStats: {
      ...stats,
      completedDailyMissions: nextCompleted,
      milestoneAudioPlayed: true,
      missionsSinceLastReminder: nextReminderCount,
    },
    shouldAutoPlay: false,
    showBanner: true,
    audioSrc,
  };
}

export function countDueFactsV3(facts: FactFamily[], now = Date.now()): number {
  return facts.filter(
    (f) => f.totalAttempts > 0 && (f.dueDate <= now || f.repetitions === 0)
  ).length;
}

export function downloadProfileBackupV3(profile: UserProfileV3): void {
  if (typeof window === 'undefined') return;
  const exportData = {
    format: 'zahlenblitz_profile_backup_v3',
    version: 3,
    exportedAt: new Date().toISOString(),
    profile,
  };
  const jsonStr = JSON.stringify(exportData, null, 2);
  const blob = new Blob([jsonStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeName =
    profile.name
      .toLowerCase()
      .replace(/[^a-z0-9äöüß_-]/gi, '_')
      .replace(/_+/g, '_') || 'spieler';
  const dateStr = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `zahlenblitz_v3_profil_${safeName}_${dateStr}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
