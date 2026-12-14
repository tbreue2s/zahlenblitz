<script lang="ts">
  import { onDestroy, onMount } from 'svelte';

  // Selbstlaufende Schritt-für-Schritt-Animation (7 · 8 = 56) im 3-Zeilen-Format
  let step = $state(0); // 0: Aufgabe, 1: Zeile 1 (5·8=40), 2: Zeile 2 (2·8=16), 3: Zeile 3 (40+16=56)
  let paused = $state(false);
  let intervalId: ReturnType<typeof setInterval> | null = null;

  const STEPS = [
    {
      title: '1. Aufgabe ansehen',
      desc: '7 · 8 ist schwer – zerlege die 7 in zwei leichte Kernaufgaben (1, 2, 5 oder 10).',
    },
    {
      title: '2. Erste Kernaufgabe eintragen',
      desc: 'Trage in Zeile 1 zum Beispiel 5 · 8 = 40 ein.',
    },
    {
      title: '3. Rest als zweite Kernaufgabe',
      desc: 'Von 7 fehlen noch 2 → trage in Zeile 2 also 2 · 8 = 16 ein.',
    },
    {
      title: '4. Ergebnisse zusammenzählen',
      desc: 'Zeile 3: + wählen und 40 + 16 = 56 eintragen. Fertig!',
    },
  ];

  onMount(() => {
    intervalId = setInterval(() => {
      if (!paused) {
        step = (step + 1) % STEPS.length;
      }
    }, 2200);
  });

  onDestroy(() => {
    if (intervalId) clearInterval(intervalId);
  });
</script>

<div class="rounded-2xl bg-[#f6f7f9] dark:bg-white/[0.04] border border-black/[0.07] dark:border-white/[0.08] p-3 space-y-2.5">
  <!-- Kopfzeile mit Beispiel + Play/Pause -->
  <div class="flex items-center justify-between gap-2">
    <span class="text-[11px] font-black text-[#0a6cff] dark:text-[#4c9aff]">
      🎬 Beispiel-Animation: 7 · 8 = ?
    </span>
    <button
      type="button"
      onclick={() => (paused = !paused)}
      class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
    >
      {paused ? '▶ Weiter' : '⏸ Pause'}
    </button>
  </div>

  <!-- Animiertes 3-Zeilen-Rechenfeld -->
  <div class="space-y-1.5 text-xs font-black select-none">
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

  <!-- Schritt-Erklärung & Punkte zum Anklicken -->
  <div class="text-center space-y-1.5">
    <div class="text-[11px] font-black text-slate-900 dark:text-white">
      {STEPS[step].title}
    </div>
    <p class="text-[11px] text-slate-600 dark:text-slate-300 m-0 leading-snug">
      {STEPS[step].desc}
    </p>
    <div class="flex items-center justify-center gap-1.5 pt-0.5">
      {#each STEPS as _, idx (idx)}
        <button
          type="button"
          onclick={() => {
            step = idx;
            paused = true;
          }}
          aria-label="Schritt {idx + 1}"
          class="h-1.5 rounded-full border-none cursor-pointer transition-all {
            step === idx
              ? 'w-5 bg-[#0a6cff] dark:bg-[#4c9aff]'
              : 'w-1.5 bg-slate-300 dark:bg-slate-600'
          }"
        ></button>
      {/each}
    </div>
  </div>
</div>
