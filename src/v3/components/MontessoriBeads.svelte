<script lang="ts">
  import { getMontessoriColor } from '../lib/montessori';
  import type { FactFamily } from '../lib/types';

  interface Props {
    fact: FactFamily;
    compact?: boolean;
  }

  let { fact, compact = false }: Props = $props();

  let colorA = $derived(getMontessoriColor(fact.a));
  let colorB = $derived(getMontessoriColor(fact.b));
  let rows = $derived(Array.from({ length: fact.a }, (_, i) => i));
  let cols = $derived(Array.from({ length: fact.b }, (_, i) => i));
  let beadsA = $derived(Array.from({ length: fact.a }, (_, i) => i));
  let beadsB = $derived(Array.from({ length: fact.b }, (_, i) => i));

  let beadSizeClass = $derived(
    compact
      ? 'w-2.5 h-2.5 sm:w-3 sm:h-3'
      : fact.b >= 8 || fact.a >= 8
        ? 'w-3 h-3 sm:w-3.5 sm:h-3.5'
        : 'w-3.5 h-3.5 sm:w-4 sm:h-4'
  );
</script>

{#if fact.mode === 'mult'}
  <!-- 1×1: fact.a Zeilen × fact.b Spalten in Montessori-Perlenfarbe von fact.b -->
  <div
    class="inline-flex flex-col items-center gap-1 p-2.5 rounded-2xl bg-white/80 dark:bg-slate-900/70 border border-black/[0.06] dark:border-white/[0.08] select-none"
    aria-label="{fact.a} Zeilen mit je {fact.b} Perlen ({colorB.name})"
  >
    <div class="flex flex-col items-start gap-1">
      {#each rows as r (r)}
        <div class="relative flex items-center gap-1">
          <!-- Perlenstangen-Draht -->
          <span
            class="absolute left-0.5 right-0.5 top-1/2 -translate-y-1/2 h-[1.5px] bg-slate-300 dark:bg-slate-600 rounded-full"
            aria-hidden="true"
          ></span>
          {#each cols as c (c)}
            <span
              class="relative z-10 {beadSizeClass} rounded-full border shadow-2xs shrink-0"
              style="background: radial-gradient(circle at 32% 30%, rgba(255,255,255,0.65) 0%, {colorB.bg} 55%); border-color: {colorB.border};"
            ></span>
          {/each}
        </div>
      {/each}
    </div>
    <div class="text-[10px] font-bold text-slate-500 dark:text-slate-400 mt-0.5">
      {fact.a} {fact.a === 1 ? 'Zeile' : 'Zeilen'} · {fact.b} {fact.b === 1 ? 'Spalte' : 'Spalten'} ({colorB.name})
    </div>
  </div>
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
