<script lang="ts">
  import { parseProfilesFromJson } from '../lib/migration';
  import {
    AVAILABLE_AVATARS,
    createNewProfileV3,
    downloadProfileBackupV3,
    saveV3ProfilesAndActiveId,
    type NewProfileOptionsV3,
  } from '../lib/storage';
  import { themeManager } from '../../lib/theme.svelte';
  import { scrollLock } from '../lib/scrollLock';
  import type { GameMode, KeypadLayout, PracticeOperation, UserProfileV3 } from '../lib/types';
  import ProfileSetupOptions from './ProfileSetupOptions.svelte';

  interface Props {
    gameMode?: GameMode;
    profiles: UserProfileV3[];
    activeProfileId: string;
    onSwitchProfileGameMode: (profileId: string, mode: GameMode) => void;
    onSelectProfile: (id: string) => void;
    onCreateProfile: (
      name: string,
      avatar: string,
      mode?: GameMode,
      options?: NewProfileOptionsV3
    ) => void;
    onUpdateProfile: (id: string, name: string, avatar: string) => void;
    onDeleteProfile: (id: string) => void;
    onRestoreProfile: (prof: UserProfileV3) => void;
    onImportSuccess: (imported: UserProfileV3[]) => void;
    onToggleFreeWorldChoice?: (profileId: string, freeChoice: boolean) => void;
    onToggleGuidedGapAndInverse?: (profileId: string, enabled: boolean) => void;
    onToggleTrackProgress?: (profileId: string, trackProgress: boolean) => void;
    onToggleTimeFeedback?: (profileId: string, enabled: boolean) => void;
    onChangeKeypadLayout?: (profileId: string, layout: KeypadLayout) => void;
    onClose: () => void;
  }

  let {
    profiles,
    activeProfileId,
    onSwitchProfileGameMode,
    onSelectProfile,
    onCreateProfile,
    onUpdateProfile,
    onDeleteProfile,
    onRestoreProfile,
    onImportSuccess,
    onToggleFreeWorldChoice,
    onToggleGuidedGapAndInverse,
    onToggleTrackProgress,
    onToggleTimeFeedback,
    onChangeKeypadLayout,
    onClose,
  }: Props = $props();

  let profToDelete = $state<UserProfileV3 | null>(null);
  let deletedStack = $state<UserProfileV3[]>([]);
  let optionsProfileId = $state<string | null>(null);
  let optionsProfile = $derived(
    optionsProfileId ? profiles.find((p) => p.id === optionsProfileId) ?? null : null
  );

  let showCreateModal = $state(false);
  let newName = $state('');
  let selectedAvatar = $state(AVAILABLE_AVATARS[0]);
  let newPlayerMode = $state<GameMode>('plusminus');
  let newTimeFeedback = $state(true);
  let newPracticeOp = $state<PracticeOperation>(['base']);
  let newFreeWorldChoice = $state(false);
  let newKeypadLayout = $state<KeypadLayout>('row');
  let newKeypadLayoutTouched = $state(false);

  let editingProfileId = $state<string | null>(null);
  let editNameInput = $state('');
  let editAvatarInput = $state(AVAILABLE_AVATARS[0]);

  let importMessage = $state<string | null>(null);
  let importSuccess = $state(false);

  interface PendingConflict {
    incoming: UserProfileV3;
    existing: UserProfileV3;
    remainingQueue: UserProfileV3[];
    processedMerged: UserProfileV3[];
  }

  let pendingConflict = $state<PendingConflict | null>(null);
  let fileInputEl: HTMLInputElement | null = $state(null);

  function openCreateModal() {
    newName = '';
    selectedAvatar = AVAILABLE_AVATARS[0];
    newPlayerMode = 'plusminus';
    newTimeFeedback = true;
    newPracticeOp = ['base'];
    newFreeWorldChoice = false;
    newKeypadLayout = 'row';
    newKeypadLayoutTouched = false;
    showCreateModal = true;
  }

  function handleCreate() {
    if (!newName.trim()) return;
    onCreateProfile(newName.trim(), selectedAvatar, newPlayerMode, {
      timeFeedbackEnabled: newTimeFeedback,
      practiceOperation: newPracticeOp,
      freeWorldChoice: newFreeWorldChoice,
      keypadLayout: newKeypadLayout,
    });
    newName = '';
    showCreateModal = false;
  }

  function startEdit(prof: UserProfileV3) {
    editingProfileId = prof.id;
    editNameInput = prof.name;
    editAvatarInput = prof.defaultAvatar || prof.avatar;
  }

  function saveEdit() {
    if (editingProfileId && editNameInput.trim()) {
      onUpdateProfile(editingProfileId, editNameInput.trim(), editAvatarInput);
      editingProfileId = null;
    }
  }

  async function handleFileSelect(e: Event) {
    const target = e.target as HTMLInputElement;
    const file = target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const res = parseProfilesFromJson(text);
      if (!res.success || res.profiles.length === 0) {
        importMessage = res.message;
        importSuccess = false;
        return;
      }

      importMessage = null;
      processImportQueue(res.profiles, [...profiles]);
    } catch (err) {
      importMessage = `Fehler beim Lesen der Datei: ${err instanceof Error ? err.message : String(err)}`;
      importSuccess = false;
    } finally {
      target.value = '';
    }
  }

  function processImportQueue(
    queue: UserProfileV3[],
    currentMerged: UserProfileV3[]
  ) {
    if (queue.length === 0) {
      finishImport(currentMerged);
      return;
    }

    const [current, ...remaining] = queue;
    // Prüfung auf Namens- oder ID-Überschneidung
    const match = currentMerged.find(
      (p) =>
        p.id === current.id ||
        p.name.trim().toLowerCase() === current.name.trim().toLowerCase()
    );

    if (match) {
      // Konflikt: Benutzer explizit um Entscheidung bitten
      pendingConflict = {
        incoming: current,
        existing: match,
        remainingQueue: remaining,
        processedMerged: currentMerged,
      };
    } else {
      // Kein Konflikt: Sicher hinzufügen, andere Spieler bleiben unangetastet
      processImportQueue(remaining, [...currentMerged, current]);
    }
  }

  function handleConflictChoice(action: 'overwrite' | 'keep_both' | 'cancel') {
    if (!pendingConflict) return;
    const { incoming, existing, remainingQueue, processedMerged } =
      pendingConflict;
    pendingConflict = null;

    if (action === 'cancel') {
      importMessage = 'Import abgebrochen. Es wurden keine Änderungen vorgenommen.';
      importSuccess = false;
      return;
    }

    let nextMerged = [...processedMerged];
    if (action === 'overwrite') {
      // Bestehenden Spieler mit den Daten der Datei aktualisieren (andere Spieler bleiben unverändert)
      nextMerged = nextMerged.map((p) =>
        p.id === existing.id ? { ...incoming, id: existing.id } : p
      );
    } else if (action === 'keep_both') {
      // Als neues Profil mit Zusatznamen anlegen
      const copyProfile: UserProfileV3 = {
        ...incoming,
        id: `user_v3_copy_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        name: `${incoming.name} (Import)`,
      };
      nextMerged.push(copyProfile);
    }

    processImportQueue(remainingQueue, nextMerged);
  }

  function finishImport(finalMerged: UserProfileV3[]) {
    const activeId = finalMerged[finalMerged.length - 1].id;
    saveV3ProfilesAndActiveId(finalMerged, activeId);
    onImportSuccess(finalMerged);
    importMessage = `Erfolgreich importiert! (${finalMerged.length} Spieler vorhanden). Andere Spieler wurden nicht gelöscht.`;
    importSuccess = true;
  }
</script>

<div
  use:scrollLock
  class="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-4 animate-fade-in overscroll-contain"
  onclick={(e) => {
    if (e.target === e.currentTarget) onClose();
  }}
  onkeydown={(e) => {
    if (e.key === 'Escape') onClose();
  }}
  tabindex="-1"
  role="dialog"
  aria-modal="true"
  aria-label="Optionen und Benutzerverwaltung"
>
  <div class="w-full max-w-md bg-white dark:bg-[#1c1c1e] border-2 border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-2xl max-h-[90dvh] overflow-y-auto space-y-5">
    <!-- Header -->
    <div class="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
      <div>
        <h3 class="text-base font-extrabold text-slate-900 dark:text-white m-0">
          Optionen &amp; Spieler
        </h3>
        <p class="text-xs text-slate-400 m-0">
          Profile verwalten &amp; Daten synchronisieren
        </p>
      </div>
      <button
        type="button"
        onclick={onClose}
        class="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-900 text-xs font-bold border-none cursor-pointer flex items-center justify-center"
      >
        ✕
      </button>
    </div>


    <!-- ERSCHEINUNGSBILD / THEME SWITCHER -->
    <div class="p-3 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-200/80 dark:border-slate-700 space-y-2">
      <div class="flex items-center justify-between">
        <span class="text-xs font-extrabold text-slate-800 dark:text-slate-200 block">
          Erscheinungsbild
        </span>
        <span class="text-[10px] text-slate-400">
          Design wählen
        </span>
      </div>
      <div class="grid grid-cols-3 gap-2">
        <button
          type="button"
          onclick={() => themeManager.setMode('system')}
          class="py-2 px-2 rounded-xl border text-xs font-bold flex flex-col items-center gap-1 transition cursor-pointer {
            themeManager.mode === 'system'
              ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
              : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-slate-400'
          }"
        >
          <span class="text-base">💻</span>
          <span>System</span>
        </button>
        <button
          type="button"
          onclick={() => themeManager.setMode('light')}
          class="py-2 px-2 rounded-xl border text-xs font-bold flex flex-col items-center gap-1 transition cursor-pointer {
            themeManager.mode === 'light'
              ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
              : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-slate-400'
          }"
        >
          <span class="text-base">☀️</span>
          <span>Hell</span>
        </button>
        <button
          type="button"
          onclick={() => themeManager.setMode('dark')}
          class="py-2 px-2 rounded-xl border text-xs font-bold flex flex-col items-center gap-1 transition cursor-pointer {
            themeManager.mode === 'dark'
              ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
              : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-slate-400'
          }"
        >
          <span class="text-base">🌙</span>
          <span>Dunkel</span>
        </button>
      </div>
    </div>

    <!-- 1. SPIELER-LISTE -->
    <div class="space-y-2.5">
      <div class="flex items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <span class="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 block">
            Aktive Spieler
          </span>
          {#if deletedStack.length > 0}
            <span class="text-[10px] text-amber-600 dark:text-amber-400 font-bold">
              {deletedStack.length} im Papierkorb
            </span>
          {/if}
        </div>
        <button
          type="button"
          onclick={openCreateModal}
          class="px-2.5 py-1 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-extrabold border-none cursor-pointer shadow-2xs transition flex items-center gap-1"
        >
          <span>+</span>
          <span>Neuer Spieler</span>
        </button>
      </div>

      <!-- RÜCKGÄNGIG-BANNER FÜR GELÖSCHTE SPIELER -->
      {#if deletedStack.length > 0}
        {@const lastDeleted = deletedStack[deletedStack.length - 1]}
        <div class="flex items-center justify-between p-3 bg-amber-50 dark:bg-amber-950/60 border-2 border-amber-300 dark:border-amber-700/80 rounded-2xl animate-fade-in shadow-2xs">
          <div class="flex items-center gap-2.5 min-w-0">
            <span class="text-xl shrink-0">🗑️</span>
            <div class="truncate">
              <span class="text-xs font-black text-amber-950 dark:text-amber-100 block truncate">
                „{lastDeleted.name}“ gelöscht
              </span>
              <span class="text-[10px] text-amber-700 dark:text-amber-300">
                Wiederherstellen vor Verlassen der Optionen
              </span>
            </div>
          </div>
          <button
            type="button"
            onclick={() => {
              const restored = deletedStack[deletedStack.length - 1];
              deletedStack = deletedStack.slice(0, -1);
              if (restored) {
                onRestoreProfile(restored);
              }
            }}
            class="px-3 py-1.5 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-xs font-black border-none cursor-pointer flex items-center gap-1.5 shadow-xs shrink-0"
            title="Gelöschten Spieler wiederherstellen"
          >
            <span>↶</span>
            <span>Rückgängig</span>
          </button>
        </div>
      {/if}

      <!-- Spieler-Liste (kompakt: Name antippen öffnet alle Optionen im Popup) -->
      <div class="space-y-2">
        {#each profiles as prof (prof.id)}
          {@const isCurrent = prof.id === activeProfileId}
          <button
            type="button"
            onclick={() => (optionsProfileId = prof.id)}
            class="w-full p-3 rounded-2xl border transition flex items-center justify-between gap-2.5 text-left cursor-pointer active:scale-[0.99] {
              isCurrent
                ? 'bg-indigo-50/70 dark:bg-indigo-950/40 border-indigo-300 dark:border-indigo-800 hover:border-indigo-400'
                : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700/60 hover:border-slate-300 dark:hover:border-slate-600'
            }"
          >
            <div class="flex items-center gap-3 min-w-0">
              <span class="text-2xl shrink-0">{prof.avatar}</span>
              <div class="min-w-0">
                <div class="font-extrabold text-xs text-slate-900 dark:text-white flex items-center gap-1.5 truncate">
                  <span class="truncate">{prof.name}</span>
                  {#if prof.trackProgress === false}
                    <span class="text-[10px] font-black text-amber-700 dark:text-amber-300 bg-amber-100 dark:bg-amber-900/50 px-1.5 rounded shrink-0">
                      Pausiert
                    </span>
                  {/if}
                  {#if isCurrent}
                    <span class="text-[10px] font-black text-indigo-600 dark:text-indigo-400 bg-indigo-100 dark:bg-indigo-900/60 px-1.5 rounded shrink-0">
                      Aktiv
                    </span>
                  {/if}
                </div>
                <div class="text-[10px] text-slate-500 dark:text-slate-400 font-semibold truncate mt-0.5">
                  {(prof.activeGameMode ?? 'mult') === 'mult' ? '✖️ 1x1 Meister' : '➕ Zahlen-Held'}
                  · {prof.freeWorldChoice ? 'Freier Modus' : 'Geführter Modus'}
                  {#if prof.trackProgress !== false}
                    · ⭐ {prof.multStats.stars + prof.plusMinusStats.stars}
                  {/if}
                </div>
              </div>
            </div>
            <span class="text-xs font-extrabold text-slate-400 dark:text-slate-500 shrink-0 flex items-center gap-1">
              <span>⚙️</span>
              <span>›</span>
            </span>
          </button>
        {/each}
      </div>
    </div>

    <!-- 4. BACKUP-DATEI IMPORTIEREN MIT SICHERHEITSABFRAGE -->
    <div class="p-3 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-200/80 dark:border-slate-700 space-y-3">
      <div class="flex items-center justify-between">
        <div>
          <span class="text-xs font-extrabold text-slate-800 dark:text-slate-200 block">
            Backup importieren
          </span>
          <span class="text-[10px] text-slate-400">
            Spieler hinzufügen (andere Profile bleiben sicher erhalten)
          </span>
        </div>
        <button
          type="button"
          onclick={() => fileInputEl?.click()}
          class="py-1.5 px-3 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold border border-slate-300 dark:border-slate-600 cursor-pointer transition shadow-2xs flex items-center gap-1.5"
        >
          <span>📁</span>
          <span>Datei wählen</span>
        </button>
      </div>

      <!-- KONFLIKT-DIALOG VOR DEM ÜBERSCHREIBEN -->
      {#if pendingConflict}
        <div class="p-3.5 bg-amber-50 dark:bg-amber-950/60 rounded-2xl border-2 border-amber-300 dark:border-amber-700 space-y-2.5 animate-fade-in">
          <div class="flex items-center gap-2 text-amber-800 dark:text-amber-200">
            <span class="text-lg">⚠️</span>
            <span class="text-xs font-extrabold">Spieler existiert bereits!</span>
          </div>
          <p class="text-xs text-amber-900 dark:text-amber-100 font-semibold m-0 leading-relaxed">
            Ein Spieler mit dem Namen <strong>„{pendingConflict.existing.name}“</strong> existiert bereits auf diesem Gerät. Was möchtest du tun?
          </p>
          <div class="flex flex-col sm:flex-row gap-2 pt-1">
            <button
              type="button"
              onclick={() => handleConflictChoice('overwrite')}
              class="flex-1 py-1.5 px-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold border-none cursor-pointer"
            >
              Überschreiben
            </button>
            <button
              type="button"
              onclick={() => handleConflictChoice('keep_both')}
              class="flex-1 py-1.5 px-2.5 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold border border-slate-300 dark:border-slate-600 cursor-pointer"
            >
              Als Kopie anlegen
            </button>
            <button
              type="button"
              onclick={() => handleConflictChoice('cancel')}
              class="py-1.5 px-2.5 rounded-xl bg-transparent hover:bg-black/5 dark:hover:bg-white/5 text-slate-500 text-xs font-bold border-none cursor-pointer"
            >
              Abbrechen
            </button>
          </div>
        </div>
      {/if}

      {#if importMessage}
        <div class="p-2 rounded-xl text-xs font-bold {importSuccess ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' : 'bg-rose-100 text-rose-800'}">
          {importMessage}
        </div>
      {/if}

      <input
        type="file"
        accept=".json,application/json"
        class="hidden"
        bind:this={fileInputEl}
        onchange={handleFileSelect}
      />
    </div>

  </div>
</div>

<!-- POPUP: SPIELER-OPTIONEN -->
{#if optionsProfile}
  {@const isCurrent = optionsProfile.id === activeProfileId}
  {@const profTimeFeedback = (optionsProfile.activeGameMode === 'mult' ? optionsProfile.multStats.timeFeedbackEnabled : optionsProfile.plusMinusStats.timeFeedbackEnabled) ?? true}
  {@const profKeypadLayout = optionsProfile.keypadLayout ?? ((optionsProfile.activeGameMode ?? 'mult') === 'mult' ? 'pin' : 'row')}
  {@const profGuidedGapAndInverse = (optionsProfile.activeGameMode === 'mult' ? optionsProfile.multStats.guidedIncludeGapAndInverse : optionsProfile.plusMinusStats.guidedIncludeGapAndInverse) ?? false}
  <div
    use:scrollLock
    class="fixed inset-0 bg-black/60 backdrop-blur-xs z-[55] flex items-center justify-center p-3 sm:p-4 animate-fade-in overscroll-contain"
    onclick={(e) => {
      if (e.target === e.currentTarget) optionsProfileId = null;
    }}
    onkeydown={(e) => {
      if (e.key === 'Escape') optionsProfileId = null;
    }}
    tabindex="-1"
    role="dialog"
    aria-modal="true"
    aria-label="Optionen für {optionsProfile.name}"
  >
    <div class="w-full max-w-md bg-white dark:bg-[#1c1c1e] border-2 border-indigo-500/30 rounded-3xl p-5 shadow-2xl max-h-[90dvh] overflow-y-auto space-y-4 animate-scale-up">
      <!-- Header -->
      <div class="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
        <div class="flex items-center gap-3 min-w-0">
          <span class="text-3xl shrink-0">{optionsProfile.avatar}</span>
          <div class="min-w-0">
            <h4 class="text-base font-extrabold text-slate-900 dark:text-white m-0 truncate">
              {optionsProfile.name}
            </h4>
            <p class="text-[11px] text-slate-400 m-0">
              {optionsProfile.trackProgress === false
                ? '⏸️ Fortschritt eingefroren'
                : `⭐ ${optionsProfile.multStats.stars + optionsProfile.plusMinusStats.stars} gesammelte Sterne`}
            </p>
          </div>
        </div>
        <button
          type="button"
          onclick={() => (optionsProfileId = null)}
          class="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white text-xs font-bold border-none cursor-pointer flex items-center justify-center shrink-0"
          aria-label="Optionen schließen"
        >
          ✕
        </button>
      </div>

      <!-- Schnellaktionen: Aktivieren, Bearbeiten, Backup, Löschen -->
      <div class="flex items-center justify-between gap-2">
        {#if !isCurrent}
          <button
            type="button"
            onclick={() => onSelectProfile(optionsProfile.id)}
            class="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-extrabold border-none cursor-pointer shadow-2xs"
          >
            ✓ Als aktiven Spieler wählen
          </button>
        {:else}
          <span class="px-2.5 py-1 rounded-xl bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 text-xs font-black">
            ✓ Aktiver Spieler
          </span>
        {/if}

        <div class="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onclick={() => startEdit(optionsProfile)}
            class="px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold border-none cursor-pointer"
            title="Name & Avatar bearbeiten"
          >
            ✏️
          </button>
          <button
            type="button"
            onclick={() => downloadProfileBackupV3(optionsProfile)}
            class="px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold border-none cursor-pointer"
            title="Profil als Backup (.json) sichern"
          >
            💾
          </button>
          {#if profiles.length > 1}
            <button
              type="button"
              onclick={() => (profToDelete = optionsProfile)}
              class="px-2.5 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-rose-600 dark:text-rose-400 text-xs font-bold border-none cursor-pointer"
              title="Profil löschen"
            >
              🗑️
            </button>
          {/if}
        </div>
      </div>

      <!-- Alle einstellbaren Optionen für diesen Teilnehmer -->
      <div class="space-y-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-700/60">
        <!-- Lernmodus -->
        <div class="flex items-center justify-between gap-2">
          <span class="text-xs font-extrabold text-slate-700 dark:text-slate-200">
            Lernmodus
          </span>
          <div class="inline-flex rounded-lg p-0.5 bg-slate-200/70 dark:bg-slate-700/60 border border-slate-300/40 dark:border-slate-600/40">
            <button
              type="button"
              onclick={() => onSwitchProfileGameMode(optionsProfile.id, 'plusminus')}
              class="px-2.5 py-1 rounded-md text-[11px] font-extrabold transition cursor-pointer border-none {
                (optionsProfile.activeGameMode ?? 'mult') === 'plusminus'
                  ? 'bg-indigo-600 text-white shadow-2xs'
                  : 'bg-transparent text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }"
            >
              ➕ Zahlen-Held
            </button>
            <button
              type="button"
              onclick={() => onSwitchProfileGameMode(optionsProfile.id, 'mult')}
              class="px-2.5 py-1 rounded-md text-[11px] font-extrabold transition cursor-pointer border-none {
                (optionsProfile.activeGameMode ?? 'mult') === 'mult'
                  ? 'bg-indigo-600 text-white shadow-2xs'
                  : 'bg-transparent text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }"
            >
              ✖️ 1x1 Meister
            </button>
          </div>
        </div>

        <!-- Lernpfad -->
        <div class="flex items-center justify-between gap-2 pt-2.5 border-t border-slate-200/60 dark:border-slate-700/60">
          <div>
            <span class="text-xs font-extrabold text-slate-700 dark:text-slate-200 block">
              Lernpfad
            </span>
            <span class="text-[10px] text-slate-400 block">
              {optionsProfile.freeWorldChoice ? 'Alle Aufgaben freigeschaltet' : 'Didaktisch geführt'}
            </span>
          </div>
          <div class="inline-flex rounded-lg p-0.5 bg-slate-200/70 dark:bg-slate-700/60 border border-slate-300/40 dark:border-slate-600/40 shrink-0">
            <button
              type="button"
              onclick={() => onToggleFreeWorldChoice?.(optionsProfile.id, false)}
              class="px-2 py-1 rounded-md text-[11px] font-extrabold transition cursor-pointer border-none {
                !optionsProfile.freeWorldChoice
                  ? 'bg-indigo-600 text-white shadow-2xs'
                  : 'bg-transparent text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }"
            >
              🔒 Geführt
            </button>
            <button
              type="button"
              onclick={() => onToggleFreeWorldChoice?.(optionsProfile.id, true)}
              class="px-2 py-1 rounded-md text-[11px] font-extrabold transition cursor-pointer border-none {
                optionsProfile.freeWorldChoice
                  ? 'bg-indigo-600 text-white shadow-2xs'
                  : 'bg-transparent text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }"
            >
              🔓 Frei
            </button>
          </div>
        </div>

        {#if !optionsProfile.freeWorldChoice}
          <!-- Eltern-Freischaltung für Lücken & Minus/Geteilt im Geführten Modus (Safe Default: Aus) -->
          <div class="flex items-center justify-between gap-2 pt-2.5 border-t border-slate-200/60 dark:border-slate-700/60">
            <div class="min-w-0">
              <span class="text-xs font-extrabold text-slate-700 dark:text-slate-200 block leading-snug">
                {(optionsProfile.activeGameMode ?? 'mult') === 'mult'
                  ? 'Im geführten Modus auch Lücken & Geteilt freigeben'
                  : 'Im geführten Modus auch Lücken & Minus freigeben'}
              </span>
              <span class="text-[10px] text-slate-400 block mt-0.5 leading-snug">
                Standard: Aus · Ergänzt bereits gefestigte Bereiche um Lücken- &amp; Umkehraufgaben
              </span>
            </div>
            <div class="inline-flex rounded-lg p-0.5 bg-slate-200/70 dark:bg-slate-700/60 border border-slate-300/40 dark:border-slate-600/40 shrink-0">
              <button
                type="button"
                onclick={() => onToggleGuidedGapAndInverse?.(optionsProfile.id, false)}
                aria-pressed={!profGuidedGapAndInverse}
                class="px-2.5 py-1 rounded-md text-[11px] font-extrabold transition cursor-pointer border-none {
                  !profGuidedGapAndInverse
                    ? 'bg-indigo-600 text-white shadow-2xs'
                    : 'bg-transparent text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }"
              >
                Aus
              </button>
              <button
                type="button"
                onclick={() => onToggleGuidedGapAndInverse?.(optionsProfile.id, true)}
                aria-pressed={profGuidedGapAndInverse}
                class="px-2.5 py-1 rounded-md text-[11px] font-extrabold transition cursor-pointer border-none {
                  profGuidedGapAndInverse
                    ? 'bg-indigo-600 text-white shadow-2xs'
                    : 'bg-transparent text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }"
              >
                An
              </button>
            </div>
          </div>
        {/if}

        <!-- Fortschritt tracken -->
        <div class="flex items-center justify-between gap-2 pt-2.5 border-t border-slate-200/60 dark:border-slate-700/60">
          <div>
            <span class="text-xs font-extrabold text-slate-700 dark:text-slate-200 block">
              Fortschritt
            </span>
            <span class="text-[10px] text-slate-400 block">
              {optionsProfile.trackProgress === false ? 'Eingefroren & ausgeblendet' : 'Wird gespeichert'}
            </span>
          </div>
          <div class="inline-flex rounded-lg p-0.5 bg-slate-200/70 dark:bg-slate-700/60 border border-slate-300/40 dark:border-slate-600/40 shrink-0">
            <button
              type="button"
              onclick={() => onToggleTrackProgress?.(optionsProfile.id, true)}
              class="px-2 py-1 rounded-md text-[11px] font-extrabold transition cursor-pointer border-none {
                optionsProfile.trackProgress !== false
                  ? 'bg-indigo-600 text-white shadow-2xs'
                  : 'bg-transparent text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }"
            >
              📊 Aktiv
            </button>
            <button
              type="button"
              onclick={() => onToggleTrackProgress?.(optionsProfile.id, false)}
              class="px-2 py-1 rounded-md text-[11px] font-extrabold transition cursor-pointer border-none {
                optionsProfile.trackProgress === false
                  ? 'bg-amber-600 text-white shadow-2xs'
                  : 'bg-transparent text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }"
            >
              ⏸️ Pausieren
            </button>
          </div>
        </div>

        <!-- Geschwindigkeitsfeedback (Wecker) -->
        <div class="flex items-center justify-between gap-2 pt-2.5 border-t border-slate-200/60 dark:border-slate-700/60">
          <div class="flex items-center gap-1.5">
            <span class="text-sm" aria-hidden="true">⏰</span>
            <span class="text-xs font-extrabold text-slate-700 dark:text-slate-200">
              Geschwindigkeitsfeedback
            </span>
          </div>
          <div class="inline-flex rounded-lg p-0.5 bg-slate-200/70 dark:bg-slate-700/60 border border-slate-300/40 dark:border-slate-600/40 shrink-0">
            <button
              type="button"
              onclick={() => onToggleTimeFeedback?.(optionsProfile.id, true)}
              aria-pressed={profTimeFeedback}
              class="px-2.5 py-1 rounded-md text-[11px] font-extrabold transition cursor-pointer border-none {
                profTimeFeedback
                  ? 'bg-indigo-600 text-white shadow-2xs'
                  : 'bg-transparent text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }"
            >
              An
            </button>
            <button
              type="button"
              onclick={() => onToggleTimeFeedback?.(optionsProfile.id, false)}
              aria-pressed={!profTimeFeedback}
              class="px-2.5 py-1 rounded-md text-[11px] font-extrabold transition cursor-pointer border-none {
                !profTimeFeedback
                  ? 'bg-indigo-600 text-white shadow-2xs'
                  : 'bg-transparent text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }"
            >
              Aus
            </button>
          </div>
        </div>

        <!-- Eingabe-Tastenfeld (Zahlenstrahl vs. PIN-Nummernblock) -->
        <div class="flex items-center justify-between gap-2 pt-2.5 border-t border-slate-200/60 dark:border-slate-700/60">
          <div class="flex items-center gap-1.5">
            <span class="text-sm" aria-hidden="true">⌨️</span>
            <span class="text-xs font-extrabold text-slate-700 dark:text-slate-200">
              Tastenfeld
            </span>
          </div>
          <div class="inline-flex rounded-lg p-0.5 bg-slate-200/70 dark:bg-slate-700/60 border border-slate-300/40 dark:border-slate-600/40 shrink-0">
            <button
              type="button"
              onclick={() => onChangeKeypadLayout?.(optionsProfile.id, 'row')}
              aria-pressed={profKeypadLayout === 'row'}
              class="px-2 py-1 rounded-md text-[11px] font-extrabold transition cursor-pointer border-none {
                profKeypadLayout === 'row'
                  ? 'bg-indigo-600 text-white shadow-2xs'
                  : 'bg-transparent text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }"
            >
              Zahlenstrahl
            </button>
            <button
              type="button"
              onclick={() => onChangeKeypadLayout?.(optionsProfile.id, 'pin')}
              aria-pressed={profKeypadLayout === 'pin'}
              class="px-2 py-1 rounded-md text-[11px] font-extrabold transition cursor-pointer border-none {
                profKeypadLayout === 'pin'
                  ? 'bg-indigo-600 text-white shadow-2xs'
                  : 'bg-transparent text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }"
            >
              Nummernblock
            </button>
          </div>
        </div>
      </div>

      <button
        type="button"
        onclick={() => (optionsProfileId = null)}
        class="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black border-none cursor-pointer shadow-xs"
      >
        Fertig ✓
      </button>
    </div>
  </div>
{/if}

<!-- POPUP: SPIELER LÖSCHEN -->
{#if profToDelete}
  <div
    use:scrollLock
    class="fixed inset-0 bg-black/60 backdrop-blur-xs z-[60] flex items-center justify-center p-4 animate-fade-in overscroll-contain"
    onclick={(e) => {
      if (e.target === e.currentTarget) profToDelete = null;
    }}
    onkeydown={(e) => {
      if (e.key === 'Escape') profToDelete = null;
    }}
    tabindex="-1"
    role="dialog"
    aria-modal="true"
    aria-label="Spieler wirklich löschen"
  >
    <div class="w-full max-w-sm bg-white dark:bg-[#1c1c1e] rounded-3xl border-2 border-rose-300 dark:border-rose-800 p-5 space-y-3.5 shadow-2xl animate-scale-up">
      <div class="flex items-center gap-2.5 text-rose-700 dark:text-rose-300">
        <span class="text-2xl">⚠️</span>
        <h4 class="text-sm font-black m-0">Spieler wirklich löschen?</h4>
      </div>
      <p class="text-xs text-slate-700 dark:text-slate-200 m-0 leading-relaxed">
        Möchtest du das Profil von <strong>„{profToDelete.name}“</strong> {profToDelete.avatar} wirklich löschen? Alle gesammelten Sterne und Fortschritte dieses Profils gehen verloren.
      </p>
      <div class="flex gap-2 pt-1">
        <button
          type="button"
          onclick={() => (profToDelete = null)}
          class="flex-1 py-2.5 px-3 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold border-none cursor-pointer hover:bg-slate-300 dark:hover:bg-slate-600"
        >
          Abbrechen
        </button>
        <button
          type="button"
          onclick={() => {
            const target = profToDelete;
            profToDelete = null;
            if (target) {
              if (optionsProfileId === target.id) optionsProfileId = null;
              deletedStack = [...deletedStack, target];
              onDeleteProfile(target.id);
            }
          }}
          class="flex-1 py-2.5 px-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black border-none cursor-pointer shadow-xs"
        >
          Löschen bestätigen
        </button>
      </div>
    </div>
  </div>
{/if}

<!-- POPUP: PROFIL BEARBEITEN -->
{#if editingProfileId}
  <div
    use:scrollLock
    class="fixed inset-0 bg-black/60 backdrop-blur-xs z-[60] flex items-center justify-center p-4 animate-fade-in overscroll-contain"
    onclick={(e) => {
      if (e.target === e.currentTarget) editingProfileId = null;
    }}
    onkeydown={(e) => {
      if (e.key === 'Escape') editingProfileId = null;
    }}
    tabindex="-1"
    role="dialog"
    aria-modal="true"
    aria-label="Profil bearbeiten"
  >
    <div class="w-full max-w-sm bg-white dark:bg-[#1c1c1e] rounded-3xl border-2 border-slate-200 dark:border-slate-700 p-5 space-y-3.5 shadow-2xl animate-scale-up">
      <div class="flex items-center justify-between">
        <h4 class="text-sm font-black text-slate-900 dark:text-white m-0">Profil bearbeiten</h4>
        <button
          type="button"
          onclick={() => (editingProfileId = null)}
          class="w-7 h-7 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 text-xs font-bold border-none cursor-pointer flex items-center justify-center"
        >
          ✕
        </button>
      </div>
      <input
        type="text"
        bind:value={editNameInput}
        maxlength={20}
        class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-xs font-bold text-slate-900 dark:text-white"
        placeholder="Name"
      />
      <div class="grid grid-cols-6 gap-1.5 p-2 bg-slate-50 dark:bg-slate-900/70 rounded-2xl border border-slate-200 dark:border-slate-800">
        {#each AVAILABLE_AVATARS as av}
          <button
            type="button"
            onclick={() => (editAvatarInput = av)}
            class="aspect-square text-xl rounded-xl border-2 flex items-center justify-center cursor-pointer transition {editAvatarInput === av ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950 scale-105' : 'border-transparent hover:bg-slate-200 dark:hover:bg-slate-800'}"
          >
            {av}
          </button>
        {/each}
      </div>
      <div class="flex gap-2 pt-1">
        <button
          type="button"
          onclick={() => (editingProfileId = null)}
          class="flex-1 py-2.5 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold border-none cursor-pointer"
        >
          Abbrechen
        </button>
        <button
          type="button"
          onclick={saveEdit}
          disabled={!editNameInput.trim()}
          class="flex-1 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-black border-none cursor-pointer"
        >
          Speichern
        </button>
      </div>
    </div>
  </div>
{/if}

<!-- POPUP: NEUEN SPIELER ANLEGEN -->
{#if showCreateModal}
  <div
    use:scrollLock
    class="fixed inset-0 bg-black/60 backdrop-blur-xs z-[60] flex items-center justify-center p-4 animate-fade-in overscroll-contain"
    onclick={(e) => {
      if (e.target === e.currentTarget) showCreateModal = false;
    }}
    onkeydown={(e) => {
      if (e.key === 'Escape') showCreateModal = false;
    }}
    tabindex="-1"
    role="dialog"
    aria-modal="true"
    aria-label="Neuen Spieler anlegen"
  >
    <div class="w-full max-w-md bg-white dark:bg-[#1c1c1e] rounded-3xl border-2 border-indigo-500/30 p-5 space-y-3.5 shadow-2xl animate-scale-up max-h-[90dvh] overflow-y-auto">
      <div class="flex items-center justify-between">
        <h4 class="text-sm font-black text-slate-900 dark:text-white m-0">Neuen Spieler anlegen</h4>
        <button
          type="button"
          onclick={() => (showCreateModal = false)}
          class="w-7 h-7 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 text-xs font-bold border-none cursor-pointer flex items-center justify-center"
        >
          ✕
        </button>
      </div>
      <input
        type="text"
        bind:value={newName}
        maxlength={20}
        placeholder="Name des Kindes"
        class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-xs font-bold text-slate-900 dark:text-white"
      />
      <div class="grid grid-cols-6 gap-1.5 p-2 bg-slate-50 dark:bg-slate-900/70 rounded-2xl border border-slate-200 dark:border-slate-800">
        {#each AVAILABLE_AVATARS as av}
          <button
            type="button"
            onclick={() => (selectedAvatar = av)}
            class="aspect-square text-xl rounded-xl border-2 flex items-center justify-center cursor-pointer transition {selectedAvatar === av ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950 scale-105' : 'border-transparent hover:bg-slate-200 dark:hover:bg-slate-800'}"
          >
            {av}
          </button>
        {/each}
      </div>
      <div class="flex gap-1.5 p-1 bg-slate-200/70 dark:bg-slate-700/60 rounded-xl text-[11px] font-bold">
        <button
          type="button"
          onclick={() => {
            newPlayerMode = 'plusminus';
            if (!newKeypadLayoutTouched) newKeypadLayout = 'row';
          }}
          class="flex-1 py-1.5 px-2 rounded-lg text-center transition cursor-pointer border-none {
            newPlayerMode === 'plusminus'
              ? 'bg-indigo-600 text-white shadow-2xs'
              : 'bg-transparent text-slate-600 dark:text-slate-300'
          }"
        >
          ➕ Zahlen-Held (1. Kl.)
        </button>
        <button
          type="button"
          onclick={() => {
            newPlayerMode = 'mult';
            if (!newKeypadLayoutTouched) newKeypadLayout = 'pin';
          }}
          class="flex-1 py-1.5 px-2 rounded-lg text-center transition cursor-pointer border-none {
            newPlayerMode === 'mult'
              ? 'bg-indigo-600 text-white shadow-2xs'
              : 'bg-transparent text-slate-600 dark:text-slate-300'
          }"
        >
          ✖️ 1x1 Meister (2./3. Kl.)
        </button>
      </div>
      <div class="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800">
        <span class="text-[11px] font-extrabold text-slate-700 dark:text-slate-200">
          ⌨️ Tastenfeld
        </span>
        <div class="inline-flex rounded-lg p-0.5 bg-slate-200/70 dark:bg-slate-700/60 border border-slate-300/40 dark:border-slate-600/40 shrink-0">
          <button
            type="button"
            onclick={() => {
              newKeypadLayout = 'row';
              newKeypadLayoutTouched = true;
            }}
            aria-pressed={newKeypadLayout === 'row'}
            class="px-2 py-1 rounded-md text-[11px] font-extrabold transition cursor-pointer border-none {
              newKeypadLayout === 'row'
                ? 'bg-indigo-600 text-white shadow-2xs'
                : 'bg-transparent text-slate-600 dark:text-slate-300'
            }"
          >
            Zahlenstrahl
          </button>
          <button
            type="button"
            onclick={() => {
              newKeypadLayout = 'pin';
              newKeypadLayoutTouched = true;
            }}
            aria-pressed={newKeypadLayout === 'pin'}
            class="px-2 py-1 rounded-md text-[11px] font-extrabold transition cursor-pointer border-none {
              newKeypadLayout === 'pin'
                ? 'bg-indigo-600 text-white shadow-2xs'
                : 'bg-transparent text-slate-600 dark:text-slate-300'
            }"
          >
            Nummernblock
          </button>
        </div>
      </div>
      <div class="flex gap-2 pt-1">
        <button
          type="button"
          onclick={() => (showCreateModal = false)}
          class="flex-1 py-2.5 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold border-none cursor-pointer"
        >
          Abbrechen
        </button>
        <button
          type="button"
          onclick={handleCreate}
          disabled={!newName.trim()}
          class="flex-1 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-black border-none cursor-pointer"
        >
          Anlegen
        </button>
      </div>
    </div>
  </div>
{/if}
