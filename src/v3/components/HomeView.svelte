<script lang="ts">
  import { playKeyTap, playSuccessSound } from '../lib/audio';
  import {
    getAreaOptions,
    getAreaTitle,
    normalizeWorldScope,
    type WorldChapterV3,
  } from '../lib/chapters';
  import { normalizePracticeOperations } from '../lib/generator';
  import { ALL_STICKERS } from '../lib/stickers';
  import {
    countDueFactsV3,
    getLocalDateString,
    getProfileDefaultAvatar,
    getWeakSpotFactsV3,
  } from '../lib/storage';
  import { scrollLock } from '../lib/scrollLock';
  import type {
    FactFamily,
    GameMode,
    OperationKind,
    PracticeOperation,
    PracticeWorldScope,
    UserProfileV3,
    UserStatsV3,
    WorldNumber,
  } from '../lib/types';
  import ParentalGateModal from './ParentalGateModal.svelte';
  import GuideModal from './GuideModal.svelte';
  import Heatmap from './Heatmap.svelte';
  import StickerModal from './StickerModal.svelte';

  interface Props {
    gameMode: GameMode;
    facts: FactFamily[];
    scopedFacts?: FactFamily[];
    stats: UserStatsV3;
    activeProfile: UserProfileV3;
    profiles: UserProfileV3[];
    soundEnabled: boolean;
    timeFeedbackEnabled?: boolean;
    highlightStars?: boolean;
    practiceOperation?: PracticeOperation;
    practiceWorldScope?: PracticeWorldScope;
    unlockedWorldCount?: number;
    freeModeDerive?: boolean;
    onAcknowledgeStars?: () => void;
    onSelectOperation?: (op: PracticeOperation) => void;
    onSelectWorldScope?: (scope: PracticeWorldScope) => void;
    onToggleFreeMode?: (freeMode: boolean) => void;
    onToggleFreeModeDerive?: (derive: boolean) => void;
    onEnableGuidedGapAndInverse?: () => void;
    onAcknowledgeMilestone?: (unlockedCount: number) => void;
    onSelectProfile: (id: string) => void;
    onToggleSound: () => void;
    onToggleTimeFeedback?: () => void;
    onStartDailySession: () => void;
    onStartWeakSpots: () => void;
    onStartBlitz: () => void;
    onStartChapterSession: (chapter: WorldChapterV3) => void;
    onStartRowSession?: (rowNumber: number) => void;
    onPracticeFact: (fact: FactFamily) => void;
    onDeriveFact?: (fact: FactFamily) => void;
    onOpenUsers: () => void;
    onOpenLegal: () => void;
    onSaveStickers?: (
      unlockedStickers: string[],
      newStars: number,
      newBadge?: string,
      newAvatar?: string
    ) => void;
  }

  let {
    gameMode,
    facts,
    scopedFacts,
    stats,
    activeProfile,
    profiles,
    soundEnabled,
    timeFeedbackEnabled = true,
    highlightStars = false,
    practiceOperation = 'base',
    practiceWorldScope = 'all',
    unlockedWorldCount = 1,
    freeModeDerive = false,
    onAcknowledgeStars,
    onSelectOperation,
    onSelectWorldScope,
    onToggleFreeMode,
    onToggleFreeModeDerive,
    onEnableGuidedGapAndInverse,
    onAcknowledgeMilestone,
    onSelectProfile,
    onToggleSound,
    onToggleTimeFeedback,
    onStartDailySession,
    onStartWeakSpots,
    onStartBlitz,
    onStartChapterSession,
    onStartRowSession,
    onPracticeFact,
    onDeriveFact,
    onOpenUsers,
    onOpenLegal,
    onSaveStickers,
  }: Props = $props();

  let activeFactsScope = $derived(scopedFacts ?? facts);
  let dueCount = $derived(countDueFactsV3(activeFactsScope));
  let hasPracticedToday = $derived(stats.lastPracticeDate === getLocalDateString());
  let weakSpotCount = $derived(getWeakSpotFactsV3(activeFactsScope).length);
  let canAffordNewSticker = $derived.by(() => {
    const unlocked = new Set(activeProfile.unlockedStickers ?? []);
    return ALL_STICKERS.some((s) => !unlocked.has(s.id) && stats.stars >= s.cost);
  });
  let shouldPulseStars = $derived(highlightStars && canAffordNewSticker);

  let isProgressPaused = $derived(activeProfile.trackProgress === false);
  let isFreeMode = $derived(activeProfile.freeWorldChoice ?? false);

  let showUserDropdown = $state(false);
  let showParentalGate = $state(false);
  let showGuideModal = $state(false);
  let showStickerModal = $state(false);
  let showNoWeakSpotsModal = $state(false);

  // Didaktische Reihenfolge im Freien Modus: Lücken zwingend vor Geteilt/Minus
  let operationOptions = $derived<
    { id: OperationKind; icon: string; label: string }[]
  >(
    gameMode === 'mult'
      ? [
          { id: 'base', icon: '·', label: 'Mal' },
          { id: 'gap', icon: '🧩', label: 'Lücken' },
          { id: 'inverse', icon: '➗', label: 'Geteilt' },
        ]
      : [
          { id: 'base', icon: '➕', label: 'Plus' },
          { id: 'gap', icon: '🧩', label: 'Lücken' },
          { id: 'inverse', icon: '➖', label: 'Minus' },
        ]
  );

  let activeOps = $derived(normalizePracticeOperations(practiceOperation));
  let areaOptions = $derived(getAreaOptions(gameMode));
  let activeAreas = $derived(normalizeWorldScope(practiceWorldScope, 3, true));

  let acknowledgedMilestone = $derived(stats.acknowledgedUnlockedWorld ?? 1);
  let showMilestoneModal = $derived(
    !isFreeMode &&
      !isProgressPaused &&
      unlockedWorldCount > acknowledgedMilestone &&
      unlockedWorldCount >= 2
  );
  let newlyUnlockedTitle = $derived(
    getAreaTitle(gameMode, Math.min(3, unlockedWorldCount) as WorldNumber)
  );
  let masteredPreviousTitle = $derived(
    getAreaTitle(gameMode, Math.max(1, unlockedWorldCount - 1) as WorldNumber)
  );
  let guidedGapAndInverseEnabled = $derived(
    Boolean(stats.guidedIncludeGapAndInverse)
  );

  function toggleOperation(kind: OperationKind) {
    if (activeOps.includes(kind)) {
      // Guardrail: Mindestens eine Aufgabenart bleibt immer aktiv
      if (activeOps.length <= 1) return;
      playKeyTap(soundEnabled);
      onSelectOperation?.(activeOps.filter((k) => k !== kind));
    } else {
      playKeyTap(soundEnabled);
      const order: OperationKind[] = ['base', 'gap', 'inverse'];
      onSelectOperation?.(order.filter((k) => k === kind || activeOps.includes(k)));
    }
  }

  function toggleArea(areaId: WorldNumber) {
    if (activeAreas.includes(areaId)) {
      // Guardrail: Mindestens ein Bereich bleibt immer aktiv
      if (activeAreas.length <= 1) return;
      playKeyTap(soundEnabled);
      const next = activeAreas.filter((a) => a !== areaId);
      onSelectWorldScope?.(next);
    } else {
      playKeyTap(soundEnabled);
      const next = ([1, 2, 3] as WorldNumber[]).filter(
        (a) => a === areaId || activeAreas.includes(a)
      );
      onSelectWorldScope?.(next.length === 3 ? 'all' : next);
    }
  }

  function handleWeakSpotsClick() {
    if (weakSpotCount > 0) {
      onStartWeakSpots();
    } else {
      playSuccessSound(soundEnabled, false);
      showNoWeakSpotsModal = true;
    }
  }
</script>

<div class="app-container-wide space-y-3.5 pb-8 text-[#0f1115] dark:text-white">
  <!-- 1. KOPFZEILE MIT PROFIL, STERNEN & EINSTELLUNGEN -->
  <header class="flex items-center justify-between px-1 pt-1 relative">
    <!-- Profil-Button -->
    <div class="relative">
      <button
        type="button"
        onclick={() => (showUserDropdown = !showUserDropdown)}
        class="flex items-center gap-3 text-left bg-transparent border-none p-0 cursor-pointer"
        aria-haspopup="true"
        aria-expanded={showUserDropdown}
      >
        <div class="w-12 h-12 rounded-full bg-[#e8f0ff] dark:bg-[#4c9aff]/15 flex items-center justify-center text-2xl">
          {activeProfile.avatar}
        </div>
        <div>
          <div class="flex items-center gap-1.5">
            <span class="font-extrabold text-xl tracking-tight leading-tight text-[#0f1115] dark:text-white">
              {activeProfile.name}
            </span>
            <span class="text-[10px] text-[#6b7280] dark:text-[#98989f] font-black">▾</span>
          </div>
          <span class="text-xs font-bold text-[#0a6cff] dark:text-[#4c9aff]">
            {gameMode === 'mult' ? '1x1 Meister' : 'Zahlen-Held'}
          </span>
        </div>
      </button>

      {#if showUserDropdown}
        <div class="absolute left-0 top-full mt-2 w-60 bg-white dark:bg-[#1c1c1e] border border-black/[0.07] dark:border-white/[0.09] rounded-3xl shadow-xl z-50 p-1.5 space-y-1 animate-slide-up">
          <div class="px-2.5 py-1 text-[11px] font-extrabold text-[#6b7280] dark:text-[#98989f] uppercase tracking-wider">
            Spieler wechseln
          </div>

          {#each profiles as prof (prof.id)}
            {@const isCurrent = prof.id === activeProfile.id}
            <button
              type="button"
              onclick={() => {
                showUserDropdown = false;
                onSelectProfile(prof.id);
              }}
              class="w-full flex items-center gap-2.5 p-2 rounded-2xl text-left border-none cursor-pointer transition {
                isCurrent
                  ? 'bg-[#e8f0ff] dark:bg-[#4c9aff]/15 text-[#0f1115] dark:text-white font-bold'
                  : 'bg-transparent hover:bg-black/[0.04] dark:hover:bg-white/[0.06] text-[#0f1115] dark:text-slate-200'
              }"
            >
              <span class="text-xl shrink-0">{prof.avatar}</span>
              <div class="flex-1 min-w-0">
                <div class="flex items-center justify-between gap-1">
                  <span class="font-black text-xs truncate">{prof.name}</span>
                  {#if isCurrent}
                    <span class="text-[#0a6cff] dark:text-[#4c9aff] text-xs font-black">✓</span>
                  {/if}
                </div>
                {#if prof.trackProgress === false}
                  <span class="text-[10px] text-[#6b7280] dark:text-[#98989f] block truncate">
                    Fortschritt pausiert
                  </span>
                {/if}
              </div>
            </button>
          {/each}

          <div class="border-t border-black/[0.07] dark:border-white/[0.09] my-1"></div>

          <button
            type="button"
            onclick={() => {
              showUserDropdown = false;
              showParentalGate = true;
            }}
            class="w-full flex items-center gap-2 p-2 rounded-2xl text-left text-xs font-black text-[#0a6cff] dark:text-[#4c9aff] hover:bg-[#e8f0ff] dark:hover:bg-[#4c9aff]/15 border-none cursor-pointer"
          >
            <span>⚙️</span>
            <span>Optionen &amp; Spieler verwalten 🔒</span>
          </button>
        </div>
      {/if}
    </div>

    <!-- Stats & Quick Actions -->
    <div class="flex items-center gap-1.5 sm:gap-2 text-sm font-bold shrink-0">
      <!-- Sterne (Klick öffnet Sticker-Album & Belohnungen) -->
      {#if !isProgressPaused}
      <button
        type="button"
        onclick={() => {
          showStickerModal = true;
          onAcknowledgeStars?.();
        }}
        class="relative h-10 px-3.5 rounded-full flex items-center gap-1.5 font-extrabold text-[#0f1115] dark:text-white bg-white dark:bg-[#1c1c1e] ring-1 ring-inset cursor-pointer transition active:scale-95 {
          shouldPulseStars
            ? 'ring-amber-500/80 dark:ring-amber-400/80 animate-star-pulse'
            : 'ring-black/[0.08] dark:ring-white/[0.09]'
        }"
        title="{stats.stars} gesammelte Sterne · Tippe für dein Sticker-Album"
        aria-label="Sticker-Album öffnen, {stats.stars} Sterne gesammelt"
      >
        <svg class="w-[18px] h-[18px] text-amber-500 transition-transform {shouldPulseStars ? 'scale-110' : ''}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.5l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 18.2 5.8 21.5 7 14.7l-5-4.9 6.9-1z"/></svg>
        <span>{stats.stars}</span>
        {#if shouldPulseStars}
          <span
            class="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-amber-500 ring-2 ring-[#f2f3f5] dark:ring-black"
            aria-hidden="true"
          ></span>
        {/if}
      </button>
      {/if}

      <!-- Zeit-Feedback Toggle (Wecker) -->
      <button
        type="button"
        onclick={onToggleTimeFeedback}
        class="w-10 h-10 rounded-full flex items-center justify-center text-[#0f1115] dark:text-white bg-white dark:bg-[#1c1c1e] ring-1 ring-inset ring-black/[0.08] dark:ring-white/[0.09] cursor-pointer transition active:scale-95"
        title={timeFeedbackEnabled ? 'Zeit-Feedback ausblenden (ruhiges Üben)' : 'Zeit-Feedback einblenden'}
        aria-label={timeFeedbackEnabled ? 'Zeit-Feedback ausschalten' : 'Zeit-Feedback einschalten'}
      >
        {#if timeFeedbackEnabled}
          <svg class="w-[18px] h-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2"/><path d="M5 3 2 6"/><path d="m22 6-3-3"/><path d="M6.38 18.7 4 21"/><path d="M17.64 18.67 20 21"/></svg>
        {:else}
          <svg class="w-[18px] h-[18px] opacity-60" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2"/><path d="M5 3 2 6"/><path d="m22 6-3-3"/><path d="M6.38 18.7 4 21"/><path d="M17.64 18.67 20 21"/><line x1="3" y1="3" x2="21" y2="21"/></svg>
        {/if}
      </button>

      <!-- Sound Toggle -->
      <button
        type="button"
        onclick={onToggleSound}
        class="w-10 h-10 rounded-full flex items-center justify-center text-[#0f1115] dark:text-white bg-white dark:bg-[#1c1c1e] ring-1 ring-inset ring-black/[0.08] dark:ring-white/[0.09] cursor-pointer transition active:scale-95"
        title={soundEnabled ? 'Ton stumm' : 'Ton an'}
        aria-label={soundEnabled ? 'Ton stumm schalten' : 'Ton einschalten'}
      >
        {#if soundEnabled}
          <svg class="w-[18px] h-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 010 7"/><path d="M18.5 5.5a9 9 0 010 13"/></svg>
        {:else}
          <svg class="w-[18px] h-[18px] opacity-60" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M22 9l-6 6M16 9l6 6"/></svg>
        {/if}
      </button>

      <!-- Kurzanleitung (Buch-Symbol) -->
      <button
        type="button"
        onclick={() => {
          playKeyTap(soundEnabled);
          showGuideModal = true;
        }}
        class="w-10 h-10 rounded-full flex items-center justify-center text-[#0f1115] dark:text-white bg-white dark:bg-[#1c1c1e] ring-1 ring-inset ring-black/[0.08] dark:ring-white/[0.09] cursor-pointer transition active:scale-95"
        title="Anleitung anzeigen"
        aria-label="Kurzanleitung öffnen"
      >
        <svg class="w-[18px] h-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>
      </button>

      <!-- Einstellungen (mit Eltern-Gate geschützt) -->
      <button
        type="button"
        onclick={() => (showParentalGate = true)}
        class="relative w-10 h-10 rounded-full flex items-center justify-center text-[#0f1115] dark:text-white bg-white dark:bg-[#1c1c1e] ring-1 ring-inset ring-black/[0.08] dark:ring-white/[0.09] cursor-pointer transition active:scale-95"
        title="Elternbereich &amp; Optionen (gesichert)"
        aria-label="Optionen öffnen"
      >
        <svg class="w-[18px] h-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/></svg>
        <svg class="absolute right-1.5 bottom-1.5 w-2.5 h-2.5 bg-white dark:bg-[#1c1c1e] rounded-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/></svg>
      </button>
    </div>
  </header>


  <!-- 2. HERO: MODUS-UMSCHALTER & START -->
  <section class="bg-white dark:bg-[#1c1c1e] rounded-[22px] p-5 border border-black/[0.07] dark:border-white/[0.07]" aria-label="Tagesmission">
    <!-- Umschalter: Geführter Modus (Standard) vs. Freier Modus -->
    <div
      class="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#f6f7f9] dark:bg-white/[0.06] border border-black/[0.05] dark:border-white/[0.07]"
      role="group"
      aria-label="Lernmodus wählen"
    >
      <button
        type="button"
        onclick={() => {
          playKeyTap(soundEnabled);
          onToggleFreeMode?.(false);
        }}
        aria-pressed={!isFreeMode}
        class="py-2 px-3 rounded-xl text-xs font-extrabold transition cursor-pointer border-none flex items-center justify-center gap-1.5 {
          !isFreeMode
            ? 'bg-[#0a6cff] dark:bg-[#4c9aff] text-white dark:text-[#00112b] shadow-2xs'
            : 'bg-transparent text-[#4b5563] dark:text-[#98989f] hover:text-[#0f1115] dark:hover:text-white'
        }"
      >
        <span>🔒</span>
        <span>Geführter Modus</span>
      </button>
      <button
        type="button"
        onclick={() => {
          playKeyTap(soundEnabled);
          onToggleFreeMode?.(true);
        }}
        aria-pressed={isFreeMode}
        class="py-2 px-3 rounded-xl text-xs font-extrabold transition cursor-pointer border-none flex items-center justify-center gap-1.5 {
          isFreeMode
            ? 'bg-[#0a6cff] dark:bg-[#4c9aff] text-white dark:text-[#00112b] shadow-2xs'
            : 'bg-transparent text-[#4b5563] dark:text-[#98989f] hover:text-[#0f1115] dark:hover:text-white'
        }"
      >
        <span>🔓</span>
        <span>Freier Modus</span>
      </button>
    </div>

    {#if isFreeMode}
      <!-- Aufgabenarten nur im Freien Modus (Multi-Select-Toggles, mind. 1 aktiv, Lücken vor Geteilt/Minus) -->
      <div class="mt-3 space-y-2 animate-fade-in">
        <div class="grid grid-cols-3 gap-1.5" role="group" aria-label="Aufgabenarten kombinieren">
          {#each operationOptions as opt (opt.id)}
            {@const isSelectedOp = activeOps.includes(opt.id)}
            <button
              type="button"
              onclick={() => toggleOperation(opt.id)}
              aria-pressed={isSelectedOp}
              class="py-2 px-2 rounded-2xl border flex items-center justify-center gap-1.5 transition cursor-pointer active:scale-95 {
                isSelectedOp
                  ? 'bg-[#e8f0ff] dark:bg-[#4c9aff]/20 border-[#0a6cff] dark:border-[#4c9aff] text-[#0a6cff] dark:text-[#4c9aff] shadow-2xs'
                  : 'bg-[#f6f7f9] dark:bg-white/[0.06] border-transparent text-[#4b5563] dark:text-[#98989f] hover:text-[#0f1115] dark:hover:text-white opacity-80 hover:opacity-100'
              }"
            >
              {#if gameMode === 'mult' && opt.id === 'base'}
                <svg class="w-3.5 h-3.5 shrink-0 text-[#7c3aed] dark:text-[#a78bfa]" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <circle cx="12" cy="12" r="4.2" />
                </svg>
              {:else if gameMode === 'mult' && opt.id === 'inverse'}
                <svg class="w-3.5 h-3.5 shrink-0 text-[#7c3aed] dark:text-[#a78bfa]" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <circle cx="12" cy="6" r="2.3" />
                  <rect x="4" y="10.6" width="16" height="2.8" rx="1.4" />
                  <circle cx="12" cy="18" r="2.3" />
                </svg>
              {:else}
                <span class="text-xs sm:text-sm font-black leading-none">{opt.icon}</span>
              {/if}
              <span class="text-xs font-extrabold leading-tight truncate">
                {opt.label}
              </span>
              {#if isSelectedOp}
                <span class="text-[10px] font-black leading-none" aria-hidden="true">✓</span>
              {/if}
            </button>
          {/each}
        </div>

        <!-- Bereiche im Freien Modus (Multi-Select-Toggles, mind. 1 aktiv) -->
        <div class="flex flex-wrap gap-1.5" role="group" aria-label="Bereiche kombinieren">
          {#each areaOptions as area (area.id)}
            {@const isSelectedArea = activeAreas.includes(area.id)}
            <button
              type="button"
              onclick={() => toggleArea(area.id)}
              aria-pressed={isSelectedArea}
              class="flex-auto py-2 px-2.5 rounded-2xl border flex items-center justify-center gap-1.5 transition cursor-pointer active:scale-95 {
                isSelectedArea
                  ? 'bg-[#e8f0ff] dark:bg-[#4c9aff]/20 border-[#0a6cff] dark:border-[#4c9aff] text-[#0a6cff] dark:text-[#4c9aff] shadow-2xs'
                  : 'bg-[#f6f7f9] dark:bg-white/[0.06] border-transparent text-[#4b5563] dark:text-[#98989f] hover:text-[#0f1115] dark:hover:text-white opacity-80 hover:opacity-100'
              }"
            >
              <span class="text-xs font-extrabold leading-tight text-center">
                {area.title}
              </span>
              {#if isSelectedArea}
                <span class="text-[10px] font-black leading-none shrink-0" aria-hidden="true">✓</span>
              {/if}
            </button>
          {/each}
        </div>

        <!-- Herleiten-Toggle im Freien Modus (Standard: aus) -->
        <button
          type="button"
          onclick={() => {
            playKeyTap(soundEnabled);
            onToggleFreeModeDerive?.(!freeModeDerive);
          }}
          aria-pressed={freeModeDerive}
          class="w-full py-2 px-3 rounded-2xl border text-xs font-extrabold transition cursor-pointer flex items-center justify-center gap-1.5 active:scale-[0.99] {
            freeModeDerive
              ? 'bg-amber-100 dark:bg-amber-950/60 border-amber-400 dark:border-amber-600 text-amber-900 dark:text-amber-200 shadow-2xs'
              : 'bg-[#f6f7f9] dark:bg-white/[0.06] border-transparent text-[#4b5563] dark:text-[#98989f] hover:text-[#0f1115] dark:hover:text-white'
          }"
        >
          <span>💡 Herleiten</span>
          {#if freeModeDerive}
            <span class="text-[10px] font-black leading-none" aria-hidden="true">✓</span>
          {/if}
        </button>
      </div>
    {/if}

    <button
      type="button"
      onclick={onStartDailySession}
      class="mt-4 w-full h-[52px] bg-[#0a6cff] hover:bg-[#2b7fff] text-white dark:bg-[#4c9aff] dark:hover:bg-[#6aaeff] dark:text-[#00112b] font-extrabold text-[15px] rounded-full flex items-center justify-center gap-2 transition cursor-pointer border-none active:scale-[0.98]"
    >
      <svg class="w-4 h-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5l12 7.5-12 7.5z"/></svg>
      <span>
        {#if hasPracticedToday && dueCount === 0}
          Nochmal üben
        {:else}
          Tagesmission
        {/if}
      </span>
    </button>
  </section>

  <!-- 3. RECHENTAFEL UND LERNFORTSCHRITT (bei pausiertem Fortschritt neutral grau) -->
  <Heatmap
    {gameMode}
    {facts}
    {practiceOperation}
    freeWorldChoice={isFreeMode}
    hideProgress={isProgressPaused}
    onPracticeFact={onPracticeFact}
    onDeriveFact={onDeriveFact}
    onStartChapterSession={onStartChapterSession}
    onStartRowSession={onStartRowSession}
  />

  <!-- 5. WEITERE TRAININGS-MODI: WACKELKANDIDATEN & 60s BLITZ-CHALLENGE -->
  <section class="space-y-2.5" aria-label="Weitere Trainingsmodi">
    <div class="px-1">
      <span class="text-sm font-extrabold tracking-tight text-[#0f1115] dark:text-white">
        Mehr üben
      </span>
    </div>

    <div class="grid {isProgressPaused ? 'grid-cols-1' : 'grid-cols-2'} gap-3">
      {#if !isProgressPaused}
        <!-- Wackelkandidaten-Trainer -->
        <button
          type="button"
          onclick={handleWeakSpotsClick}
          class="text-left p-3.5 rounded-[22px] bg-white dark:bg-[#1c1c1e] border border-black/[0.07] dark:border-white/[0.07] transition flex flex-col min-h-[140px] cursor-pointer active:scale-[0.98]"
        >
          <div class="flex items-center justify-between">
            <span class="w-9 h-9 rounded-xl flex items-center justify-center {
              weakSpotCount > 0
                ? 'bg-amber-100 text-amber-700 dark:bg-amber-400/15 dark:text-amber-300'
                : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300'
            }">
              <svg class="w-[18px] h-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/></svg>
            </span>
            <span class="text-[11px] font-extrabold px-2 py-0.5 rounded-full {
              weakSpotCount > 0
                ? 'bg-amber-100 text-amber-800 dark:bg-amber-400/15 dark:text-amber-300'
                : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-400/15 dark:text-emerald-300'
            }">
              {weakSpotCount > 0 ? `${weakSpotCount} offen` : 'Alles fest ✓'}
            </span>
          </div>
          <div class="font-extrabold text-sm tracking-tight text-[#0f1115] dark:text-white mt-3 leading-tight">
            Wackelkandidaten
          </div>
          <div class="text-xs text-[#6b7280] dark:text-[#98989f] mt-1 leading-snug">
            {weakSpotCount > 0 ? 'Schwierige Aufgaben üben' : 'Gerade nichts offen'}
          </div>
          <div class="mt-auto pt-2.5 text-xs font-extrabold flex items-center justify-between {
            weakSpotCount > 0
              ? 'text-amber-700 dark:text-amber-300'
              : 'text-emerald-700 dark:text-emerald-300'
          }">
            {#if weakSpotCount > 0}
              <span>Üben</span> <span>›</span>
            {:else}
              <span>Tippen für Info</span>
            {/if}
          </div>
        </button>
      {/if}

      <!-- 60s Blitz-Challenge -->
      <button
        type="button"
        onclick={onStartBlitz}
        class="text-left p-3.5 rounded-[22px] bg-white dark:bg-[#1c1c1e] border border-black/[0.07] dark:border-white/[0.07] transition cursor-pointer flex flex-col min-h-[140px] active:scale-[0.98]"
      >
        <div class="flex items-center justify-between">
          <span class="w-9 h-9 rounded-xl flex items-center justify-center bg-[#e8f0ff] text-[#0a6cff] dark:bg-[#4c9aff]/15 dark:text-[#4c9aff]">
            <svg class="w-[18px] h-[18px]" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z"/></svg>
          </span>
          <span class="text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-[#e8f0ff] text-[#0a6cff] dark:bg-[#4c9aff]/15 dark:text-[#4c9aff]">
            60 Sek.
          </span>
        </div>
        <div class="font-extrabold text-sm tracking-tight text-[#0f1115] dark:text-white mt-3 leading-tight">
          Blitz-Challenge
        </div>
        <div class="text-xs text-[#6b7280] dark:text-[#98989f] mt-1 leading-snug">
          Wie viele schaffst du?
        </div>
        <div class="mt-auto pt-2.5 text-xs font-extrabold text-[#0a6cff] dark:text-[#4c9aff] flex items-center justify-between">
          <span>{isProgressPaused ? 'Jetzt starten' : `Rekord ${stats.blitzHighscore ?? 0}`}</span>
          <span>›</span>
        </div>
      </button>
    </div>
  </section>

  <!-- 6. FOOTER: OPTIONEN, IMPRESSUM & DATENSCHUTZ, RELOAD -->
  <footer class="pt-2 pb-4 px-1 flex items-center justify-between text-[#6b7280] dark:text-[#98989f] text-[11.5px]">
    <button
      type="button"
      onclick={() => (showParentalGate = true)}
      class="hover:text-[#0f1115] dark:hover:text-white flex items-center gap-1.5 bg-transparent border-none p-0 cursor-pointer text-[11.5px] font-semibold"
    >
      <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/></svg>
      <span>Optionen</span>
    </button>

    <button
      type="button"
      onclick={onOpenLegal}
      class="hover:text-[#0f1115] dark:hover:text-white bg-transparent border-none p-0 cursor-pointer text-[11.5px] font-semibold hover:underline"
    >
      Impressum &amp; Datenschutz
    </button>

    <div class="flex items-center gap-1.5 text-[11.5px]">
      <span>Version 1.0</span>
      <button
        type="button"
        onclick={() => window.location.reload()}
        class="hover:text-[#0f1115] dark:hover:text-white bg-transparent border-none p-0 cursor-pointer leading-none transition flex items-center"
        title="App neu laden (nach Updates)"
        aria-label="App neu laden"
      >
        <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 11-3-6.7L21 8"/><path d="M21 3v5h-5"/></svg>
      </button>
    </div>
  </footer>
</div>

<!-- KURZANLEITUNG MODAL -->
{#if showGuideModal}
  <GuideModal onClose={() => (showGuideModal = false)} />
{/if}

<!-- KINDERSICHERUNG (PARENTAL GATE MODAL) -->
{#if showParentalGate}
  <ParentalGateModal
    onSuccess={() => {
      showParentalGate = false;
      onOpenUsers();
    }}
    onCancel={() => (showParentalGate = false)}
  />
{/if}

<!-- STICKER-ALBUM & BELOHNUNGEN MODAL -->
{#if showStickerModal}
  <StickerModal
    initialStars={stats.stars}
    initialUnlockedStickers={activeProfile.unlockedStickers ?? []}
    initialBadge={activeProfile.activeBadge}
    initialAvatar={activeProfile.avatar}
    defaultAvatar={getProfileDefaultAvatar(activeProfile)}
    {soundEnabled}
    onSave={(unlocked, newStars, newBadge, newAvatar) => {
      onSaveStickers?.(unlocked, newStars, newBadge, newAvatar);
    }}
    onClose={() => (showStickerModal = false)}
  />
{/if}

<!-- LOB-MODAL: KEINE WACKELKANDIDATEN -->
{#if showNoWeakSpotsModal}
  <div
    use:scrollLock
    class="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-fade-in select-none overscroll-contain"
    role="dialog"
    aria-modal="true"
    aria-label="Keine Wackelkandidaten"
    tabindex="-1"
    onclick={(e) => {
      if (e.target === e.currentTarget) showNoWeakSpotsModal = false;
    }}
    onkeydown={(e) => {
      if (e.key === 'Escape') showNoWeakSpotsModal = false;
    }}
  >
    <div class="bg-white dark:bg-[#1c1c1e] w-full max-w-sm rounded-3xl p-6 border-2 border-emerald-400 dark:border-emerald-700 shadow-2xl text-center space-y-4 animate-scale-up">
      <div class="text-5xl animate-bounce">
        🌟
      </div>
      <div>
        <h3 class="text-lg font-black text-slate-900 dark:text-white m-0">
          Klasse Leistung!
        </h3>
        <p class="text-xs text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
          Du hast aktuell <strong>keine Wackelkandidaten</strong>! Alle Aufgaben, die du bisher gerechnet hast, sitzen schon sicher im Gedächtnis.
        </p>
      </div>

      <div class="p-3 bg-emerald-50 dark:bg-emerald-950/50 rounded-2xl border border-emerald-200 dark:border-emerald-800 text-xs font-bold text-emerald-800 dark:text-emerald-300">
        Mach einfach mit der <strong>Tages-Mission</strong> weiter, um neue Aufgaben zu meistern! 🚀
      </div>

      <button
        type="button"
        onclick={() => (showNoWeakSpotsModal = false)}
        class="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs shadow-sm transition cursor-pointer border-none"
      >
        Super, verstanden! 👏
      </button>
    </div>
  </div>
{/if}

<!-- MEILENSTEIN-MODAL IM GEFÜHRTEN MODUS -->
{#if showMilestoneModal}
  <div
    use:scrollLock
    class="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-fade-in select-none overscroll-contain"
    role="dialog"
    aria-modal="true"
    aria-label="Meilenstein erreicht"
    tabindex="-1"
    onclick={(e) => {
      if (e.target === e.currentTarget) onAcknowledgeMilestone?.(unlockedWorldCount);
    }}
    onkeydown={(e) => {
      if (e.key === 'Escape') onAcknowledgeMilestone?.(unlockedWorldCount);
    }}
  >
    <div class="bg-white dark:bg-[#1c1c1e] w-full max-w-sm rounded-3xl p-6 border-2 border-[#0a6cff]/30 dark:border-[#4c9aff]/40 shadow-2xl text-center space-y-4 animate-scale-up">
      <div class="text-5xl">🎉</div>
      <div class="space-y-1.5">
        <h3 class="text-lg font-black text-slate-900 dark:text-white m-0">
          Meilenstein erreicht!
        </h3>
        <p class="text-xs text-slate-600 dark:text-slate-300 m-0 leading-relaxed">
          Du beherrschst <strong>„{masteredPreviousTitle}“</strong> sicher! Jetzt ist auch <strong>„{newlyUnlockedTitle}“</strong> freigeschaltet.
        </p>
        <p class="text-[11px] text-slate-500 dark:text-slate-400 m-0 leading-relaxed">
          Neue Aufgaben starten weiterhin erst einmal als reines {gameMode === 'mult' ? 'Mal' : 'Plus'}.
        </p>
      </div>

      <div class="space-y-2 pt-1">
        {#if !guidedGapAndInverseEnabled}
          <button
            type="button"
            onclick={() => {
              playSuccessSound(soundEnabled, true);
              onEnableGuidedGapAndInverse?.();
              onAcknowledgeMilestone?.(unlockedWorldCount);
            }}
            class="w-full py-2.5 px-4 rounded-xl bg-[#0a6cff] hover:bg-[#2b7fff] dark:bg-[#4c9aff] dark:hover:bg-[#6aaeff] dark:text-[#00112b] text-white font-extrabold text-xs shadow-sm transition cursor-pointer border-none"
          >
            🧩 Lücken &amp; {gameMode === 'mult' ? 'Geteilt' : 'Minus'} für gefestigte Bereiche dazuschalten
          </button>
          <button
            type="button"
            onclick={() => {
              playKeyTap(soundEnabled);
              onAcknowledgeMilestone?.(unlockedWorldCount);
            }}
            class="w-full py-2.5 px-4 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-extrabold text-xs transition cursor-pointer border-none"
          >
            Erstmal bei reinem {gameMode === 'mult' ? 'Mal' : 'Plus'} bleiben ✓
          </button>
        {:else}
          <button
            type="button"
            onclick={() => {
              playSuccessSound(soundEnabled, false);
              onAcknowledgeMilestone?.(unlockedWorldCount);
            }}
            class="w-full py-2.5 px-4 rounded-xl bg-[#0a6cff] hover:bg-[#2b7fff] dark:bg-[#4c9aff] dark:hover:bg-[#6aaeff] dark:text-[#00112b] text-white font-extrabold text-xs shadow-sm transition cursor-pointer border-none"
          >
            Super, weiter üben! ✓
          </button>
        {/if}
      </div>
    </div>
  </div>
{/if}
