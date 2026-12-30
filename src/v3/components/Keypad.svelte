<script lang="ts">
  import { onMount } from 'svelte';
  import { hapticTap } from '../lib/haptics';
  import type { KeypadLayout } from '../lib/types';

  interface Props {
    layout?: KeypadLayout;
    disabled?: boolean;
    canSubmit?: boolean;
    canDelete?: boolean;
    submitLabel?: string;
    submitIcon?: string;
    submitVariant?: 'submit' | 'next';
    onDigit: (digit: string) => void;
    onDelete: () => void;
    onSubmit: () => void;
  }

  let {
    layout = 'row',
    disabled = false,
    canSubmit = false,
    canDelete = false,
    submitLabel = 'Prüfen',
    submitIcon = '✓',
    submitVariant = 'submit',
    onDigit,
    onDelete,
    onSubmit,
  }: Props = $props();

  const digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];
  const pinDigits = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

  function handleDigitClick(d: string) {
    if (disabled) return;
    hapticTap();
    onDigit(d);
  }

  function handleDeleteClick() {
    if (disabled || !canDelete) return;
    hapticTap();
    onDelete();
  }

  function handleSubmitClick() {
    if (disabled || !canSubmit) return;
    hapticTap();
    onSubmit();
  }

  function handlePointerDown(event: PointerEvent, action: () => void) {
    event.preventDefault();
    action();
  }

  function handleKeyboardClick(event: MouseEvent, action: () => void) {
    // Pointer-Eingaben werden bereits direkt über onpointerdown verarbeitet
    if (event.detail !== 0) return;
    action();
  }

  function handleKeydown(event: KeyboardEvent) {
    if (disabled) return;
    if (event.key >= '0' && event.key <= '9') {
      event.preventDefault();
      handleDigitClick(event.key);
    } else if (event.key === 'Backspace' || event.key === 'Delete') {
      event.preventDefault();
      handleDeleteClick();
    } else if (event.key === 'Enter') {
      event.preventDefault();
      handleSubmitClick();
    }
  }

  onMount(() => {
    window.addEventListener('keydown', handleKeydown);
    return () => {
      window.removeEventListener('keydown', handleKeydown);
    };
  });
</script>

{#if layout === 'pin'}
  <div class="pin-keypad w-full select-none" role="group" aria-label="Ziffernblock (PIN-Format)">
    <div class="grid grid-cols-3 gap-1.5 sm:gap-2 landscape:md:gap-2.5">
      {#each pinDigits as d (d)}
        <button
          type="button"
          class="key-btn digit-btn"
          {disabled}
          onpointerdown={(e) => handlePointerDown(e, () => handleDigitClick(d))}
          onclick={(e) => handleKeyboardClick(e, () => handleDigitClick(d))}
          aria-label="Ziffer {d}"
        >
          {d}
        </button>
      {/each}

      <!-- Löschen -->
      <button
        type="button"
        class="key-btn action-btn bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 disabled:opacity-40"
        disabled={disabled || !canDelete}
        onpointerdown={(e) => handlePointerDown(e, handleDeleteClick)}
        onclick={(e) => handleKeyboardClick(e, handleDeleteClick)}
        aria-label="Löschen"
        title="Letzte Ziffer löschen"
      >
        <span class="text-lg sm:text-xl">⌫</span>
      </button>

      <!-- Null -->
      <button
        type="button"
        class="key-btn digit-btn"
        {disabled}
        onpointerdown={(e) => handlePointerDown(e, () => handleDigitClick('0'))}
        onclick={(e) => handleKeyboardClick(e, () => handleDigitClick('0'))}
        aria-label="Ziffer 0"
      >
        0
      </button>

      <!-- Prüfen / Weiter -->
      <button
        type="button"
        class="key-btn action-btn {
          canSubmit
            ? submitVariant === 'next'
              ? 'bg-[#0a6cff] hover:bg-[#2b7fff] text-white border-blue-700 dark:bg-[#4c9aff] dark:hover:bg-[#6aaeff] dark:text-[#00112b] dark:border-blue-500'
              : 'submit-ready bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-700 ring-2 ring-emerald-400 dark:ring-emerald-500 ring-offset-1 dark:ring-offset-slate-900'
            : 'bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-500 border-slate-300 dark:border-slate-700 opacity-60'
        }"
        disabled={disabled || !canSubmit}
        onpointerdown={(e) => handlePointerDown(e, handleSubmitClick)}
        onclick={(e) => handleKeyboardClick(e, handleSubmitClick)}
        aria-label={submitLabel}
        title={submitLabel}
      >
        <span class="text-lg sm:text-xl font-black">{submitIcon}</span>
      </button>
    </div>
  </div>
{:else}
<div class="app-container-wide select-none space-y-2.5" role="group" aria-label="Ziffernreihe">
  <!-- Ziffern 1 bis 9 und 0 in einer Reihe -->
  <div class="grid grid-cols-10 gap-1 sm:gap-2">
    {#each digits as d (d)}
      <button
        type="button"
        class="key-btn digit-btn"
        {disabled}
        onpointerdown={(e) => handlePointerDown(e, () => handleDigitClick(d))}
        onclick={(e) => handleKeyboardClick(e, () => handleDigitClick(d))}
        aria-label="Ziffer {d}"
      >
        {d}
      </button>
    {/each}
  </div>

  <!-- Aktions-Tasten: Löschen & Prüfen -->
  <div class="grid grid-cols-2 gap-2 sm:gap-2.5">
    <!-- Löschen-Taste -->
    <button
      type="button"
      class="key-btn action-btn bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 disabled:opacity-40"
      disabled={disabled || !canDelete}
      onpointerdown={(e) => handlePointerDown(e, handleDeleteClick)}
      onclick={(e) => handleKeyboardClick(e, handleDeleteClick)}
      aria-label="Löschen"
      title="Letzte Ziffer löschen"
    >
      <span class="text-lg sm:text-xl">⌫</span>
      <span class="text-xs sm:text-sm font-bold">Löschen</span>
    </button>

    <!-- Prüfen- / Weiter-Taste -->
    <button
      type="button"
      class="key-btn action-btn {
        canSubmit
          ? submitVariant === 'next'
            ? 'bg-[#0a6cff] hover:bg-[#2b7fff] text-white border-blue-700 dark:bg-[#4c9aff] dark:hover:bg-[#6aaeff] dark:text-[#00112b] dark:border-blue-500'
            : 'submit-ready bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-700 ring-2 ring-emerald-400 dark:ring-emerald-500 ring-offset-1 dark:ring-offset-slate-900'
          : 'bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-500 border-slate-300 dark:border-slate-700 opacity-60'
      }"
      disabled={disabled || !canSubmit}
      onpointerdown={(e) => handlePointerDown(e, handleSubmitClick)}
      onclick={(e) => handleKeyboardClick(e, handleSubmitClick)}
      aria-label={submitLabel}
      title={submitLabel}
    >
      <span class="text-lg sm:text-xl font-black">{submitIcon}</span>
      <span class="text-xs sm:text-sm font-bold">{submitLabel}</span>
    </button>
  </div>
</div>
{/if}

<style>
  .key-btn {
    min-height: 48px;
    border-radius: 14px;
    font-weight: 800;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    touch-action: manipulation;
    transition: transform 0.05s ease;
    border: 1.5px solid #e2e8f0;
    background: #ffffff;
    color: #0f172a;
    box-shadow: 0 3px 0 #cbd5e1;
  }

  .digit-btn {
    min-width: 0;
    padding: 0;
    font-size: 1.25rem;
  }

  @media (min-width: 640px) {
    .key-btn {
      min-height: 54px;
      border-radius: 16px;
    }

    .digit-btn {
      font-size: 1.45rem;
    }
  }

  @media (orientation: landscape) and (min-width: 600px) {
    .key-btn {
      min-height: 58px;
    }

    .digit-btn {
      font-size: 1.55rem;
    }
  }

  @media (orientation: landscape) and (min-width: 768px) {
    .key-btn {
      min-height: 64px;
    }

    .digit-btn {
      font-size: 1.7rem;
    }
  }

  @media (orientation: landscape) and (min-width: 768px) and (min-height: 550px) {
    .pin-keypad .key-btn {
      min-height: 82px;
      border-radius: 18px;
    }

    .pin-keypad .digit-btn {
      font-size: 2rem;
    }
  }

  .action-btn {
    flex-direction: row;
    gap: 0.4rem;
  }

  :global(.dark) .key-btn {
    background: #1e293b;
    color: #f8fafc;
    border-color: #334155;
    box-shadow: 0 3px 0 #0f172a;
  }

  .key-btn:active:not(:disabled) {
    transform: translateY(2px);
    box-shadow: 0 1px 0 #cbd5e1;
  }

  :global(.dark) .key-btn:active:not(:disabled) {
    box-shadow: 0 1px 0 #0f172a;
  }

  .key-btn:disabled {
    cursor: not-allowed;
  }

  .submit-ready {
    box-shadow: 0 3px 0 #047857;
  }
</style>
