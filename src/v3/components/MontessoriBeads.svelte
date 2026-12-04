<script lang="ts">
  import { getKernaufgabenDecomposition, getMontessoriColor } from '../lib/montessori';
  import type { FactFamily } from '../lib/types';

  interface Props {
    fact: FactFamily;
    compact?: boolean;
  }

  let { fact, compact = false }: Props = $props();

  let colorA = $derived(getMontessoriColor(fact.a));
  let colorB = $derived(getMontessoriColor(fact.b));
  let cols = $derived(Array.from({ length: fact.b }, (_, i) => i));
  let beadsA = $derived(Array.from({ length: fact.a }, (_, i) => i));
  let beadsB = $derived(Array.from({ length: fact.b }, (_, i) => i));

  let decomp = $derived(
    fact.mode === 'mult' ? getKernaufgabenDecomposition(fact.a, fact.b) : null
  );

  let rowsFirst = $derived(
    decomp
      ? Array.from(
          { length: decomp.op === '+' ? decomp.firstFactor : fact.a },
          (_, i) => i
        )
      : Array.from({ length: fact.a }, (_, i) => i)
  );
  let rowsSecond = $derived(
    decomp ? Array.from({ length: decomp.secondFactor }, (_, i) => i) : []
  );

  let beadSizeClass = $derived(
    compact
      ? 'w-2.5 h-2.5 sm:w-3 sm:h-3'
      : fact.b >= 8 || (decomp ? decomp.firstFactor : fact.a) >= 8
        ? 'w-3 h-3 sm:w-3.5 sm:h-3.5'
        : 'w-3.5 h-3.5 sm:w-4 sm:h-4'
  );
</script>

{#snippet beadRow(struck = false)}
  <div class="relative flex items-center gap-1">
    <!-- Perlenstangen-Draht -->
    <span
      class="absolute left-0.5 right-0.5 top-1/2 -translate-y-1/2 h-[1.5px] bg-slate-300 dark:bg-slate-600 rounded-full"
      aria-hidden="true"
    ></span>
    {#each cols as c (c)}
      <span
        class="relative z-10 {beadSizeClass} rounded-full border shadow-2xs shrink-0 {struck ? 'opacity-45' : ''}"
        style="background: radial-gradient(circle at 32% 30%, rgba(255,255,255,0.65) 0%, {colorB.bg} 55%); border-color: {colorB.border};"
      ></span>
    {/each}
    {#if struck}
      <!-- Durchgestrichene Perlenreihe bei Subtraktion von Kernaufgaben -->
      <span
        class="absolute -left-0.5 -right-0.5 top-1/2 -translate-y-1/2 h-[2px] -rotate-2 bg-slate-800 dark:bg-slate-100 rounded-full z-20 pointer-events-none"
        aria-hidden="true"
      ></span>
    {/if}
  </div>
{/snippet}

{#if fact.mode === 'mult'}
  {#if decomp}
    <!-- 1×1 mit Kernaufgaben-Zerlegung (Addition oder Subtraktion) -->
    <div
      class="inline-flex flex-col items-center gap-2 p-2.5 sm:p-3 rounded-2xl bg-white/85 dark:bg-slate-900/75 border border-black/[0.06] dark:border-white/[0.08] select-none max-w-full"
      aria-label="{fact.a} mal {fact.b} zerlegt in Kernaufgaben: {decomp.firstFactor} mal {fact.b} {decomp.op === '+' ? 'plus' : 'minus'} {decomp.secondFactor} mal {fact.b}"
    >
      <div class="text-[10px] sm:text-[11px] font-black text-amber-700 dark:text-amber-300 flex items-center gap-1">
        <span>👑</span>
        <span>
          Kernaufgaben-Tipp ({decomp.op === '+' ? 'Addieren' : 'Subtrahieren'})
        </span>
      </div>

      <div class="flex flex-wrap items-center justify-center gap-3 sm:gap-4">
        <!-- Linke Seite: Montessori-Perlen mit goldenen Kernaufgaben-Rahmen -->
        {#if decomp.op === '+'}
          <div class="flex flex-col items-center gap-1.5 pt-1 pl-1">
            <!-- Erste Kernaufgabe (z. B. 5 · b oder 2 · b) -->
            <div class="relative rounded-xl border-2 border-amber-400 dark:border-amber-500/80 bg-amber-50/40 dark:bg-amber-950/20 px-2 py-1.5 flex flex-col items-start gap-1">
              <span class="absolute -top-2 -left-2 text-[11px] leading-none drop-shadow-xs pointer-events-none" aria-hidden="true">👑</span>
              {#each rowsFirst as r (r)}
                {@render beadRow(false)}
              {/each}
            </div>

            <!-- Zweite Kernaufgabe (z. B. 1 · b oder 2 · b) -->
            <div class="relative rounded-xl border-2 border-amber-400 dark:border-amber-500/80 bg-amber-50/40 dark:bg-amber-950/20 px-2 py-1.5 flex flex-col items-start gap-1">
              <span class="absolute -top-2 -left-2 text-[11px] leading-none drop-shadow-xs pointer-events-none" aria-hidden="true">👑</span>
              {#each rowsSecond as r (r)}
                {@render beadRow(false)}
              {/each}
            </div>
          </div>
        {:else}
          <!-- Subtraktion: Gesamt-Kernaufgabe (z. B. 10 · b oder 5 · b), untere Reihen durchgestrichen -->
          <div class="pt-1 pl-1">
            <div class="relative rounded-xl border-2 border-amber-400 dark:border-amber-500/80 bg-amber-50/25 dark:bg-amber-950/15 px-2 py-1.5 flex flex-col items-start gap-1">
              <span class="absolute -top-2 -left-2 text-[11px] leading-none drop-shadow-xs pointer-events-none" aria-hidden="true">👑</span>
              {#each rowsFirst as r (r)}
                {@render beadRow(false)}
              {/each}

              <div class="relative rounded-lg border-2 border-amber-400 dark:border-amber-500/80 bg-rose-50/60 dark:bg-rose-950/30 px-1.5 py-1 mt-0.5 -mx-0.5 flex flex-col items-start gap-1">
                <span class="absolute -top-2 -left-2 text-[11px] leading-none drop-shadow-xs pointer-events-none" aria-hidden="true">👑</span>
                {#each rowsSecond as r (r)}
                  {@render beadRow(true)}
                {/each}
              </div>
            </div>
          </div>
        {/if}

        <!-- Rechte Seite: Rechenschritte mit Kernaufgaben -->
        <div class="rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/90 dark:bg-slate-800/70 px-3 py-2 text-xs sm:text-sm font-bold tabular-nums text-slate-800 dark:text-slate-100 min-w-[130px]">
          <div class="flex items-center justify-between gap-2 pb-1 mb-1 border-b-2 border-slate-400 dark:border-slate-500">
            <span class="inline-flex items-center gap-1 font-black">
              <span>{fact.a} · {fact.b}</span>
              <span
                class="inline-block w-2.5 h-2.5 rounded-full border shrink-0"
                style="background-color: {colorB.bg}; border-color: {colorB.border};"
                title="{fact.b} ({colorB.name})"
              ></span>
            </span>
            <span class="font-black text-slate-900 dark:text-white">= {fact.c}</span>
          </div>

          <div class="space-y-0.5 text-[11px] sm:text-xs">
            <div class="flex items-center justify-between gap-2">
              <span class="inline-flex items-center gap-1">
                <span class="text-[10px]" aria-hidden="true">👑</span>
                <span>{decomp.firstFactor} · {fact.b}</span>
              </span>
              <span class="font-extrabold">= {decomp.firstProduct}</span>
            </div>
            <div class="flex items-center justify-between gap-2">
              <span class="inline-flex items-center gap-1">
                <span class="text-[10px]" aria-hidden="true">👑</span>
                <span>{decomp.secondFactor} · {fact.b}</span>
              </span>
              <span class="font-extrabold">= {decomp.secondProduct}</span>
            </div>
          </div>

          <div class="mt-1 pt-1 border-t border-slate-300 dark:border-slate-600 flex items-center justify-between gap-2 text-[11px] sm:text-xs font-black text-emerald-700 dark:text-emerald-400">
            <span>{decomp.firstProduct} {decomp.op === '+' ? '+' : '−'} {decomp.secondProduct}</span>
            <span>= {decomp.totalProduct}</span>
          </div>
        </div>
      </div>

      <div class="text-[10px] font-bold text-slate-500 dark:text-slate-400">
        {fact.a} {fact.a === 1 ? 'Zeile' : 'Zeilen'} · {fact.b} {fact.b === 1 ? 'Spalte' : 'Spalten'} ({colorB.name})
      </div>
    </div>
  {:else}
    <!-- 1×1 Kernaufgabe (1, 2, 5, 10): direkt im goldenen Kernaufgaben-Rahmen -->
    <div
      class="inline-flex flex-col items-center gap-1.5 p-2.5 rounded-2xl bg-white/80 dark:bg-slate-900/70 border border-black/[0.06] dark:border-white/[0.08] select-none"
      aria-label="Kernaufgabe: {fact.a} Zeilen mit je {fact.b} Perlen ({colorB.name})"
    >
      <div class="text-[10px] font-black text-amber-700 dark:text-amber-300 flex items-center gap-1">
        <span>👑</span>
        <span>Kernaufgabe</span>
      </div>
      <div class="relative rounded-xl border-2 border-amber-400 dark:border-amber-500/80 bg-amber-50/35 dark:bg-amber-950/15 px-2 py-1.5 flex flex-col items-start gap-1">
        {#each rowsFirst as r (r)}
          {@render beadRow(false)}
        {/each}
      </div>
      <div class="text-[10px] font-bold text-slate-500 dark:text-slate-400 mt-0.5">
        {fact.a} {fact.a === 1 ? 'Zeile' : 'Zeilen'} · {fact.b} {fact.b === 1 ? 'Spalte' : 'Spalten'} ({colorB.name})
      </div>
    </div>
  {/if}
{:else}
  <!-- Zahlen-Held: Perlenstange a (Montessori-Farbe a) + Perlenstange b (Montessori-Farbe b) -->
  <div
    class="inline-flex flex-col items-center gap-1.5 p-2.5 rounded-2xl bg-white/80 dark:bg-slate-900/70 border border-black/[0.06] dark:border-white/[0.08] select-none max-w-full"
    aria-label="{fact.a} Perlen ({colorA.name}) plus {fact.b} Perlen ({colorB.name})"
  >
    <div class="flex flex-wrap items-center justify-center gap-2">
      <!-- Stange a -->
      <div class="relative flex items-center gap-1" title="{fact.a} ({colorA.name})">
        <span
          class="absolute left-0.5 right-0.5 top-1/2 -translate-y-1/2 h-[1.5px] bg-slate-300 dark:bg-slate-600 rounded-full"
          aria-hidden="true"
        ></span>
        {#each beadsA as idx (idx)}
          <span
            class="relative z-10 {beadSizeClass} rounded-full border shadow-2xs shrink-0"
            style="background: radial-gradient(circle at 32% 30%, rgba(255,255,255,0.65) 0%, {colorA.bg} 55%); border-color: {colorA.border};"
          ></span>
        {/each}
      </div>

      <span class="text-xs font-black text-slate-400 dark:text-slate-500">+</span>

      <!-- Stange b -->
      <div class="relative flex items-center gap-1" title="{fact.b} ({colorB.name})">
        <span
          class="absolute left-0.5 right-0.5 top-1/2 -translate-y-1/2 h-[1.5px] bg-slate-300 dark:bg-slate-600 rounded-full"
          aria-hidden="true"
        ></span>
        {#each beadsB as idx (idx)}
          <span
            class="relative z-10 {beadSizeClass} rounded-full border shadow-2xs shrink-0"
            style="background: radial-gradient(circle at 32% 30%, rgba(255,255,255,0.65) 0%, {colorB.bg} 55%); border-color: {colorB.border};"
          ></span>
        {/each}
      </div>
    </div>
    <div class="text-[10px] font-bold text-slate-500 dark:text-slate-400">
      {fact.a} ({colorA.name}) + {fact.b} ({colorB.name}) = {fact.c}
    </div>
  </div>
{/if}
