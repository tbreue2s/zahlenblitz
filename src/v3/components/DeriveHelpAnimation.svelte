<script lang="ts">
  import { onDestroy, onMount } from 'svelte';

  interface Props {
    soundEnabled?: boolean;
  }

  let { soundEnabled = true }: Props = $props();

  // Schritt-für-Schritt-Animation (7 · 8 = 56) im 3-Zeilen-Format
  let step = $state(0); // 0: Aufgabe, 1: Zeile 1 (5·8=40), 2: Zeile 2 (2·8=16), 3: Zeile 3 (40+16=56)
  let paused = $state(false);
  let introCompleted = $state(false);
  let isAudioPlaying = $state(false);
  let activeAudioLabel = $state('');

  let activeAudio: HTMLAudioElement | null = null;
  let stepTimer: ReturnType<typeof setTimeout> | null = null;
  let destroyed = false;

  let swipeStartX = 0;
  let swipeStartY = 0;
  let pointerTracking = false;

  const STEPS = [
    {
      title: '1. Aufgabe ansehen',
      desc: '7 · 8 ist schwer – zerlege die 7 in zwei leichte Kernaufgaben (1, 2, 5 oder 10).',
      audioFile: 'derive-help-intro.mp3',
    },
    {
      title: '2. Erste Kernaufgabe eintragen',
      desc: 'Trage in Zeile 1 zum Beispiel 5 · 8 = 40 ein.',
      audioFile: 'derive-help-step1.mp3',
    },
    {
      title: '3. Rest als zweite Kernaufgabe',
      desc: 'Von 7 fehlen noch 2 → trage in Zeile 2 also 2 · 8 = 16 ein.',
      audioFile: 'derive-help-step2.mp3',
    },
    {
      title: '4. Ergebnisse zusammenzählen',
      desc: 'Zeile 3: + wählen und 40 + 16 = 56 eintragen. Fertig!',
      audioFile: 'derive-help-step3.mp3',
    },
  ];

  function getAudioUrl(file: string): string {
    if (
      typeof window !== 'undefined' &&
      /\/(v1|v2|v3|develop)(\/|$)/.test(window.location.pathname)
    ) {
      return `../audio/${file}`;
    }
    return `./audio/${file}`;
  }

  function clearStepTimer() {
    if (stepTimer) {
      clearTimeout(stepTimer);
      stepTimer = null;
    }
  }

  function stopAudio() {
    if (activeAudio) {
      activeAudio.onended = null;
      activeAudio.onerror = null;
      activeAudio.onplay = null;
      activeAudio.pause();
      activeAudio.currentTime = 0;
      activeAudio = null;
    }
    isAudioPlaying = false;
    activeAudioLabel = '';
  }

  function playClip(file: string, label: string, onDone: () => void, onFallback: () => void) {
    if (destroyed || paused) return;
    if (typeof window === 'undefined' || typeof Audio === 'undefined') {
      onFallback();
      return;
    }
    stopAudio();
    const audio = new Audio(getAudioUrl(file));
    activeAudio = audio;
    activeAudioLabel = label;

    audio.onplay = () => {
      if (!destroyed && activeAudio === audio) {
        isAudioPlaying = true;
      }
    };
    audio.onended = () => {
      if (activeAudio === audio) {
        activeAudio = null;
        isAudioPlaying = false;
        activeAudioLabel = '';
        if (!destroyed && !paused) {
          onDone();
        }
      }
    };
    audio.onerror = () => {
      if (activeAudio === audio) {
        activeAudio = null;
        isAudioPlaying = false;
        activeAudioLabel = '';
        if (!destroyed && !paused) {
          onFallback();
        }
      }
    };

    audio.play().catch(() => {
      if (activeAudio === audio) {
        activeAudio = null;
        isAudioPlaying = false;
        activeAudioLabel = '';
        if (!destroyed && !paused) {
          onFallback();
        }
      }
    });
  }

  function scheduleNext(delayMs: number, fn: () => void) {
    clearStepTimer();
    if (destroyed || paused) return;
    stepTimer = setTimeout(() => {
      if (!destroyed && !paused) {
        fn();
      }
    }, delayMs);
  }

  function runCurrentStep(withAudio: boolean) {
    if (destroyed || paused) return;
    clearStepTimer();

    if (step === 0) {
      if (!introCompleted && withAudio) {
        playClip(
          STEPS[0].audioFile,
          'Erklärung wird vorgelesen…',
          () => {
            introCompleted = true;
            scheduleNext(450, () => {
              step = 1;
              runCurrentStep(withAudio);
            });
          },
          () => {
            introCompleted = true;
            scheduleNext(2400, () => {
              step = 1;
              runCurrentStep(false);
            });
          }
        );
      } else {
        scheduleNext(1800, () => {
          step = 1;
          runCurrentStep(withAudio);
        });
      }
      return;
    }

    const pauseAfterStep = step === 3 ? 2200 : 750;
    const nextStep = (step + 1) % STEPS.length;

    if (withAudio) {
      playClip(
        STEPS[step].audioFile,
        `Schritt ${step + 1} wird vorgelesen…`,
        () => {
          scheduleNext(pauseAfterStep, () => {
            step = nextStep;
            runCurrentStep(withAudio);
          });
        },
        () => {
          scheduleNext(2400, () => {
            step = nextStep;
            runCurrentStep(false);
          });
        }
      );
    } else {
      scheduleNext(2400, () => {
        step = nextStep;
        runCurrentStep(false);
      });
    }
  }

  function togglePause() {
    if (paused) {
      paused = false;
      runCurrentStep(soundEnabled);
    } else {
      paused = true;
      clearStepTimer();
      stopAudio();
    }
  }

  function replayWithAudio() {
    clearStepTimer();
    stopAudio();
    paused = false;
    introCompleted = false;
    step = 0;
    runCurrentStep(true);
  }

  function selectStepPaused(targetStep: number) {
    const clamped = Math.max(0, Math.min(STEPS.length - 1, targetStep));
    paused = true;
    clearStepTimer();
    stopAudio();
    step = clamped;
  }

  function handlePointerDown(e: PointerEvent) {
    swipeStartX = e.clientX;
    swipeStartY = e.clientY;
    pointerTracking = true;
  }

  function handlePointerUp(e: PointerEvent) {
    if (!pointerTracking) return;
    pointerTracking = false;
    if (!paused) return;

    const dx = e.clientX - swipeStartX;
    const dy = e.clientY - swipeStartY;
    if (Math.abs(dx) >= 35 && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) {
        selectStepPaused(step + 1);
      } else {
        selectStepPaused(step - 1);
      }
    }
  }

  function handlePointerCancel() {
    pointerTracking = false;
  }

  onMount(() => {
    runCurrentStep(soundEnabled);
  });

  onDestroy(() => {
    destroyed = true;
    clearStepTimer();
    stopAudio();
  });
</script>

<div class="rounded-2xl bg-[#f6f7f9] dark:bg-white/[0.04] border border-black/[0.07] dark:border-white/[0.08] p-3 space-y-2.5">
  <!-- Kopfzeile mit Beispiel + Vorlesen + Play/Pause -->
  <div class="flex items-center justify-between gap-2">
    <span class="text-[11px] font-black text-[#0a6cff] dark:text-[#4c9aff] truncate">
      🎬 Beispiel: 7 · 8 = ?
    </span>
    <div class="flex items-center gap-1.5 shrink-0">
      <button
        type="button"
        onclick={replayWithAudio}
        title="Anleitung und Schritte nochmal vorlesen"
        class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-[#0a6cff] dark:hover:text-[#4c9aff] cursor-pointer"
      >
        🔊 Vorlesen
      </button>
      <button
        type="button"
        onclick={togglePause}
        class="px-2 py-0.5 rounded-full text-[10px] font-bold border cursor-pointer {
          paused
            ? 'bg-[#0a6cff] text-white border-[#0a6cff]'
            : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
        }"
      >
        {paused ? '▶ Weiter' : '⏸ Pause'}
      </button>
    </div>
  </div>

  <!-- Status-Pill während Vorlesen -->
  {#if isAudioPlaying && activeAudioLabel && !paused}
    <div class="flex items-center justify-center gap-1.5 text-[10px] font-extrabold text-[#0a6cff] dark:text-[#4c9aff] animate-fade-in">
      <span>🔊</span>
      <span>{activeAudioLabel}</span>
    </div>
  {/if}

  <!-- Animiertes 3-Zeilen-Rechenfeld (bei Pause horizontal swipebar) -->
  <div
    role="region"
    aria-label="Beispiel-Animation: 7 mal 8"
    style="touch-action: pan-y;"
    onpointerdown={handlePointerDown}
    onpointerup={handlePointerUp}
    onpointercancel={handlePointerCancel}
    class="space-y-1.5 text-xs font-black select-none {paused ? 'cursor-grab active:cursor-grabbing' : ''}"
  >
    <!-- Zeile 1 -->
    <div
      class="flex items-center justify-center gap-1 p-1.5 rounded-xl border transition-all duration-300 {
        step === 1
          ? 'border-[#0a6cff] dark:border-[#4c9aff] bg-[#e8f0ff]/70 dark:bg-[#4c9aff]/15 scale-[1.02]'
          : step > 1
          ? 'border-emerald-300 dark:border-emerald-700/70 bg-emerald-50/50 dark:bg-emerald-950/20'
          : 'border-amber-300/60 dark:border-amber-700/40 bg-white/70 dark:bg-slate-900/40 opacity-60'
      }"
    >
      <span class="text-[11px] w-4 text-center">👑</span>
      <span class="w-8 h-7 rounded-lg border flex items-center justify-center bg-white dark:bg-slate-900 {step === 1 ? 'border-[#0a6cff] text-[#0a6cff] dark:text-[#4c9aff]' : 'border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100'}">
        {step >= 1 ? '5' : ''}
      </span>
      <span class="text-slate-500">·</span>
      <span class="w-8 h-7 rounded-lg border flex items-center justify-center bg-white dark:bg-slate-900 {step === 1 ? 'border-[#0a6cff] text-[#0a6cff] dark:text-[#4c9aff]' : 'border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100'}">
        {step >= 1 ? '8' : ''}
      </span>
      <span class="text-slate-500">=</span>
      <span class="w-10 h-7 rounded-lg border flex items-center justify-center bg-white dark:bg-slate-900 {step === 1 ? 'border-[#0a6cff] text-[#0a6cff] dark:text-[#4c9aff]' : 'border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100'}">
        {step >= 1 ? '40' : ''}
      </span>
    </div>

    <!-- Zeile 2 -->
    <div
      class="flex items-center justify-center gap-1 p-1.5 rounded-xl border transition-all duration-300 {
        step === 2
          ? 'border-[#0a6cff] dark:border-[#4c9aff] bg-[#e8f0ff]/70 dark:bg-[#4c9aff]/15 scale-[1.02]'
          : step > 2
          ? 'border-emerald-300 dark:border-emerald-700/70 bg-emerald-50/50 dark:bg-emerald-950/20'
          : 'border-amber-300/60 dark:border-amber-700/40 bg-white/70 dark:bg-slate-900/40 opacity-60'
      }"
    >
      <span class="text-[11px] w-4 text-center">👑</span>
      <span class="w-8 h-7 rounded-lg border flex items-center justify-center bg-white dark:bg-slate-900 {step === 2 ? 'border-[#0a6cff] text-[#0a6cff] dark:text-[#4c9aff]' : 'border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100'}">
        {step >= 2 ? '2' : ''}
      </span>
      <span class="text-slate-500">·</span>
      <span class="w-8 h-7 rounded-lg border flex items-center justify-center bg-white dark:bg-slate-900 {step === 2 ? 'border-[#0a6cff] text-[#0a6cff] dark:text-[#4c9aff]' : 'border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100'}">
        {step >= 2 ? '8' : ''}
      </span>
      <span class="text-slate-500">=</span>
      <span class="w-10 h-7 rounded-lg border flex items-center justify-center bg-white dark:bg-slate-900 {step === 2 ? 'border-[#0a6cff] text-[#0a6cff] dark:text-[#4c9aff]' : 'border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100'}">
        {step >= 2 ? '16' : ''}
      </span>
    </div>

    <!-- Zeile 3 -->
    <div
      class="flex items-center justify-center gap-1 p-1.5 rounded-xl border transition-all duration-300 {
        step === 3
          ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30 scale-[1.02]'
          : 'border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-slate-900/40 opacity-60'
      }"
    >
      <span class="w-10 h-7 rounded-lg border flex items-center justify-center bg-white dark:bg-slate-900 {step === 3 ? 'border-emerald-500 text-emerald-700 dark:text-emerald-300' : 'border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100'}">
        {step >= 3 ? '40' : ''}
      </span>
      <span class="px-1.5 h-7 rounded-lg flex items-center justify-center text-xs {step >= 3 ? 'bg-[#0a6cff] text-white' : 'bg-slate-200 dark:bg-slate-800 text-slate-500'}">
        +
      </span>
      <span class="w-10 h-7 rounded-lg border flex items-center justify-center bg-white dark:bg-slate-900 {step === 3 ? 'border-emerald-500 text-emerald-700 dark:text-emerald-300' : 'border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100'}">
        {step >= 3 ? '16' : ''}
      </span>
      <span class="text-slate-500">=</span>
      <span class="w-10 h-7 rounded-lg border flex items-center justify-center bg-white dark:bg-slate-900 {step === 3 ? 'border-emerald-500 text-emerald-700 dark:text-emerald-300' : 'border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100'}">
        {step >= 3 ? '56' : ''}
      </span>
    </div>
  </div>

  <!-- Schritt-Erklärung & Punkte (bei Pause per Swipe links/rechts wechselbar) -->
  <div class="text-center space-y-1.5">
    <div class="text-[11px] font-black text-slate-900 dark:text-white">
      {STEPS[step].title}
    </div>
    <p class="text-[11px] text-slate-600 dark:text-slate-300 m-0 leading-snug">
      {STEPS[step].desc}
    </p>
    <div class="flex items-center justify-center gap-2 pt-0.5">
      {#if paused}
        <button
          type="button"
          onclick={() => selectStepPaused(step - 1)}
          disabled={step === 0}
          aria-label="Vorheriges Bild"
          class="w-6 h-6 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 disabled:opacity-35 text-xs font-black cursor-pointer flex items-center justify-center"
        >
          ‹
        </button>
      {/if}
      <div class="flex items-center justify-center gap-1.5">
        {#each STEPS as _, idx (idx)}
          <button
            type="button"
            onclick={() => selectStepPaused(idx)}
            aria-label="Schritt {idx + 1}"
            class="h-1.5 rounded-full border-none cursor-pointer transition-all {
              step === idx
                ? 'w-5 bg-[#0a6cff] dark:bg-[#4c9aff]'
                : 'w-1.5 bg-slate-300 dark:bg-slate-600'
            }"
          ></button>
        {/each}
      </div>
      {#if paused}
        <button
          type="button"
          onclick={() => selectStepPaused(step + 1)}
          disabled={step === STEPS.length - 1}
          aria-label="Nächstes Bild"
          class="w-6 h-6 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 disabled:opacity-35 text-xs font-black cursor-pointer flex items-center justify-center"
        >
          ›
        </button>
      {/if}
    </div>
    <p class="text-[10px] font-semibold m-0 {paused ? 'text-[#0a6cff] dark:text-[#4c9aff]' : 'text-slate-400 dark:text-slate-500'}">
      {paused
        ? '👈 👉 Pausiert – nach links oder rechts wischen zum Blättern (ohne Ton)'
        : 'Tipp: Mit „⏸ Pause“ kannst du zwischen den Bildern hin- und herwischen.'}
    </p>
  </div>
</div>
