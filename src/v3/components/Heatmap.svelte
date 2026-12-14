<script lang="ts">
  import { getFactVisualStatus } from '../lib/sm2';
  import { formatPracticeOperationsLabel } from '../lib/generator';
  import { isKernaufgabeFactor } from '../lib/montessori';
  import {
    getAccessibleFactsPoolV3,
    getFactWorld,
    type WorldChapterV3,
  } from '../lib/chapters';
  import type {
    FactFamily,
    FactVisualStatus,
    GameMode,
    PracticeOperation,
    WorldNumber,
  } from '../lib/types';
  import MontessoriBeads from './MontessoriBeads.svelte';
  import { scrollLock } from '../lib/scrollLock';

  interface Props {
    gameMode: GameMode;
    facts: FactFamily[];
    freeWorldChoice?: boolean;
    activeAreas?: WorldNumber[];
    hideProgress?: boolean;
    practiceOperation?: PracticeOperation;
    onPracticeFact?: (fact: FactFamily) => void;
    onDeriveFact?: (fact: FactFamily) => void;
    onStartChapterSession?: (chapter: WorldChapterV3) => void;
    onStartRowSession?: (rowNumber: number) => void;
  }

  let {
    gameMode,
    facts,
    freeWorldChoice = false,
    activeAreas = [1, 2, 3],
    hideProgress = false,
    practiceOperation = 'base',
    onPracticeFact,
    onDeriveFact,
    onStartChapterSession,
    onStartRowSession,
  }: Props = $props();

  let opLabel = $derived(formatPracticeOperationsLabel(practiceOperation, gameMode, true));

  const numbers = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

  let selectedFact = $state<FactFamily | null>(null);
  let hoveredCell = $state<{ a: number; b: number } | null>(null);
  let selectedRowOrCol = $state<number | null>(null);
  let lockedPromptFact = $state<FactFamily | null>(null);
  let showLegendModal = $state(false);

  let accessiblePool = $derived(getAccessibleFactsPoolV3(facts, gameMode, freeWorldChoice));
  let unlockedWorldCount = $derived(accessiblePool.unlockedWorldCount);

  function getFactForCell(a: number, b: number): FactFamily | undefined {
    return facts.find((f) => f.a === a && f.b === b);
  }

  function isFactLocked(f: FactFamily | undefined): boolean {
    if (!f) return false;
    return getFactWorld(f) > unlockedWorldCount;
  }

  function handleToggleRowOrCol(n: number) {
    if (selectedRowOrCol === n) {
      selectedRowOrCol = null;
    } else {
      selectedRowOrCol = n;
      selectedFact = null;
    }
  }

  function getLockedStageHint(stage: 1 | 2 | 3): string {
    if (gameMode === 'mult') {
      if (stage === 2) {
        return 'Noch gesperrt – Zuerst „Leichte Reihen (1er, 2er, 5er, 10er)“ festigen.';
      }
      return 'Noch gesperrt – Zuerst „Mittlere Reihen (3er & 4er)“ festigen.';
    }
    if (stage === 2) {
      return 'Noch gesperrt – Zuerst „Zahlenraum bis 10“ festigen.';
    }
    return 'Noch gesperrt – Zuerst „Starke Helfer bis 20 (10+, 5+ und Verdoppeln)“ festigen.';
  }

  function getVisualForFact(f: FactFamily | undefined): FactVisualStatus {
    if (hideProgress) {
      return {
        level: 'fresh',
        hasCrown: false,
        label: 'Fortschritt pausiert',
        badge: '⏸️',
        shortDesc: 'Ergebnisse werden nicht gespeichert',
      };
    }
    return f
      ? getFactVisualStatus(f)
      : {
          level: 'fresh',
          hasCrown: false,
          label: 'Neu',
          badge: '⚪',
          shortDesc: 'Noch nicht geübt',
        };
  }

  function getVisual(a: number, b: number): FactVisualStatus {
    return getVisualForFact(getFactForCell(a, b));
  }

  let activeA = $derived(hoveredCell?.a ?? selectedFact?.a ?? null);
  let activeB = $derived(hoveredCell?.b ?? selectedFact?.b ?? null);
</script>

<section class="bg-white dark:bg-[#1c1c1e] rounded-[22px] p-3.5 sm:p-4 border border-black/[0.07] dark:border-white/[0.07] space-y-2.5" aria-label="Rechentafel und Lernfortschritt">
  <!-- Kopfzeile: Titel links, Legenden-Button rechts (kompakt ohne Platzverschwendung) -->
  <div class="flex items-center justify-between px-0.5">
    <h3 class="text-xs font-black uppercase tracking-wider text-[#6b7280] dark:text-[#98989f] m-0">
      Rechentafel und Lernfortschritt
    </h3>

    <!-- Legende Button -->
    <button
      type="button"
      onclick={() => (showLegendModal = true)}
      class="text-[11px] font-bold text-[#0a6cff] dark:text-[#4c9aff] bg-[#e8f0ff] dark:bg-[#4c9aff]/15 border-none px-2.5 py-1 rounded-full cursor-pointer hover:bg-[#d6e5ff] dark:hover:bg-[#4c9aff]/25 transition flex items-center gap-1 shrink-0"
      aria-label="Farblegende anzeigen"
    >
      <svg class="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>
      <span>Legende</span>
    </button>
  </div>

  <!-- 11x11 Matrix Grid -->
  <div class="w-full overflow-x-auto pb-1">
    <div class="grid grid-cols-11 gap-0.5 sm:gap-1 min-w-[280px] max-w-sm md:max-w-md mx-auto p-2 bg-[#f6f7f9] dark:bg-[#111113] rounded-[20px] select-none">
      
      <!-- Obere linke Ecke (Operator) -->
      <button
        type="button"
        onclick={() => {
          selectedRowOrCol = null;
          selectedFact = null;
        }}
        title="Auswahl aufheben"
        aria-label="Auswahl aufheben"
        class="aspect-square rounded-[8px] bg-[#0a6cff] dark:bg-[#4c9aff] dark:text-[#00112b] text-white flex items-center justify-center text-[10px] sm:text-xs font-black border-none cursor-pointer hover:bg-[#2b7fff] transition"
      >
        {gameMode === 'mult' ? '·' : '+'}
      </button>

      <!-- Spalten-Header oben (b = 1..10) -->
      {#each numbers as b}
        {@const isColActive = activeB === b || selectedRowOrCol === b}
        <button
          type="button"
          onclick={() => handleToggleRowOrCol(b)}
          title="{b}er-Reihe auswählen & üben"
          aria-label="{b}er-Reihe auswählen"
          class="aspect-square rounded-[8px] flex items-center justify-center text-[10px] sm:text-[11px] font-extrabold transition-all border-none cursor-pointer active:scale-95 {
            isColActive
              ? 'bg-[#0a6cff] dark:bg-[#4c9aff] dark:text-[#00112b] text-white scale-105 z-10'
              : 'bg-transparent text-[#9aa1ad] dark:text-[#6c6c74] hover:bg-black/[0.05] dark:hover:bg-white/[0.06] hover:text-[#0f1115] dark:hover:text-white'
          }"
        >
          {b}
        </button>
      {/each}

      <!-- Zeilen (a = 1..10) -->
      {#each numbers as a}
        <!-- Zeilen-Header links (a) -->
        {@const isRowActive = activeA === a || selectedRowOrCol === a}
        <button
          type="button"
          onclick={() => handleToggleRowOrCol(a)}
          title="{a}er-Reihe auswählen & üben"
          aria-label="{a}er-Reihe auswählen"
          class="aspect-square rounded-[8px] flex items-center justify-center text-[10px] sm:text-[11px] font-extrabold transition-all border-none cursor-pointer active:scale-95 {
            isRowActive
              ? 'bg-[#0a6cff] dark:bg-[#4c9aff] dark:text-[#00112b] text-white scale-105 z-10'
              : 'bg-transparent text-[#9aa1ad] dark:text-[#6c6c74] hover:bg-black/[0.05] dark:hover:bg-white/[0.06] hover:text-[#0f1115] dark:hover:text-white'
          }"
        >
          {a}
        </button>

        <!-- 10 Datenzellen für Zeile a -->
        {#each numbers as b}
          {@const fact = getFactForCell(a, b)}
          {@const vis = getVisual(a, b)}
          {@const stage = fact ? getFactWorld(fact) : 1}
          {@const locked = isFactLocked(fact)}
          {@const isOutsideSelectedArea = freeWorldChoice && !activeAreas.includes(stage)}
          {@const isInFilteredArea = freeWorldChoice && activeAreas.length < 3 && activeAreas.includes(stage) && selectedRowOrCol === null}
          {@const isDimmed = (selectedRowOrCol !== null && a !== selectedRowOrCol && b !== selectedRowOrCol) || isOutsideSelectedArea}
          {@const isSelected =
            (selectedFact?.a === a && selectedFact?.b === b) ||
            (lockedPromptFact?.a === a && lockedPromptFact?.b === b)}
          {@const isInSelectedRow = selectedRowOrCol !== null && (a === selectedRowOrCol || b === selectedRowOrCol)}
          {@const isInCrosshair = activeA === a || activeB === b}

          <button
            type="button"
            onclick={() => {
              if (fact) {
                if (locked) {
                  selectedFact = null;
                  selectedRowOrCol = null;
                  lockedPromptFact = fact;
                } else {
                  lockedPromptFact = null;
                  selectedFact = selectedFact?.id === fact.id ? null : fact;
                  selectedRowOrCol = null;
                }
              }
            }}
            onmouseenter={() => (hoveredCell = { a, b })}
            onmouseleave={() => (hoveredCell = null)}
            class="relative aspect-square rounded-[8px] transition-all cursor-pointer border-none p-0 flex items-center justify-center text-[8px] sm:text-[9.5px] font-black {
              isDimmed && !isSelected
                ? 'opacity-20 grayscale brightness-75 scale-90'
                : isDimmed && isSelected
                ? 'opacity-65'
                : 'hover:scale-115 hover:z-20'
            } {
              isSelected
                ? 'ring-2 ring-[#0a6cff] scale-110 z-20'
                : isInSelectedRow
                ? 'ring-1.5 ring-[#0a6cff] scale-102 z-10'
                : isInFilteredArea
                ? 'ring-1.5 ring-[#0a6cff]/65 dark:ring-[#4c9aff]/65 z-10'
                : ''
            } {
              locked
                ? 'bg-slate-200/80 dark:bg-slate-800/60 text-slate-400 dark:text-slate-500 border border-dashed border-slate-300 dark:border-slate-700'
                : vis.level === 'green_step3'
                ? 'bg-emerald-800 dark:bg-emerald-800 text-white shadow-xs ring-1 ring-emerald-900 dark:ring-emerald-700'
                : vis.level === 'green_step2'
                ? 'bg-emerald-500 dark:bg-emerald-600 text-white shadow-2xs'
                : vis.level === 'green_step1'
                ? 'bg-emerald-300 dark:bg-emerald-400 text-emerald-950 dark:text-emerald-950'
                : vis.level === 'wrong_hard'
                ? 'bg-rose-600 dark:bg-rose-600 text-white animate-pulse ring-1 ring-rose-400 dark:ring-rose-500'
                : vis.level === 'wrong_soft'
                ? 'bg-rose-200 dark:bg-rose-300 text-rose-900 dark:text-rose-950'
                : vis.level === 'learning'
                ? 'bg-amber-300 dark:bg-amber-400 text-amber-950 dark:text-amber-950'
                : isInCrosshair
                ? 'bg-[#e8f0ff] dark:bg-slate-700 text-[#0f1115] dark:text-white'
                : 'bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 ring-1 ring-inset ring-black/[0.07] dark:ring-white/[0.06] hover:bg-slate-200 dark:hover:bg-slate-700'
            }"
            title="{a} {gameMode === 'mult' ? '·' : '+'} {b} = {fact?.c} ({locked ? 'Gesperrt' : `${vis.badge} ${vis.label}`})"
            aria-label="{a} {gameMode === 'mult' ? 'mal' : 'plus'} {b} ist {fact?.c}"
          >
            {#if locked}
              <span class="text-[8px] sm:text-[9.5px]">🔒</span>
            {:else}
              <span class="truncate">{fact ? fact.c : ''}</span>
              {#if vis.hasCrown}
                <span class="absolute -top-1 -right-0.5 text-[7px] sm:text-[8.5px] leading-none pointer-events-none drop-shadow">
                  👑
                </span>
              {:else if stage === 3}
                <span class="absolute top-0.5 right-0.5 w-1 h-1 rounded-full bg-amber-400/80 pointer-events-none" title={gameMode === 'mult' ? 'Profi-Reihe' : 'Zehnerübergang'}></span>
              {/if}
            {/if}
          </button>
        {/each}
      {/each}
    </div>
  </div>

  <!-- DYNAMISCHE AKTIONS-LEISTE NUR BEI REIHEN-AUSWAHL -->
  {#if selectedRowOrCol !== null}
    <!-- Reihe ausgewählt (z. B. 7er-Reihe) -->
    <div class="mt-2.5 p-2.5 sm:p-3 bg-[#e8f0ff] dark:bg-[#4c9aff]/15 rounded-2xl border-2 border-[#0a6cff]/25 dark:border-[#4c9aff]/30 flex items-center justify-between gap-2 animate-fade-in shadow-sm">
      <div class="truncate min-w-0">
        <div class="text-xs sm:text-sm font-black text-[#0f1115] dark:text-white flex items-center gap-1.5 truncate">
          <span>🎯</span>
          <span>{selectedRowOrCol}er-Reihe ({gameMode === 'mult' ? `Einmaleins mit ${selectedRowOrCol}` : `Rechnen mit ${selectedRowOrCol}`})</span>
        </div>
        <div class="text-[10px] text-[#0a6cff] dark:text-[#4c9aff] font-semibold truncate">
          {#if freeWorldChoice}
            10 Aufgaben ({opLabel}) gezielt aus der {selectedRowOrCol}er-Reihe trainieren
          {:else}
            10 Aufgaben gezielt aus der {selectedRowOrCol}er-Reihe trainieren
          {/if}
        </div>
      </div>
      {#if onStartRowSession}
        <button
          type="button"
          onclick={() => {
            const row = selectedRowOrCol;
            if (row !== null) {
              onStartRowSession(row);
            }
          }}
          class="shrink-0 px-3.5 py-2 rounded-xl bg-[#0a6cff] hover:bg-[#2b7fff] dark:bg-[#4c9aff] dark:hover:bg-[#6aaeff] dark:text-[#00112b] text-white text-xs font-black border-none cursor-pointer shadow-sm transition flex items-center gap-1.5 tactile-btn"
        >
          <span>▶</span>
          <span>Reihe üben</span>
        </button>
      {/if}
    </div>
  {/if}
</section>

<!-- MODAL: RECHENWEG & MONTESSORI-PERLEN BEI FAKT-AUSWAHL -->
{#if selectedFact}
  {@const vis = getVisualForFact(selectedFact)}
  <div
    use:scrollLock
    class="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-fade-in overscroll-contain"
    onclick={(e) => {
      if (e.target === e.currentTarget) selectedFact = null;
    }}
    onkeydown={(e) => {
      if (e.key === 'Escape') selectedFact = null;
    }}
    tabindex="-1"
    role="dialog"
    aria-modal="true"
    aria-label="Aufgaben-Details und Rechenweg"
  >
    <div class="w-full max-w-md bg-white dark:bg-[#1c1c1e] border-2 border-[#0a6cff]/25 dark:border-[#4c9aff]/30 rounded-3xl p-5 shadow-2xl space-y-4 animate-scale-up">
      <div class="flex items-start justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
        <div class="min-w-0">
          <div class="text-lg sm:text-xl font-black text-[#0f1115] dark:text-white flex items-center gap-2">
            <span>{selectedFact.a} {selectedFact.mode === 'mult' ? '·' : '+'} {selectedFact.b} = {selectedFact.c}</span>
            {#if vis.hasCrown}
              <span>👑</span>
            {:else if vis.level === 'green_step3'}
              <span class="inline-block w-4 h-4 rounded-full bg-emerald-800 dark:bg-emerald-800 border border-emerald-950 dark:border-emerald-600 shrink-0 shadow-2xs" title="Stufe 3 (Dunkelgrüner Kreis)"></span>
            {:else if vis.level === 'green_step2'}
              <span class="inline-block w-4 h-4 rounded-full bg-emerald-500 dark:bg-emerald-600 border border-emerald-700 dark:border-emerald-400 shrink-0 shadow-2xs" title="Stufe 2 (Mittelgrüner Kreis)"></span>
            {:else if vis.level === 'green_step1'}
              <span class="inline-block w-4 h-4 rounded-full bg-emerald-300 dark:bg-emerald-400 border border-emerald-500 dark:border-emerald-200 shrink-0 shadow-2xs" title="Stufe 1 (Hellgrüner Kreis)"></span>
            {:else}
              <span>{vis.badge}</span>
            {/if}
          </div>
          <div class="text-xs text-[#0a6cff] dark:text-[#4c9aff] font-semibold mt-0.5">
            <span>{vis.label}</span> · <span>{vis.shortDesc}</span>
          </div>
        </div>
        <button
          type="button"
          onclick={() => (selectedFact = null)}
          class="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white text-xs font-bold border-none cursor-pointer flex items-center justify-center shrink-0"
          aria-label="Schließen"
        >
          ✕
        </button>
      </div>

      <!-- Montessori-Perlen-Grafik -->
      <div class="flex justify-center py-1">
        <MontessoriBeads fact={selectedFact} compact />
      </div>

      <div class="flex flex-wrap items-center justify-end gap-2 pt-1">
        {#if onDeriveFact && selectedFact.mode === 'mult' && !isKernaufgabeFactor(selectedFact.a) && !isKernaufgabeFactor(selectedFact.b)}
          <button
            type="button"
            onclick={() => {
              const f = selectedFact;
              selectedFact = null;
              if (f) onDeriveFact(f);
            }}
            class="px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-amber-950 text-xs font-black border-none cursor-pointer shadow-xs transition"
          >
            👑 Herleiten
          </button>
        {/if}
        {#if onPracticeFact}
          <button
            type="button"
            onclick={() => {
              const f = selectedFact;
              selectedFact = null;
              if (f) onPracticeFact(f);
            }}
            class="flex-1 sm:flex-none px-4 py-2 rounded-xl bg-[#0a6cff] hover:bg-[#2b7fff] dark:bg-[#4c9aff] dark:hover:bg-[#6aaeff] dark:text-[#00112b] text-white text-xs font-black border-none cursor-pointer shadow-xs transition"
          >
            🎯 Gezielt üben{#if freeWorldChoice} ({opLabel}){/if} →
          </button>
        {/if}
      </div>
    </div>
  </div>
{/if}

<!-- MODAL: HINWEIS BEI GESPERRTER AUFGABE -->
{#if lockedPromptFact}
  {@const stage = getFactWorld(lockedPromptFact)}
  <div
    use:scrollLock
    class="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-fade-in overscroll-contain"
    onclick={(e) => {
      if (e.target === e.currentTarget) lockedPromptFact = null;
    }}
    onkeydown={(e) => {
      if (e.key === 'Escape') lockedPromptFact = null;
    }}
    tabindex="-1"
    role="dialog"
    aria-modal="true"
    aria-label="Aufgabe gesperrt"
  >
    <div class="w-full max-w-sm bg-white dark:bg-[#1c1c1e] border-2 border-[#0a6cff]/25 dark:border-[#4c9aff]/30 rounded-3xl p-5 shadow-2xl space-y-3.5 animate-scale-up text-center">
      <div class="w-12 h-12 rounded-2xl bg-[#e8f0ff] dark:bg-[#4c9aff]/15 text-[#0a6cff] dark:text-[#4c9aff] text-2xl flex items-center justify-center mx-auto shadow-2xs">
        🔒
      </div>
      <div>
        <h3 class="text-sm font-black text-slate-900 dark:text-white m-0">
          Bereich noch nicht freigeschaltet
        </h3>
        <p class="text-xs text-slate-500 dark:text-slate-400 mt-1 m-0 leading-relaxed">
          {getLockedStageHint(stage)}
        </p>
      </div>
      <button
        type="button"
        onclick={() => (lockedPromptFact = null)}
        class="w-full py-2.5 px-4 bg-[#0a6cff] hover:bg-[#2b7fff] dark:bg-[#4c9aff] dark:hover:bg-[#6aaeff] dark:text-[#00112b] text-white text-xs font-black rounded-xl border-none cursor-pointer shadow-xs"
      >
        Verstanden ✓
      </button>
    </div>
  </div>
{/if}

<!-- MODAL: FARB-LEGENDE -->
{#if showLegendModal}
  <div
    use:scrollLock
    class="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-4 animate-fade-in overscroll-contain"
    onclick={(e) => {
      if (e.target === e.currentTarget) showLegendModal = false;
    }}
    onkeydown={(e) => {
      if (e.key === 'Escape') showLegendModal = false;
    }}
    tabindex="-1"
    role="dialog"
    aria-modal="true"
    aria-label="Farb-Legende"
  >
    <div class="w-full max-w-md bg-white dark:bg-[#1c1c1e] border-2 border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-2xl max-h-[90dvh] overflow-y-auto space-y-4">
      <div class="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
        <div>
          <h3 class="text-base font-extrabold text-slate-900 dark:text-white m-0">
            Farb-Legende
          </h3>
          <p class="text-xs text-slate-400 m-0">
            Was bedeuten die Farben auf der Rechentafel?
          </p>
        </div>
        <button
          type="button"
          onclick={() => (showLegendModal = false)}
          class="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-900 text-xs font-bold border-none cursor-pointer flex items-center justify-center"
        >
          ✕
        </button>
      </div>

      <!-- DIE STUFEN -->
      <div class="space-y-2.5 text-xs">
        <!-- Krone -->
        <div class="flex items-start gap-3 p-2.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800">
          <span class="text-2xl shrink-0">👑</span>
          <div>
            <div class="font-black text-amber-900 dark:text-amber-200">
              Goldene Krone · Langzeitgedächtnis
            </div>
            <div class="text-[11px] text-amber-800/80 dark:text-amber-300/80 mt-0.5 leading-snug">
              Höchste Auszeichnung! Umkehr- &amp; Lückenaufgaben gemeistert und im Langzeit-Spaced-Repetition verankert.
            </div>
          </div>
        </div>

        <!-- Dunkelgrün: Stufe 3 -->
        <div class="flex items-start gap-3 p-2.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800">
          <span class="inline-block w-5 h-5 rounded-full bg-emerald-800 dark:bg-emerald-800 border border-emerald-950 dark:border-emerald-600 shrink-0 shadow-2xs mt-0.5"></span>
          <div>
            <div class="font-black text-emerald-950 dark:text-emerald-100">
              Dunkelgrüner Kreis · Stufe 3: Umkehr- &amp; Lückenaufgaben gemeistert
            </div>
            <div class="text-[11px] text-emerald-800/80 dark:text-emerald-300/80 mt-0.5 leading-snug">
              Höchstes Verständnis! Sowohl Umkehr- als auch Lückenaufgaben wurden sicher gelöst.
            </div>
          </div>
        </div>

        <!-- Mittelgrün: Stufe 2 -->
        <div class="flex items-start gap-3 p-2.5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60">
          <span class="inline-block w-5 h-5 rounded-full bg-emerald-500 dark:bg-emerald-600 border border-emerald-700 dark:border-emerald-400 shrink-0 shadow-2xs mt-0.5"></span>
          <div>
            <div class="font-black text-emerald-950 dark:text-emerald-100">
              Mittelgrüner Kreis · Stufe 2: Sicher &amp; flott gelöst
            </div>
            <div class="text-[11px] text-emerald-800/80 dark:text-emerald-300/80 mt-0.5 leading-snug">
              Aufgabe sitzt sicher im Gedächtnis und wird zügig gelöst.
            </div>
          </div>
        </div>

        <!-- Hellgrün: Stufe 1 -->
        <div class="flex items-start gap-3 p-2.5 rounded-2xl bg-emerald-50/40 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/40">
          <span class="inline-block w-5 h-5 rounded-full bg-emerald-300 dark:bg-emerald-400 border border-emerald-500 dark:border-emerald-200 shrink-0 shadow-2xs mt-0.5"></span>
          <div>
            <div class="font-black text-emerald-950 dark:text-emerald-100">
              Hellgrüner Kreis · Stufe 1: Richtig gerechnet
            </div>
            <div class="text-[11px] text-emerald-800/80 dark:text-emerald-300/80 mt-0.5 leading-snug">
              Fehlerfrei gelöst (auch wenn es noch etwas gedauert hat).
            </div>
          </div>
        </div>

        <!-- Gelb: 1x vertippt -->
        <div class="flex items-start gap-3 p-2.5 rounded-2xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-900/40">
          <span class="text-xl shrink-0">🟡</span>
          <div>
            <div class="font-black text-amber-900 dark:text-amber-200">
              Gelber Kreis · 1× vertippt
            </div>
            <div class="text-[11px] text-amber-800/80 dark:text-amber-300/80 mt-0.5 leading-snug">
              Einmal falsch gerechnet oder vertippt. Kommt bald zur kurzen Wiederholung.
            </div>
          </div>
        </div>

        <!-- Rosa: 2x falsch (Wackelkandidat) -->
        <div class="flex items-start gap-3 p-2.5 rounded-2xl bg-rose-50/40 dark:bg-rose-950/20 border border-rose-200/50 dark:border-rose-900/40">
          <span class="text-xl shrink-0">🌸</span>
          <div>
            <div class="font-black text-rose-900 dark:text-rose-200">
              Rosa · 2× falsch (Wackelkandidat)
            </div>
            <div class="text-[11px] text-rose-800/80 dark:text-rose-300/80 mt-0.5 leading-snug">
              Erneut falsch gerechnet. Wird bereits im <strong>Wackelkandidaten-Trainer</strong> gezielt geübt!
            </div>
          </div>
        </div>

        <!-- Dunkelrot: mind. 3x falsch (Wackelkandidat) -->
        <div class="flex items-start gap-3 p-2.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800">
          <span class="text-xl shrink-0">🚨</span>
          <div>
            <div class="font-black text-rose-900 dark:text-rose-200">
              Dunkelrot pulsierend · Mind. 3× falsch (Wackelkandidat)
            </div>
            <div class="text-[11px] text-rose-800/80 dark:text-rose-300/80 mt-0.5 leading-snug">
              Mehrfach falsch gerechnet. Wird im <strong>Wackelkandidaten-Trainer</strong> gezielt trainiert!
            </div>
          </div>
        </div>

        <!-- Grau / Weiß: Noch nicht gelernt -->
        <div class="flex items-start gap-3 p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700">
          <span class="inline-block w-5 h-5 rounded-full bg-slate-200 dark:bg-slate-700 border border-slate-300 dark:border-slate-600 shrink-0 shadow-2xs mt-0.5"></span>
          <div>
            <div class="font-black text-slate-800 dark:text-slate-200">
              Grau · Noch nicht gelernt
            </div>
            <div class="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 leading-snug">
              Bereits freigeschaltete Aufgabe, die noch nicht geübt wurde.
            </div>
          </div>
        </div>

        <!-- Schloss: Gesperrt -->
        <div class="flex items-start gap-3 p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700">
          <span class="text-xl shrink-0">🔒</span>
          <div>
            <div class="font-black text-slate-800 dark:text-slate-200">
              Schloss - Noch gesperrt
            </div>
            <div class="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 leading-snug">
              {gameMode === 'mult'
                ? 'Wird freigeschaltet, sobald die vorherigen Reihen sicher sitzen.'
                : 'Wird freigeschaltet, sobald der vorherige Bereich sicher sitzt.'}
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
{/if}
