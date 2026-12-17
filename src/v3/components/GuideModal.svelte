<script lang="ts">
  import { scrollLock } from '../lib/scrollLock';

  interface Props {
    onClose: () => void;
  }

  let { onClose }: Props = $props();
</script>

<div
  use:scrollLock
  class="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-4 animate-fade-in select-none overscroll-contain"
  role="dialog"
  aria-modal="true"
  aria-label="Kurzanleitung"
  tabindex="-1"
  onclick={(e) => {
    if (e.target === e.currentTarget) onClose();
  }}
  onkeydown={(e) => {
    if (e.key === 'Escape') onClose();
  }}
>
  <div class="w-full max-w-md bg-white dark:bg-[#1c1c1e] border-2 border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-2xl max-h-[90dvh] overflow-y-auto space-y-3.5 animate-scale-up">
    <!-- Header -->
    <div class="flex items-center justify-between pb-2.5 border-b border-slate-100 dark:border-slate-800">
      <div class="flex items-center gap-2">
        <span class="text-xl" aria-hidden="true">📖</span>
        <h3 class="text-base font-extrabold text-slate-900 dark:text-white m-0">
          So funktioniert’s
        </h3>
      </div>
      <button
        type="button"
        onclick={onClose}
        class="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white text-xs font-bold border-none cursor-pointer flex items-center justify-center"
        aria-label="Anleitung schließen"
      >
        ✕
      </button>
    </div>

    <!-- Inhalte -->
    <div class="space-y-2.5 text-xs text-slate-700 dark:text-slate-200">
      <div class="p-3 rounded-2xl bg-[#f6f7f9] dark:bg-white/[0.05] border border-black/[0.05] dark:border-white/[0.07] space-y-1">
        <div class="font-black text-slate-900 dark:text-white">
          🔒 Geführter Modus (Standard)
        </div>
        <p class="text-[11px] text-slate-600 dark:text-slate-300 m-0 leading-relaxed">
          Startet im ersten Bereich ausschließlich mit Plus- bzw. Malaufgaben. Sobald ein Bereich zu 80 % sicher sitzt, schaltet sich der nächste Bereich automatisch frei – weiterhin erst als reines Plus/Mal. Bei schweren 1×1-Aufgaben erscheint anfangs die <strong>👑 Herleitung</strong> (oder <strong>⚡ Direkt lösen</strong>); sobald du dieselbe Aufgabe <strong>3× direkt richtig</strong> gelöst hast, verschwindet die Herleitung für sie automatisch (bei einem Fehler hilft sie dir wieder).
        </p>
      </div>

      <div class="p-3 rounded-2xl bg-[#f6f7f9] dark:bg-white/[0.05] border border-black/[0.05] dark:border-white/[0.07] space-y-1">
        <div class="font-black text-slate-900 dark:text-white">
          🧩 Freischaltung von Lücken &amp; Minus / Geteilt
        </div>
        <p class="text-[11px] text-slate-600 dark:text-slate-300 m-0 leading-relaxed">
          Sobald der erste Bereich (<em>Zahlenraum bis 10</em> bzw. <em>Leichte Reihen</em>) zu 80 % gemeistert ist, erinnert eine freundliche Sprachansage am Ende der Tagesmission daran: Eltern können im <strong>⚙️🔒 Optionen-Menü</strong> (auf den Namen tippen) den Schalter <strong>„Im geführten Modus auch Lücken &amp; Minus freigeben“</strong> bzw. <strong>„… Lücken &amp; Geteilt freigeben“</strong> aktivieren. Dann kommen diese Aufgaben für bereits gefestigte Bereiche dazu.
        </p>
      </div>

      <div class="p-3 rounded-2xl bg-[#f6f7f9] dark:bg-white/[0.05] border border-black/[0.05] dark:border-white/[0.07] space-y-1">
        <div class="font-black text-slate-900 dark:text-white">
          🔓 Freier Modus
        </div>
        <p class="text-[11px] text-slate-600 dark:text-slate-300 m-0 leading-relaxed">
          Alle 100 Aufgaben sofort freigeschaltet. Aufgabenarten (<strong>Mal / Lücken / Geteilt</strong> bzw. <strong>Plus / Lücken / Minus</strong>), Lernbereiche und <strong>💡 Herleiten</strong> (im 1×1) lassen sich frei kombinieren.
        </p>
      </div>

      <div class="p-3 rounded-2xl bg-[#f6f7f9] dark:bg-white/[0.05] border border-black/[0.05] dark:border-white/[0.07] space-y-1">
        <div class="font-black text-slate-900 dark:text-white">
          👑 Herleiten (Schwere 1×1-Aufgaben zerlegen)
        </div>
        <p class="text-[11px] text-slate-600 dark:text-slate-300 m-0 leading-relaxed">
          Schwere 1×1-Aufgaben (aus den Reihen 3, 4, 6, 7, 8, 9) lassen sich in zwei leichte <strong>Kernaufgaben</strong> (mit 1, 2, 5 oder 10) zerlegen und in drei Zeilen eintragen: z. B. für <strong>7 · 8</strong> erst <strong>5 · 8 = 40</strong>, darunter <strong>2 · 8 = 16</strong> und in Zeile 3 <strong>40 + 16 = 56</strong> (genauso funktioniert auch Minus, z. B. 10 · 8 − 3 · 8).<br />
          <strong>Wann Herleiten verschwindet &amp; abschalten:</strong> Im <em>Geführten Modus</em> verschwindet die Herleitung für eine Aufgabe automatisch, sobald sie <strong>3× direkt richtig</strong> (über <strong>„⚡ Direkt lösen“</strong>) gelöst wurde – bei einem Fehler erscheint sie wieder als Unterstützung. Zudem kannst du im <strong>❓ Hilfe</strong>-Menü der Aufgabe Herleiten für die laufende Runde abschalten. Im <em>Freien Modus</em> steuerst du es jederzeit über den Schalter <strong>„💡 Herleiten“</strong> auf der Startseite oder über <strong>❓ Hilfe</strong>.
        </p>
      </div>

      <div class="p-3 rounded-2xl bg-[#f6f7f9] dark:bg-white/[0.05] border border-black/[0.05] dark:border-white/[0.07] space-y-1">
        <div class="font-black text-slate-900 dark:text-white">
          📊 10×10-Rechentafel
        </div>
        <p class="text-[11px] text-slate-600 dark:text-slate-300 m-0 leading-relaxed">
          <strong>Zahl am Rand tippen:</strong> trainiert genau diese Reihe (10 Aufgaben).<br />
          <strong>Feld tippen:</strong> zeigt die Perlen-Ansicht und startet gezieltes Üben.<br />
          <strong>Farben:</strong> Grau = neu · Grün = sicher · Gelb/Rosa/Rot = noch üben · 👑 = Langzeitgedächtnis · 🔒 = noch gesperrt.
        </p>
      </div>

      <div class="p-3 rounded-2xl bg-[#f6f7f9] dark:bg-white/[0.05] border border-black/[0.05] dark:border-white/[0.07] space-y-1">
        <div class="font-black text-slate-900 dark:text-white">
          ⚡ Symbole &amp; Extras
        </div>
        <p class="text-[11px] text-slate-600 dark:text-slate-300 m-0 leading-relaxed">
          <strong>⚡</strong> Blitzschnell · <strong>✓</strong> Richtig · <strong>⏰</strong> Tempo-Feedback an/aus · <strong>⭐</strong> Sticker-Album · <strong>🎯</strong> Wackelkandidaten &amp; <strong>⚡</strong> 60s-Blitz unter <em>Mehr üben</em>.
        </p>
      </div>
    </div>

    <button
      type="button"
      onclick={onClose}
      class="w-full py-2.5 px-4 rounded-xl bg-[#0a6cff] hover:bg-[#2b7fff] dark:bg-[#4c9aff] dark:hover:bg-[#6aaeff] dark:text-[#00112b] text-white font-black text-xs border-none cursor-pointer shadow-xs"
    >
      Verstanden ✓
    </button>
  </div>
</div>
