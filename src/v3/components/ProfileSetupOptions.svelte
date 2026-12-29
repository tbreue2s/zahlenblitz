<script lang="ts">
  import { playKeyTap } from '../lib/audio';
  import { normalizePracticeOperations } from '../lib/generator';
  import type { GameMode, KeypadLayout, OperationKind, PracticeOperation } from '../lib/types';

  interface Props {
    gameMode: GameMode;
    timeFeedbackEnabled: boolean;
    practiceOperation: PracticeOperation;
    freeWorldChoice: boolean;
    keypadLayout: KeypadLayout;
    soundEnabled?: boolean;
    onChangeTimeFeedback: (enabled: boolean) => void;
    onChangeOperation: (op: PracticeOperation) => void;
    onChangeFreeWorldChoice: (freeChoice: boolean) => void;
    onChangeKeypadLayout: (layout: KeypadLayout) => void;
  }

  let {
    gameMode,
    timeFeedbackEnabled,
    practiceOperation,
    freeWorldChoice,
    keypadLayout,
    soundEnabled = true,
    onChangeTimeFeedback,
    onChangeOperation,
    onChangeFreeWorldChoice,
    onChangeKeypadLayout,
  }: Props = $props();

  let activeOps = $derived(normalizePracticeOperations(practiceOperation));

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

  function toggleOperation(kind: OperationKind) {
    if (activeOps.includes(kind)) {
      if (activeOps.length <= 1) return;
      playKeyTap(soundEnabled);
      onChangeOperation(activeOps.filter((k) => k !== kind));
    } else {
      playKeyTap(soundEnabled);
      const order: OperationKind[] = ['base', 'gap', 'inverse'];
      onChangeOperation(order.filter((k) => k === kind || activeOps.includes(k)));
    }
  }
</script>

<div class="space-y-2.5 pt-1">
  <!-- Lernpfad -->
  <div class="space-y-1">
    <span class="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 block px-0.5">
      Lernmodus
    </span>
    <div class="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/60">
      <button
        type="button"
        onclick={() => {
          playKeyTap(soundEnabled);
          onChangeFreeWorldChoice(false);
        }}
        aria-pressed={!freeWorldChoice}
        class="py-1.5 px-2 rounded-lg text-[11px] font-extrabold transition cursor-pointer border-none text-center {
          !freeWorldChoice
            ? 'bg-indigo-600 text-white shadow-2xs'
            : 'bg-transparent text-slate-600 dark:text-slate-300'
        }"
      >
        🔒 Geführter Modus
      </button>
      <button
        type="button"
        onclick={() => {
          playKeyTap(soundEnabled);
          onChangeFreeWorldChoice(true);
        }}
        aria-pressed={freeWorldChoice}
        class="py-1.5 px-2 rounded-lg text-[11px] font-extrabold transition cursor-pointer border-none text-center {
          freeWorldChoice
            ? 'bg-indigo-600 text-white shadow-2xs'
            : 'bg-transparent text-slate-600 dark:text-slate-300'
        }"
      >
        🔓 Freier Modus
      </button>
    </div>
  </div>

  {#if freeWorldChoice}
    <!-- Rechenarten (nur im Freien Modus) -->
    <div class="space-y-1 animate-fade-in">
      <span class="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 block px-0.5">
        Aufgabenarten
      </span>
      <div class="grid grid-cols-3 gap-1.5" role="group" aria-label="Aufgabenarten wählen">
        {#each operationOptions as opt (opt.id)}
          {@const selected = activeOps.includes(opt.id)}
          <button
            type="button"
            onclick={() => toggleOperation(opt.id)}
            aria-pressed={selected}
            class="py-1.5 px-2 rounded-xl border text-[11px] font-extrabold transition cursor-pointer flex items-center justify-center gap-1 active:scale-95 {
              selected
                ? 'bg-[#e8f0ff] dark:bg-[#4c9aff]/20 border-[#0a6cff] dark:border-[#4c9aff] text-[#0a6cff] dark:text-[#4c9aff]'
                : 'bg-slate-100 dark:bg-slate-800/70 border-transparent text-slate-600 dark:text-slate-300 opacity-80 hover:opacity-100'
            }"
          >
            <span>{opt.icon}</span>
            <span class="truncate">{opt.label}</span>
            {#if selected}
              <span class="text-[10px] font-black" aria-hidden="true">✓</span>
            {/if}
          </button>
        {/each}
      </div>
    </div>
  {/if}

  <!-- Geschwindigkeitsfeedback (Wecker) -->
  <div class="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800">
    <div class="flex items-center gap-2 min-w-0">
      <span class="text-base" aria-hidden="true">⏰</span>
      <span class="text-xs font-extrabold text-slate-700 dark:text-slate-200 truncate">
        Geschwindigkeitsfeedback
      </span>
    </div>
    <div class="inline-flex rounded-lg p-0.5 bg-slate-200/80 dark:bg-slate-800 border border-slate-300/40 dark:border-slate-700/60 shrink-0">
      <button
        type="button"
        onclick={() => {
          playKeyTap(soundEnabled);
          onChangeTimeFeedback(true);
        }}
        aria-pressed={timeFeedbackEnabled}
        class="px-2.5 py-1 rounded-md text-[11px] font-extrabold transition cursor-pointer border-none {
          timeFeedbackEnabled
            ? 'bg-indigo-600 text-white shadow-2xs'
            : 'bg-transparent text-slate-600 dark:text-slate-300'
        }"
      >
        An
      </button>
      <button
        type="button"
        onclick={() => {
          playKeyTap(soundEnabled);
          onChangeTimeFeedback(false);
        }}
        aria-pressed={!timeFeedbackEnabled}
        class="px-2.5 py-1 rounded-md text-[11px] font-extrabold transition cursor-pointer border-none {
          !timeFeedbackEnabled
            ? 'bg-indigo-600 text-white shadow-2xs'
            : 'bg-transparent text-slate-600 dark:text-slate-300'
        }"
      >
        Aus
      </button>
    </div>
  </div>

  <!-- Eingabe-Tastenfeld (Zahlenstrahl vs. PIN-Nummernblock) -->
  <div class="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800">
    <div class="flex items-center gap-2 min-w-0">
      <span class="text-base" aria-hidden="true">⌨️</span>
      <span class="text-xs font-extrabold text-slate-700 dark:text-slate-200 truncate">
        Tastenfeld
      </span>
    </div>
    <div class="inline-flex rounded-lg p-0.5 bg-slate-200/80 dark:bg-slate-800 border border-slate-300/40 dark:border-slate-700/60 shrink-0">
      <button
        type="button"
        onclick={() => {
          playKeyTap(soundEnabled);
          onChangeKeypadLayout('row');
        }}
        aria-pressed={keypadLayout === 'row'}
        class="px-2 py-1 rounded-md text-[11px] font-extrabold transition cursor-pointer border-none {
          keypadLayout === 'row'
            ? 'bg-indigo-600 text-white shadow-2xs'
            : 'bg-transparent text-slate-600 dark:text-slate-300'
        }"
      >
        Zahlenstrahl
      </button>
      <button
        type="button"
        onclick={() => {
          playKeyTap(soundEnabled);
          onChangeKeypadLayout('pin');
        }}
        aria-pressed={keypadLayout === 'pin'}
        class="px-2 py-1 rounded-md text-[11px] font-extrabold transition cursor-pointer border-none {
          keypadLayout === 'pin'
            ? 'bg-indigo-600 text-white shadow-2xs'
            : 'bg-transparent text-slate-600 dark:text-slate-300'
        }"
      >
        Nummernblock
      </button>
    </div>
  </div>
</div>
