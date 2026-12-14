import assert from 'node:assert';
import {
  classifyStrategyMult,
  classifyStrategyPM,
  formatEquationPartsV3,
  formatPracticeOperationsLabel,
  generateMultFacts,
  generatePlusMinusFacts,
  isDerivableTask,
  normalizePracticeOperations,
  selectGuidedTaskVariant,
  selectTaskVariant,
} from '../src/v3/lib/generator';
import {
  buildChapterSessionQueueV3,
  buildDeriveSessionQueueV3,
  getAccessibleFactsPoolV3,
  getFactWorld,
  getScopedFactsV3,
  getWorldChaptersV3,
} from '../src/v3/lib/chapters';
import { applySM2ToFact, evaluateResponseQuality, getFactVisualStatus, isDigitReversal } from '../src/v3/lib/sm2';
import {
  evaluateKernaufgabenDerivation,
  getKernaufgabenDecomposition,
  isKernaufgabeFactor,
} from '../src/v3/lib/montessori';
import type { FactFamily } from '../src/v3/lib/types';

console.log('=== START DIDACTIC TESTS V3 ===');

// --- TEST 1: Fakten-Vollständigkeit & Klassifikation ---
const pmFacts = generatePlusMinusFacts();
assert.strictEqual(pmFacts.length, 100, 'Zahlen-Held muss exakt 100 Fakten haben');

const multFacts = generateMultFacts();
assert.strictEqual(multFacts.length, 100, '1x1 Meister muss exakt 100 Fakten haben');

// Prüfe die 24 vormals fehlenden Fakten
const missingSample = [
  [3, 1, 4], [4, 1, 5], [5, 1, 6], [6, 1, 7], [7, 1, 8], [8, 1, 9],
  [4, 2, 6], [5, 2, 7], [6, 2, 8], [7, 2, 9], [1, 3, 4], [5, 3, 8],
  [6, 3, 9], [1, 4, 5], [2, 4, 6], [1, 5, 6], [2, 5, 7], [3, 5, 8],
  [1, 6, 7], [2, 6, 8], [3, 6, 9], [1, 7, 8], [2, 7, 9], [1, 8, 9]
];

for (const [a, b, c] of missingSample) {
  const fact = pmFacts.find(f => f.a === a && f.b === b);
  assert.ok(fact, `Fakt ${a}+${b}=${c} muss in pmFacts existieren`);
  if (fact) {
    assert.strictEqual(fact.c, c, `Ergebnis von ${a}+${b} muss ${c} sein`);
    assert.strictEqual(fact.strategy, 'up_to_10', `Fakt ${a}+${b}=${c} muss strategy 'up_to_10' sein`);
  }
}
console.log('✓ Test 1 bestanden: 100 Fakten pro Modus & alle 24 ehemals fehlenden Aufgaben vorhanden.');

// --- TEST 2: Exakte 3-teilige Bereichs-Zuordnung (45 / 31 / 24 = 100 Aufgaben) ---
const pmChapters = getWorldChaptersV3(pmFacts, 'plusminus');
assert.strictEqual(pmChapters.length, 3, 'Zahlen-Held muss genau 3 Bereiche haben');
assert.strictEqual(pmChapters[0].title, 'Zahlenraum bis 10');
assert.strictEqual(pmChapters[1].title, 'Starke Helfer bis 20 (10+, 5+ und Verdoppeln)');
assert.strictEqual(pmChapters[2].title, 'Zehnerübergang');

const ch1Facts = pmChapters[0].facts;
const ch2Facts = pmChapters[1].facts;
const ch3Facts = pmChapters[2].facts;

// Bereich 1: Zahlenraum bis 10 (45 Fakten: c <= 10)
assert.strictEqual(ch1Facts.length, 45, 'Bereich 1 (Zahlenraum bis 10) muss exakt 45 Fakten enthalten');
for (const f of ch1Facts) {
  assert.ok(f.c <= 10, `Bereich 1 darf nur c <= 10 enthalten: ${f.a}+${f.b}=${f.c}`);
}
assert.ok(ch1Facts.some(f => f.a === 3 && f.b === 4), '3+4=7 muss in Bereich 1 enthalten sein');
assert.ok(ch1Facts.some(f => f.a === 3 && f.b === 7), '3+7=10 muss in Bereich 1 enthalten sein');
assert.ok(ch1Facts.some(f => f.a === 5 && f.b === 5), '5+5=10 muss in Bereich 1 enthalten sein');

// Bereich 2: Starke Helfer bis 20 (31 Fakten: c > 10 && (10+, 5+ oder Verdoppeln))
assert.strictEqual(ch2Facts.length, 31, 'Bereich 2 (Starke Helfer bis 20) muss exakt 31 Fakten enthalten');
for (const f of ch2Facts) {
  assert.ok(
    f.c > 10 && (f.a === 10 || f.b === 10 || f.a === 5 || f.b === 5 || f.a === f.b),
    `Bereich 2 Regel verletzt bei ${f.a}+${f.b}=${f.c}`
  );
}
assert.ok(ch2Facts.some(f => f.a === 10 && f.b === 8), '10+8=18 muss in Bereich 2 enthalten sein');
assert.ok(ch2Facts.some(f => f.a === 5 && f.b === 8), '5+8=13 muss in Bereich 2 enthalten sein');
assert.ok(ch2Facts.some(f => f.a === 7 && f.b === 7), '7+7=14 muss in Bereich 2 enthalten sein');

// Bereich 3: Zehnerübergang (24 Fakten: c > 10 && kein 10+, 5+, Verdoppeln)
assert.strictEqual(ch3Facts.length, 24, 'Bereich 3 (Zehnerübergang) muss exakt 24 Fakten enthalten');
for (const f of ch3Facts) {
  assert.ok(
    f.c > 10 && f.a !== 10 && f.b !== 10 && f.a !== 5 && f.b !== 5 && f.a !== f.b,
    `Bereich 3 Regel verletzt bei ${f.a}+${f.b}=${f.c}`
  );
}
assert.ok(ch3Facts.some(f => f.a === 6 && f.b === 7), '6+7=13 muss in Bereich 3 enthalten sein');
assert.ok(ch3Facts.some(f => f.a === 8 && f.b === 9), '8+9=17 muss in Bereich 3 enthalten sein');
assert.ok(ch3Facts.some(f => f.a === 9 && f.b === 4), '9+4=13 muss in Bereich 3 enthalten sein');

// Überschneidungsfreiheit & Vollständigkeit: 45 + 31 + 24 = 100 eindeutige IDs!
const unionPmIds = new Set([...ch1Facts, ...ch2Facts, ...ch3Facts].map(f => f.id));
assert.strictEqual(ch1Facts.length + ch2Facts.length + ch3Facts.length, 100, 'Summe muss 100 sein');
assert.strictEqual(unionPmIds.size, 100, 'Alle 100 Fakten müssen eindeutig und überschneidungsfrei abgedeckt sein');

// Auch 1x1-Bereiche auf korrekte Benennung und Summe 100 prüfen
const multChapters = getWorldChaptersV3(multFacts, 'mult');
assert.strictEqual(multChapters.length, 3);
assert.strictEqual(multChapters[0].title, 'Leichte Reihen (1er, 2er, 5er, 10er)');
assert.strictEqual(multChapters[1].title, 'Mittlere Reihen (3er & 4er)');
assert.strictEqual(multChapters[2].title, 'Profi-Reihen (6er, 7er, 8er, 9er)');
assert.strictEqual(
  multChapters[0].facts.length + multChapters[1].facts.length + multChapters[2].facts.length,
  100,
  '1x1 Bereiche müssen zusammen 100 Aufgaben abdecken'
);
console.log('✓ Test 2 bestanden: Exakte 3-teilige Bereichs-Aufteilung (45/31/24 = 100) & 1x1-Reihen-Namen.');

// --- TEST 3: Explizite Rechenart-Auswahl (Freier Modus) & Automatische Progression (Geführter Modus) ---
const masteredPmFact: FactFamily = {
  ...pmFacts[0],
  repetitions: 10,
  masteredVariants: ['add'],
};
for (let i = 0; i < 100; i++) {
  assert.strictEqual(
    selectTaskVariant(masteredPmFact),
    'add',
    'Default selectTaskVariant muss immer add liefern'
  );
  assert.strictEqual(
    selectTaskVariant(masteredPmFact, 'base'),
    'add',
    'Bei operation=base muss selbst bei repetitions=10 immer add kommen'
  );
  assert.strictEqual(
    selectTaskVariant({ ...pmFacts[0], repetitions: 0 }, 'inverse'),
    'sub',
    'Bei operation=inverse muss auch bei repetitions=0 direkt sub kommen'
  );
  const gapPm = selectTaskVariant(masteredPmFact, 'gap');
  assert.strictEqual(
    gapPm,
    'gap_add_b',
    `Bei operation=gap darf NUR gap_add_b (a + ? = c) kommen, erhalten: ${gapPm}`
  );
  assert.ok(
    formatEquationPartsV3(masteredPmFact, gapPm).left.length > 0,
    'Bei Lückenaufgaben darf das Fragezeichen nie vorne stehen'
  );
}

let sawMixAdd = false;
let sawMixGapPm = false;
let sawMixSub = false;
for (let i = 0; i < 500; i++) {
  const v = selectTaskVariant(masteredPmFact, 'mix');
  assert.ok(v === 'add' || v === 'sub' || v === 'gap_add_b', `Unerwartete Variante bei mix: ${v}`);
  if (v === 'add') sawMixAdd = true;
  if (v === 'gap_add_b') sawMixGapPm = true;
  if (v === 'sub') sawMixSub = true;
}
assert.ok(sawMixAdd && sawMixGapPm && sawMixSub, 'Bei mix (Alle / Mix) müssen add, gap und sub vorkommen');

const masteredMultFact: FactFamily = {
  ...multFacts[0],
  repetitions: 10,
  masteredVariants: ['mult'],
};
for (let i = 0; i < 100; i++) {
  assert.strictEqual(
    selectTaskVariant(masteredMultFact, 'base'),
    'mult',
    'Bei 1x1 operation=base muss immer mult kommen'
  );
  assert.strictEqual(
    selectTaskVariant({ ...multFacts[0], repetitions: 0 }, 'inverse'),
    'div',
    'Bei 1x1 operation=inverse muss immer div kommen'
  );
  const gapMult = selectTaskVariant(masteredMultFact, 'gap');
  assert.strictEqual(
    gapMult,
    'gap_mult_b',
    `Bei 1x1 operation=gap darf NUR gap_mult_b (a · ? = c) kommen, erhalten: ${gapMult}`
  );
  assert.ok(
    formatEquationPartsV3(masteredMultFact, gapMult).left.length > 0,
    'Bei 1x1 Lückenaufgaben darf das Fragezeichen nie vorne stehen'
  );
}

let sawMixMult = false;
let sawMixGapMult = false;
let sawMixDiv = false;
for (let i = 0; i < 500; i++) {
  const v = selectTaskVariant(masteredMultFact, 'mix');
  assert.ok(v === 'mult' || v === 'div' || v === 'gap_mult_b', `Unerwartete Variante bei 1x1 mix: ${v}`);
  if (v === 'mult') sawMixMult = true;
  if (v === 'gap_mult_b') sawMixGapMult = true;
  if (v === 'div') sawMixDiv = true;
}
assert.ok(sawMixMult && sawMixGapMult && sawMixDiv, 'Bei 1x1 mix müssen mult, gap und div vorkommen');

// Kombinierbare Mehrfach-Auswahl & Reihenfolge (Lücken zwingend vor Geteilt/Minus)
assert.deepStrictEqual(normalizePracticeOperations('mix'), ['base', 'gap', 'inverse']);
assert.deepStrictEqual(normalizePracticeOperations([]), ['base'], 'Leeres Array fällt sicher auf base zurück');
assert.strictEqual(
  formatPracticeOperationsLabel(['base', 'gap'], 'plusminus'),
  'Plus & Lücken',
  'Label für Plus + Lücken muss passen'
);
assert.strictEqual(
  formatPracticeOperationsLabel(['base', 'inverse', 'gap'], 'mult'),
  'Mal, Lücken & Geteilt',
  'Label für alle 3 Modi im 1x1 muss Lücken vor Geteilt zeigen'
);

// Geführter Modus: Standardmäßig reines Mal/Plus; mit Opt-in Progression Grundaufgabe -> Lücke -> Umkehrung
const guidedFresh = { ...multFacts[0], repetitions: 0, masteredVariants: [] };
assert.strictEqual(selectGuidedTaskVariant(guidedFresh), 'mult', 'Geführt rep=0 -> mult');
assert.strictEqual(selectGuidedTaskVariant({ ...guidedFresh, repetitions: 5, masteredVariants: ['mult'] }, false), 'mult', 'Geführt ohne Opt-in bleibt bei reinem mult');
assert.strictEqual(selectGuidedTaskVariant({ ...guidedFresh, repetitions: 1, masteredVariants: ['mult'] }, true), 'mult', 'Geführt rep=1 -> mult');
for (let i = 0; i < 50; i++) {
  const guidedRep2 = selectGuidedTaskVariant({ ...guidedFresh, repetitions: 2, masteredVariants: ['mult'] }, true);
  assert.strictEqual(guidedRep2, 'gap_mult_b', 'Geführt rep=2 (Opt-in) -> Lückenaufgabe a · ? = c');
  const guidedAllMastered = selectGuidedTaskVariant({
    ...guidedFresh,
    repetitions: 5,
    masteredVariants: ['mult', 'gap_mult_b', 'div'],
  }, true);
  assert.ok(
    guidedAllMastered === 'mult' || guidedAllMastered === 'gap_mult_b' || guidedAllMastered === 'div',
    `Geführt Voll-Mix darf kein ? vorne erzeugen, erhalten: ${guidedAllMastered}`
  );
}
const guidedRep3WithGap = selectGuidedTaskVariant({ ...guidedFresh, repetitions: 3, masteredVariants: ['mult', 'gap_mult_b'] }, true);
assert.strictEqual(guidedRep3WithGap, 'div', 'Geführt rep=3 & Lücke gemeistert (Opt-in) -> div');

const guidedPmFresh = { ...pmFacts[0], repetitions: 0, masteredVariants: [] };
assert.strictEqual(selectGuidedTaskVariant({ ...guidedPmFresh, repetitions: 5, masteredVariants: ['add'] }, false), 'add', 'Geführt PM ohne Opt-in bleibt bei reinem add');
for (let i = 0; i < 50; i++) {
  const guidedPmRep2 = selectGuidedTaskVariant({ ...guidedPmFresh, repetitions: 2, masteredVariants: ['add'] }, true);
  assert.strictEqual(guidedPmRep2, 'gap_add_b', 'Geführt PM rep=2 (Opt-in) -> Lückenaufgabe a + ? = c');
  const guidedPmAllMastered = selectGuidedTaskVariant({
    ...guidedPmFresh,
    repetitions: 5,
    masteredVariants: ['add', 'gap_add_b', 'sub'],
  }, true);
  assert.ok(
    guidedPmAllMastered === 'add' || guidedPmAllMastered === 'gap_add_b' || guidedPmAllMastered === 'sub',
    `Geführt PM Voll-Mix darf kein ? vorne erzeugen, erhalten: ${guidedPmAllMastered}`
  );
}

console.log('✓ Test 3 bestanden: Freier Modus (Lücken vor Geteilt/Minus) & Geführte Progression funktionieren.');

// --- TEST 4: SM-2 Engine & Differenzierte Zeitfenster (1x1: 4s vs. PlusMinus: 5s) ---
// 1x1 Meister (mult)
assert.strictEqual(evaluateResponseQuality(true, 3999, 'mult'), 4, '1x1: < 4s ist q=4 (Blitzschnell)');
assert.strictEqual(evaluateResponseQuality(true, 4000, 'mult'), 4, '1x1: 4.0s ist q=4 (Blitzschnell)');
assert.strictEqual(evaluateResponseQuality(true, 4001, 'mult'), 3, '1x1: 4.001s ist q=3 (Sicher gelöst)');
assert.strictEqual(evaluateResponseQuality(true, 11999, 'mult'), 3, '1x1: < 12s ist q=3 (Sicher gelöst)');
assert.strictEqual(evaluateResponseQuality(true, 13500, 'mult'), 2, '1x1: > 12s ist q=2 (Ausgerechnet)');

// Zahlen-Held (plusminus: 5s Schwellenwert)
assert.strictEqual(evaluateResponseQuality(true, 4999, 'plusminus'), 4, 'PM: < 5s ist q=4 (Blitzschnell)');
assert.strictEqual(evaluateResponseQuality(true, 5000, 'plusminus'), 4, 'PM: 5.0s ist q=4 (Blitzschnell)');
assert.strictEqual(evaluateResponseQuality(true, 5001, 'plusminus'), 3, 'PM: 5.001s ist q=3 (Sicher gelöst)');
assert.strictEqual(evaluateResponseQuality(true, 11999, 'plusminus'), 3, 'PM: < 12s ist q=3 (Sicher gelöst)');
assert.strictEqual(evaluateResponseQuality(true, 13500, 'plusminus'), 2, 'PM: > 12s ist q=2 (Ausgerechnet)');
assert.strictEqual(evaluateResponseQuality(false, 3000), 0, 'Falsch ist immer q=0');

// Inversionsfehler / Zahlendreher (31 statt 13 oder 65 statt 56)
assert.strictEqual(isDigitReversal(31, 13), true, '31 vs 13 ist ein Zahlendreher');
assert.strictEqual(isDigitReversal(65, 56), true, '65 vs 56 ist ein Zahlendreher');
assert.strictEqual(isDigitReversal(12, 12), false, 'Gleiche Zahl ist kein Zahlendreher');
assert.strictEqual(isDigitReversal(14, 15), false, '14 vs 15 ist kein Zahlendreher');

// Prüfe: Keine Ease-Bestrafung bei q = 2
const slowResult = applySM2ToFact(pmFacts[0], 'add', true, 14000);
assert.strictEqual(slowResult.quality, 2);
assert.strictEqual(slowResult.updatedFact.easeFactor, pmFacts[0].easeFactor, 'Ease Factor darf bei q=2 NICHT sinken!');
assert.strictEqual(slowResult.starsEarned, 1, 'Langsame richtige Antwort gibt trotzdem 1 Stern');

// Prüfe: Regulärer Fehler verringert Ease um 0.20
const failResult = applySM2ToFact(pmFacts[0], 'add', false, 3000);
assert.strictEqual(failResult.quality, 0);
assert.strictEqual(failResult.updatedFact.repetitions, 0);
assert.strictEqual(failResult.updatedFact.interval, 0);
assert.strictEqual(failResult.updatedFact.easeFactor, Number((pmFacts[0].easeFactor - 0.2).toFixed(2)), 'Regulärer Fehler zieht 0.20 Ease ab');

// Prüfe: Zahlendreher verringert Ease nur minimal um 0.05
const revResult = applySM2ToFact(pmFacts[0], 'add', false, 3000, Date.now(), true);
assert.strictEqual(revResult.quality, 0);
assert.strictEqual(revResult.updatedFact.repetitions, 0);
assert.strictEqual(revResult.updatedFact.easeFactor, Number((pmFacts[0].easeFactor - 0.05).toFixed(2)), 'Zahlendreher zieht nur 0.05 Ease ab');
assert.ok(revResult.feedbackTitle.includes('Zahlendreher'), 'Feedback-Titel muss Zahlendreher erwähnen');

console.log('✓ Test 4 bestanden: SM-2 Engine bewertet fair, differenziert Zeitfenster nach Klassenstufe und fängt Zahlendreher ab.');

// --- TEST 5: Didaktischer Stufen-Schutz & Progression im Geführten Modus ---
import {
  buildDailySessionQueueV3,
  buildRowSessionQueueV3,
  evaluateMilestoneAudioOnDailyMissionComplete,
  getDefaultStatsV3,
  getWeakSpotFactsV3,
  buildWeakSpotsSessionQueueV3,
  buildBlitzChallengeQueueV3,
} from '../src/v3/lib/storage';

// Frischer Fakten-Satz: Nur Bereich 1 aktiv
const freshMultFacts = generateMultFacts();
const { accessibleFacts: freshAccessible, unlockedWorldCount: freshCount } =
  getAccessibleFactsPoolV3(freshMultFacts, 'mult');
assert.strictEqual(freshCount, 1, 'Bei ungespieltem Stand darf nur Bereich 1 freigeschaltet sein');
assert.strictEqual(freshAccessible.length, 64, 'Bereich 1 im 1x1 enthält 64 Kernaufgaben');

// Prüfe: Erste Runde an Tag 1 muss einen ausgewogenen Mix aus 2er, 5er, 10er und 1er Reihe enthalten!
const firstQueue = buildDailySessionQueueV3(freshMultFacts, 10);
assert.strictEqual(firstQueue.length, 10, 'Queue muss 10 Aufgaben haben');
const has2InFirst = firstQueue.some((t) => t.fact.a === 2 || t.fact.b === 2);
const has5InFirst = firstQueue.some((t) => t.fact.a === 5 || t.fact.b === 5);
const has10InFirst = firstQueue.some((t) => t.fact.a === 10 || t.fact.b === 10);
const has1InFirst = firstQueue.some((t) => t.fact.a === 1 || t.fact.b === 1);
assert.ok(has2InFirst, 'In der ersten Runde MUSS die 2er-Reihe (Verdoppeln) vertreten sein');
assert.ok(has5InFirst, 'In der ersten Runde MUSS die 5er-Reihe vertreten sein');
assert.ok(has10InFirst || has1InFirst, 'In der ersten Runde MUSS auch die 10er- oder 1er-Reihe vertreten sein');

// Mehrfache Tagesmissionen an Tag 1 simulieren
for (let round = 0; round < 5; round++) {
  const queue = buildDailySessionQueueV3(freshMultFacts, 10);
  assert.strictEqual(queue.length, 10, 'Queue muss 10 Aufgaben haben');
  for (const item of queue) {
    const isForbiddenKing =
      [7, 8, 9].includes(item.fact.a) && [7, 8, 9].includes(item.fact.b);
    assert.strictEqual(
      isForbiddenKing,
      false,
      `Stufen-Schutz verletzt: Fakt ${item.fact.a}x${item.fact.b} aus Bereich 3 darf an Tag 1 nicht vorkommen!`
    );
    assert.strictEqual(item.variant, 'mult', 'Bei neuen Aufgaben im Geführten Modus darf nur mult kommen');
  }
}

// Prüfe: Freier Modus schaltet alle 3 Bereiche und alle 100 Fakten frei
const { accessibleFacts: freePool, unlockedWorldCount: freeCount } =
  getAccessibleFactsPoolV3(freshMultFacts, 'mult', true);
assert.strictEqual(freeCount, 3, 'Im Freien Modus müssen alle 3 Bereiche freigeschaltet sein');
assert.strictEqual(freePool.length, 100, 'Im Freien Modus müssen alle 100 Fakten zugänglich sein');

// Prüfe: Im Freien Modus zieht die Tagesmission sofort Aufgaben aus allen Bereichen!
const freeDailyQueue = buildDailySessionQueueV3(freshMultFacts, 10, Date.now(), true);
assert.strictEqual(freeDailyQueue.length, 10, 'Free daily queue muss 10 Aufgaben haben');
const stagesInFreeQueue = new Set(freeDailyQueue.map((item) => getFactWorld(item.fact)));
assert.ok(stagesInFreeQueue.has(2) || stagesInFreeQueue.has(3), 'Im Freien Modus müssen auch höhere Bereiche vorkommen');

// Prüfe: Gezieltes Reihen-Training (z. B. 7er-Reihe bei 1x1 und 5er-Reihe bei Zahlen-Held)
const row7Queue = buildRowSessionQueueV3(freshMultFacts, 7, 10);
assert.strictEqual(row7Queue.length, 10, '7er-Reihe Queue muss 10 Aufgaben liefern');
for (const item of row7Queue) {
  assert.ok(item.fact.a === 7 || item.fact.b === 7, `Jede Aufgabe der 7er-Reihe muss a=7 oder b=7 enthalten: ${item.fact.a}x${item.fact.b}`);
}

const row5PMQueue = buildRowSessionQueueV3(pmFacts, 5, 10);
assert.strictEqual(row5PMQueue.length, 10, '5er-Reihe PM Queue muss 10 Aufgaben liefern');
for (const item of row5PMQueue) {
  assert.ok(item.fact.a === 5 || item.fact.b === 5, `Jede Aufgabe der 5er-Reihe muss a=5 oder b=5 enthalten: ${item.fact.a}+${item.fact.b}`);
}

// Prüfe: Sobald Bereich 1 (Zahlenraum bis 10) mit reinem Plus sicher beherrscht wird, schaltet Bereich 2 frei –
// und startet weiterhin mit reinem Plus!
const pmStage1BaseMastered = generatePlusMinusFacts().map((f) => {
  if (getFactWorld(f) === 1) {
    return {
      ...f,
      totalAttempts: 3,
      correctAttempts: 3,
      repetitions: 2,
      interval: 3,
      dueDate: Date.now() + 86400000,
      lastQuality: 4 as const,
      masteredVariants: ['add' as const],
    };
  }
  return f;
});
const { unlockedWorldCount: pmUnlockedAfterBase, accessibleFacts: pmAccessible2 } =
  getAccessibleFactsPoolV3(pmStage1BaseMastered, 'plusminus');
assert.strictEqual(pmUnlockedAfterBase, 2, 'Wenn Zahlenraum bis 10 sicher beherrscht wird, schaltet Bereich 2 frei');
assert.strictEqual(pmAccessible2.length, 45 + 31, 'Bereich 1 (45) + Bereich 2 (31) = 76 Aufgaben freigeschaltet');

// Ohne Opt-in für Lücken & Minus liefert auch der geführte Modus nach Freischaltung nur reines Plus!
const guidedPurePlusQueue = buildDailySessionQueueV3(pmStage1BaseMastered, 10, Date.now(), false, 'base', 'all', false, false);
for (const item of guidedPurePlusQueue) {
  assert.strictEqual(item.variant, 'add', `Ohne Lücken/Minus Opt-in muss reines add kommen, erhalten: ${item.variant}`);
}

// Mit Opt-in (guidedIncludeGapAndInverse = true) bleiben neu freigeschaltete Bereich-2-Aufgaben trotzdem reines Plus!
const guidedOptInStage2Queue = buildDailySessionQueueV3(pmStage1BaseMastered, 10, Date.now(), false, 'base', 2, false, true);
assert.strictEqual(guidedOptInStage2Queue.length, 10, 'Bereich-2-Queue muss 10 Aufgaben liefern');
for (const item of guidedOptInStage2Queue) {
  assert.strictEqual(getFactWorld(item.fact), 2, `Bei scope=2 dürfen nur Bereich-2-Fakten kommen: ${item.fact.id}`);
  assert.strictEqual(item.variant, 'add', `Neu freigeschalteter Bereich 2 startet als reines add: ${item.variant}`);
}

// Bereich 1 + Bereich 2 sicher beherrscht -> Bereich 3 (Zehnerübergang) schaltet frei
const pmStage1And2Mastered = pmStage1BaseMastered.map((f) => {
  if (getFactWorld(f) === 2) {
    return {
      ...f,
      totalAttempts: 3,
      correctAttempts: 3,
      repetitions: 2,
      interval: 3,
      dueDate: Date.now() + 86400000,
      lastQuality: 4 as const,
      masteredVariants: ['add' as const],
    };
  }
  return f;
});
const { unlockedWorldCount: pmUnlocked3, accessibleFacts: pmAccessible3 } =
  getAccessibleFactsPoolV3(pmStage1And2Mastered, 'plusminus');
assert.strictEqual(pmUnlocked3, 3, 'Nach Bereich 1 & 2 schaltet Bereich 3 (Zehnerübergang) frei');
assert.strictEqual(pmAccessible3.length, 100, 'Alle 100 Aufgaben freigeschaltet');

// Prüfe: Bereich 1 vollständig gefestigt (Plus + Lücken + Minus) für Kapitel-Sterne & Freien Modus
const pmStage1Mastered = generatePlusMinusFacts().map((f) => {
  const w = getFactWorld(f);
  if (w === 1) {
    return {
      ...f,
      totalAttempts: 5,
      correctAttempts: 5,
      repetitions: 4,
      interval: 6,
      dueDate: Date.now() + 86400000,
      lastQuality: 4 as const,
      masteredVariants: ['add' as const, 'gap_add_b' as const, 'sub' as const],
    };
  }
  return f;
});

// Freier Modus: Multi-Select Bereichs-Filter funktioniert exakt für Zahlen-Held und 1x1
const freePmAreas1And3 = getScopedFactsV3(pmFacts, 'plusminus', true, [1, 3]);
assert.strictEqual(freePmAreas1And3.scopedFacts.length, 45 + 24, 'Bereich 1 (45) + Bereich 3 (24) = 69 Aufgaben');
const freeMultArea2 = getScopedFactsV3(multFacts, 'mult', true, [2]);
assert.strictEqual(freeMultArea2.scopedFacts.length, 20, 'Mittlere Reihen (3er & 4er) = 20 Aufgaben');

// Im Freien Modus respektiert operation='base' strikt add
const freeBaseQueue = buildDailySessionQueueV3(pmStage1Mastered, 10, Date.now(), true, 'base', 'all');
assert.strictEqual(freeBaseQueue.length, 10);
for (const item of freeBaseQueue) {
  assert.strictEqual(item.variant, 'add', `Bei Freiem Modus + operation=base muss strikt add kommen, erhalten: ${item.variant}`);
}

// Clamping-Schutz: Wenn Bereich 3 gesperrt ist (freshMultFacts -> unlockedWorldCount === 1), clampt scope=3 sicher auf Bereich 1
const clampedQueue = buildDailySessionQueueV3(freshMultFacts, 10, Date.now(), false, 'base', 3);
for (const item of clampedQueue) {
  assert.strictEqual(getFactWorld(item.fact), 1, `Gesperrter Bereich 3 muss auf Bereich 1 geclampt werden: ${item.fact.id}`);
}

// Minus-Modus im Freien Modus: liefert strikt 'sub'
const inverseQueue = buildDailySessionQueueV3(pmStage1Mastered, 10, Date.now(), true, 'inverse', 1);
assert.strictEqual(inverseQueue.length, 10);
for (const item of inverseQueue) {
  assert.strictEqual(getFactWorld(item.fact), 1);
  assert.strictEqual(item.variant, 'sub', `Bei operation=inverse muss strikt sub kommen: ${item.variant}`);
}

const pmChaptersFull = getWorldChaptersV3(pmStage1Mastered, 'plusminus');
assert.strictEqual(pmChaptersFull[0].stars, 3, 'Bereich 1 hat hier 3 Sterne');
const chapterBaseQueue = buildChapterSessionQueueV3(pmChaptersFull[0], 10, 'base');
for (const item of chapterBaseQueue) {
  assert.strictEqual(item.variant, 'add', 'buildChapterSessionQueueV3 darf bei operation=base nur add liefern');
}

const rowBaseQueue = buildRowSessionQueueV3(pmStage1Mastered, 5, 10, 'base');
for (const item of rowBaseQueue) {
  assert.strictEqual(item.variant, 'add', 'buildRowSessionQueueV3 darf bei operation=base nur add liefern');
}

console.log('✓ Test 5 bestanden: Geführte Progression, Bereichs-Freischaltung, Freier Modus & Reihen-Training funktionieren.');

// --- TEST 6: Wackelkandidaten (ab Rosa = 2x falsch) & 60s Blitz-Challenge ---
const factsWithFlaws = generateMultFacts().map((f, i) => {
  if (i === 0) return { ...f, totalAttempts: 3, correctAttempts: 0, lastQuality: 0 as const, repetitions: 0 };
  if (i === 1) return { ...f, totalAttempts: 3, correctAttempts: 1, lastQuality: 0 as const, repetitions: 0 };
  if (i === 2) return { ...f, totalAttempts: 4, correctAttempts: 1, lastQuality: 0 as const, easeFactor: 1.8, repetitions: 0 };
  // 1x Vertipper (Gelb) & langsame richtige Antwort (Hellgrün) dürfen NICHT als Wackelkandidat zählen
  if (i === 3) return { ...f, totalAttempts: 1, correctAttempts: 0, lastQuality: 0 as const, repetitions: 0 };
  if (i === 4) return { ...f, totalAttempts: 1, correctAttempts: 1, lastQuality: 2 as const, lastResponseMs: 9500, repetitions: 1 };
  return f;
});

const weakSpots = getWeakSpotFactsV3(factsWithFlaws);
assert.strictEqual(weakSpots.length, 3, 'Genau die 3 Wackelkandidaten (Rosa & Dunkelrot) müssen erkannt werden');
assert.strictEqual(weakSpots[0].id, factsWithFlaws[2].id, 'Schwerster Wackelkandidat (Dunkelrot) muss an Position 1 stehen');

const weakQueue = buildWeakSpotsSessionQueueV3(factsWithFlaws, 10, 'base');
assert.strictEqual(weakQueue.length, 10, 'Wackelkandidaten-Queue muss 10 Aufgaben liefern');
for (const item of weakQueue) {
  assert.strictEqual(item.variant, 'mult', 'Wackelkandidaten mit operation=base liefern nur mult');
}

const blitzQueue = buildBlitzChallengeQueueV3(factsWithFlaws, 60, true, 'base', 1);
assert.strictEqual(blitzQueue.length, 60, 'Blitz-Queue muss 60 Aufgaben für den 60s Sprint liefern');
for (const item of blitzQueue) {
  assert.strictEqual(getFactWorld(item.fact), 1, 'Blitz mit scope=1 bleibt strikt in Bereich 1');
  assert.strictEqual(item.variant, 'mult', 'Blitz mit operation=base liefert nur mult');
}
console.log('✓ Test 6 bestanden: Wackelkandidaten-Trainer & 60s Blitz-Challenge respektieren Rechenart & Bereich.');

// --- TEST 7: Farbmetrik & Visueller Status (3 Grün-Stufen, Gelb/Rosa/Dunkelrot, Krone) ---
const baseFact = multFacts[0]; // 1x1=1

// Fall 1: Neu
const visFresh = getFactVisualStatus(baseFact);
assert.strictEqual(visFresh.level, 'fresh');
assert.strictEqual(visFresh.hasCrown, false);

// Fall 2: Gelb (1x vertippt / leichter Fehler)
const visTypo = getFactVisualStatus({
  ...baseFact,
  totalAttempts: 1,
  correctAttempts: 0,
  repetitions: 0,
  interval: 0,
  lastQuality: 0,
});
assert.strictEqual(visTypo.level, 'learning');
assert.strictEqual(visTypo.hasCrown, false);
assert.strictEqual(visTypo.badge, '🟡');

// Fall 3: Stufe 1 (Hellgrün - langsam richtig gerechnet)
const visStep1 = getFactVisualStatus({
  ...baseFact,
  totalAttempts: 1,
  correctAttempts: 1,
  repetitions: 1,
  interval: 1,
  lastQuality: 2,
  masteredVariants: ['mult'],
});
assert.strictEqual(visStep1.level, 'green_step1');
assert.strictEqual(visStep1.hasCrown, false);
assert.strictEqual(visStep1.badge, '🟢');

// Fall 4: Stufe 2 (Mittelgrün - sicher / flott, auch wenn nur eine Transferform sitzt)
const visStep2 = getFactVisualStatus({
  ...baseFact,
  totalAttempts: 5,
  correctAttempts: 5,
  repetitions: 5,
  interval: 10,
  lastQuality: 3,
  masteredVariants: ['mult', 'div'],
});
assert.strictEqual(visStep2.level, 'green_step2');
assert.strictEqual(visStep2.hasCrown, false);
assert.strictEqual(visStep2.badge, '🟢');

// Fall 5: Stufe 3 (Dunkelgrün - Umkehr- UND Lückenaufgaben gemeistert, Intervall < 14)
const visStep3 = getFactVisualStatus({
  ...baseFact,
  totalAttempts: 7,
  correctAttempts: 7,
  repetitions: 6,
  interval: 10,
  lastQuality: 4,
  masteredVariants: ['mult', 'div', 'gap_mult_b'],
});
assert.strictEqual(visStep3.level, 'green_step3');
assert.strictEqual(visStep3.hasCrown, false);
assert.strictEqual(visStep3.badge, '🟢');

// Fall 6: Langzeit-Meister mit Krone (Stufe 3 + Intervall >= 14)
const visCrown = getFactVisualStatus({
  ...baseFact,
  totalAttempts: 10,
  correctAttempts: 10,
  repetitions: 8,
  interval: 21,
  lastQuality: 4,
  masteredVariants: ['mult', 'div', 'gap_mult_b'],
});
assert.strictEqual(visCrown.level, 'green_step3');
assert.strictEqual(visCrown.hasCrown, true);
assert.strictEqual(visCrown.badge, '👑');

// Fall 7: Rosa (2x falsch - Wackelkandidat)
const visWrongSoft = getFactVisualStatus({
  ...baseFact,
  totalAttempts: 3,
  correctAttempts: 1,
  repetitions: 0,
  interval: 1,
  lastQuality: 0,
  easeFactor: 2.3,
});
assert.strictEqual(visWrongSoft.level, 'wrong_soft');
assert.strictEqual(visWrongSoft.hasCrown, false);
assert.strictEqual(visWrongSoft.badge, '🌸');

// Fall 8: Dunkelrot (mind. 3x falsch - Wackelkandidat)
const visWrongHard = getFactVisualStatus({
  ...baseFact,
  totalAttempts: 5,
  correctAttempts: 2,
  repetitions: 0,
  interval: 1,
  lastQuality: 0,
  easeFactor: 1.8,
});
assert.strictEqual(visWrongHard.level, 'wrong_hard');
assert.strictEqual(visWrongHard.hasCrown, false);
assert.strictEqual(visWrongHard.badge, '🚨');

console.log('✓ Test 7 bestanden: 3 Grün-Stufen, Gelb/Rosa/Dunkelrot und Langzeit-Krone berechnen präzise.');

// --- TEST 8: Montessori Kernaufgaben-Zerlegung ---
for (const core of [1, 2, 5, 10]) {
  assert.strictEqual(isKernaufgabeFactor(core), true, `${core} muss Kernaufgabe sein`);
  assert.strictEqual(getKernaufgabenDecomposition(core, 4), null, `Kernaufgabe ${core}·4 benötigt keine Zerlegung`);
}

// Beispiel 1: 6 · 3 = 5 · 3 + 1 · 3 = 15 + 3 = 18
const d6x3 = getKernaufgabenDecomposition(6, 3);
assert.deepStrictEqual(d6x3, {
  op: '+',
  firstFactor: 5,
  secondFactor: 1,
  firstProduct: 15,
  secondProduct: 3,
  totalProduct: 18,
});

// Beispiel 2: 8 · 4 = 10 · 4 - 2 · 4 = 40 - 8 = 32
const d8x4 = getKernaufgabenDecomposition(8, 4);
assert.deepStrictEqual(d8x4, {
  op: '-',
  firstFactor: 10,
  secondFactor: 2,
  firstProduct: 40,
  secondProduct: 8,
  totalProduct: 32,
});

// Alle Nicht-Kernaufgaben (3, 4, 6, 7, 8, 9) × (1..10) prüfen
for (const a of [3, 4, 6, 7, 8, 9]) {
  for (let b = 1; b <= 10; b++) {
    const decomp = getKernaufgabenDecomposition(a, b);
    assert.ok(decomp !== null, `Zerlegung für ${a}·${b} darf nicht null sein`);
    assert.ok(isKernaufgabeFactor(decomp.firstFactor), `firstFactor ${decomp.firstFactor} muss Kernaufgabe sein`);
    assert.ok(isKernaufgabeFactor(decomp.secondFactor), `secondFactor ${decomp.secondFactor} muss Kernaufgabe sein`);
    const computed =
      decomp.op === '+'
        ? decomp.firstProduct + decomp.secondProduct
        : decomp.firstProduct - decomp.secondProduct;
    assert.strictEqual(computed, a * b, `Zerlegung für ${a}·${b} muss ${a * b} ergeben`);
    assert.strictEqual(decomp.totalProduct, a * b);
  }
}

console.log('✓ Test 8 bestanden: Montessori Kernaufgaben-Zerlegung (Addition & Subtraktion) für alle Fakten korrekt.');

// --- TEST 9: Freie Herleiten-Validierung & Herleiten-Queue ---
// 1) Addition mit Kernaufgaben: 6 · 3 = 5·3 + 1·3 = 15 + 3 = 18
const evalAddCore = evaluateKernaufgabenDerivation(6, 3, {
  f1: 5,
  b1: 3,
  p1: 15,
  f2: 1,
  b2: 3,
  p2: 3,
  r1: 15,
  op: '+',
  r2: 3,
  erg: 18,
});
assert.strictEqual(evalAddCore.isValid, true);
assert.strictEqual(evalAddCore.usedKernaufgaben, true);

// 2) Subtraktion mit Kernaufgaben: 8 · 4 = 10·4 - 2·4 = 40 - 8 = 32
const evalSubCore = evaluateKernaufgabenDerivation(8, 4, {
  f1: 10,
  b1: 4,
  p1: 40,
  f2: 2,
  b2: 4,
  p2: 8,
  r1: 40,
  op: '-',
  r2: 8,
  erg: 32,
});
assert.strictEqual(evalSubCore.isValid, true);
assert.strictEqual(evalSubCore.usedKernaufgaben, true);

// 3) Alternativer Weg via Zerlegung des 2. Faktors & Tauschaufgabe: 6 · 3 = 6·2 + 6·1 = 12 + 6 = 18
const evalAltCore = evaluateKernaufgabenDerivation(6, 3, {
  f1: 6,
  b1: 2,
  p1: 12,
  f2: 6,
  b2: 1,
  p2: 6,
  r1: 6,
  op: '+',
  r2: 12,
  erg: 18,
});
assert.strictEqual(evalAltCore.isValid, true);
assert.strictEqual(evalAltCore.usedKernaufgaben, true);

// 4) Richtig gerechnet ohne Kernaufgaben: 6 · 3 = 3·3 + 3·3 = 9 + 9 = 18 -> erlaubt, aber usedKernaufgaben = false!
const evalNoCore = evaluateKernaufgabenDerivation(6, 3, {
  f1: 3,
  b1: 3,
  p1: 9,
  f2: 3,
  b2: 3,
  p2: 9,
  r1: 9,
  op: '+',
  r2: 9,
  erg: 18,
});
assert.strictEqual(evalNoCore.isValid, true);
assert.strictEqual(evalNoCore.usedKernaufgaben, false);

// 5) Zeile 3 ignoriert Ergebnisse von Zeile 1 & 2 -> abgelehnt
const evalDisconnectedRow3 = evaluateKernaufgabenDerivation(6, 3, {
  f1: 5,
  b1: 3,
  p1: 15,
  f2: 1,
  b2: 3,
  p2: 3,
  r1: 10,
  op: '+',
  r2: 8,
  erg: 18,
});
assert.strictEqual(evalDisconnectedRow3.isValid, false);
assert.strictEqual(evalDisconnectedRow3.row3UsesRowResults, false);

// 6) Rechenfehler in Zeile 1 -> genau lokalisiert
const evalRow1Wrong = evaluateKernaufgabenDerivation(6, 3, {
  f1: 5,
  b1: 3,
  p1: 14,
  f2: 1,
  b2: 3,
  p2: 3,
  r1: 14,
  op: '+',
  r2: 3,
  erg: 17,
});
assert.strictEqual(evalRow1Wrong.isValid, false);
assert.strictEqual(evalRow1Wrong.row1Correct, false);
assert.strictEqual(evalRow1Wrong.row2Correct, true);

// 7) 0 als Faktor nicht erlaubt (verhindert 6·3 + 0·3)
const evalZeroFactor = evaluateKernaufgabenDerivation(6, 3, {
  f1: 6,
  b1: 3,
  p1: 18,
  f2: 0,
  b2: 3,
  p2: 0,
  r1: 18,
  op: '+',
  r2: 0,
  erg: 18,
});
assert.strictEqual(evalZeroFactor.isValid, false);
assert.strictEqual(evalZeroFactor.row2Correct, false);

// 8) Herleiten-Queue zieht nur Nicht-Kernaufgaben (max 5)
const world2And3Mult = multFacts.filter((f) => getFactWorld(f) >= 2);
const deriveQueue = buildDeriveSessionQueueV3(world2And3Mult, 5);
assert.strictEqual(deriveQueue.length, 5, 'Herleiten-Queue muss 5 Aufgaben liefern');
for (const df of deriveQueue) {
  assert.strictEqual(isKernaufgabeFactor(df.a), false, `${df.a}·${df.b}: a darf keine Kernaufgabe sein`);
  assert.strictEqual(isKernaufgabeFactor(df.b), false, `${df.a}·${df.b}: b darf keine Kernaufgabe sein`);
}

// 9) Adaptive Herleiten-Steuerung & directSolves-Migration (ohne directSolves-Feld aus Altbestand)
const legacyFactWithoutDirectSolves = { ...multFacts.find((f) => f.a === 7 && f.b === 8)! };
delete (legacyFactWithoutDirectSolves as Partial<FactFamily>).directSolves;
assert.strictEqual(isDerivableTask(legacyFactWithoutDirectSolves, 'mult'), true, '7·8 muss herleitbar sein');
assert.strictEqual(isDerivableTask(legacyFactWithoutDirectSolves, 'div'), false, 'Geteilt ist nicht herleitbar');
assert.strictEqual(isDerivableTask(multFacts.find((f) => f.a === 2 && f.b === 5)!, 'mult'), false, 'Kernaufgabe 2·5 braucht keine Herleitung');

// Lösung über Herleitung -> directSolves bleibt 0
const afterDerive = applySM2ToFact(legacyFactWithoutDirectSolves, 'mult', true, 5000, Date.now(), false, true);
assert.strictEqual(afterDerive.updatedFact.directSolves, 0, 'Über Herleitung gelöst -> directSolves bleibt unverändert');

// 3x direkt gelöst -> directSolves steigt auf 3
const d1 = applySM2ToFact(afterDerive.updatedFact, 'mult', true, 3500, Date.now(), false, false);
assert.strictEqual(d1.updatedFact.directSolves, 1);
const d2 = applySM2ToFact(d1.updatedFact, 'mult', true, 3500, Date.now(), false, false);
assert.strictEqual(d2.updatedFact.directSolves, 2);
const d3 = applySM2ToFact(d2.updatedFact, 'mult', true, 3500, Date.now(), false, false);
assert.strictEqual(d3.updatedFact.directSolves, 3);

// Fehler setzt directSolves zurück auf 0
const dFail = applySM2ToFact(d3.updatedFact, 'mult', false, 4000, Date.now(), false, false);
assert.strictEqual(dFail.updatedFact.directSolves, 0, 'Fehler muss directSolves auf 0 zurücksetzen');

console.log('✓ Test 9 bestanden: Freie 3-Zeilen-Herleitung, directSolves-Migration & adaptive Steuerung.');

// --- TEST 10: Meilenstein-Sprachausgabe & Eltern-Schalter Trigger-Logik ---
let testStats = getDefaultStatsV3();
assert.strictEqual(testStats.guidedIncludeGapAndInverse, false, 'Safe-Default für Eltern-Schalter muss false sein');
assert.strictEqual(testStats.completedDailyMissions, 0, 'completedDailyMissions Standard = 0');
assert.strictEqual(testStats.milestoneAudioPlayed, false, 'milestoneAudioPlayed Standard = false');
assert.strictEqual(testStats.missionsSinceLastReminder, 0, 'missionsSinceLastReminder Standard = 0');

// 1) Vor 80 % Fortschritt im 1. Bereich (35 von 45 Aufgaben = 78 %): kein Audio, kein Banner
let area1Seen = 0;
const pmUnder80 = generatePlusMinusFacts().map((f) => {
  if (getFactWorld(f) === 1 && area1Seen < 35) {
    area1Seen++;
    return {
      ...f,
      totalAttempts: 1,
      correctAttempts: 1,
      repetitions: 1,
      lastQuality: 3 as const,
      masteredVariants: ['add' as const],
    };
  }
  return f;
});
const before80 = evaluateMilestoneAudioOnDailyMissionComplete(testStats, pmUnder80, 'plusminus', false);
assert.strictEqual(before80.shouldAutoPlay, false, 'Unter 80 % darf kein Audio automatisch starten');
assert.strictEqual(before80.showBanner, false, 'Unter 80 % darf kein Meilenstein-Banner erscheinen');
assert.strictEqual(before80.updatedStats.completedDailyMissions, 1);
assert.strictEqual(before80.updatedStats.milestoneAudioPlayed, false);
testStats = before80.updatedStats;

// 2) Exakt beim Erreichen von 80 % (36 von 45 Aufgaben = 80 %): automatischer Trigger!
let area1Count80 = 0;
const pmAt80 = generatePlusMinusFacts().map((f) => {
  if (getFactWorld(f) === 1 && area1Count80 < 36) {
    area1Count80++;
    return {
      ...f,
      totalAttempts: 1,
      correctAttempts: 1,
      repetitions: 1,
      lastQuality: 3 as const,
      masteredVariants: ['add' as const],
    };
  }
  return f;
});
const onMilestone = evaluateMilestoneAudioOnDailyMissionComplete(testStats, pmAt80, 'plusminus', false);
assert.strictEqual(onMilestone.shouldAutoPlay, true, 'Bei genau 80 % muss die MP3 automatisch starten');
assert.strictEqual(onMilestone.showBanner, true, 'Meilenstein-Banner muss angezeigt werden');
assert.ok(onMilestone.audioSrc?.endsWith('milestone-zahlenheld.mp3'), 'Zahlen-Held muss milestone-zahlenheld.mp3 nutzen');
assert.strictEqual(onMilestone.updatedStats.completedDailyMissions, 2);
assert.strictEqual(onMilestone.updatedStats.milestoneAudioPlayed, true);
assert.strictEqual(onMilestone.updatedStats.missionsSinceLastReminder, 0);
testStats = onMilestone.updatedStats;

// 3) Danach 9 Tagesmissionen stumm (Banner bleibt sichtbar, missionsSinceLastReminder 1..9)
for (let m = 1; m <= 9; m++) {
  const silentRes = evaluateMilestoneAudioOnDailyMissionComplete(testStats, pmAt80, 'plusminus', false);
  assert.strictEqual(silentRes.shouldAutoPlay, false, `Mission ${m} nach Meilenstein muss stumm bleiben`);
  assert.strictEqual(silentRes.showBanner, true, `Banner bleibt bei Mission ${m} verfügbar`);
  assert.strictEqual(silentRes.updatedStats.missionsSinceLastReminder, m);
  testStats = silentRes.updatedStats;
}

// 4) Bei der 10. Tagesmission wieder automatischer Trigger & Zähler-Reset auf 0!
const tenthRes = evaluateMilestoneAudioOnDailyMissionComplete(testStats, pmAt80, 'plusminus', false);
assert.strictEqual(tenthRes.shouldAutoPlay, true, 'Bei der 10. Tagesmission muss Erinnerung wieder automatisch abspielen');
assert.strictEqual(tenthRes.showBanner, true);
assert.strictEqual(tenthRes.updatedStats.missionsSinceLastReminder, 0, 'Zähler muss nach 10. Mission zurückgesetzt werden');
testStats = tenthRes.updatedStats;

// 5) Kompletter Stopp, sobald Eltern-Schalter aktiviert wird
const afterParentEnable = evaluateMilestoneAudioOnDailyMissionComplete(
  { ...testStats, guidedIncludeGapAndInverse: true },
  pmAt80,
  'plusminus',
  false
);
assert.strictEqual(afterParentEnable.shouldAutoPlay, false, 'Nach Eltern-Freigabe darf kein Autoplay mehr erfolgen');
assert.strictEqual(afterParentEnable.showBanner, false, 'Nach Eltern-Freigabe darf kein Banner mehr erscheinen');

// 6) Auch für 1x1 Meister prüfen (milestone-1x1.mp3 ab 80 % = 52 von 64 Aufgaben)
let multCount80 = 0;
const multAt80 = generateMultFacts().map((f) => {
  if (getFactWorld(f) === 1 && multCount80 < 52) {
    multCount80++;
    return {
      ...f,
      totalAttempts: 1,
      correctAttempts: 1,
      repetitions: 1,
      lastQuality: 3 as const,
      masteredVariants: ['mult' as const],
    };
  }
  return f;
});
const multMilestone = evaluateMilestoneAudioOnDailyMissionComplete(getDefaultStatsV3(), multAt80, 'mult', false);
assert.strictEqual(multMilestone.shouldAutoPlay, true);
assert.ok(multMilestone.audioSrc?.endsWith('milestone-1x1.mp3'), '1x1 muss milestone-1x1.mp3 nutzen');

console.log('✓ Test 10 bestanden: Meilenstein-Sprachausgabe (0%..79% stumm -> 80% Trigger -> 9x stumm -> 10. Trigger -> Stopp nach Freigabe).');

console.log('=== ALLE DIDAKTISCHEN TESTS ERFOLGREICH BESTANDEN! ===');
