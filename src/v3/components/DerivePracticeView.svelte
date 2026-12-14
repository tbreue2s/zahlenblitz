<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import {
    playCelebrationSound,
    playErrorSound,
    playKeyTap,
    playSuccessSound,
  } from '../lib/audio';
  import { hapticCelebration, hapticError, hapticSuccess } from '../lib/haptics';
  import {
    evaluateKernaufgabenDerivation,
    getKernaufgabenDecomposition,
    getMontessoriColor,
    type DeriveEvaluationResult,
  } from '../lib/montessori';
  import type { FactFamily } from '../lib/types';
  import Keypad from './Keypad.svelte';
  import LandscapeMotivator from './LandscapeMotivator.svelte';
  import MontessoriBeads from './MontessoriBeads.svelte';
  import DeriveHelpAnimation from './DeriveHelpAnimation.svelte';
  import { scrollLock } from '../lib/scrollLock';

  type FieldKey = 'f1' | 'b1' | 'p1' | 'f2' | 'b2' | 'p2' | 'r1' | 'r2' | 'erg';
  const FIELD_ORDER: FieldKey[] = ['f1', 'b1', 'p1', 'f2', 'b2', 'p2', 'r1', 'r2', 'erg'];
  const FACTOR_FIELDS = new Set<FieldKey>(['f1', 'b1', 'f2', 'b2']);

  interface Props {
    initialFacts: FactFamily[];
    soundEnabled: boolean;
    guidedMode?: boolean;
    embedded?: boolean;
    onToggleSound?: () => void;
    onTaskCompleted: (starsEarned: number) => void;
    onSkipToDirect?: () => void;
    onDisableDerive?: () => void;
    onEmbeddedComplete?: (starsEarned: number, usedKernaufgaben: boolean) => void;
    onFinishSession: (completed?: boolean) => void;
    onRestartSession: () => void;
  }

  let {
    initialFacts,
    soundEnabled,
    guidedMode = false,
    embedded = false,
    onToggleSound,
    onTaskCompleted,
    onSkipToDirect,
    onDisableDerive,
    onEmbeddedComplete,
    onFinishSession,
    onRestartSession,
  }: Props = $props();

  let queue = $state<FactFamily[]>([]);
  let currentIndex = $state(0);

  let fields = $state<Record<FieldKey, string>>({
    f1: '',
    b1: '',
    p1: '',
    f2: '',
    b2: '',
    p2: '',
    r1: '',
    r2: '',
    erg: '',
  });
  let op = $state<'+' | '-'>('+');
  let activeField = $state<FieldKey>('f1');
  let showBeadHint = $state(false);
  let showHelpModal = $state(false);

  let feedbackState = $state<'idle' | 'error' | 'correct' | 'revealed'>('idle');
  let lastEvaluation = $state<DeriveEvaluationResult | null>(null);
  let hadErrorOnCurrent = $state(false);
  let sessionFinished = $state(false);

  let sessionStars = $state(0);
  let sessionWithKernaufgaben = $state(0);
  let sessionSolvedCount = $state(0);
  let lastSolvedStars = $state(0);
  let lastUsedKernaufgaben = $state(false);
  let autoNextTimeout: ReturnType<typeof setTimeout> | null = null;

  let currentFact = $derived(queue[currentIndex]);
  let colorB = $derived(currentFact ? getMontessoriColor(currentFact.b) : null);

  let allFilled = $derived(
    FIELD_ORDER.every((k) => fields[k].trim().length > 0)
  );
  let anyFilled = $derived(
    FIELD_ORDER.some((k) => fields[k].length > 0)
  );
  let isInputLocked = $derived(
    feedbackState === 'correct' || feedbackState === 'revealed'
  );

  let canSubmit = $derived(
    !isInputLocked && (allFilled || fields[activeField].length > 0)
  );
  let canDelete = $derived(!isInputLocked && anyFilled);

  let row1Invalid = $derived(
    feedbackState === 'error' && lastEvaluation !== null && !lastEvaluation.row1Correct
  );
  let row2Invalid = $derived(
    feedbackState === 'error' && lastEvaluation !== null && !lastEvaluation.row2Correct
  );
  let row3Invalid = $derived(
    feedbackState === 'error' &&
      lastEvaluation !== null &&
      lastEvaluation.row1Correct &&
      lastEvaluation.row2Correct &&
      (!lastEvaluation.row3UsesRowResults ||
        !lastEvaluation.row3ArithmeticCorrect ||
        !lastEvaluation.targetCorrect)
  );

  function clearTimers() {
    if (autoNextTimeout) {
      clearTimeout(autoNextTimeout);
      autoNextTimeout = null;
    }
  }

  function resetTaskInputs() {
    clearTimers();
    fields = {
      f1: '',
      b1: '',
      p1: '',
      f2: '',
      b2: '',
      p2: '',
      r1: '',
      r2: '',
      erg: '',
    };
    op = '+';
    activeField = 'f1';
    showBeadHint = false;
    feedbackState = 'idle';
    lastEvaluation = null;
    hadErrorOnCurrent = false;
  }

  function handleWindowKeydown(e: KeyboardEvent) {
    if (sessionFinished) return;
    if (isInputLocked) {
      if (e.key === 'Enter') {
        e.preventDefault();
        advanceNext();
      }
      return;
    }
    if (e.key === '+') {
      e.preventDefault();
      setOp('+');
    } else if (e.key === '-') {
      e.preventDefault();
      setOp('-');
    } else if (e.key === 'Tab' || e.key === 'ArrowRight') {
      e.preventDefault();
      moveField(1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      moveField(-1);
    }
  }

  onMount(() => {
    queue = [...initialFacts];
    currentIndex = 0;
    resetTaskInputs();
    window.addEventListener('keydown', handleWindowKeydown);
    return () => {
      window.removeEventListener('keydown', handleWindowKeydown);
    };
  });

  onDestroy(() => {
    clearTimers();
  });

  function selectField(key: FieldKey) {
    if (isInputLocked) return;
    activeField = key;
    playKeyTap(soundEnabled);
  }

  function setOp(nextOp: '+' | '-') {
    if (isInputLocked) return;
    op = nextOp;
    if (feedbackState === 'error') {
      feedbackState = 'idle';
    }
    playKeyTap(soundEnabled);
  }

  function moveField(delta: 1 | -1) {
    const idx = FIELD_ORDER.indexOf(activeField);
    const nextIdx = (idx + delta + FIELD_ORDER.length) % FIELD_ORDER.length;
    activeField = FIELD_ORDER[nextIdx];
  }

  function advanceToNextEmptyOrNext() {
    const curIdx = FIELD_ORDER.indexOf(activeField);
    for (let offset = 1; offset <= FIELD_ORDER.length; offset++) {
      const candidate = FIELD_ORDER[(curIdx + offset) % FIELD_ORDER.length];
      if (fields[candidate].length === 0) {
        activeField = candidate;
        return;
      }
    }
    moveField(1);
  }

  function shouldAutoAdvance(field: FieldKey, nextVal: string): boolean {
    if (field === 'erg') return false; // Endergebnis muss immer bestätigt werden

    if (FACTOR_FIELDS.has(field)) {
      if (nextVal.length >= 2) return true;
      if (nextVal !== '1') return true;
      // Prüfen, ob in diesem Feld logisch eine 10 erwartet wird (sonst direkt bei 1 weiterspringen)
      if (!currentFact) return false;
      const decomp = getKernaufgabenDecomposition(currentFact.a, currentFact.b);
      if (field === 'f1') {
        return decomp ? decomp.firstFactor !== 10 : currentFact.a !== 10;
      }
      if (field === 'f2') {
        return decomp ? decomp.secondFactor !== 10 : currentFact.a !== 10;
      }
      // b1, b2: 10 wird nur erwartet, wenn der zweite Faktor der Aufgabe 10 ist
      return currentFact.b !== 10;
    }

    if (field === 'p1' || field === 'p2') {
      const fKey = field === 'p1' ? 'f1' : 'f2';
      const bKey = field === 'p1' ? 'b1' : 'b2';
      const fVal = Number.parseInt(fields[fKey], 10);
      const bVal = Number.parseInt(fields[bKey], 10);
      if (Number.isFinite(fVal) && Number.isFinite(bVal) && fVal >= 1 && bVal >= 1) {
        const expectedLen = String(fVal * bVal).length;
        return nextVal.length >= expectedLen;
      }
      return false;
    }

    if (field === 'r1') {
      const p1Str = fields.p1;
      const p2Str = fields.p2;
      if (!p1Str || !p2Str) return false;
      const maxLen = Math.max(p1Str.length, p2Str.length);
      if (nextVal.length >= maxLen) return true;
      const matchesP1 =
        nextVal === p1Str && !(p2Str.startsWith(nextVal) && p2Str.length > nextVal.length);
      const matchesP2 =
        nextVal === p2Str && !(p1Str.startsWith(nextVal) && p1Str.length > nextVal.length);
      return matchesP1 || matchesP2;
    }

    if (field === 'r2') {
      const p1Str = fields.p1;
      const p2Str = fields.p2;
      if (!p1Str || !p2Str) return false;
      let expectedLen = Math.max(p1Str.length, p2Str.length);
      if (fields.r1 === p1Str) expectedLen = p2Str.length;
      else if (fields.r1 === p2Str) expectedLen = p1Str.length;
      return nextVal.length >= expectedLen;
    }

    return false;
  }

  function handleDigit(digit: string) {
    if (isInputLocked) return;
    const maxLen = FACTOR_FIELDS.has(activeField) ? 2 : 3;
    const cur = fields[activeField];
    if (cur.length >= maxLen) return;
    const nextVal = cur === '0' ? digit : cur + digit;
    fields[activeField] = nextVal;
    if (feedbackState === 'error') {
      feedbackState = 'idle';
    }
    playKeyTap(soundEnabled);

    if (shouldAutoAdvance(activeField, nextVal)) {
      advanceToNextEmptyOrNext();
    }
  }

  function handleDelete() {
    if (isInputLocked) return;
    const cur = fields[activeField];
    if (cur.length > 0) {
      fields[activeField] = cur.slice(0, -1);
    } else {
      const idx = FIELD_ORDER.indexOf(activeField);
      if (idx > 0) {
        const prev = FIELD_ORDER[idx - 1];
        activeField = prev;
        fields[prev] = fields[prev].slice(0, -1);
      }
    }
    if (feedbackState === 'error') {
      feedbackState = 'idle';
    }
    playKeyTap(soundEnabled);
  }

  function handleSubmit() {
    if (!currentFact) return;

    if (isInputLocked) {
      advanceNext();
      return;
    }

    if (!allFilled) {
      if (fields[activeField].length > 0) {
        advanceToNextEmptyOrNext();
        playKeyTap(soundEnabled);
      }
      return;
    }

    const result = evaluateKernaufgabenDerivation(currentFact.a, currentFact.b, {
      f1: Number.parseInt(fields.f1, 10),
      b1: Number.parseInt(fields.b1, 10),
      p1: Number.parseInt(fields.p1, 10),
      f2: Number.parseInt(fields.f2, 10),
      b2: Number.parseInt(fields.b2, 10),
      p2: Number.parseInt(fields.p2, 10),
      r1: Number.parseInt(fields.r1, 10),
      op,
      r2: Number.parseInt(fields.r2, 10),
      erg: Number.parseInt(fields.erg, 10),
    });

    lastEvaluation = result;

    if (result.isValid) {
      feedbackState = 'correct';
      sessionSolvedCount += 1;
      if (result.usedKernaufgaben) {
        sessionWithKernaufgaben += 1;
      }
      const stars = result.usedKernaufgaben && !hadErrorOnCurrent ? 2 : 1;
      lastSolvedStars = stars;
      lastUsedKernaufgaben = result.usedKernaufgaben;
      sessionStars += stars;
      onTaskCompleted(stars);

      playSuccessSound(soundEnabled, result.usedKernaufgaben && !hadErrorOnCurrent);
      hapticSuccess();

      // Wenn Kernaufgaben direkt genutzt wurden, zügig automatisch weiterblättern
      if (result.usedKernaufgaben) {
        autoNextTimeout = setTimeout(() => {
          advanceNext();
        }, 1600);
      }
    } else {
      feedbackState = 'error';
      hadErrorOnCurrent = true;
      playErrorSound(soundEnabled);
      hapticError();
    }
  }

  function handleRevealSolution() {
    if (isInputLocked) return;
    feedbackState = 'revealed';
    hadErrorOnCurrent = true;
    playKeyTap(soundEnabled);
  }

  function advanceNext() {
    clearTimers();
    if (embedded && onEmbeddedComplete) {
      const stars = feedbackState === 'revealed' ? 0 : lastSolvedStars;
      onEmbeddedComplete(stars, lastUsedKernaufgaben);
      return;
    }
    if (currentIndex + 1 < queue.length) {
      currentIndex += 1;
      resetTaskInputs();
    } else {
      sessionFinished = true;
      playCelebrationSound(soundEnabled);
      hapticCelebration();
    }
  }
</script>

{#snippet numBox(key: FieldKey, label: string, widthClass = 'w-11 sm:w-12')}
  {@const isActive = !isInputLocked && activeField === key}
  {@const val = fields[key]}
  <button
    type="button"
    onclick={() => selectField(key)}
    disabled={isInputLocked}
    aria-label={label}
    class="{widthClass} h-10 sm:h-11 rounded-xl border-2 font-black text-base sm:text-lg tabular-nums flex items-center justify-center transition cursor-pointer select-none {
      isActive
        ? 'border-[#0a6cff] dark:border-[#4c9aff] bg-[#e8f0ff] dark:bg-[#4c9aff]/20 text-[#0f1115] dark:text-white ring-2 ring-[#0a6cff]/30'
        : val
        ? 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white'
        : 'border-dashed border-slate-300 dark:border-slate-600 bg-slate-50/70 dark:bg-slate-800/40 text-slate-400 dark:text-slate-500'
    }"
  >
    {val || '?'}
  </button>
{/snippet}

{#if !embedded}
  <LandscapeMotivator />
{/if}
<div class={embedded ? 'space-y-3 sm:space-y-4' : 'app-container-wide space-y-3 sm:space-y-4 pb-6'}>
  {#if !sessionFinished && currentFact}
    {#if !embedded}
      <!-- Top Nav -->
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
            class="bg-amber-500 h-full transition-all duration-200"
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

          <div class="text-slate-500 dark:text-slate-400 font-extrabold tabular-nums">
            {currentIndex + 1} / {queue.length}
          </div>
        </div>
      </div>
    {/if}

    <div class="space-y-3 sm:space-y-4">
      <!-- Aufgabenkarte -->
      <div
        class="bg-white dark:bg-[#1c1c1e] rounded-3xl p-4 sm:p-5 border-2 shadow-sm text-center space-y-3 transition-all duration-200 {
          feedbackState === 'correct'
            ? 'border-emerald-500 bg-emerald-50/20 dark:bg-emerald-950/20'
            : feedbackState === 'error'
            ? 'border-rose-400 dark:border-rose-600'
            : feedbackState === 'revealed'
            ? 'border-amber-400 dark:border-amber-500'
            : 'border-slate-200 dark:border-slate-800'
        }"
      >
        <!-- Kopfzeile -->
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300/80 dark:border-amber-700/60">
            <span>👑</span>
            <span>Herleiten · Ohne Zeitdruck</span>
          </span>

          <div class="flex items-center gap-1.5">
            {#if onSkipToDirect && !isInputLocked}
              <button
                type="button"
                onclick={() => {
                  playKeyTap(soundEnabled);
                  onSkipToDirect?.();
                }}
                class="text-[11px] font-black px-3 py-1 rounded-full border-none cursor-pointer transition bg-[#0a6cff] hover:bg-[#2b7fff] text-white dark:bg-[#4c9aff] dark:hover:bg-[#6aaeff] dark:text-[#00112b] shadow-2xs active:scale-95"
              >
                ⚡ Direkt lösen
              </button>
            {/if}

            {#if !isInputLocked}
              <button
                type="button"
                onclick={() => {
                  showBeadHint = !showBeadHint;
                  playKeyTap(soundEnabled);
                }}
                class="text-[11px] font-bold px-2.5 py-0.5 rounded-full border cursor-pointer transition {
                  showBeadHint
                    ? 'bg-[#e8f0ff] dark:bg-[#4c9aff]/20 border-[#0a6cff] dark:border-[#4c9aff] text-[#0a6cff] dark:text-[#4c9aff]'
                    : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }"
              >
                👁️ {showBeadHint ? 'Perlen aus' : 'Perlen-Hilfe'}
              </button>
            {/if}

            <button
              type="button"
              onclick={() => {
                playKeyTap(soundEnabled);
                showHelpModal = true;
              }}
              aria-label="Hilfe zum Herleiten anzeigen"
              class="text-[11px] font-bold px-2.5 py-0.5 rounded-full border cursor-pointer transition bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700"
            >
              ❓ Hilfe
            </button>
          </div>
        </div>

        <!-- Zielaufgabe -->
        <div class="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white tracking-tight select-none flex items-center justify-center gap-2">
          <span>{currentFact.a} · {currentFact.b} =</span>
          <span class="text-slate-400 dark:text-slate-500">
            {feedbackState === 'correct' || feedbackState === 'revealed' ? currentFact.c : '?'}
          </span>
        </div>

        <!-- Optionale Perlen-Hilfe (ohne Ergebnis / ohne Zerlegung) -->
        {#if showBeadHint && !isInputLocked && colorB}
          <div class="flex flex-col items-center gap-1 p-2 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/70 animate-fade-in">
            <div class="flex flex-col items-start gap-1">
              {#each Array.from({ length: currentFact.a }, (_, i) => i) as r (r)}
                <div class="relative flex items-center gap-1">
                  <span class="absolute left-0.5 right-0.5 top-1/2 -translate-y-1/2 h-[1.5px] bg-slate-300 dark:bg-slate-600 rounded-full" aria-hidden="true"></span>
                  {#each Array.from({ length: currentFact.b }, (_, j) => j) as c (c)}
                    <span
                      class="relative z-10 w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full border shadow-2xs shrink-0"
                      style="background: radial-gradient(circle at 32% 30%, rgba(255,255,255,0.65) 0%, {colorB.bg} 55%); border-color: {colorB.border};"
                    ></span>
                  {/each}
                </div>
              {/each}
            </div>
            <span class="text-[10px] font-bold text-slate-500 dark:text-slate-400">
              {currentFact.a} Zeilen · {currentFact.b} Perlen ({colorB.name}) — zerlege geschickt!
            </span>
          </div>
        {/if}

        <!-- 3-Zeilen-Rechenfeld (wie im Schulheft) -->
        <div class="space-y-2 pt-1 border-t-2 border-slate-300 dark:border-slate-700">
          <!-- Zeile 1: Kernaufgabe 1 -->
          <div
            class="flex items-center justify-center gap-1.5 p-1.5 rounded-2xl border transition {
              row1Invalid
                ? 'border-rose-400 bg-rose-50/70 dark:bg-rose-950/30'
                : feedbackState === 'error' && lastEvaluation?.row1Correct
                ? 'border-emerald-300 dark:border-emerald-700/70 bg-emerald-50/40 dark:bg-emerald-950/20'
                : 'border-amber-300/70 dark:border-amber-600/40 bg-amber-50/30 dark:bg-amber-950/15'
            }"
          >
            <span class="text-sm shrink-0 w-5 text-center" title="1. Hilfsaufgabe (am besten Kernaufgabe)">👑</span>
            {@render numBox('f1', 'Zeile 1 erster Faktor')}
            <span class="font-black text-slate-600 dark:text-slate-300">·</span>
            {@render numBox('b1', 'Zeile 1 zweiter Faktor')}
            <span class="font-black text-slate-600 dark:text-slate-300">=</span>
            {@render numBox('p1', 'Zeile 1 Ergebnis', 'w-13 sm:w-14')}
          </div>

          <!-- Zeile 2: Kernaufgabe 2 -->
          <div
            class="flex items-center justify-center gap-1.5 p-1.5 rounded-2xl border transition {
              row2Invalid
                ? 'border-rose-400 bg-rose-50/70 dark:bg-rose-950/30'
                : feedbackState === 'error' && lastEvaluation?.row2Correct
                ? 'border-emerald-300 dark:border-emerald-700/70 bg-emerald-50/40 dark:bg-emerald-950/20'
                : 'border-amber-300/70 dark:border-amber-600/40 bg-amber-50/30 dark:bg-amber-950/15'
            }"
          >
            <span class="text-sm shrink-0 w-5 text-center" title="2. Hilfsaufgabe (am besten Kernaufgabe)">👑</span>
            {@render numBox('f2', 'Zeile 2 erster Faktor')}
            <span class="font-black text-slate-600 dark:text-slate-300">·</span>
            {@render numBox('b2', 'Zeile 2 zweiter Faktor')}
            <span class="font-black text-slate-600 dark:text-slate-300">=</span>
            {@render numBox('p2', 'Zeile 2 Ergebnis', 'w-13 sm:w-14')}
          </div>

          <!-- Zeile 3: Plus oder Minus zusammensetzen -->
          <div
            class="flex items-center justify-center gap-1.5 p-1.5 rounded-2xl border transition {
              row3Invalid
                ? 'border-rose-400 bg-rose-50/70 dark:bg-rose-950/30'
                : 'border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40'
            }"
          >
            {@render numBox('r1', 'Zeile 3 erste Zahl', 'w-13 sm:w-14')}

            <!-- + / - Umschalter -->
            <div class="inline-flex rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 p-0.5 shrink-0" role="group" aria-label="Rechenzeichen wählen">
              <button
                type="button"
                onclick={() => setOp('+')}
                disabled={isInputLocked}
                aria-pressed={op === '+'}
                class="w-7 h-8 sm:w-8 sm:h-9 rounded-lg font-black text-base flex items-center justify-center border-none cursor-pointer transition {
                  op === '+'
                    ? 'bg-[#0a6cff] dark:bg-[#4c9aff] text-white dark:text-[#00112b]'
                    : 'bg-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }"
              >
                +
              </button>
              <button
                type="button"
                onclick={() => setOp('-')}
                disabled={isInputLocked}
                aria-pressed={op === '-'}
                class="w-7 h-8 sm:w-8 sm:h-9 rounded-lg font-black text-base flex items-center justify-center border-none cursor-pointer transition {
                  op === '-'
                    ? 'bg-[#0a6cff] dark:bg-[#4c9aff] text-white dark:text-[#00112b]'
                    : 'bg-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }"
              >
                −
              </button>
            </div>

            {@render numBox('r2', 'Zeile 3 zweite Zahl', 'w-13 sm:w-14')}
            <span class="font-black text-slate-600 dark:text-slate-300">=</span>
            {@render numBox('erg', 'Endergebnis', 'w-13 sm:w-14')}
          </div>
        </div>

        <!-- Feedback-Bereich -->
        {#if feedbackState === 'error' && lastEvaluation?.errorMessage}
          <div class="p-2.5 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs font-bold space-y-2 animate-fade-in">
            <div>⚠️ {lastEvaluation.errorMessage}</div>
            <div class="flex items-center justify-center gap-2">
              <span class="text-[11px] font-semibold text-rose-600 dark:text-rose-300">
                Einfach Feld antippen und korrigieren – oder:
              </span>
              <button
                type="button"
                onclick={handleRevealSolution}
                class="px-2.5 py-1 rounded-xl bg-white dark:bg-slate-800 border border-rose-300 dark:border-rose-700 text-rose-700 dark:text-rose-200 font-extrabold text-[11px] cursor-pointer hover:bg-rose-100 dark:hover:bg-rose-900/40 transition"
              >
                💡 Lösung zeigen
              </button>
            </div>
          </div>
        {:else if feedbackState === 'correct' && lastEvaluation}
          <div class="space-y-2.5 pt-1 animate-fade-in">
            {#if lastEvaluation.usedKernaufgaben}
              <div class="p-2.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-200 text-xs font-extrabold">
                👑 Super! Perfekt mit Kernaufgaben hergeleitet!
              </div>
            {:else}
              <div class="p-2.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700/80 text-amber-900 dark:text-amber-200 text-xs font-bold space-y-1">
                <div>✓ Richtig gerechnet!</div>
                <div class="text-[11px] font-semibold">
                  💡 Tipp: Mit Kernaufgaben (1, 2, 5, 10) in beiden Zeilen geht es noch leichter – zum Beispiel so:
                </div>
              </div>
              <div class="flex justify-center">
                <MontessoriBeads fact={currentFact} compact />
              </div>
            {/if}

            <button
              type="button"
              onclick={advanceNext}
              class="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs cursor-pointer border-none transition"
            >
              {lastEvaluation.usedKernaufgaben ? 'Weiter →' : 'Verstanden – Weiter →'}
            </button>
          </div>
        {:else if feedbackState === 'revealed'}
          <div class="space-y-2.5 pt-1 animate-fade-in">
            <div class="text-xs font-extrabold text-amber-800 dark:text-amber-300">
              So kannst du {currentFact.a} · {currentFact.b} mit Kernaufgaben herleiten:
            </div>
            <div class="flex justify-center">
              <MontessoriBeads fact={currentFact} compact />
            </div>
            <button
              type="button"
              onclick={advanceNext}
              class="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs cursor-pointer border-none transition"
            >
              Verstanden – Weiter →
            </button>
          </div>
        {:else}
          <div class="text-[11px] text-slate-400 dark:text-slate-500 font-semibold">
            Nutze am besten Kernaufgaben (1, 2, 5, 10) · Tippe auf ein Feld oder auf „Nächstes Feld →“
          </div>
        {/if}
      </div>

      <!-- Ziffernblock -->
      <div class="mt-3">
        <Keypad
          disabled={isInputLocked}
          {canSubmit}
          {canDelete}
          submitLabel={allFilled ? 'Prüfen' : 'Nächstes Feld'}
          submitIcon={allFilled ? '✓' : '→'}
          submitVariant={allFilled ? 'submit' : 'next'}
          onDigit={handleDigit}
          onDelete={handleDelete}
          onSubmit={handleSubmit}
        />
      </div>
    </div>
  {:else if sessionFinished}
    <!-- Runden-Abschluss -->
    <div class="bg-white dark:bg-[#1c1c1e] rounded-3xl p-6 border-2 border-slate-200 dark:border-slate-800 text-center shadow-lg space-y-4 animate-slide-up">
      <div class="text-5xl">👑</div>
      <h2 class="text-xl font-black text-slate-900 dark:text-white m-0">
        Herleiten gemeistert!
      </h2>
      <p class="text-xs text-slate-500 dark:text-slate-400 m-0">
        Super – du hast geübt, wie man schwere Aufgaben geschickt in Kernaufgaben zerlegt.
      </p>

      <div class="grid grid-cols-3 gap-2 bg-slate-50 dark:bg-slate-800/50 p-3 rounded-2xl border border-slate-200/80 dark:border-slate-700">
        <div>
          <span class="text-[10px] text-slate-400 block font-bold uppercase">Sterne</span>
          <span class="text-lg font-black text-amber-500">+{sessionStars} ⭐</span>
        </div>
        <div>
          <span class="text-[10px] text-slate-400 block font-bold uppercase">Gelöst</span>
          <span class="text-lg font-black text-emerald-500">{sessionSolvedCount}</span>
        </div>
        <div>
          <span class="text-[10px] text-slate-400 block font-bold uppercase">Mit Kernaufg.</span>
          <span class="text-lg font-black text-indigo-500">{sessionWithKernaufgaben} 👑</span>
        </div>
      </div>

      <div class="flex items-center gap-2 pt-2">
        <button
          type="button"
          onclick={onRestartSession}
          class="flex-1 py-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-extrabold text-xs cursor-pointer border-none"
        >
          Nochmal herleiten
        </button>
        <button
          type="button"
          onclick={() => onFinishSession(true)}
          class="flex-1 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs cursor-pointer border-none btn-calm-primary"
        >
          Zur Übersicht
        </button>
      </div>
    </div>
  {/if}
</div>

<!-- MODAL: HILFE ZUM HERLEITEN + ABSCHALTEN -->
{#if showHelpModal}
  <div
    use:scrollLock
    class="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-4 animate-fade-in select-none overscroll-contain"
    role="dialog"
    aria-modal="true"
    aria-label="Hilfe zum Herleiten"
    tabindex="-1"
    onclick={(e) => {
      if (e.target === e.currentTarget) showHelpModal = false;
    }}
    onkeydown={(e) => {
      if (e.key === 'Escape') showHelpModal = false;
    }}
  >
    <div class="w-full max-w-md bg-white dark:bg-[#1c1c1e] border-2 border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-2xl max-h-[90dvh] overflow-y-auto space-y-3.5 animate-scale-up">
      <div class="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
        <div class="flex items-center gap-2">
          <span class="text-xl" aria-hidden="true">👑</span>
          <h3 class="text-base font-extrabold text-slate-900 dark:text-white m-0">
            So funktioniert Herleiten
          </h3>
        </div>
        <button
          type="button"
          onclick={() => (showHelpModal = false)}
          class="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white text-xs font-bold border-none cursor-pointer flex items-center justify-center"
          aria-label="Hilfe schließen"
        >
          ✕
        </button>
      </div>

      <p class="text-xs text-slate-600 dark:text-slate-300 m-0 leading-relaxed">
        Schwere Malaufgaben zerlegst du in zwei leichte <strong>Kernaufgaben</strong> (mit <strong>1, 2, 5 oder 10</strong>) und rechnest die beiden Ergebnisse am Ende mit <strong>+</strong> oder <strong>−</strong> zusammen.
      </p>

      <DeriveHelpAnimation />

      <div class="p-3 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/50 space-y-2">
        <div class="text-xs font-black text-amber-900 dark:text-amber-200">
          Du möchtest lieber direkt rechnen?
        </div>
        {#if onDisableDerive}
          <p class="text-[11px] text-amber-800/90 dark:text-amber-300/90 m-0 leading-snug">
            {#if guidedMode}
              Du kannst Herleiten für diese Übungsrunde abschalten (und wenn du eine Aufgabe 3× direkt löst, verschwindet Herleiten für sie automatisch).
            {:else}
              Im Freien Modus kannst du Herleiten hier dauerhaft ausschalten (auf der Startseite unter „💡 Herleiten“ jederzeit wieder einschaltbar).
            {/if}
          </p>
          <button
            type="button"
            onclick={() => {
              playKeyTap(soundEnabled);
              showHelpModal = false;
              onDisableDerive?.();
            }}
            class="w-full py-2 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-amber-950 font-black text-xs border-none cursor-pointer transition"
          >
            {guidedMode ? '⚡ Herleiten für diese Runde abschalten' : '💡 Herleiten abschalten'}
          </button>
        {:else if onSkipToDirect}
          <button
            type="button"
            onclick={() => {
              playKeyTap(soundEnabled);
              showHelpModal = false;
              onSkipToDirect?.();
            }}
            class="w-full py-2 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-amber-950 font-black text-xs border-none cursor-pointer transition"
          >
            ⚡ Stattdessen direkt lösen
          </button>
        {/if}
      </div>

      <button
        type="button"
        onclick={() => (showHelpModal = false)}
        class="w-full py-2.5 px-4 rounded-xl bg-[#0a6cff] hover:bg-[#2b7fff] dark:bg-[#4c9aff] dark:hover:bg-[#6aaeff] dark:text-[#00112b] text-white font-black text-xs border-none cursor-pointer shadow-xs"
      >
        Verstanden ✓
      </button>
    </div>
  </div>
{/if}

