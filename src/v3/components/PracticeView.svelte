<script lang="ts">
  import { onDestroy, onMount, tick } from 'svelte';
  import {
    playCelebrationSound,
    playErrorSound,
    playKeyTap,
    playSuccessSound,
  } from '../lib/audio';
  import {
    hapticCelebration,
    hapticError,
    hapticSuccess,
  } from '../lib/haptics';
  import type { QueuedTaskV3 } from '../lib/chapters';
  import { formatEquationPartsV3, isDerivableTask } from '../lib/generator';
  import { applySM2ToFact, FAST_THRESHOLD_MS, isDigitReversal } from '../lib/sm2';
  import type { MilestoneEvaluationResult } from '../lib/storage';
  import type { FactFamily, GameMode, KeypadLayout } from '../lib/types';
  import DerivePracticeView from './DerivePracticeView.svelte';
  import Keypad from './Keypad.svelte';
  import LandscapeMotivator from './LandscapeMotivator.svelte';
  import MontessoriBeads from './MontessoriBeads.svelte';
  import TwentyFrame from './TwentyFrame.svelte';

  interface Props {
    initialQueue: QueuedTaskV3[];
    soundEnabled: boolean;
    gameMode?: GameMode;
    keypadLayout?: KeypadLayout;
    guidedMode?: boolean;
    freeModeDerive?: boolean;
    initialSkipDerive?: boolean;
    onDisableFreeModeDerive?: () => void;
    onToggleSound?: () => void;
    timeFeedbackEnabled?: boolean;
    onToggleTimeFeedback?: () => void;
    onFactEvaluated: (
      updatedFact: FactFamily,
      starsEarned: number,
      isCorrect: boolean,
      isFast: boolean
    ) => void;
    onSessionCompleted?: () => MilestoneEvaluationResult | null;
    onFinishSession: (completed?: boolean) => void;
    onRestartSession: () => void;
  }

  let {
    initialQueue,
    soundEnabled,
    gameMode = 'plusminus',
    keypadLayout = 'row',
    guidedMode = true,
    freeModeDerive = false,
    initialSkipDerive = false,
    onDisableFreeModeDerive,
    onToggleSound,
    timeFeedbackEnabled = true,
    onToggleTimeFeedback,
    onFactEvaluated,
    onSessionCompleted,
    onFinishSession,
    onRestartSession,
  }: Props = $props();

  let queue = $state<QueuedTaskV3[]>([]);
  let currentIndex = $state(0);
  let inputDigits = $state('');

  let taskStartMs = $state(0);
  let motivatorDismissed = $state(false);
  let skippedDerive = $state(false);
  let sessionDeriveDisabled = $state(false);
  let inputBoxEl = $state<HTMLDivElement | null>(null);
  let autoNextTimeout: ReturnType<typeof setTimeout> | null = null;

  let feedbackState = $state<'idle' | 'correct' | 'wrong' | 'retry_correct'>('idle');
  let feedbackTitle = $state('');
  let feedbackSubtitle = $state('');
  let lastQuality = $state<0 | 2 | 3 | 4>(0);
  let lastUserAnswer = $state<number | null>(null);
  let lastResponseMs = $state(0);
  let lastIsReversal = $state(false);
  let sessionFinished = $state(false);
  let milestoneResult = $state<MilestoneEvaluationResult | null>(null);
  let milestoneBannerDismissed = $state(false);
  let isMilestoneAudioPlaying = $state(false);
  let milestoneAudioEl: HTMLAudioElement | null = null;
  let milestoneAudioTimeout: ReturnType<typeof setTimeout> | null = null;

  let sessionStars = $state(0);
  let sessionCorrectFirstTry = $state(0);
  let sessionFastCount = $state(0);
  let sessionMistakes = $state(0);
  let seenFactIds = new Set<string>();
  let retryFactIds = new Set<string>();

  let currentTask = $derived(queue[currentIndex]);
  let equationParts = $derived(
    currentTask ? formatEquationPartsV3(currentTask.fact, currentTask.variant) : null
  );
  let canDeriveCurrentTask = $derived(
    currentTask !== undefined && isDerivableTask(currentTask.fact, currentTask.variant)
  );
  let shouldShowDerive = $derived(
    !sessionFinished &&
      canDeriveCurrentTask &&
      !skippedDerive &&
      !sessionDeriveDisabled &&
      (guidedMode ? (currentTask.fact.directSolves ?? 0) < 3 : freeModeDerive)
  );

  let canSubmit = $derived(
    !shouldShowDerive && feedbackState === 'idle' && inputDigits.trim().length > 0
  );
  let canDelete = $derived(
    !shouldShowDerive && feedbackState === 'idle' && inputDigits.length > 0
  );

  onMount(() => {
    queue = [...initialQueue];
    currentIndex = 0;
    skippedDerive = initialSkipDerive;
  });

  function handleMotivatorDismiss() {
    motivatorDismissed = true;
    if (currentIndex === 0 && feedbackState === 'idle' && !shouldShowDerive) {
      startTaskTimer();
    }
  }

  async function handleSkipToDirect() {
    skippedDerive = true;
    startTaskTimer();
    await tick();
    inputBoxEl?.focus();
  }

  function handleEmbeddedDeriveComplete(starsEarned: number) {
    if (!currentTask) return;
    const result = applySM2ToFact(
      currentTask.fact,
      currentTask.variant,
      true,
      5000,
      Date.now(),
      false,
      true
    );
    seenFactIds.add(currentTask.fact.id);
    sessionCorrectFirstTry++;
    sessionStars += starsEarned;
    onFactEvaluated(result.updatedFact, starsEarned, true, false);
    advanceNext();
  }

  onDestroy(() => {
    clearTimers();
    stopMilestoneAudio();
  });

  function stopMilestoneAudio() {
    if (milestoneAudioTimeout) {
      clearTimeout(milestoneAudioTimeout);
      milestoneAudioTimeout = null;
    }
    if (milestoneAudioEl) {
      milestoneAudioEl.pause();
      milestoneAudioEl.currentTime = 0;
      milestoneAudioEl = null;
    }
    isMilestoneAudioPlaying = false;
  }

  function playMilestoneAudio(src: string) {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return;
    stopMilestoneAudio();
    const audio = new Audio(src);
    milestoneAudioEl = audio;
    audio.onplay = () => {
      isMilestoneAudioPlaying = true;
    };
    audio.onended = () => {
      if (milestoneAudioEl === audio) {
        milestoneAudioEl = null;
      }
      isMilestoneAudioPlaying = false;
    };
    audio.onerror = () => {
      if (milestoneAudioEl === audio) {
        milestoneAudioEl = null;
      }
      isMilestoneAudioPlaying = false;
    };
    audio.play().catch(() => {
      if (milestoneAudioEl === audio) {
        milestoneAudioEl = null;
      }
      isMilestoneAudioPlaying = false;
    });
  }

  function clearTimers() {
    if (autoNextTimeout) clearTimeout(autoNextTimeout);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  function isSwapUseful(fact: FactFamily): boolean {
    if (fact.mode !== 'mult' || fact.a === fact.b) return false;
    const isCore = (n: number) => n === 1 || n === 2 || n === 5 || n === 10;
    return isCore(fact.b) && !isCore(fact.a);
  }

  function startTaskTimer() {
    clearTimers();
    taskStartMs = Date.now();
  }

  function handleDigit(digit: string) {
    if (feedbackState !== 'idle' || inputDigits.length >= 3) return;
    inputDigits += digit;
    playKeyTap(soundEnabled);
  }

  function handleDelete() {
    if (feedbackState !== 'idle' || inputDigits.length === 0) return;
    inputDigits = inputDigits.slice(0, -1);
    playKeyTap(soundEnabled);
  }

  function handleSubmit() {
    if (!currentTask || !equationParts) return;

    // Wenn gerade der "LernPause"-Fehlerbildschirm sichtbar ist, dient Klick/Enter als "Verstanden"
    if (feedbackState === 'wrong') {
      advanceNext();
      return;
    }

    if (!canSubmit) return;
    clearTimers();

    const responseMs = taskStartMs > 0 ? Math.max(100, Date.now() - taskStartMs) : 1000;
    lastResponseMs = responseMs;
    const userAnswer = Number.parseInt(inputDigits, 10);
    const isCorrect = userAnswer === equationParts.solution;
    const isFirstTryForThisFact = !seenFactIds.has(currentTask.fact.id);
    seenFactIds.add(currentTask.fact.id);

    let factToSave: FactFamily;
    let starsToAward = 0;

    if (!isFirstTryForThisFact && retryFactIds.has(currentTask.fact.id)) {
      // In-Session Wiederholung einer zuvor falsch gelösten Aufgabe
      if (isCorrect) {
        feedbackTitle = 'Klasse korrigiert! 👏';
        feedbackSubtitle = 'Denkfehler verstanden! Morgen noch einmal zur Festigung.';
        feedbackState = 'retry_correct';
        playSuccessSound(soundEnabled, false);
        hapticSuccess();

        factToSave = {
          ...currentTask.fact,
          repetitions: 0,
          interval: 1,
          dueDate: Date.now() + 86400000,
          lastQuality: 0,
          totalAttempts: currentTask.fact.totalAttempts + 1,
          correctAttempts: currentTask.fact.correctAttempts + 1,
          directSolves: (currentTask.fact.directSolves ?? 0) + 1,
        };
        starsToAward = 1;
        sessionStars += 1;
        onFactEvaluated(factToSave, 1, true, false);

        autoNextTimeout = setTimeout(() => {
          advanceNext();
        }, 1200);
      } else {
        const isReversal = isDigitReversal(userAnswer, equationParts.solution);
        lastIsReversal = isReversal;
        sessionMistakes++;
        feedbackState = 'wrong';
        lastUserAnswer = userAnswer;
        feedbackTitle = isReversal ? 'Fast! Zahlendreher 🔄' : 'Schau dir die Lösung genau an:';
        feedbackSubtitle = isReversal
          ? 'Erst Zehner, dann Einer! Merke dir die richtige Reihenfolge.'
          : 'Merke dir den Rechenweg für gleich.';
        playErrorSound(soundEnabled);
        hapticError();

        factToSave = {
          ...currentTask.fact,
          repetitions: 0,
          interval: 0,
          dueDate: Date.now(),
          lastQuality: 0,
          totalAttempts: currentTask.fact.totalAttempts + 1,
          directSolves: 0,
        };
        queue = [...queue, { ...currentTask, fact: factToSave }];
        onFactEvaluated(factToSave, 0, false, false);
      }
    } else {
      // Regulärer Erstversuch
      if (isCorrect) {
        const result = applySM2ToFact(
          currentTask.fact,
          currentTask.variant,
          true,
          responseMs
        );
        factToSave = result.updatedFact;
        lastQuality = result.quality;
        starsToAward = result.starsEarned;
        if (timeFeedbackEnabled) {
          feedbackTitle = result.feedbackTitle;
          feedbackSubtitle = result.feedbackSubtitle;
        } else {
          feedbackTitle = 'Super gelöst!';
          feedbackSubtitle = starsToAward > 0 ? `+${starsToAward} ⭐` : '';
        }

        if (result.quality === 4) {
          sessionFastCount++;
        }
        sessionCorrectFirstTry++;
        feedbackState = 'correct';
        playSuccessSound(soundEnabled, timeFeedbackEnabled && result.quality === 4);
        hapticSuccess();
        sessionStars += starsToAward;

        onFactEvaluated(
          factToSave,
          starsToAward,
          true,
          result.quality === 4
        );

        const delay = result.quality === 4 ? 900 : 1300;
        autoNextTimeout = setTimeout(() => {
          advanceNext();
        }, delay);
      } else {
        // Fehler im Erstversuch:
        // HIER GREIFT DER DIDAKTISCHE SCHUTZ: KEIN AUTO-SKIP!
        const isReversal = isDigitReversal(userAnswer, equationParts.solution);
        lastIsReversal = isReversal;
        sessionMistakes++;
        feedbackState = 'wrong';
        lastUserAnswer = userAnswer;
        lastQuality = 0;
        playErrorSound(soundEnabled);
        hapticError();
        retryFactIds.add(currentTask.fact.id);

        const result = applySM2ToFact(
          currentTask.fact,
          currentTask.variant,
          false,
          responseMs,
          Date.now(),
          isReversal
        );
        factToSave = result.updatedFact;
        feedbackTitle = result.feedbackTitle;
        feedbackSubtitle = result.feedbackSubtitle;

        // Karte zur Festigung ans Ende der Runde anhängen
        queue = [...queue, { ...currentTask, fact: factToSave }];

        onFactEvaluated(factToSave, 0, false, false);
      }
    }
  }

  function advanceNext() {
    clearTimers();
    feedbackState = 'idle';
    inputDigits = '';
    lastUserAnswer = null;
    lastIsReversal = false;
    skippedDerive = false;

    if (currentIndex + 1 < queue.length) {
      const nextTask = queue[currentIndex + 1];
      const nextWillDerive =
        nextTask !== undefined &&
        isDerivableTask(nextTask.fact, nextTask.variant) &&
        (guidedMode ? (nextTask.fact.directSolves ?? 0) < 3 : freeModeDerive);
      currentIndex++;
      if (!nextWillDerive && motivatorDismissed) {
        startTaskTimer();
      }
    } else {
      sessionFinished = true;
      playCelebrationSound(soundEnabled);
      hapticCelebration();
      const evaluated = onSessionCompleted?.() ?? null;
      milestoneResult = evaluated;
      milestoneBannerDismissed = false;
      if (evaluated?.shouldAutoPlay && evaluated.audioSrc && soundEnabled) {
        const srcToPlay = evaluated.audioSrc;
        milestoneAudioTimeout = setTimeout(() => {
          playMilestoneAudio(srcToPlay);
        }, 650);
      }
    }
  }
</script>

<LandscapeMotivator onDismiss={handleMotivatorDismiss} />
<div class="app-container-wide space-y-3 sm:space-y-4 pb-6">
  {#if !sessionFinished && currentTask && equationParts}
    <!-- Top Nav: Abbruch, Fortschritt & Zähler -->
    <div class="flex items-center justify-between gap-3 text-xs">
      <button
        type="button"
        onclick={() => onFinishSession(false)}
        class="px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-bold hover:bg-slate-100 dark:hover:bg-slate-700/60 cursor-pointer"
      >
        ✕ Beenden
      </button>

      <div class="flex-1 bg-slate-200 dark:bg-slate-800 rounded-full h-2 overflow-hidden">
        <div
          class="bg-indigo-600 dark:bg-indigo-500 h-full transition-all duration-200"
          style="width: {Math.round((currentIndex / queue.length) * 100)}%"
        ></div>
      </div>

      <div class="flex items-center gap-2">
        {#if onToggleSound}
          <button
            type="button"
            onclick={onToggleSound}
            class="w-7 h-7 rounded-full flex items-center justify-center bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer transition active:scale-95"
            title={soundEnabled ? 'Ton stumm' : 'Ton an'}
            aria-label={soundEnabled ? 'Ton stumm schalten' : 'Ton einschalten'}
          >
            {#if soundEnabled}
              <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 010 7"/><path d="M18.5 5.5a9 9 0 010 13"/></svg>
            {:else}
              <svg class="w-3.5 h-3.5 opacity-55" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M22 9l-6 6M16 9l6 6"/></svg>
            {/if}
          </button>
        {/if}

        {#if onToggleTimeFeedback}
          <button
            type="button"
            onclick={onToggleTimeFeedback}
            class="w-7 h-7 rounded-full flex items-center justify-center bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer transition active:scale-95"
            title={timeFeedbackEnabled ? 'Zeit-Feedback ausblenden (ruhiges Üben)' : 'Zeit-Feedback einblenden'}
            aria-label={timeFeedbackEnabled ? 'Zeit-Feedback ausschalten' : 'Zeit-Feedback einschalten'}
          >
            {#if timeFeedbackEnabled}
              <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2"/><path d="M5 3 2 6"/><path d="m22 6-3-3"/><path d="M6.38 18.7 4 21"/><path d="M17.64 18.67 20 21"/></svg>
            {:else}
              <svg class="w-3.5 h-3.5 opacity-55" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2"/><path d="M5 3 2 6"/><path d="m22 6-3-3"/><path d="M6.38 18.7 4 21"/><path d="M17.64 18.67 20 21"/><line x1="3" y1="3" x2="21" y2="21"/></svg>
            {/if}
          </button>
        {/if}

        <div class="text-slate-500 dark:text-slate-400 font-extrabold tabular-nums">
          {currentIndex + 1} / {queue.length}
        </div>
      </div>
    </div>

    <!-- Aufgabenbereich -->
    {#if shouldShowDerive}
      {#key `${currentIndex}_${currentTask.fact.id}`}
        <DerivePracticeView
          initialFacts={[currentTask.fact]}
          {soundEnabled}
          {keypadLayout}
          {guidedMode}
          embedded={true}
          onTaskCompleted={() => {}}
          onSkipToDirect={handleSkipToDirect}
          onDisableDerive={() => {
            sessionDeriveDisabled = true;
            skippedDerive = true;
            if (!guidedMode) {
              onDisableFreeModeDerive?.();
            }
          }}
          onEmbeddedComplete={(stars) => handleEmbeddedDeriveComplete(stars)}
          {onFinishSession}
          {onRestartSession}
        />
      {/key}
    {:else}
    <div class={keypadLayout === 'pin' ? 'grid grid-cols-[minmax(0,1fr)_156px] sm:grid-cols-[minmax(0,1fr)_220px] md:grid-cols-[minmax(0,1fr)_250px] items-center gap-2.5 sm:gap-4' : 'space-y-3 sm:space-y-4'}>
      <!-- Große Aufgabenkarte -->
      <div
        class="bg-white dark:bg-[#1c1c1e] rounded-3xl {keypadLayout === 'pin' ? 'p-3.5 sm:p-6' : 'p-5 sm:p-6'} {keypadLayout === 'pin' && feedbackState === 'wrong' ? 'col-span-full' : ''} border-2 shadow-sm text-center relative transition-all duration-200 {
          feedbackState === 'correct' || feedbackState === 'retry_correct'
            ? 'border-emerald-500 bg-emerald-50/20 dark:bg-emerald-950/20'
            : feedbackState === 'wrong'
            ? 'border-rose-500 bg-rose-50/30 dark:bg-rose-950/25'
            : 'border-slate-200 dark:border-slate-800'
        }"
      >
        <!-- Badge oben -->
        <div class="flex items-center justify-center gap-2 mb-2 sm:mb-3">
          <span class="text-[11px] font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
            {equationParts.typeBadge}
          </span>
          {#if retryFactIds.has(currentTask.fact.id) && currentIndex >= initialQueue.length}
            <span class="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
              🔁 Wiederholung
            </span>
          {/if}
        </div>

        {#if feedbackState === 'wrong'}
          <!-- 1. FEHLER-ANSICHT: TRANSPARENTE KORREKTUR & STRATEGIE-HINWEIS -->
          <div class="py-1 animate-fade-in space-y-3">
            <!-- Deine falsche Antwort durchgestrichen -->
            <div class="text-xs font-bold text-rose-500 dark:text-rose-400">
              Deine Antwort war: <span class="line-through">{lastUserAnswer ?? '?'}</span> ✕
            </div>

            <!-- Didaktischer Zahlendreher-Hinweis (Inversionsproblem) -->
            {#if lastIsReversal}
              <div class="p-2.5 rounded-2xl bg-amber-50 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700/80 text-amber-900 dark:text-amber-200 text-xs font-bold text-center animate-fade-in">
                🔄 <strong>Fast! Zahlendreher:</strong> Du hast <span class="line-through font-mono">{lastUserAnswer}</span> getippt – richtig herum ist es <span class="font-black text-emerald-600 dark:text-emerald-400 font-mono text-sm">{equationParts.solution}</span>! Erst Zehner, dann Einer.
              </div>
            {/if}

            <!-- Die richtige, vollständige Gleichung -->
            <div class="text-3xl sm:text-4xl font-black text-emerald-600 dark:text-emerald-400 select-none">
              {equationParts.fullEquationWithSolution}
            </div>

            <!-- Didaktische Mengendarstellung im Zwanzigerfeld für Zahlen-Held -->
            {#if currentTask.fact.mode === 'plusminus'}
              <TwentyFrame fact={currentTask.fact} variant={currentTask.variant} />
            {:else}
              <!-- Montessori-Perlen-Grafik als visueller Tipp für 1x1 Meister -->
              <div class="flex flex-col items-center gap-2.5">
                <MontessoriBeads fact={currentTask.fact} />

                {#if isSwapUseful(currentTask.fact)}
                  <div class="space-y-1 text-center">
                    <div class="text-[11px] font-extrabold text-indigo-600 dark:text-indigo-400">
                      🔄 Tauschaufgabe: {currentTask.fact.b} · {currentTask.fact.a} = {currentTask.fact.c}
                    </div>
                    <MontessoriBeads
                      fact={{
                        ...currentTask.fact,
                        a: currentTask.fact.b,
                        b: currentTask.fact.a,
                      }}
                    />
                  </div>
                {/if}
              </div>
            {/if}

            <!-- Interaktiver Bestätigungs-Button -->
            <button
              type="button"
              onclick={advanceNext}
              class="w-full mt-2 py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-sm transition btn-calm-primary cursor-pointer border-none"
            >
              <span>Verstanden – Weiter</span>
              <span>→</span>
            </button>
          </div>
        {:else}
          <!-- 2. REGULÄRE EINGABE & ERFOLGS-ANSICHT -->
          <div class="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2.5 {keypadLayout === 'pin' ? 'text-2xl sm:text-4xl' : 'text-3xl sm:text-4xl'} font-black text-slate-900 dark:text-white my-3 sm:my-4 select-none">
            {#if equationParts.left}
              <span>{equationParts.left}</span>
            {/if}

            <div
              bind:this={inputBoxEl}
              tabindex="-1"
              class="{keypadLayout === 'pin' ? 'min-w-12 sm:min-w-16 px-2.5 sm:px-3' : 'min-w-16 px-3'} py-1 rounded-2xl border-2 text-center transition-all focus:outline-hidden focus:ring-2 focus:ring-indigo-400/50 {
                feedbackState === 'correct' || feedbackState === 'retry_correct'
                  ? 'border-emerald-500 bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300'
                  : 'border-indigo-500 bg-indigo-50/40 dark:bg-indigo-950/40 text-slate-900 dark:text-white'
              }"
            >
              {inputDigits || '?'}
            </div>

            {#if equationParts.right}
              <span>{equationParts.right}</span>
            {/if}

            {#if feedbackState !== 'idle'}
              {#if timeFeedbackEnabled && lastQuality === 4}
                <span
                  class="inline-flex items-center justify-center w-10 h-10 rounded-full text-xl bg-amber-100 dark:bg-amber-950/80 text-amber-500 dark:text-amber-300 border border-amber-300 dark:border-amber-700 shadow-xs animate-fade-in shrink-0"
                  aria-label="Blitzschnell"
                >
                  ⚡
                </span>
              {:else}
                <span
                  class="inline-flex items-center justify-center w-10 h-10 rounded-full text-xl font-black bg-emerald-100 dark:bg-emerald-950/80 text-emerald-600 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-700 shadow-xs animate-fade-in shrink-0"
                  aria-label="Richtig"
                >
                  ✓
                </span>
              {/if}
            {/if}
          </div>
        {/if}
      </div>

      <!-- Ziffernblock -->
      <div class={keypadLayout === 'pin' ? (feedbackState === 'wrong' ? 'col-span-full max-w-[250px] mx-auto w-full' : 'w-full') : 'mt-3'}>
        <Keypad
          layout={keypadLayout}
          disabled={feedbackState !== 'idle'}
          {canSubmit}
          {canDelete}
          onDigit={handleDigit}
          onDelete={handleDelete}
          onSubmit={handleSubmit}
        />
      </div>
    </div>
    {/if}
  {:else if sessionFinished}
    <!-- RUNDEN-ABSCHLUSS -->
    <div class="bg-white dark:bg-[#1c1c1e] rounded-3xl p-6 border-2 border-slate-200 dark:border-slate-800 text-center shadow-lg space-y-4 animate-slide-up">
      <div class="text-5xl">🏆</div>
      <h2 class="text-xl font-black text-slate-900 dark:text-white m-0">
        Runde geschafft!
      </h2>
      <p class="text-xs text-slate-500 dark:text-slate-400 m-0">
        Klasse! Dein Lernfortschritt wurde im Langzeitgedächtnis gespeichert.
      </p>

      <div class="grid {timeFeedbackEnabled ? 'grid-cols-3' : 'grid-cols-2'} gap-2 bg-slate-50 dark:bg-slate-800/50 p-3 rounded-2xl border border-slate-200/80 dark:border-slate-700">
        <div>
          <span class="text-[10px] text-slate-400 block font-bold uppercase">Sterne</span>
          <span class="text-lg font-black text-amber-500">+{sessionStars} ⭐</span>
        </div>
        <div>
          <span class="text-[10px] text-slate-400 block font-bold uppercase">Sofort richtig</span>
          <span class="text-lg font-black text-emerald-500">{sessionCorrectFirstTry}</span>
        </div>
        {#if timeFeedbackEnabled}
          <div>
            <span class="text-[10px] text-slate-400 block font-bold uppercase">Blitzschnell</span>
            <span class="text-lg font-black text-cyan-500">{sessionFastCount} ⚡</span>
          </div>
        {/if}
      </div>

      {#if milestoneResult?.showBanner && milestoneResult.audioSrc && !milestoneBannerDismissed}
        <div class="relative p-4 rounded-2xl bg-indigo-50/90 dark:bg-indigo-950/50 border-2 border-indigo-300 dark:border-indigo-700 text-left space-y-2.5 animate-fade-in">
          <button
            type="button"
            onclick={() => {
              stopMilestoneAudio();
              milestoneBannerDismissed = true;
            }}
            class="absolute top-2.5 right-2.5 w-6 h-6 rounded-full bg-white/80 dark:bg-slate-800 text-slate-400 hover:text-slate-700 dark:hover:text-white text-[11px] font-bold border-none cursor-pointer flex items-center justify-center"
            aria-label="Hinweis schließen"
          >
            ✕
          </button>
          <div class="flex items-start gap-2.5 pr-6">
            <span class="text-2xl shrink-0">🎉</span>
            <div class="space-y-1">
              <div class="text-xs font-black text-indigo-950 dark:text-indigo-100">
                Meilenstein geschafft!
              </div>
              <p class="text-[11px] text-indigo-900/90 dark:text-indigo-200 m-0 leading-relaxed">
                {#if gameMode === 'mult'}
                  Die ersten Malreihen sitzen schon super! Sag deinen Eltern Bescheid – im 🔒 Optionen-Menü können sie jetzt auch <strong>Lücken- &amp; Geteiltaufgaben</strong> für dich freigeben.
                {:else}
                  Du hast die Plusaufgaben schon richtig gut drauf! Sag deinen Eltern Bescheid – im 🔒 Optionen-Menü können sie jetzt auch <strong>Lücken- &amp; Minusaufgaben</strong> für dich freigeben.
                {/if}
              </p>
            </div>
          </div>

          <button
            type="button"
            onclick={() => {
              if (isMilestoneAudioPlaying) {
                stopMilestoneAudio();
              } else if (milestoneResult?.audioSrc) {
                playMilestoneAudio(milestoneResult.audioSrc);
              }
            }}
            class="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 active:scale-[0.99] text-white font-extrabold text-xs border-none cursor-pointer shadow-xs flex items-center justify-center gap-2 transition"
          >
            <span>{isMilestoneAudioPlaying ? '⏹️' : '🔊'}</span>
            <span>{isMilestoneAudioPlaying ? 'Ansage stoppen' : 'Nachricht anhören'}</span>
          </button>
        </div>
      {/if}

      <div class="flex items-center gap-2 pt-2">
        <button
          type="button"
          onclick={() => {
            stopMilestoneAudio();
            onRestartSession();
          }}
          class="flex-1 py-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-extrabold text-xs cursor-pointer border-none"
        >
          Nochmal üben
        </button>
        <button
          type="button"
          onclick={() => {
            stopMilestoneAudio();
            onFinishSession(true);
          }}
          class="flex-1 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs cursor-pointer border-none btn-calm-primary"
        >
          Zur Übersicht
        </button>
      </div>
    </div>
  {/if}
</div>
