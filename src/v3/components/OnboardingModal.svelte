<script lang="ts">
  import { AVAILABLE_AVATARS, type NewProfileOptionsV3 } from '../lib/storage';
  import type { GameMode, KeypadLayout, PracticeOperation } from '../lib/types';
  import { playKeyTap, playSuccessSound } from '../lib/audio';
  import { scrollLock } from '../lib/scrollLock';
  import ProfileSetupOptions from './ProfileSetupOptions.svelte';

  interface Props {
    initialName?: string;
    initialAvatar?: string;
    initialMode?: GameMode;
    soundEnabled?: boolean;
    onComplete: (
      name: string,
      avatar: string,
      mode: GameMode,
      options: NewProfileOptionsV3
    ) => void;
  }

  let {
    initialName = '',
    initialAvatar = '🦊',
    initialMode = 'plusminus',
    soundEnabled = true,
    onComplete,
  }: Props = $props();

  let name = $state('');
  let selectedAvatar = $state('🦊');
  let selectedMode = $state<GameMode | null>(null);
  let timeFeedbackEnabled = $state(true);
  let practiceOperation = $state<PracticeOperation>(['base']);
  let freeWorldChoice = $state(false);
  let keypadLayout = $state<KeypadLayout>('row');
  let keypadLayoutTouched = $state(false);
  let initialized = $state(false);
  let submittedAttempt = $state(false);

  let hasValidName = $derived(name.trim().length > 0);
  let canSubmit = $derived(selectedMode !== null && hasValidName);
  let showModeError = $derived(submittedAttempt && selectedMode === null);
  let showNameError = $derived(submittedAttempt && !hasValidName);

  $effect(() => {
    if (!initialized) {
      name = initialName ?? '';
      selectedAvatar = initialAvatar ?? '🦊';
      initialized = true;
    }
  });

  function handleSelectMode(mode: GameMode) {
    selectedMode = mode;
    if (!keypadLayoutTouched) {
      keypadLayout = mode === 'mult' ? 'pin' : 'row';
    }
    playKeyTap(soundEnabled);
  }

  function handleSelectAvatar(av: string) {
    selectedAvatar = av;
    playKeyTap(soundEnabled);
  }

  function handleSubmit() {
    if (!selectedMode || !name.trim()) {
      submittedAttempt = true;
      return;
    }
    playSuccessSound(soundEnabled, false);
    onComplete(name.trim(), selectedAvatar, selectedMode, {
      timeFeedbackEnabled,
      practiceOperation,
      freeWorldChoice,
      keypadLayout,
    });
  }
</script>

<div
  use:scrollLock
  class="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-3.5 sm:p-4 select-none animate-fade-in overscroll-contain"
  role="dialog"
  aria-modal="true"
  aria-label="Willkommen bei ZahlenBlitz"
>
  <div class="bg-white dark:bg-[#1c1c1e] w-full max-w-md rounded-3xl p-5 sm:p-6 border-2 border-indigo-500/30 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto">
    <!-- Header -->
    <div class="text-center space-y-1">
      <div class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-100 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300 text-xs font-black">
        <span>👋</span>
        <span>Willkommen bei ZahlenBlitz!</span>
      </div>
      <h2 class="text-xl sm:text-2xl font-black text-slate-900 dark:text-white m-0 pt-1">
        Dein Rechen-Abenteuer
      </h2>
      <p class="text-xs text-slate-500 dark:text-slate-400 m-0">
        Wähle deine Klassenstufe und deinen Lieblings-Avatar:
      </p>
    </div>

    <!-- 1. MODUS-AUSWAHL (keine Vorauswahl) -->
    <div class="space-y-2">
      <span class="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 block px-0.5">
        1. Wähle dein Level
      </span>

      <div class="grid grid-cols-1 gap-2.5 rounded-2xl transition {showModeError ? 'p-1.5 border-2 border-rose-500 ring-2 ring-rose-500/25 bg-rose-50/40 dark:bg-rose-950/20' : ''}">
        <!-- Option A: Zahlen-Held (1. Klasse) -->
        <button
          type="button"
          onclick={() => handleSelectMode('plusminus')}
          class="card-press w-full text-left p-3.5 rounded-2xl border-2 transition cursor-pointer flex items-center gap-3.5 {
            selectedMode === 'plusminus'
              ? 'border-indigo-600 bg-indigo-50/80 dark:bg-indigo-950/60 shadow-sm ring-2 ring-indigo-400/40'
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 hover:border-slate-300'
          }"
        >
          <div class="w-12 h-12 rounded-2xl bg-emerald-100 dark:bg-emerald-950/80 text-emerald-600 dark:text-emerald-400 flex items-center justify-center text-2xl font-black shrink-0">
            ➕
          </div>
          <div class="flex-1 min-w-0">
            <div class="flex items-center justify-between gap-1">
              <span class="font-black text-sm text-slate-900 dark:text-white">
                Zahlen-Held
              </span>
              <span class="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200">
                1. Klasse ⭐
              </span>
            </div>
            <div class="text-[11px] text-slate-600 dark:text-slate-300 font-medium mt-0.5 leading-snug">
              Plus &amp; Minus bis 20 · Verliebte Zahlen &amp; Zehnerstopp (für die 1. Klasse)
            </div>
          </div>
        </button>

        <!-- Option B: 1x1 Meister (2. & 3. Klasse) -->
        <button
          type="button"
          onclick={() => handleSelectMode('mult')}
          class="card-press w-full text-left p-3.5 rounded-2xl border-2 transition cursor-pointer flex items-center gap-3.5 {
            selectedMode === 'mult'
              ? 'border-indigo-600 bg-indigo-50/80 dark:bg-indigo-950/60 shadow-sm ring-2 ring-indigo-400/40'
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 hover:border-slate-300'
          }"
        >
          <div class="w-12 h-12 rounded-2xl bg-indigo-100 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-400 flex items-center justify-center text-2xl font-black shrink-0">
            ✖️
          </div>
          <div class="flex-1 min-w-0">
            <div class="flex items-center justify-between gap-1">
              <span class="font-black text-sm text-slate-900 dark:text-white">
                1x1 Meister
              </span>
              <span class="text-[10px] font-black px-2 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-900/60 text-indigo-800 dark:text-indigo-200">
                2. &amp; 3. Klasse
              </span>
            </div>
            <div class="text-[11px] text-slate-600 dark:text-slate-300 font-medium mt-0.5 leading-snug">
              Malnehmen &amp; Geteilt bis 100 · Kernaufgaben &amp; Königsreihen (ab 2. Klasse)
            </div>
          </div>
        </button>
      </div>
      {#if showModeError}
        <p class="text-xs font-bold text-rose-600 dark:text-rose-400 m-0 px-0.5">
          Bitte wähle zuerst aus, ob du mit Zahlen-Held (1. Klasse) oder 1x1 Meister (2. &amp; 3. Klasse) starten möchtest.
        </p>
      {/if}
    </div>

    <!-- 2. NAME DES KINDES -->
    <div class="space-y-1.5">
      <span class="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 block px-0.5">
        2. Dein Spieler-Name
      </span>
      <input
        type="text"
        bind:value={name}
        placeholder="Z.B. Leo, Sophie, Maya oder Felix"
        maxlength={20}
        class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 text-sm font-bold text-slate-900 dark:text-white focus:outline-hidden {showNameError ? 'border-2 border-rose-500 ring-2 ring-rose-500/25' : 'border border-slate-300 dark:border-slate-700 focus:ring-2 focus:ring-indigo-500'}"
      />
      {#if showNameError}
        <p class="text-xs font-bold text-rose-600 dark:text-rose-400 m-0 px-0.5">
          Bitte gib noch deinen Namen ein.
        </p>
      {/if}
    </div>

    <!-- 3. AVATAR-AUSWAHL -->
    <div class="space-y-1.5">
      <span class="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 block px-0.5">
        3. Wähle deinen Avatar
      </span>
      <div class="grid grid-cols-6 gap-2 p-2 bg-slate-50 dark:bg-slate-900/70 rounded-2xl border border-slate-200 dark:border-slate-800">
        {#each AVAILABLE_AVATARS as av}
          <button
            type="button"
            onclick={() => handleSelectAvatar(av)}
            class="aspect-square text-2xl rounded-xl border-2 flex items-center justify-center transition cursor-pointer {
              selectedAvatar === av
                ? 'border-indigo-600 bg-indigo-100 dark:bg-indigo-950 scale-105 shadow-xs'
                : 'border-transparent hover:bg-slate-200 dark:hover:bg-slate-800'
            }"
            aria-label="Avatar {av}"
          >
            {av}
          </button>
        {/each}
      </div>
    </div>

    <!-- 4. EINSTELLUNGEN -->
    <div class="space-y-1.5">
      <span class="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 block px-0.5">
        4. Start-Einstellungen
      </span>
      <ProfileSetupOptions
        gameMode={selectedMode ?? initialMode}
        {timeFeedbackEnabled}
        {practiceOperation}
        {freeWorldChoice}
        {keypadLayout}
        {soundEnabled}
        onChangeTimeFeedback={(v) => (timeFeedbackEnabled = v)}
        onChangeOperation={(op) => (practiceOperation = op)}
        onChangeFreeWorldChoice={(v) => (freeWorldChoice = v)}
        onChangeKeypadLayout={(layout) => {
          keypadLayout = layout;
          keypadLayoutTouched = true;
        }}
      />
    </div>

    <!-- START-BUTTON -->
    <div class="pt-2">
      <button
        type="button"
        onclick={handleSubmit}
        aria-disabled={!canSubmit}
        class="w-full py-3 px-4 rounded-xl font-black text-sm flex items-center justify-center gap-2 shadow-md transition btn-calm-primary cursor-pointer border-none {canSubmit ? 'bg-indigo-600 hover:bg-indigo-500 text-white' : 'bg-slate-300 dark:bg-slate-700 text-slate-600 dark:text-slate-300'}"
      >
        <span>Los geht's!</span>
        <span>🚀</span>
      </button>
      <p class="text-[10px] text-center text-slate-400 mt-2">
        Kann später jederzeit im Eltern-Bereich ⚙️🔒 geändert werden.
      </p>
    </div>
  </div>
</div>
